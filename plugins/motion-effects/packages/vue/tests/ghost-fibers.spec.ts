import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import GhostFibers from '../src/components/GhostFibers.vue'
import {
  BLOOM_LEVELS,
  CAMERA,
  COMPOSITE_UNIFORMS,
  DOT_UNIFORMS,
  DUST_UNIFORMS,
  FIBER_STYLES,
  GRADIENTS,
  HOVER_EFFECTS,
  INTRO_SECONDS,
  MAX_RENDER_DIM,
  PASS_UNIFORMS,
  PLACEMENTS,
  RIBBON_GAIN,
  RIBBON_LENGTH,
  RIBBON_TINT,
  applyMat3,
  clamp,
  frustum,
  multiply,
  orientation
} from '../src/composables/ghostFibersCore'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach(wrapper => wrapper.unmount())
})

function mountFibers(props: Record<string, unknown> = {}) {
  const parent = document.createElement('div')
  document.body.appendChild(parent)
  const wrapper = mount(GhostFibers, { attachTo: parent, props })
  mounted.push(wrapper)
  return { wrapper, parent }
}

describe('GhostFibers', () => {
  it('渲染容器与画布', async () => {
    const { wrapper } = mountFibers()
    await nextTick()

    const root = wrapper.find('.ghost-fibers-container')
    expect(root.exists()).toBe(true)
    const canvas = wrapper.find('canvas.ghost-fibers-canvas')
    expect(canvas.exists()).toBe(true)
    expect(canvas.attributes('aria-hidden')).toBe('true')
  })

  it('jsdom 无 WebGL2 时标记 error 且不白屏', async () => {
    const { wrapper } = mountFibers()
    await nextTick()
    expect(wrapper.find('.ghost-fibers-container').attributes('data-status')).toBe('error')
  })

  it('class 与 style 自动透传到根元素', async () => {
    const { wrapper } = mountFibers({ class: 'my-fibers', style: { height: '400px' } })
    await nextTick()
    const el = wrapper.find('.ghost-fibers-container').element as HTMLElement
    expect(el.classList.contains('my-fibers')).toBe(true)
    expect(el.style.height).toBe('400px')
  })

  it('lightMode 切换底色与 data-light-mode', async () => {
    const { wrapper } = mountFibers({ lightMode: true })
    await nextTick()
    const el = wrapper.find('.ghost-fibers-container').element as HTMLElement
    expect(el.getAttribute('data-light-mode')).toBe('')
    expect(el.style.background).toContain('rgb(247, 245, 251)')
  })

  it('常量与 React 原件一致', () => {
    expect(CAMERA).toBe(7.5)
    expect(BLOOM_LEVELS).toBe(5)
    expect(INTRO_SECONDS).toBe(2.6)
    expect(MAX_RENDER_DIM).toBe(2400)
    expect(RIBBON_LENGTH).toBe(24)
    expect(HOVER_EFFECTS).toEqual({ focus: 0, part: 1, none: 2 })
    expect(FIBER_STYLES).toEqual({ dots: 0, dashes: 0.45, lines: 1 })
    expect(GRADIENTS).toEqual({ depth: 0, along: 1, across: 2 })
    expect(RIBBON_TINT).toEqual([0, 0.75, 0.35])
    expect(RIBBON_GAIN).toEqual([1, 0.5, 0.55])
    expect(PLACEMENTS).toHaveLength(3)
    expect(DOT_UNIFORMS).toContain('uViewProj')
    expect(DUST_UNIFORMS).toContain('uSparkle')
    expect(PASS_UNIFORMS).toEqual(['uSource', 'uTexel'])
    expect(COMPOSITE_UNIFORMS).toContain('uBloom')
  })

  it('矩阵工具与 React 原件一致', () => {
    expect(clamp(5, 0, 1)).toBe(1)
    const projection = frustum(0.56, 1.5, 0.1, 60)
    expect(projection).toHaveLength(16)
    expect(projection[0]).toBeCloseTo(1 / Math.tan(0.28) / 1.5)
    const identity = multiply(projection, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
    expect(identity).toEqual(projection)
    const orient = orientation(0.2, 0.1, 0.3)
    expect(orient).toHaveLength(9)
    const rotated = applyMat3(orient, [1, 0, 0])
    expect(rotated[0]).toBeCloseTo(orient[0])
    expect(rotated[1]).toBeCloseTo(orient[1])
  })
})
