#!/usr/bin/env node
/**
 * 生成「配方预览」页的数据：.vitepress/data/forge-preview.json。
 *
 * 用 forge 的解析与配方代码把 7 个代表 SVG × 5 个配方现场生成成 Lottie，
 * 供 docs/icons/forge.md 在浏览器里用现有播放器真正播放。
 * 示例数据只服务文档站预览，不写进 @motion-effects/icons-data。
 *
 * 用法：node scripts/build-forge-preview.mjs（dev / build 之前会自动跑）
 */
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { parseSvg } from '../../packages/icons/scripts/forge/parse-svg.mjs'
import { buildForgeAnimation } from '../../packages/icons/scripts/forge/build-lottie.mjs'
import { listRecipes } from '../../packages/icons/scripts/forge/recipes/index.mjs'

const DOCS_ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
export const OUTPUT = path.join(DOCS_ROOT, '.vitepress/data/forge-preview.json')

const SVG_ROOT = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"'
// 已收录为图标库的 logo：在线生成的默认示例也用它的源 SVG
const LOGO_SVG = fs.readFileSync(path.join(DOCS_ROOT, '.vitepress/data/forge-logo.svg'), 'utf8').trim()

/** 代表 SVG：覆盖填充 / 纯描边 / 多路径 / 多部件 / 圆角，以及需要幅度收敛的满幅图形 */
export const PREVIEW_EXAMPLES = [
  {
    id: 'logo',
    title: 'Logo',
    kind: '填充 · 渐变 · 多路径',
    svg: LOGO_SVG
  },
  {
    id: 'spark',
    title: '星形',
    kind: '填充 · 单路径',
    svg: `<svg ${SVG_ROOT}><path d="M12 2 L14.6 9.4 L22 12 L14.6 14.6 L12 22 L9.4 14.6 L2 12 L9.4 9.4 Z" fill="currentColor"/></svg>`
  },
  {
    id: 'cards',
    title: '双卡片',
    kind: '填充 · 多路径',
    svg: `<svg ${SVG_ROOT}><path d="M3 4h7v16H3z" fill="currentColor"/><path d="M14 8h7v12h-7z" fill="currentColor"/></svg>`
  },
  {
    id: 'line-check',
    title: '对勾',
    kind: '描边 · 单路径',
    svg: `<svg ${SVG_ROOT}><path d="M5 12.5 L9.5 17 L19 6.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  {
    id: 'rounded-square',
    title: '圆角方框',
    kind: '描边 · 圆角矩形',
    svg: `<svg ${SVG_ROOT}><rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="2"/></svg>`
  },
  {
    id: 'lock',
    title: '挂锁',
    kind: '描边 · 多部件',
    svg: `<svg ${SVG_ROOT} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`
  },
  {
    id: 'trash-2',
    title: '垃圾桶',
    kind: '描边 · 多路径',
    svg: `<svg ${SVG_ROOT} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>`
  }
]

/** 每个配方的中文说明（补在配方模块自带的参数之外） */
const RECIPE_INFO = {
  draw: {
    summary: '描边从起点画到终点，结束时完整可见。',
    notes: [
      '第 0 帧保持完整描边，下一帧隐藏后开始绘制',
      '多子路径同时按比例绘制，不按总长度依次画',
      '仅纯描边 SVG 可用，填充图标请改用 pop 等配方'
    ]
  },
  pop: {
    summary: '从小且透明放大弹入，略过冲后回正。',
    notes: [
      '第 0 帧保持完整图标，下一帧隐藏后开始弹入',
      '各图层从自己的中心弹入，按文档顺序逐层延迟 1 帧',
      '填充与描边图标都可用'
    ]
  },
  bounce: {
    summary: '整个图标向上轻跳两下，缓停回位。',
    notes: [
      '整个图标共用外接框中心做锚点，所有图层一起运动，默认不交错',
      '向上幅度按画布留白自动收敛（不足请求的 1/4 会提示留边）',
      '填充与描边图标都可用'
    ]
  },
  pulse: {
    summary: '整个图标以中心为轴呼吸放大一次再回正。',
    notes: [
      '整个图标共用外接框中心做锚点，所有图层一起运动，默认不交错',
      '放大倍数按画布留白自动收敛',
      '填充与描边图标都可用'
    ]
  },
  swing: {
    summary: '整个图标以中心为轴左右摇摆，幅度逐渐衰减回正。',
    notes: [
      '整个图标共用外接框中心做锚点，所有图层一起运动，默认不交错',
      '摆角按画布四角不越界自动收敛',
      '填充与描边图标都可用'
    ]
  }
}

export const PREVIEW_LIMITATIONS = [
  '一个图标只能套一个配方，不能逐层指定不同动画',
  '所有图层做同一种运动：bounce / pulse / swing 整体刚性运动；draw / pop 按图层依次入场',
  'draw 仅支持纯描边 SVG（所有路径 fill="none" 且有 stroke）',
  'draw 中同一路径的多子路径同时按比例绘制，不是沿总长度依次绘制',
  '超出画布的运动会按图形留白自动收敛幅度，留白不足时需给 SVG 留边或用 --inset 预留安全区',
  '这些示例数据只用于预览，不写入正式图标库 icons-data'
]

function exampleIsStrokeOnly(source) {
  return source.paths.every(item => item.style.stroke && !item.style.fill)
}

/** 生成整个预览页的数据对象（不依赖当前时间，可重复比对） */
export function buildForgePreview() {
  const recipes = listRecipes().map(recipe => ({
    id: recipe.id,
    title: recipe.title,
    defaultDuration: recipe.defaultDuration,
    defaultAmplitude: recipe.defaultAmplitude,
    requiresStroke: Boolean(recipe.requiresStroke),
    enters: Boolean(recipe.enters),
    rigid: Boolean(recipe.rigid),
    defaultStagger: recipe.defaultStagger ?? 1,
    summary: RECIPE_INFO[recipe.id]?.summary ?? '',
    notes: RECIPE_INFO[recipe.id]?.notes ?? []
  }))

  const cells = {}
  for (const example of PREVIEW_EXAMPLES) {
    const source = parseSvg(example.svg)
    const strokeOnly = exampleIsStrokeOnly(source)
    cells[example.id] = {}
    for (const recipe of recipes) {
      if (recipe.requiresStroke && !strokeOnly) {
        cells[example.id][recipe.id] = { notApplicable: 'draw 仅支持纯描边 SVG（这个示例是填充图形）' }
        continue
      }
      const { animation, recipeMeta } = buildForgeAnimation(source, { recipe: recipe.id })
      cells[example.id][recipe.id] = {
        animation,
        durationFrames: recipeMeta.durationFrames,
        op: recipeMeta.op,
        amplitude: recipeMeta.amplitude,
        requestedAmplitude: recipeMeta.requestedAmplitude,
        clamped: Boolean(recipeMeta.clamped),
        stagger: recipeMeta.stagger,
        pivot: recipeMeta.pivot
      }
    }
  }

  return {
    recipes,
    examples: PREVIEW_EXAMPLES.map(({ id, title, kind, svg }) => ({ id, title, kind, svg })),
    cells,
    limitations: PREVIEW_LIMITATIONS
  }
}

export function serializeForgePreview(preview) {
  return `${JSON.stringify(preview)}\n`
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const preview = buildForgePreview()
  fs.writeFileSync(OUTPUT, serializeForgePreview(preview))
  const cells = Object.values(preview.cells).flatMap(row => Object.values(row))
  const usable = cells.filter(cell => cell.animation).length
  const size = fs.statSync(OUTPUT).size
  console.log(`[forge-preview] ${preview.examples.length} 个示例 × ${preview.recipes.length} 个配方 → .vitepress/data/forge-preview.json（${usable} 组动画，${(size / 1024).toFixed(1)} KB）`)
}