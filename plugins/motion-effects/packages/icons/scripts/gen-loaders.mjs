#!/usr/bin/env node
/**
 * 从 @motion-effects/icons-data 生成 src/loaders.ts。
 * 数据包是唯一真源；loaders.ts 是生成物，不要手改。
 * 用法：node scripts/gen-loaders.mjs [--check]
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CHECK = process.argv.includes('--check')

let dataRoot
try {
  dataRoot = dirname(require.resolve('@motion-effects/icons-data/package.json'))
}
catch {
  console.error('[gen-loaders] 找不到 @motion-effects/icons-data，请先 pnpm install')
  process.exit(1)
}

const catalog = JSON.parse(readFileSync(resolve(dataRoot, 'catalog.json'), 'utf8'))
const names = catalog.icons.map(icon => icon.name).sort()
const dataNames = readdirSync(resolve(dataRoot, 'data'))
  .filter(file => file.endsWith('.json'))
  .map(file => file.slice(0, -'.json'.length))
  .sort()

const missing = names.filter(name => !dataNames.includes(name))
const extra = dataNames.filter(name => !names.includes(name))
if (missing.length || extra.length) {
  console.error('[gen-loaders] catalog.json 与 data/ 不一致')
  if (missing.length) console.error(`  缺少数据文件: ${missing.join(', ')}`)
  if (extra.length) console.error(`  未被 catalog 收录: ${extra.join(', ')}`)
  process.exit(1)
}

const output = [
  '/**',
  ' * 图标加载器：每个图标一个动态 import，一个图标一个 chunk。',
  ' * 本文件由 scripts/gen-loaders.mjs 生成，数据来自 @motion-effects/icons-data，请勿手改。',
  ' */',
  'import type { AnimatedIconData } from \'./registry\'',
  '',
  'type IconModule = { default: AnimatedIconData }',
  '',
  'const ICON_LOADERS: Record<string, () => Promise<unknown>> = {',
  ...names.map(name => `  '${name}': () => import('@motion-effects/icons-data/data/${name}.json'),`),
  '}',
  '',
  '/** 按名字取图标模块；图标不存在时抛错 */',
  'export async function loadIconModule(name: string): Promise<AnimatedIconData> {',
  '  const loader = ICON_LOADERS[name]',
  '  if (!loader) throw new Error(`[motion-effects] 未知图标: ${name}`)',
  '  const mod = (await loader()) as IconModule',
  '  return mod.default',
  '}',
  '',
].join('\n')

const target = resolve(PKG_ROOT, 'src/loaders.ts')
if (CHECK) {
  const current = existsSync(target) ? readFileSync(target, 'utf8') : ''
  if (current !== output) {
    console.error('[gen-loaders] src/loaders.ts 已过期，请运行 pnpm icons:gen 后提交')
    process.exit(1)
  }
  console.log(`[gen-loaders] 检查通过：${names.length} 个图标`)
}
else {
  writeFileSync(target, output)
  console.log(`[gen-loaders] 已写入 ${target}：${names.length} 个图标`)
}
