import { describe, expect, it } from 'vitest'
import { checkManifest } from '../scripts/check-packed-deps.mjs'

describe('打包后的依赖检查', () => {
  it('拒绝 workspace: 协议', () => {
    const problems = checkManifest(
      {
        name: '@motion-effects/icons',
        devDependencies: { '@motion-effects/icons-data': 'workspace:^' }
      },
      '@motion-effects/icons'
    )
    expect(problems.some(problem => problem.includes('workspace:'))).toBe(true)
  })

  it('已改写的版本范围通过', () => {
    expect(
      checkManifest(
        {
          name: '@motion-effects/icons',
          devDependencies: { '@motion-effects/icons-data': '^0.1.0' }
        },
        '@motion-effects/icons'
      )
    ).toEqual([])
  })

  it('icons 包只允许 vue 一个 peer、不允许 dependencies', () => {
    expect(
      checkManifest(
        { name: '@motion-effects/icons', peerDependencies: { vue: '^3.5.0' } },
        '@motion-effects/icons'
      )
    ).toEqual([])
    expect(
      checkManifest(
        {
          name: '@motion-effects/icons',
          peerDependencies: { vue: '^3.5.0', three: '>=0.160.0' }
        },
        '@motion-effects/icons'
      ).length
    ).toBeGreaterThan(0)
    expect(
      checkManifest(
        {
          name: '@motion-effects/icons',
          peerDependencies: { vue: '^3.5.0' },
          dependencies: { something: '^1.0.0' }
        },
        '@motion-effects/icons'
      ).length
    ).toBeGreaterThan(0)
  })

  it('icons-data 包不允许任何依赖字段', () => {
    expect(checkManifest({ name: '@motion-effects/icons-data' }, '@motion-effects/icons-data')).toEqual([])
    for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
      expect(
        checkManifest(
          { name: '@motion-effects/icons-data', [field]: { something: '^1.0.0' } },
          '@motion-effects/icons-data'
        ).length
      ).toBeGreaterThan(0)
    }
  })

  it('非图标包的 devDependency 是被允许的', () => {
    expect(
      checkManifest(
        {
          name: '@motion-effects/icons',
          devDependencies: { '@motion-effects/icons-data': '^0.1.0' },
          peerDependencies: { vue: '^3.5.0' }
        },
        '@motion-effects/icons'
      )
    ).toEqual([])
  })
})
