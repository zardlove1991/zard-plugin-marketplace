import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import AnimatedIcon from '../src/components/AnimatedIcon.vue'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach(wrapper => wrapper.unmount())
  document.body.innerHTML = ''
})

async function mountIcon(props: Record<string, unknown>) {
  const wrapper = mount(AnimatedIcon, { attachTo: document.body, props: props as never })
  mounted.push(wrapper)
  await flushPromises()
  // 播放器是异步建起来的：等 SVG 真的挂上去
  for (let i = 0; i < 100 && !wrapper.find('.mi-icon svg').exists(); i++) {
    await new Promise(resolve => setTimeout(resolve, 20))
  }
  return wrapper
}

/** 等若干帧，让播放器的 rAF 真的走起来 */
async function advance(ms: number) {
  await new Promise(resolve => setTimeout(resolve, ms))
  await flushPromises()
}

describe('AnimatedIcon 交互', () => {
  it('click-toggle 的图标点一下会切到末态，并抛出 toggle 事件', async () => {
    const wrapper = await mountIcon({ name: 'heart' })
    const svg = () => wrapper.find('.mi-icon svg').element.innerHTML
    const before = svg()
    await wrapper.find('.mi-icon').trigger('click')
    await advance(150)
    expect(svg()).not.toBe(before)
    expect(wrapper.emitted('toggle')).toBeTruthy()
    expect(wrapper.emitted('toggle')![0]).toEqual([true])
  })

  it('click-replay 的图标点一下会从头再播', async () => {
    const wrapper = await mountIcon({ name: 'check' })
    const svg = () => wrapper.find('.mi-icon svg').element.innerHTML
    const before = svg()
    await wrapper.find('.mi-icon').trigger('click')
    await advance(150)
    expect(svg()).not.toBe(before)
  })

  it('active 受控时点击不自己切状态', async () => {
    const wrapper = await mountIcon({ name: 'heart', active: false })
    const svg = () => wrapper.find('.mi-icon svg').element.innerHTML
    const before = svg()
    await wrapper.find('.mi-icon').trigger('click')
    await advance(150)
    expect(svg()).toBe(before)
  })

  it('loop 的图标默认自己循环播', async () => {
    const wrapper = await mountIcon({ name: 'loading' })
    const svg = () => wrapper.find('.mi-icon svg').element.innerHTML
    const before = svg()
    await advance(150)
    expect(svg()).not.toBe(before)
  })

  it('interaction 传空字符串等于用图标自带的那种', async () => {
    const wrapper = await mountIcon({ name: 'heart', interaction: '' })
    const svg = () => wrapper.find('.mi-icon svg').element.innerHTML
    const before = svg()
    await wrapper.find('.mi-icon').trigger('click')
    await advance(150)
    expect(svg()).not.toBe(before)
  })
})
