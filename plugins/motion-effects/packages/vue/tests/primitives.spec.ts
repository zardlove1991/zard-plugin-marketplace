import { mount } from '@vue/test-utils'
import { createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { prefersReducedMotion, usePrefersReducedMotion } from '../src/composables/usePrefersReducedMotion'
import { createRafLoop } from '../src/composables/rafLoop'
import { useRafLoop } from '../src/composables/useRafLoop'

function stubMedia(matches: boolean) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>()
  const fake = vi.fn(() => ({
    matches,
    media: '(prefers-reduced-motion: reduce)',
    addEventListener: (_: string, fn: (event: MediaQueryListEvent) => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: (event: MediaQueryListEvent) => void) =>
      listeners.delete(fn),
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
    onchange: null
  }))
  Object.defineProperty(window, 'matchMedia', { writable: true, value: fake })
  vi.stubGlobal('matchMedia', fake)
  return listeners
}

/** 把动画帧换成手动队列：fire(time) 触发排队中的那一帧，并指定它的时间戳 */
function stubFrames() {
  const frames = new Map<number, FrameRequestCallback>()
  let id = 0
  const raf = (cb: FrameRequestCallback) => {
    id += 1
    frames.set(id, cb)
    return id
  }
  const cancel = (handle: number) => frames.delete(handle)
  Object.defineProperty(window, 'requestAnimationFrame', { writable: true, value: raf })
  Object.defineProperty(window, 'cancelAnimationFrame', { writable: true, value: cancel })
  vi.stubGlobal('requestAnimationFrame', raf)
  vi.stubGlobal('cancelAnimationFrame', cancel)
  const fire = (time: number) => {
    const [handle, cb] = [...frames.entries()][0]!
    frames.delete(handle)
    cb(time)
  }
  return { frames, fire }
}

