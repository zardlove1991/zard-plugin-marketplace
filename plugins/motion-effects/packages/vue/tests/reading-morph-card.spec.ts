import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ReadingMorphCard from '../src/components/ReadingMorphCard.vue'
import {
  clamp01,
  lerp,
  seg,
  lead,
  inkCut,
  ringOffset,
  springStep
} from '../src/composables/useReadingMorphCard'

function mountCard(props: Record<string, unknown> = {}) {
  return mount(ReadingMorphCard, { attachTo: document.body, props })
}

describe('ReadingMorphCard 纯逻辑', () => {
  it('clamp01 / lerp / seg 的边界', () => {
    expect(clamp01(-1)).toBe(0)
    expect(clamp01(2)).toBe(1)
    expect(clamp01(0.4)).toBe(0.4)
    expect(lerp(10, 20, 0.5)).toBe(15)
    expect(seg(0, 0, 1)).toBe(0)
    expect(seg(1, 0, 1)).toBe(1)
    expect(seg(0.5, 0, 1)).toBe(0.5)
  })

  it('lead 提前到达终点', () => {
    expect(lead(0, 2)).toBe(0)
    expect(lead(1, 2)).toBe(1)
    expect(lead(0.5, 2)).toBeGreaterThan(0.5)
  })

  it('inkCut 按画框边缘切分明暗墨迹', () => {
    // box y=8 h=20，画框底边 fb=18 → 上半 10px 在画框内、下半 10px 在卡面
    expect(inkCut(8, 20, 18)).toEqual([10, 10])
    expect(inkCut(0, 20, 30)).toEqual([0, 20]) // 全在画框内
    expect(inkCut(40, 20, 18)).toEqual([20, 0]) // 全在卡面
  })

  it('ringOffset 取环形上的最近偏移', () => {
    expect(ringOffset(0, 0, 5)).toBe(0)
    expect(ringOffset(4, 0, 5)).toBe(-1)
    expect(ringOffset(1, 4.8, 5)).toBeCloseTo(1.2, 6)
  })

  it('springStep 单调趋近目标且不过冲', () => {
    let x = 0
    let v = 0
    for (let i = 0; i < 200; i++) {
      const [nx, nv] = springStep(x, v, 1, 6, 1 / 60)
      expect(nx).toBeLessThanOrEqual(1)
      x = nx
      v = nv
    }
    expect(x).toBeGreaterThan(0.99)
  })
})

describe('ReadingMorphCard 组件', () => {
  it('渲染卡片、双 ghost 布局与默认文案', () => {
    const wrapper = mountCard()
    expect(wrapper.find('.rmc-card').exists()).toBe(true)
    expect(wrapper.findAll('.rmc-ghost')).toHaveLength(2)
    expect(wrapper.find('.rmc-card').attributes('aria-label')).toContain('Cinderwake')
    expect(wrapper.find('.rmc-ghost-a .rmc-t').text()).toBe('Cinderwake')
    wrapper.unmount()
  })

  it('受控 open=true 时卡片处于打开态', async () => {
    const wrapper = mountCard({ open: true })
    expect(wrapper.find('.rmc-card').attributes('data-open')).toBe('true')
    wrapper.unmount()
  })

  it('场景图默认使用 Unsplash 且数量正确', () => {
    const wrapper = mountCard()
    const imgs = wrapper.findAll('.rmc-slide')
    expect(imgs.length).toBeGreaterThan(0)
    expect(imgs[0].attributes('src')).toContain('images.unsplash.com')
    wrapper.unmount()
  })

  it('点击 Resume 按钮抛出 resume 事件', async () => {
    const wrapper = mountCard()
    await wrapper.find('.rmc-btn').trigger('click')
    expect(wrapper.emitted('resume')).toBeTruthy()
    wrapper.unmount()
  })

  it('自定义 props 覆盖默认文案', () => {
    const wrapper = mountCard({
      title: '测试书名',
      author: 'by 测试作者',
      resumeLabel: '继续阅读',
      stats: [{ value: '50%', label: '进度' }],
      scenes: [{ src: 'https://images.unsplash.com/photo-test', alt: '测试场景' }]
    })
    expect(wrapper.find('.rmc-ghost-a .rmc-t').text()).toBe('测试书名')
    expect(wrapper.find('.rmc-gbtn').text()).toContain('继续阅读')
    expect(wrapper.findAll('.rmc-slide')).toHaveLength(1)
    wrapper.unmount()
  })
})
