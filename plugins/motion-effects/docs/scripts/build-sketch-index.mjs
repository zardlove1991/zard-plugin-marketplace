#!/usr/bin/env node
/**
 * 构建前生成「画图搜索」的索引：public/sketch-index.bin。
 *
 * 做法：用 @motion-effects/icons 里的 Lottie 播放器把每个图标的首帧、末帧渲染成 SVG，
 * 再用 sketch-svg-match（antfu，MIT）把 SVG 提成形状特征向量，序列化成 SKM1 二进制。
 * 图标页下载这个文件后，拿用户画的几笔去比形状，不用在浏览器里现算。
 *
 * - 首末两帧长得不一样的图标（开关、选中态）两帧各建一条，末帧的 id 带 `#end`；
 * - 空白的帧不建（比如 checkmark 首帧还没画出勾）；首末两帧都空白的退而用中间帧；
 * - 播放器在 Node 里跑，不需要浏览器，300 个图标几百毫秒。
 *
 * 用法：node scripts/build-sketch-index.mjs（dev / build 之前会自动跑）
 */
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { createIndex, serializeIndex } from 'sketch-svg-match'
import { entryId } from '../.vitepress/theme/utils/sketchSearch.mjs'
import { hasVisibleGeometry, renderIconFrames } from './svg-frames.mjs'

const require = createRequire(import.meta.url)
const DOCS_ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const OUTPUT = path.join(DOCS_ROOT, 'public', 'sketch-index.bin')

/* ---------- 数据源 ---------- */

function dataRoot() {
  try {
    return path.dirname(require.resolve('@motion-effects/icons-data/package.json'))
  } catch {
    throw new Error('找不到 @motion-effects/icons-data，请先 pnpm install')
  }
}

export function readCatalog() {
  return JSON.parse(fs.readFileSync(path.join(dataRoot(), 'catalog.json'), 'utf8'))
}

/** @param {string} name 图标名 */
export function readIconData(name) {
  return JSON.parse(fs.readFileSync(path.join(dataRoot(), 'data', `${name}.json`), 'utf8'))
}

/* ---------- 几帧 → 索引条目 ---------- */

/**
 * 一个图标的几帧 → 索引条目。frames 按优先级排：第一张看得见的画面用图标名当 id，
 * 之后每张和前面不一样的画面再建一条（id 带 `#end`）。空白的帧直接跳过。
 *
 * @param {string} name
 * @param {string[]} frames
 * @returns {{ id: string, svg: string }[]} 索引条目
 */
export function collectSketchEntries(name, frames) {
  const svgs = []
  for (const svg of frames) {
    if (!hasVisibleGeometry(svg) || svgs.includes(svg)) continue
    svgs.push(svg)
  }
  return svgs.map((svg, i) => ({ id: i === 0 ? name : entryId(name, 'end'), svg }))
}

/* ---------- 整个索引 ---------- */

/**
 * 给目录里的每个图标建索引。不写文件。
 *
 * @returns 索引条目、序列化后的字节和统计信息。
 *   `entries` 是索引条目；`buffer` 是写进文件的字节；
 *   `midFrame` 是首末两帧都空白、改用中间帧的图标名
 */
export function buildSketchIndex() {
  const started = performance.now()
  const { icons } = readCatalog()
  const entries = []
  const midFrame = []

  for (const { name } of icons) {
    const frames = renderIconFrames(readIconData(name).animation)
    const bothBlank = !hasVisibleGeometry(frames.start) && !hasVisibleGeometry(frames.end)
    const own = collectSketchEntries(name, bothBlank ? [frames.mid] : [frames.start, frames.end])
    if (!own.length) throw new Error(`${name} 的首帧、末帧、中间帧都是空白的，没法建索引`)
    if (bothBlank) midFrame.push(name)
    entries.push(...own)
  }

  return {
    entries,
    buffer: serializeIndex(createIndex(entries)),
    icons: icons.length,
    midFrame,
    ms: performance.now() - started
  }
}

function main() {
  const { entries, buffer, icons, midFrame, ms } = buildSketchIndex()
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true })
  // 先写临时文件再改名，dev server 不会读到写了一半的索引
  const temp = `${OUTPUT}.${process.pid}.tmp`
  fs.writeFileSync(temp, new Uint8Array(buffer))
  fs.renameSync(temp, OUTPUT)

  const size = (buffer.byteLength / 1024).toFixed(1)
  console.log(`[sketch-index] ${icons} 个图标 → ${entries.length} 条，${size} KB → public/sketch-index.bin（${Math.round(ms)} ms）`)
  if (midFrame.length) console.log(`[sketch-index] 首末两帧都是空白、改用中间帧：${midFrame.join(' ')}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (error) {
    console.error(`\n[sketch-index] ✗ ${error.message}\n`)
    process.exit(1)
  }
}