describe('共享动效原语', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('prefersReducedMotion 读取系统偏好，不做订阅', () => {
    stubMedia(true)
    expect(prefersReducedMotion()).toBe(true)
    stubMedia(false)
    expect(prefersReducedMotion()).toBe(false)
  })

  it('usePrefersReducedMotion 响应变化，卸载后取消订阅', async () => {
    const listeners = stubMedia(false)
    let reduced!: ReturnType<typeof usePrefersReducedMotion>
    const Host = defineComponent({
      setup() {
        reduced = usePrefersReducedMotion()
        return () => h('div')
      }
    })
    const wrapper = mount(Host)
    expect(reduced.value).toBe(false)

    listeners.forEach(fn => fn({ matches: true } as MediaQueryListEvent))
    await nextTick()
    expect(reduced.value).toBe(true)

    wrapper.unmount()
    expect(listeners.size).toBe(0)
  })

  it('usePrefersReducedMotion 在 setup 阶段为 false，onMounted 后再同步真实偏好（SSR 安全）', () => {
    stubMedia(true)
    let valueInSetup = true
    let reduced!: ReturnType<typeof usePrefersReducedMotion>
    const Host = defineComponent({
      setup() {
        reduced = usePrefersReducedMotion()
        valueInSetup = reduced.value
        return () => h('div')
      }
    })
    const wrapper = mount(Host)
    expect(valueInSetup).toBe(false)
    expect(reduced.value).toBe(true)
    wrapper.unmount()
  })

  it('useRafLoop 支持门控、delta 截断和停止', () => {
    const { frames, fire } = stubFrames()

    let enabled = true
    const deltas: number[] = []
    let loop!: ReturnType<typeof useRafLoop>
    const Host = defineComponent({
      setup() {
        loop = useRafLoop({
          onFrame: delta => deltas.push(delta),
          enabled: () => enabled,
          maxDelta: 16
        })
        return () => h('div')
      }
    })
    const wrapper = mount(Host)
    loop.start()
    fire(1000)
    fire(1200) // 截断到 16ms
    enabled = false
    fire(1300)
    loop.stop()
    wrapper.unmount()

    expect(deltas).toEqual([0, 16])
    expect(frames.size).toBe(0)
  })

  it('useRafLoop 在 onFrame 内部调用 stop() 后不再调度下一帧', () => {
    const { frames, fire } = stubFrames()

    let calls = 0
    let loop!: ReturnType<typeof useRafLoop>
    const Host = defineComponent({
      setup() {
        loop = useRafLoop({
          onFrame: () => {
            calls += 1
            loop.stop()
          }
        })
        return () => h('div')
      }
    })
    const wrapper = mount(Host)
    loop.start()
    fire(1000)

    expect(calls).toBe(1)
    expect(frames.size).toBe(0)
    expect(loop.isRunning()).toBe(false)
    wrapper.unmount()
  })

  it('useRafLoop 在响应式 enabled 从 false 恢复为 true 时自动恢复循环', async () => {
    const { frames, fire } = stubFrames()

    const enabled = ref(true)
    let calls = 0
    let loop!: ReturnType<typeof useRafLoop>
    const Host = defineComponent({
      setup() {
        loop = useRafLoop({
          onFrame: () => {
            calls += 1
          },
          enabled: () => enabled.value
        })
        return () => h('div')
      }
    })
    const wrapper = mount(Host)
    loop.start()
    expect(frames.size).toBe(1)

    enabled.value = false
    await nextTick()
    expect(frames.size).toBe(0)
    expect(loop.isRunning()).toBe(false)

    enabled.value = true
    await nextTick()
    expect(frames.size).toBe(1)
    expect(loop.isRunning()).toBe(true)

    fire(1000)
    expect(calls).toBe(1)

    loop.stop()
    wrapper.unmount()
  })

  it('useRafLoop 在组件卸载时自动停掉排队的帧', () => {
    const { frames } = stubFrames()

    let loop!: ReturnType<typeof useRafLoop>
    const Host = defineComponent({
      setup() {
        loop = useRafLoop({ onFrame: () => {} })
        return () => h('div')
      }
    })
    const wrapper = mount(Host)
    loop.start()
    expect(frames.size).toBe(1)

    wrapper.unmount()
    expect(frames.size).toBe(0)
    // 卸载之后再 start 也不该排帧
    loop.start()
    expect(frames.size).toBe(0)
  })

  it('createRafLoop 不依赖组件：回调拿到 delta、累计时间和帧时间戳', () => {
    const { frames, fire } = stubFrames()

    const seen: [number, number, number][] = []
    let open = false
    const loop = createRafLoop({
      onFrame: (delta, elapsed, now) => seen.push([delta, elapsed, now]),
      enabled: () => open
    })

    loop.start()
    expect(frames.size).toBe(0) // 门控关着：保持「已启动」，但不排帧

    open = true
    loop.refresh()
    fire(1000) // 恢复后的第一帧 delta 为 0
    fire(1040)
    expect(seen).toEqual([
      [0, 0, 1000],
      [40, 40, 1040]
    ])

    open = false
    loop.refresh()
    expect(frames.size).toBe(0)
    expect(loop.isRunning()).toBe(false)
  })

  it('createRafLoop 在回调里 stop() 后又 start()，不会排出两条队列', () => {
    const { frames, fire } = stubFrames()

    let restart = true
    const loop = createRafLoop({
      onFrame: () => {
        if (!restart) {
          loop.stop()
          return
        }
        restart = false
        loop.stop()
        loop.start()
      }
    })
    loop.start()
    fire(1000)
    expect(frames.size).toBe(1)
    fire(1016)
    expect(frames.size).toBe(0)
  })

  it('createRafLoop 在没有 requestAnimationFrame 的环境里退回 setTimeout，stop 会清掉定时器', () => {
    vi.stubGlobal('requestAnimationFrame', undefined)
    vi.stubGlobal('cancelAnimationFrame', undefined)
    vi.useFakeTimers()

    let calls = 0
    const loop = createRafLoop({
      onFrame: () => {
        calls += 1
      }
    })
    loop.start()
    expect(vi.getTimerCount()).toBe(1)

    vi.advanceTimersByTime(16)
    expect(calls).toBe(1)
    expect(vi.getTimerCount()).toBe(1) // 排了下一帧

    loop.stop()
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(200)
    expect(calls).toBe(1)
  })

  it('useRafLoop 在 SSR（无 window/document）下不执行 enabled getter，不抛错', async () => {
    // enabled 读浏览器全局：服务端没有 document，若 watch 立刻跑 getter 会 ReferenceError
    const Host = defineComponent({
      setup() {
        useRafLoop({ onFrame: () => {}, enabled: () => !document.hidden })
        return () => h('div')
      }
    })
    vi.stubGlobal('window', undefined)
    vi.stubGlobal('document', undefined)
    try {
      const html = await renderToString(createSSRApp(Host))
      expect(html).toBe('<div></div>')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
