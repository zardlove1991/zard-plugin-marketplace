import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import CircularGallery from '../src/components/CircularGallery.vue'
import {
  clamp,
  deriveFontFamilyFromUrl,
  fontScale,
  mix,
  wrap
} from '../src/composables/circularGalleryCore'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach(wrapper => wrapper.unmount())
})

function mountGallery(props: Record<string, unknown> = {}) {
  const parent = document.createElement('div')
  document.body.appendChild(parent)
  const wrapper = mount(CircularGallery, { attachTo: parent, props })
  mounted.push(wrapper)
  return { wrapper, parent }
}

const items = [
  { image: '/a.png', text: 'A', description: '第一张' },
  { image: '/b.png', text: 'B' },
  { image: '/c.png', text: 'C', alt: 'C 图' },
  { image: '/d.png', alt: 'D 图' }
]

describe('CircularGallery', () => {
  it('渲染画布、标题层与无障碍列表', async () => {
    const { wrapper } = mountGallery({ items })
    await nextTick()

    const root = wrapper.find('.circular-gallery')
    expect(root.exists()).toBe(true)
    expect(root.attributes('role')).toBe('region')
    expect(root.attributes('aria-roledescription')).toBe('carousel')
    expect(root.attributes('aria-label')).toBe('图片画廊')

    expect(wrapper.find('canvas.circular-gallery-canvas').exists()).toBe(true)
    expect(wrapper.find('.circular-gallery-labels').exists()).toBe(true)
    expect(wrapper.find('.circular-gallery-caption').exists()).toBe(true)

    const list = wrapper.find('ul.circular-gallery-hidden')
    expect(list.exists()).toBe(true)
    expect(list.findAll('li')).toHaveLength(4)
    expect(list.findAll('button')[0].attributes('aria-label')).toBe('A, 1 / 4')
    expect(list.findAll('button')[2].attributes('aria-label')).toBe('C, 3 / 4')
    expect(list.findAll('button')[3].attributes('aria-label')).toBe('D 图, 4 / 4')
  })

  it('jsdom 无 WebGL2 时标记 error 且不白屏', async () => {
    const { wrapper } = mountGallery({ items })
    await nextTick()
    expect(wrapper.find('.circular-gallery').attributes('data-status')).toBe('error')
  })

  it('class 与 style 自动透传到根元素', async () => {
    const { wrapper } = mountGallery({ items, class: 'my-gallery', style: { height: '420px' } })
    await nextTick()
    const el = wrapper.find('.circular-gallery').element as HTMLElement
    expect(el.classList.contains('my-gallery')).toBe(true)
    expect(el.style.height).toBe('420px')
  })

  it('items 为空时回落到内置样例', async () => {
    const { wrapper } = mountGallery({ items: [] })
    await nextTick()
    expect(wrapper.findAll('ul.circular-gallery-hidden li').length).toBeGreaterThan(0)
  })

  it('关闭按钮默认不可聚焦，展开后才出现', async () => {
    const { wrapper } = mountGallery({ items })
    await nextTick()
    const close = wrapper.find('.circular-gallery-close')
    expect(close.exists()).toBe(true)
    expect(close.attributes('tabindex')).toBe('-1')
    expect(close.attributes('data-visible')).toBeUndefined()
  })

  it('纯函数与 React 原件一致', () => {
    expect(clamp(5, 0, 1)).toBe(1)
    expect(mix(0, 10, 0.25)).toBe(2.5)
    expect(wrap(-1, 4)).toBe(3)
    expect(fontScale('bold 60px Figtree')).toBe(2)
    expect(deriveFontFamilyFromUrl('https://x/fonts/My-Font.woff2?v=1')).toBe('My-Font')
  })
})
