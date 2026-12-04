import { createApp, defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import MotionEffectsPlugin, {
  HoldButton,
  MotionEffectsPlugin as NamedPlugin
} from '../src/index'
import { MOTION_EFFECTS_COMPONENTS, MotionEffectsResolver } from '../src/resolver'

describe('Vue Plugin 与 unplugin-vue-components Resolver', () => {
  it('app.use(MotionEffectsPlugin) 注册全部公开组件并支持 prefix', () => {
    expect(MotionEffectsPlugin).toBe(NamedPlugin)

    const app = createApp(defineComponent({ render: () => h('div') }))
    app.use(MotionEffectsPlugin)
    expect(app.component('HoldButton')).toBe(HoldButton)
    expect(app.component('AnimatedIcon')).toBeDefined()

    const prefixedApp = createApp(defineComponent({ render: () => h('div') }))
    prefixedApp.use(MotionEffectsPlugin, { prefix: 'Me' })
    expect(prefixedApp.component('MeHoldButton')).toBe(HoldButton)
    expect(prefixedApp.component('HoldButton')).toBeUndefined()
  })

  it('MotionEffectsResolver 按需解析组件与单组件 CSS', () => {
    const resolver = MotionEffectsResolver()
    expect(resolver.resolve('HoldButton')).toEqual({
      name: 'default',
      from: '@motion-effects/vue/components/HoldButton',
      sideEffects: '@motion-effects/vue/components/HoldButton.css'
    })
    expect(resolver.resolve('PeakChart')).toEqual({
      name: 'default',
      from: '@motion-effects/vue/components/PeakChart'
    })
    expect(resolver.resolve('UnknownComponent')).toBeUndefined()
  })

  it('MotionEffectsResolver 支持 prefix 与 importStyle 选项', () => {
    const withPrefix = MotionEffectsResolver({ prefix: 'Me', importStyle: 'all' })
    expect(withPrefix.resolve('HoldButton')).toBeUndefined()
    expect(withPrefix.resolve('MeHoldButton')).toEqual({
      name: 'default',
      from: '@motion-effects/vue/components/HoldButton',
      sideEffects: '@motion-effects/vue/style.css'
    })

    const noStyle = MotionEffectsResolver({ importStyle: false })
    expect(noStyle.resolve('HoldButton')).toEqual({
      name: 'default',
      from: '@motion-effects/vue/components/HoldButton'
    })
    expect(MOTION_EFFECTS_COMPONENTS.size).toBeGreaterThanOrEqual(35)
  })
})
