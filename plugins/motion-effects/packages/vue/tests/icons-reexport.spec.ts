import { describe, expect, it } from 'vitest'
import { MotionEffectsResolver } from '../src/resolver'

describe('图标入口再导出', () => {
  it('主入口、/icons 与新包导出的是同一个 AnimatedIcon', async () => {
    const root = await import('../src/index')
    const icons = await import('../src/icons/index')
    const pkg = await import('@motion-effects/icons')
    expect(root.AnimatedIcon).toBe(icons.AnimatedIcon)
    expect(root.AnimatedIcon).toBe(pkg.AnimatedIcon)
    expect(typeof root.loadAnimatedIcon).toBe('function')
    expect(root.loadAnimatedIcon).toBe(pkg.loadAnimatedIcon)
    expect(root.loadAnimatedIconCatalog).toBe(pkg.loadAnimatedIconCatalog)
    expect(icons.loadAnimatedIcon).toBe(pkg.loadAnimatedIcon)
    // 并行跑全量套件时，300 个 JSON 的转译会拖慢首次动态 import
  }, 60000)

  it('/lottie 再导出播放器内核', async () => {
    const vue = await import('../src/lottie/index')
    const pkg = await import('@motion-effects/icons/lottie')
    expect(Object.keys(vue).sort()).toEqual(Object.keys(pkg).sort())
  })

  it('resolver 仍把 AnimatedIcon 解析到 vue 的子路径并带样式', () => {
    expect(MotionEffectsResolver().resolve('AnimatedIcon')).toEqual({
      name: 'default',
      from: '@motion-effects/vue/components/AnimatedIcon',
      sideEffects: '@motion-effects/vue/components/AnimatedIcon.css'
    })
  })
})
