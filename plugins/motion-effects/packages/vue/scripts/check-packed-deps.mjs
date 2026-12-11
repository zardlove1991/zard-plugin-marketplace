#!/usr/bin/env node
/**
 * 发布前最后一道闸：`pnpm pack` 会把 workspace:^ 改写成真实版本，
 * 这里校验改写后的 tarball manifest 没有残留 workspace:、且新包没有多余的运行时依赖。
 *
 * 用法：node scripts/check-packed-deps.mjs <tarball.tgz>
 * 作为模块导入时导出 checkManifest(manifest, packageName): string[]。
 */
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const DEP_FIELDS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']

/** 返回问题列表；空数组表示通过。 */
export function checkManifest(manifest, packageName) {
  const problems = []

  for (const field of DEP_FIELDS) {
    for (const [name, range] of Object.entries(manifest[field] ?? {})) {
      if (typeof range === 'string' && range.includes('workspace:')) {
        problems.push(`${field}.${name} 残留 workspace: 协议：${range}`)
      }
    }
  }

  if (packageName === '@motion-effects/icons') {
    const peers = Object.keys(manifest.peerDependencies ?? {})
    if (peers.some(name => name !== 'vue')) {
      problems.push(`@motion-effects/icons 只允许 vue 一个 peer，实际是：${peers.join(', ')}`)
    }
    const deps = Object.keys(manifest.dependencies ?? {})
    if (deps.length) problems.push(`@motion-effects/icons 不得有 dependencies：${deps.join(', ')}`)
  }

  if (packageName === '@motion-effects/icons-data') {
    for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
      const names = Object.keys(manifest[field] ?? {})
      if (names.length) problems.push(`@motion-effects/icons-data 不得有 ${field}：${names.join(', ')}`)
    }
  }

  return problems
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tarball = process.argv[2]
  if (!tarball) {
    console.error('用法：node scripts/check-packed-deps.mjs <tarball.tgz>')
    process.exit(1)
  }

  const manifestText = execFileSync('tar', ['-xOf', tarball, 'package/package.json'], { encoding: 'utf8' })
  const manifest = JSON.parse(manifestText)
  const problems = checkManifest(manifest, manifest.name)
  if (problems.length) {
    console.error(`[check-packed-deps] ✗ ${tarball}：\n  ${problems.join('\n  ')}`)
    process.exit(1)
  }
  console.log(`[check-packed-deps] ✓ ${tarball}`)
}
