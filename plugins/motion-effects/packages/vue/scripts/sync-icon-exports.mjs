#!/usr/bin/env node
/**
 * 生成统一图标层的再导出文件（src/icons/lucide.ts、src/icons/hugeicons.ts）。
 *
 * 图标包只在这两个文件里被引用；组件一律从图标层取。
 * 这个脚本扫描组件里的图标导入，校验这些图标在图标包里确实存在，
 * 再把再导出列表写回去——避免手写清单漏导出（漏一个就是构建期 TS2305）。
 *
 * 用法：node scripts/sync-icon-exports.mjs [--check]
 *   --check 只校验不写文件（CI 用）
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = path.join(pkgRoot, 'src')
const checkOnly = process.argv.includes('--check')

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else if (/\.(ts|vue)$/.test(entry.name)) out.push(full)
  }
  return out
}

/** 收集组件里从图标层导入的图标名 */
function collect(layer) {
  const names = new Set()
  const pattern = new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*['"][^'"]*icons/${layer}['"]`, 'g')
  for (const file of walk(srcDir)) {
    if (file.includes(path.join('icons', layer))) continue
    const source = fs.readFileSync(file, 'utf8')
    for (const match of source.matchAll(pattern)) {
      for (const raw of match[1].split(',')) {
        const name = raw.trim()
        if (name) names.add(name)
      }
    }
  }
  return names
}

const lucideNames = collect('lucide')
const hugeiconsNames = collect('hugeicons')

/* ---------- 校验图标包里真的有这些导出 ---------- */

async function packageExports(specifier) {
  const mod = await import(specifier)
  return new Set(Object.keys(mod))
}

const lucideAvailable = await packageExports('@lucide/vue')
const hugeiconsAvailable = await packageExports('@hugeicons/vue')
const hugeiconsFreeAvailable = await packageExports('@hugeicons/core-free-icons')

const missing = []
for (const name of lucideNames) if (!lucideAvailable.has(name)) missing.push(`@lucide/vue: ${name}`)
for (const name of hugeiconsNames) {
  if (name === 'HugeiconsIcon') continue
  if (!hugeiconsAvailable.has(name) && !hugeiconsFreeAvailable.has(name)) {
    missing.push(`@hugeicons/*: ${name}`)
  }
}
if (missing.length) {
  console.error('[icon-exports] ✗ 图标包里不存在：\n  ' + missing.join('\n  '))
  process.exit(1)
}

/* ---------- 写文件 ---------- */

function render(layer, names, source, header) {
  const sorted = [...names].sort()
  const body = sorted.map(name => `  ${name}`).join(',\n')
  return `${header}\nexport {\n${body}\n} from '${source}'\n`
}

const lucideFile = path.join(srcDir, 'icons', 'lucide.ts')
const hugeiconsFile = path.join(srcDir, 'icons', 'hugeicons.ts')

const lucideHeader = `/**
 * 静态线性图标（Lucide）
 *
 * 这是整个包里唯一从 @lucide/vue 取图标的地方——组件不再直接依赖具体图标包，
 * 想换图标库时只改这一处。项目自有图标走 \`../icons\` 的静态图标注册表。
 *
 * 本文件由 scripts/sync-icon-exports.mjs 生成，不要手改。
 */`

const hugeiconsHeader = `/**
 * 静态图标（Hugeicons）
 *
 * 同样是包里唯一从 @hugeicons 取图标的地方：
 * - \`HugeiconsIcon\` 是渲染器组件
 * - 其余是 core-free-icons 里的具体图形
 *
 * 本文件由 scripts/sync-icon-exports.mjs 生成，不要手改。
 */`

const nextLucide = render('lucide', lucideNames, '@lucide/vue', lucideHeader)
const nextHugeicons = render(
  'hugeicons',
  // HugeiconsIcon 是渲染器组件，来自 @hugeicons/vue；core-free-icons 里没有它，不能混进上面的导出块
  new Set([...hugeiconsNames].filter(name => name !== 'HugeiconsIcon')),
  '@hugeicons/core-free-icons',
  hugeiconsHeader
)
// HugeiconsIcon 来自 @hugeicons/vue，另外单独导出
const nextHugeiconsFile = `${nextHugeicons.replace(
  `} from '@hugeicons/core-free-icons'`,
  `} from '@hugeicons/core-free-icons'\n\nexport { HugeiconsIcon } from '@hugeicons/vue'`
)}`

for (const [file, content] of [
  [lucideFile, nextLucide],
  [hugeiconsFile, nextHugeiconsFile]
]) {
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
  if (current === content) continue
  if (checkOnly) {
    console.error(`[icon-exports] ✗ ${path.relative(pkgRoot, file)} 与组件实际用到的图标不一致`)
    process.exit(1)
  }
  fs.writeFileSync(file, content)
  console.log(`[icon-exports] ✓ 已更新 ${path.relative(pkgRoot, file)}（${lucideNames.size + hugeiconsNames.size} 个图标）`)
}

if (checkOnly) console.log('[icon-exports] ✓ 图标层与组件一致')
