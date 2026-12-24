import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import StoneHouseScrollHero from '../src/components/StoneHouseScrollHero.vue'
import { StoneHouseScrollHero as Exported, MotionEffectsPlugin } from '../src/index'
import { MOTION_EFFECTS_COMPONENTS, MotionEffectsResolver } from '../src/resolver'
import {
  BEATS,
  DOOR_TIME,
  EDGE_AT_START,
  FILM_MP4,
  FILM_WEBM,
  FIRST_IMAGE,
  FRAME_RATE,
  HALT,
  HALT_FILE,
  POSTER,
  ROOMS,
  beatOpacity,
  beatWindow,
  bounds,
  clamp,
  curve,
  edgeAt,
  fileImage,
  filmTime,
  gentle,
  postOffset,
  risen,
  seekFrame,
  soundMix,
  toneLight
} from '../src/composables/stoneHouseCore'

type ObserverCallback = (entries: IntersectionObserverEntry[], observer: IntersectionObserver) => void

let restoreFrameHarness: (() => void) | null = null

function mountHero() {
  return mount(StoneHouseScrollHero, { attachTo: document.body })
}

/** 可控的 IntersectionObserver + rAF，用于驱动逐帧引擎 */
function installFrameHarness() {
  const originalIO = window.IntersectionObserver
  const originalRaf = window.requestAnimationFrame
  const originalCaf = window.cancelAnimationFrame
  const observers: { cb: ObserverCallback; targets: Element[] }[] = []
  const frames: FrameRequestCallback[] = []
  class ControlledObserver {
    cb: ObserverCallback
    targets: Element[] = []
    constructor(cb: ObserverCallback) {
      this.cb = cb
      observers.push(this as unknown as { cb: ObserverCallback; targets: Element[] })
    }
    observe(target: Element) {
      this.targets.push(target)
    }
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  }
  Object.defineProperty(window, 'IntersectionObserver', {
    configurable: true,
    writable: true,
    value: ControlledObserver
  })
  Object.defineProperty(window, 'requestAnimationFrame', {
    configurable: true,
    writable: true,
    value: (cb: FrameRequestCallback) => {
      frames.push(cb)
      return frames.length
    }
  })
  Object.defineProperty(window, 'cancelAnimationFrame', {
    configurable: true,
    writable: true,
    value: () => {}
  })
  restoreFrameHarness = () => {
    Object.defineProperty(window, 'IntersectionObserver', {
      configurable: true,
      writable: true,
      value: originalIO
    })
    Object.defineProperty(window, 'requestAnimationFrame', {
      configurable: true,
      writable: true,
      value: originalRaf
    })
    Object.defineProperty(window, 'cancelAnimationFrame', {
      configurable: true,
      writable: true,
      value: originalCaf
    })
    restoreFrameHarness = null
  }
  return {
    observers,
    frames,
    fire(target: Element, isIntersecting: boolean) {
      for (const o of observers) {
        if (o.targets.includes(target)) {
          o.cb([{ isIntersecting, target } as IntersectionObserverEntry], {} as IntersectionObserver)
        }
      }
    },
    step(now = 16.7) {
      const queued = frames.splice(0, frames.length)
      for (const cb of queued) cb(now)
    }
  }
}

function stubAudio() {
  const gains: { gain: { value: number; setTargetAtTime: ReturnType<typeof vi.fn> } }[] = []
  class FakeAudioContext {
    state = 'suspended'
    currentTime = 0
    destination = {}
    createGain() {
      const g = { gain: { value: 0, setTargetAtTime: vi.fn() }, connect: vi.fn() }
      gains.push(g)
      return g
    }
    createBiquadFilter() {
      return {
        type: '',
        frequency: { value: 0, setTargetAtTime: vi.fn() },
        Q: { value: 0 },
        connect: vi.fn()
      }
    }
    createBufferSource() {
      return {
        buffer: null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        playbackRate: { value: 1 },
        connect: vi.fn(),
        start: vi.fn()
      }
    }
    async resume() {
      this.state = 'running'
    }
    async suspend() {
      this.state = 'suspended'
    }
    async close() {
      this.state = 'closed'
    }
    async decodeAudioData() {
      return { sampleRate: 44100, getChannelData: () => new Float32Array(128) }
    }
  }
  vi.stubGlobal('AudioContext', FakeAudioContext)
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) })
  )
  return gains
}

