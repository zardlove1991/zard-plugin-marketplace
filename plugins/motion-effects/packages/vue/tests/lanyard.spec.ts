import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import Lanyard from '../src/components/Lanyard.vue'
import {
  cardLayout,
  configureSimulation,
  createSimulation,
  placeHanging,
  stepSimulation
} from '../src/composables/lanyardPhysics'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach(wrapper => wrapper.unmount())
})

function mountLanyard(props: Record<string, unknown> = {}) {
  const wrapper = mount(Lanyard, {
    attachTo: document.body,
    props
  })
  mounted.push(wrapper)
  return wrapper
}

describe('Lanyard', () => {
  it('无 WebGL 时渲染静态兜底卡面并标记 error', async () => {
    const wrapper = mountLanyard({ cardColor: '#336699', frontImage: '/front.png' })
    await nextTick()

    const root = wrapper.find('.lanyard')
    expect(root.exists()).toBe(true)
    expect(root.attributes('data-status')).toBe('error')
    expect(root.classes()).toContain('lanyard--portrait')
    expect(root.classes()).toContain('lanyard--center')

    const fallback = wrapper.find('.lanyard-fallback')
    expect(fallback.exists()).toBe(true)
    expect(fallback.attributes('role')).toBe('img')
    expect(fallback.attributes('aria-label')).toContain('证件卡')

    const card = wrapper.find('.lanyard-card')
    expect((card.element as HTMLElement).style.backgroundColor).toBe('rgb(51, 102, 153)')
    expect((card.element as HTMLElement).style.backgroundImage).toContain('/front.png')
    expect((card.element as HTMLElement).style.backgroundSize).toBe('cover')
  })

  it('class 与 style 自动透传到根元素', async () => {
    const wrapper = mountLanyard({ class: 'my-lanyard', style: { height: '420px' } })
    await nextTick()
    const el = wrapper.find('.lanyard').element as HTMLElement

    expect(el.classList.contains('my-lanyard')).toBe(true)
    expect(el.style.height).toBe('420px')
  })

  it('props 变化会更新兜底卡面', async () => {
    const wrapper = mountLanyard({ cardColor: '#ffffff', orientation: 'portrait', anchor: 'left' })
    await nextTick()

    await wrapper.setProps({ cardColor: '#123456', orientation: 'landscape', anchor: 'right', strapColor: '#ff0000' })
    await nextTick()

    const root = wrapper.find('.lanyard').element as HTMLElement
    expect(root.classList.contains('lanyard--landscape')).toBe(true)
    expect(root.classList.contains('lanyard--right')).toBe(true)
    expect(root.style.getPropertyValue('--ly-card')).toBe('#123456')
    expect((wrapper.find('.lanyard-card').element as HTMLElement).style.backgroundColor).toBe('rgb(18, 52, 86)')
    expect((wrapper.find('.lanyard-strap').element as HTMLElement).style.backgroundColor).toBe('rgb(255, 0, 0)')
  })

  it('contain 与 strap 图像写入兜底样式', async () => {
    const wrapper = mountLanyard({
      imageFit: 'contain',
      backImage: '/back.png',
      strapImage: '/band.png',
      strapWidth: 1.5
    })
    await nextTick()

    expect((wrapper.find('.lanyard-card').element as HTMLElement).style.backgroundSize).toBe('contain')
    const strap = wrapper.find('.lanyard-strap').element as HTMLElement
    expect(strap.style.backgroundImage).toContain('/band.png')
    expect(strap.style.width).toBe('15px')
  })

  it('卸载时不抛错', async () => {
    const wrapper = mountLanyard()
    await nextTick()
    expect(() => wrapper.unmount()).not.toThrow()
    mounted.length = 0
  })
})

describe('Lanyard 物理', () => {
  it('cardLayout 按朝向交换宽高并夹住圆角', () => {
    const portrait = cardLayout('portrait', 0.3)
    expect(portrait.width).toBe(1.6)
    expect(portrait.height).toBe(2.25)
    expect(portrait.radius).toBeGreaterThan(0)

    const landscape = cardLayout('landscape', 1)
    expect(landscape.width).toBe(2.25)
    expect(landscape.height).toBe(1.6)
  })

  it('模拟若干帧后状态仍是有限数', () => {
    const sim = createSimulation()
    const layout = cardLayout('portrait', 0.3)
    sim.anchor.set(0, 2, 0)
    configureSimulation(sim, layout, 1.2)
    placeHanging(sim, layout, false)
    const physics = {
      gravity: 40,
      hold: 160,
      stiffness: 800,
      spring: 8,
      bandDamping: 12,
      linearDrag: 1,
      angularDrag: 2,
      air: 0.15,
      broadside: 0.5,
      spinAir: 0.03,
      nodeDrag: 2,
      nodeAir: 0.2,
      twist: 30,
      twistDamping: 3,
      grip: 40,
      gripDamping: 6,
      breeze: 0.5
    }
    for (let i = 0; i < 120; i++) stepSimulation(sim, 1 / 60, physics, i / 60)

    const body = sim.body
    expect(Number.isFinite(body.position.x + body.position.y + body.position.z + body.quaternion.w)).toBe(true)
    expect(Number.isFinite(sim.nodes[4].y)).toBe(true)
    expect(sim.lengths.every(value => Number.isFinite(value))).toBe(true)
  })
})
