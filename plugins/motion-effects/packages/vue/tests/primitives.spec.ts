import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  prefersReducedMotion,
  usePrefersReducedMotion
} from '../src/composables/usePrefersReducedMotion'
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

describe('共享动效原语', () => {
  afterEach(() => vi.unstubAllGlobals())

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

  it('useRafLoop 支持门控、delta 截断和停止', () => {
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
    const fire = (id: number, time: number) => {
      const cb = frames.get(id)!
      frames.delete(id)
      cb(time)
    }
    const wrapper = mount(Host)
    loop.start()
    fire(1, 1000)
    fire(2, 1200) // 截断到 16ms
    enabled = false
    fire(3, 1300)
    loop.stop()
    wrapper.unmount()

    expect(deltas).toEqual([0, 16])
    expect(frames.size).toBe(0)
  })
})
