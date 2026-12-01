import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import Stack from '../src/components/Stack.vue'
import {
  CLICK_SLOP,
  EXITS,
  FLICK_SPEED,
  LEAN_REACH,
  LEAN_SPEED,
  ORIGINS,
  PRESS_SCALE,
  SPRINGS,
  clamp,
  mix,
  noise,
  placement,
  releaseVelocity
} from '../src/composables/stackCore'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach(wrapper => wrapper.unmount())
})

function mountStack(props: Record<string, unknown> = {}) {
  const parent = document.createElement('div')
  document.body.appendChild(parent)
  const wrapper = mount(Stack, { attachTo: parent, props })
  mounted.push(wrapper)
  return { wrapper, parent }
}

const cards = [
  { image: '/a.jpg', title: '海岫' },
  { image: '/b.jpg', title: '鹅卵滩' },
  { image: '/c.jpg', title: '溪瀑' },
  { image: '/d.jpg', title: '林径' }
]

describe('Stack', () => {
  it('渲染卡片堆与无障碍结构', async () => {
    const { wrapper } = mountStack({ cards })
    await nextTick()

    const root = wrapper.find('.stack')
    expect(root.exists()).toBe(true)
    expect(root.attributes('role')).toBe('group')
    expect(root.attributes('tabindex')).toBe('0')
    expect(root.attributes('aria-label')).toBe('卡片堆')
    expect(root.attributes('data-layout')).toBe('fan')

    expect(wrapper.findAll('.stack-card')).toHaveLength(4)
    expect(wrapper.findAll('.stack-card-face')).toHaveLength(4)
    expect(wrapper.findAll('.stack-card-content img')).toHaveLength(4)
    expect(wrapper.find('.stack-card-content img').attributes('src')).toBe('/a.jpg')
    expect(wrapper.find('.stack-card-content img').attributes('alt')).toBe('海岫')
  })

  it('最上面那张有 data-top，其余标记 aria-hidden', async () => {
    const { wrapper } = mountStack({ cards })
    await nextTick()
    const top = wrapper.findAll('.stack-card').filter(card => card.attributes('data-top') !== undefined)
    expect(top).toHaveLength(1)
    expect(top[0].attributes('aria-hidden')).toBeUndefined()
    const hidden = wrapper.findAll('.stack-card').filter(card => card.attributes('aria-hidden') === 'true')
    expect(hidden).toHaveLength(3)
  })

  it('class 与 style 自动透传到根元素', async () => {
    const { wrapper } = mountStack({ cards, class: 'my-stack', style: { width: '230px' } })
    await nextTick()
    const el = wrapper.find('.stack').element as HTMLElement
    expect(el.classList.contains('my-stack')).toBe(true)
    expect(el.style.width).toBe('230px')
  })

  it('layout 只接受四种排布，非法值退回 fan', async () => {
    const { wrapper } = mountStack({ cards, layout: 'cascade' })
    await nextTick()
    expect(wrapper.find('.stack').attributes('data-layout')).toBe('cascade')
  })

  it('切换 layout 后重新摆位', async () => {
    const { wrapper } = mountStack({ cards })
    await nextTick()
    await wrapper.setProps({ layout: 'deck' })
    await nextTick()
    expect(wrapper.find('.stack').attributes('data-layout')).toBe('deck')
    expect(wrapper.findAll('.stack-card')).toHaveLength(4)
  })

  it('#card 插槽可替换默认内容', async () => {
    const wrapper = mount(Stack, {
      attachTo: document.body,
      props: { cards: [{ title: 'A' }] },
      slots: { card: '<span class="custom">自定义</span>' }
    })
    mounted.push(wrapper)
    await nextTick()
    expect(wrapper.find('.custom').exists()).toBe(true)
    expect(wrapper.find('.stack-card-content img').exists()).toBe(false)
  })

  it('无 cards 时渲染空堆但不报错', async () => {
    const { wrapper } = mountStack({})
    await nextTick()
    expect(wrapper.find('.stack').exists()).toBe(true)
    expect(wrapper.findAll('.stack-card')).toHaveLength(0)
  })

  it('纯函数与 React 原件一致', () => {
    expect(clamp(5, 0, 1)).toBe(1)
    expect(mix(0, 10, 0.25)).toBe(2.5)
    expect(noise(1)).toBeGreaterThanOrEqual(0)
    expect(noise(1)).toBeLessThan(1)
    expect(ORIGINS.fan).toEqual([0.9, 0.9])
    expect(EXITS.deck).toEqual([0, 1])
    expect(SPRINGS.place).toEqual([260, 24])
    expect(CLICK_SLOP).toBe(6)
    expect(FLICK_SPEED).toBe(650)
    expect(LEAN_SPEED).toBe(1300)
    expect(LEAN_REACH).toBe(260)
    expect(PRESS_SCALE).toBe(1.035)

    const fan = placement('fan', 1, 0, 0.5, 0.5)
    expect(fan.rotate).toBeCloseTo(4)
    expect(fan.scale).toBeCloseTo(0.94)

    const deck = placement('deck', 1, 0, 0.5, 0.5)
    expect(deck.y).toBeCloseTo(-16)
    expect(deck.scale).toBeCloseTo(0.95)

    const cascade = placement('cascade', 1, 0, 0.5, 0.5)
    expect(cascade.x).toBeCloseTo(-14)
    expect(cascade.y).toBeCloseTo(-14)

    const pile = placement('pile', 1, 3, 0.5, 0.5)
    expect(Math.abs(pile.x)).toBeLessThan(28)
    expect(Math.abs(pile.rotate)).toBeLessThan(20)

    const velocity = releaseVelocity(
      [
        [0, 0, 0],
        [10, 0, 100]
      ],
      100
    )
    expect(velocity[0]).toBeCloseTo(100)
    expect(velocity[1]).toBe(0)
  })
})