beforeEach(() => {
  Object.defineProperty(HTMLMediaElement.prototype, 'play', {
    value: vi.fn().mockResolvedValue(undefined),
    configurable: true,
    writable: true
  })
  Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
    value: vi.fn(),
    configurable: true,
    writable: true
  })
})

afterEach(() => {
  restoreFrameHarness?.()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('StoneHouseScrollHero 纯逻辑', () => {
  it('clamp / gentle / curve 的边界与缓动', () => {
    expect(clamp(-2)).toBe(0)
    expect(clamp(3)).toBe(1)
    expect(clamp(0.4)).toBe(0.4)
    expect(gentle(0)).toBe(0)
    expect(gentle(1)).toBe(1)
    expect(gentle(0.5)).toBe(0.5)
    expect(curve([[0, 0], [0.5, 1], [1, 0]], -1)).toBe(0)
    expect(curve([[0, 0], [0.5, 1], [1, 0]], 0.25)).toBeCloseTo(0.5, 6)
    expect(curve([[0, 0], [0.5, 1], [1, 0]], 2)).toBe(0)
  })

  it('filmTime 从 0 单调走到停帧 HALT，并在阅读区放慢', () => {
    expect(filmTime(0)).toBeCloseTo(0, 6)
    expect(filmTime(1)).toBeCloseTo(HALT, 6)
    let prev = -1
    for (let i = 0; i <= 100; i += 1) {
      const t = filmTime(i / 100)
      expect(t).toBeGreaterThanOrEqual(prev)
      prev = t
    }
    // 玻璃幕墙三段词全部停住的区间，比穿过棕榈的区间慢得多
    expect(filmTime(0.625) - filmTime(0.555)).toBeLessThan(0.4)
    expect(filmTime(0.25) - filmTime(0.16)).toBeGreaterThan(2.5)
  })

  it('fileImage / seekFrame 按补帧密度取整帧且停在 HALT_FILE', () => {
    expect(fileImage(6)).toBe(156) // 138..144 落在 3 倍补帧段，多出 12 帧
    expect(fileImage(138 / FRAME_RATE)).toBeCloseTo(138, 6)
    expect(fileImage(138 / FRAME_RATE + 1)).toBeCloseTo(210, 6)
    expect(seekFrame(HALT)).toBe(HALT_FILE)
    expect(seekFrame(30)).toBe(HALT_FILE)
    expect(seekFrame(0)).toBeCloseTo(0.5 / FRAME_RATE, 6)
    expect(HALT_FILE).toBeGreaterThan(HALT)
  })

  it('edgeAt / postOffset / risen / toneLight 的几何与配色', () => {
    expect(edgeAt(0)).toBeCloseTo(0.611, 6)
    expect(edgeAt(18.9)).toBeCloseTo(1.08, 6)
    expect(edgeAt(20)).toBe(2)
    for (let t = 16.4; t < 18.9; t += 0.25) {
      expect(edgeAt(t + 0.25)).toBeGreaterThan(edgeAt(t))
    }
    expect(postOffset(11.45, 1)).toBe(0)
    expect(postOffset(10.9, 1)).toBeLessThan(0)
    expect(risen(0, 0)).toBe(1)
    expect(risen(0, 1)).toBe(0)
    expect(risen(3, 3)).toBe(1)
    expect(EDGE_AT_START).toBeGreaterThan(0.611)
    expect(toneLight(0, false)).toBe(true)
    expect(toneLight(15, false)).toBe(false)
    expect(toneLight(7, true)).toBe(true)
    expect(toneLight(20, true)).toBe(false)
  })

  it('beatWindow / beatOpacity 处理进出场与玻璃词组的退让', () => {
    expect(beatWindow('one', 0).visibility).toBe(0)
    expect(beatWindow('one', 0.06).visibility).toBeCloseTo(1, 6)
    expect(beatWindow('one', 0.2).visibility).toBeCloseTo(0, 6)
    expect(beatOpacity('wordStone', 0.56)).toBeCloseTo(0.3, 6)
    expect(beatOpacity('wordShadow', 0.56)).toBeCloseTo(1, 6)
    expect(beatOpacity('wordStone', 0.62)).toBeCloseTo(1, 6)
    expect('exit' in BEATS.cta[0]).toBe(false)
  })

  it('soundMix 全轨在 0–1 内，bounds 裁掉首尾静音', () => {
    const start = soundMix(0)
    const inside = soundMix(DOOR_TIME)
    expect(start.birds).toBeCloseTo(1, 6)
    expect(inside.muffled).toBeGreaterThan(0)
    for (const v of Object.values(soundMix(HALT))) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
    }
    const d = new Float32Array(20000)
    d[100] = 0.5
    d[19800] = 0.5
    const buf = { sampleRate: 1000, getChannelData: () => d } as unknown as AudioBuffer
    const [a, e] = bounds(buf)
    expect(a).toBeCloseTo(0.1, 3)
    expect(e).toBeCloseTo(19.801, 3)
  })
})

describe('StoneHouseScrollHero 组件', () => {
  it('渲染胶片、文字节拍、CTA 与住处舞台', () => {
    const wrapper = mountHero()
    expect(wrapper.find('section.stone-house').attributes('aria-label')).toBe('Stone House')
    expect(wrapper.find('.sh-segment').exists()).toBe(true)
    const video = wrapper.find('video.sh-film')
    expect(video.exists()).toBe(true)
    expect(video.attributes('poster')).toBe(FIRST_IMAGE)
    const sources = wrapper.findAll('video.sh-film source')
    expect(sources[0].attributes('src')).toBe(FILM_MP4)
    expect(sources[1].attributes('src')).toBe(FILM_WEBM)
    expect(wrapper.find('.sh-brand-name').text()).toBe('Stone House')
    expect(wrapper.find('.sh-place').text()).toContain('Morne Clair')
    expect(wrapper.find('.sh-invite-word').text()).toBe('Turn the sound on')
    expect(wrapper.find('.sh-sound').attributes('aria-pressed')).toBe('false')
    expect(wrapper.findAll('.sh-word')).toHaveLength(3)
    expect(wrapper.findAll('.sh-zi').length).toBeGreaterThan(10)
    const textPath = wrapper.find('.sh-cta textPath')
    expect(textPath.exists()).toBe(true)
    expect(textPath.attributes('textlength') ?? textPath.attributes('textLength')).toBe('243')
    expect(wrapper.findAll('.sh-datum')).toHaveLength(4)
    expect(wrapper.findAll('.sh-sheet')).toHaveLength(ROOMS.length)
    expect(wrapper.findAll('.sh-name')).toHaveLength(ROOMS.length)
    expect(wrapper.find('.sh-request').text()).toContain('Ask about dates')
    expect(wrapper.find('#stone-house-details').exists()).toBe(true)
    expect(wrapper.find('#stone-house-residence').exists()).toBe(true)
    wrapper.unmount()
  })

  it('点击邀请开启/关闭声音，切换文案与波形状态', async () => {
    const gains = stubAudio()
    const wrapper = mountHero()
    await wrapper.find('.sh-invite').trigger('click')
    expect(wrapper.find('.sh-invite').attributes('aria-pressed')).toBe('true')
    expect(wrapper.find('.sh-invite-word').text()).toBe('Now scroll slowly')
    expect(wrapper.find('.sh-waves').attributes('data-on')).toBe('true')
    expect(wrapper.find('.sh-sound').text()).toContain('Sound on')
    // 总音量 gain（第一个创建的 GainNode）已拉起
    expect(gains[0].gain.setTargetAtTime).toHaveBeenCalledWith(1, 0, 0.6)
    await wrapper.find('.sh-sound').trigger('click')
    expect(wrapper.find('.sh-invite-word').text()).toBe('Turn the sound on')
    expect(gains[0].gain.setTargetAtTime).toHaveBeenCalledWith(0, 0, 0.2)
    wrapper.unmount()
  })

  it('减少动态效果时用停帧静图与 plain stills，且不渲染声音控件', async () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query === '(prefers-reduced-motion: reduce)',
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
          addListener: () => {},
          removeListener: () => {},
          dispatchEvent: () => false
        }) as unknown as MediaQueryList
    )
    const wrapper = mountHero()
    await flushPromises()
    expect(wrapper.find('section.stone-house').classes()).toContain('sh-calm')
    expect(wrapper.find('video.sh-film').exists()).toBe(false)
    expect(wrapper.find('img.sh-film').attributes('src')).toBe(POSTER)
    expect(wrapper.find('.sh-sound').exists()).toBe(false)
    expect(wrapper.find('.sh-invite').exists()).toBe(false)
    expect(wrapper.findAll('.sh-stills figure')).toHaveLength(ROOMS.length)
    expect(wrapper.find('.sh-cta').attributes('style')).toBeUndefined()
    wrapper.unmount()
  })

  it('主 CTA 平滑滚动到详情锚点并聚焦', async () => {
    const wrapper = mountHero()
    const target = wrapper.find('#stone-house-details').element as HTMLElement
    const scrollIntoView = vi.fn()
    const focus = vi.fn()
    target.scrollIntoView = scrollIntoView
    target.focus = focus
    await wrapper.find('.sh-cta a').trigger('click')
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    wrapper.unmount()
  })

  it('滚动帧循环驱动整帧 seek、压暗、声音开关显隐与住处舞台', () => {
    stubAudio()
    const harness = installFrameHarness()
    const wrapper = mountHero()
    const segment = wrapper.find('.sh-segment').element as HTMLElement
    const frame = wrapper.find('.sh-frame').element as HTMLElement
    const house = wrapper.find('.sh-house').element as HTMLElement
    Object.defineProperty(segment, 'getBoundingClientRect', {
      value: () => ({ top: -0.5 * 6000, height: 6000, bottom: 5500, left: 0, right: 1000 }),
      configurable: true
    })
    Object.defineProperty(frame, 'clientHeight', { value: 800, configurable: true })
    Object.defineProperty(frame, 'clientWidth', { value: 1400, configurable: true })
    Object.defineProperty(house, 'getBoundingClientRect', {
      value: () => ({ top: 0, height: 3000, bottom: 3000, left: 0, right: 1000 }),
      configurable: true
    })
    Object.defineProperty(house, 'clientHeight', { value: 3000, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true })

    harness.fire(segment, true)
    harness.fire(house, true)
    harness.step(16.7)
    harness.step(33.4)

    const video = wrapper.find('video.sh-film').element as HTMLVideoElement
    expect(video.style.transform).toContain('scale(')
    expect(wrapper.find('.sh-exposure').attributes('style')).toContain('opacity')
    expect(wrapper.find('.sh-sound').attributes('data-present')).toBe('true')
    expect(wrapper.find('.sh-word.sh-w1').attributes('style')).toContain('translate:')
    expect(wrapper.find('.sh-window-pane').attributes('style')).toContain('scale(')
    expect(wrapper.find('.sh-sheet').attributes('style')).toContain('translate3d')
    wrapper.unmount()
  })

  it('已注册到插件与按需解析清单', () => {
    expect(Exported).toBe(StoneHouseScrollHero)
    expect(MOTION_EFFECTS_COMPONENTS.has('StoneHouseScrollHero')).toBe(true)
    const resolver = MotionEffectsResolver()
    expect(resolver.resolve('StoneHouseScrollHero')).toEqual({
      name: 'default',
      from: '@motion-effects/vue/components/StoneHouseScrollHero',
      sideEffects: '@motion-effects/vue/components/StoneHouseScrollHero.css'
    })
    expect(MotionEffectsPlugin).toBeDefined()
  })
})
