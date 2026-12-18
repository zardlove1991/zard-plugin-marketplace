import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import AnimatedIcon from '../src/components/AnimatedIcon.vue'
import {
  loadAnimatedIcon,
  loadAnimatedIconCatalog
} from '../src/registry'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach(wrapper => wrapper.unmount())
  document.body.innerHTML = ''
})

type IconProps = InstanceType<typeof AnimatedIcon>['$props']

async function mountIcon(props: IconProps) {
  const wrapper = mount(AnimatedIcon, { attachTo: document.body, props })
  mounted.push(wrapper)
  await flushPromises()
  return wrapper
}

describe('AnimatedIcon 注册表', () => {
  it('收录全部图标，名字唯一且为 kebab-case', async () => {
    const catalog = await loadAnimatedIconCatalog()
    // 数量不写死：上游 300 个之外，icons:forge 还会继续往 icons-data 里装新图标
    expect(catalog.icons.length).toBeGreaterThanOrEqual(300)
    const names = catalog.icons.map(icon => icon.name)
    expect(new Set(names).size).toBe(names.length)
    for (const name of names) expect(name).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  })

  it('每个图标都有分类与合法的默认交互', async () => {
    const catalog = await loadAnimatedIconCatalog()
    for (const meta of catalog.icons) {
      expect(meta.category.length).toBeGreaterThan(0)
      expect(['loop', 'click-toggle', 'click-replay', 'hover', 'hover-loop', 'hover-replay']).toContain(
        meta.interaction
      )
    }
    expect(catalog.categories).toContain('Loading')
  })

  it('按名字取图标时，元信息与动画数据一起到手', async () => {
    const icon = await loadAnimatedIcon('heart')
    expect(icon.interaction).toBe('click-toggle')
    expect(icon.category).toBe('Action')
    expect(icon.animation.layers.length).toBeGreaterThan(0)
    expect(icon.animation.fr).toBeGreaterThan(0)
  })

  it('未知图标抛错', async () => {
    await expect(loadAnimatedIcon('not-an-icon')).rejects.toThrow(/未知图标/)
  })
})

describe('AnimatedIcon 组件', () => {
  it('渲染出容器并带上尺寸与装饰性无障碍标记', async () => {
    const wrapper = await mountIcon({ name: 'heart', size: 32 })
    const root = wrapper.find('.mi-icon')
    expect(root.exists()).toBe(true)
    expect(root.attributes('data-motion-icon')).toBe('')
    expect(root.attributes('aria-hidden')).toBe('true')
    expect(root.attributes('style')).toContain('32px')
  })

  it('给了 aria-label 时不再隐藏自己，并标记 role=img', async () => {
    const wrapper = await mountIcon({ name: 'heart', ariaLabel: '点赞' })
    const root = wrapper.find('.mi-icon')
    expect(root.attributes('aria-hidden')).toBeUndefined()
    expect(root.attributes('role')).toBe('img')
    expect(root.attributes('aria-label')).toBe('点赞')
  })

  it('加载后由播放器插入 SVG', async () => {
    const wrapper = await mountIcon({ name: 'heart' })
    await flushPromises()
    expect(wrapper.find('.mi-icon svg').exists()).toBe(true)
  })

  it('未知图标标记为失败且不抛错', async () => {
    const wrapper = await mountIcon({ name: 'not-an-icon' })
    await flushPromises()
    expect(wrapper.find('.mi-icon').classes()).toContain('is-failed')
  })

  it('描边色与填充色写进 CSS 变量', async () => {
    const wrapper = await mountIcon({ name: 'heart', strokeColor: '#ff0000', fillColor: '#00ff00' })
    const style = wrapper.find('.mi-icon').attributes('style') ?? ''
    expect(style).toContain('--mi-stroke: #ff0000')
    expect(style).toContain('--mi-fill: #00ff00')
  })
})
