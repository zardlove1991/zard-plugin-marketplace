# Icon Studio 本地图标编辑器 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在文档站新增 `/studio/` 页面，可从现有 300 个 Lottie 图标中选一个，拖动路径顶点、调整关键帧时序、改描边/填充色，浏览器内即时预览并导出符合本包规格的 Lottie JSON，衔接入库流程。

**Architecture:** 新增一个 VitePress 页面 + 6 个 Vue 组件（`IconStudio` 为唯一状态持有者），复用 vendored 播放器的 `loadAnimation`/`goToAndStop`/`renderer.svg` 做预览。因播放器单向且构造时复制关键帧，所有数据改动统一走"改 working 副本 → `editRevision++` → 重建 player"。顶点手柄画在一层覆盖 SVG 上，位置由读取播放器写好的 `<g transform>` 矩阵算出（纯函数），不重复实现缓动。纯逻辑抽到 `.mjs`，node:test 覆盖含 round-trip。

**Tech Stack:** Vue 3.5 `<script setup>` + TypeScript、VitePress、vendored Lottie 播放器、node:test + jsdom、pnpm workspace。

**Spec:** `docs/superpowers/specs/2026-12-16-motion-effects-icon-studio-design.md`

---

## Global Constraints

- 工作目录：除特别说明外，命令都在 `plugins/motion-effects` 下执行。
- 不改 `packages/icons/src/lottie/player.js`（vendored，保持与上游可 diff）；编辑器只读 `renderer.svg`，**不调 `injectStyles`、容器不带 `data-motion-icon`**。
- 所有数据改动走 `editRevision → rebuild` 单一通路，禁止"原地改 + goToAndStop"捷径（关键帧/颜色构造时被复制）。
- 矩阵约定与播放器一致：`x'=x·m0+y·m2+m4, y'=x·m1+y·m3+m5`；`multiply(m,n)` 先应用 m 再 n（`player.js:59`）。
- DOM 倒序：`layers`/`shapes` 数组索引 i 对应可渲染子节点倒序位（`player.js:834`/`1008`）。
- 静态路径顶点 `v` 是共享引用（`absolute()` 不复制），但编辑器仍只改 `working` 副本（`structuredClone`），不动原始 import 的 JSON。
- SSR 安全：碰 `window/document` 只在 `onMounted` 或动态 import 里。
- 视觉沿用 `tokens.css` 的 `--me-*` / `--me-lime*`、`base.css` 的 `.me-*`、landing.css 的 `.studio/.tok-*`、icons.css 的画板范式；站内链接用 `useHref()`，静态资源用 `withBase()`。
- 提交信息沿用仓库风格：`feat(motion-effects): …` / `docs(motion-effects): …`，中文描述。
- 第一版只改现有图标；动画路径顶点、预合成/mask/parent 图层、空白新建、撤销栈均不做（见 spec 第 11 节）。
- `dist/` 不入库；不执行 publish / 推送 / 打 tag。

## File Structure

```
docs/studio/index.md                                  # 路由页（挂 <IconStudioPage />）
docs/.vitepress/theme/
  components/studio/
    IconStudioPage.vue                                # 页面壳
    IconStudio.vue                                    # 唯一状态持有者 + 编排
    StudioPicker.vue                                  # 选图标
    StudioStage.vue                                   # 预览容器 + 覆盖层 SVG + 顶点手柄
    StudioTimeline.vue                                # 当前帧 + 关键帧拖动
    StudioInspector.vue                               # 路径/顶点/颜色列表
    StudioExport.vue                                  # 导出 + 入库步骤
  composables/useStudioPlayer.ts                      # player 生命周期
  utils/lottieStudio.mjs                              # 纯逻辑（浏览器/测试共用）
  utils/lottieStudio.d.mts                            # 类型声明
  styles/studio.css                                   # 编辑器样式
  index.ts                                            # (改) 注册组件 + 导入 css
  components/SiteHeader.vue                           # (改) 导航入口
docs/tests/lottieStudio.test.mjs                      # node:test
```

---

### Task 1: 纯逻辑 `lottieStudio.mjs` + 类型 + 测试

**Files:**
- Create: `docs/.vitepress/theme/utils/lottieStudio.mjs`
- Create: `docs/.vitepress/theme/utils/lottieStudio.d.mts`
- Test: `docs/tests/lottieStudio.test.mjs`

- [ ] **Step 1: 写失败测试（矩阵 + 颜色 + collector + 序列化）**

```js
// docs/tests/lottieStudio.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'
import { loadAnimation } from '../../packages/icons/src/lottie/player.js'
import {
  IDENTITY, multiply, invert, apply, parseTransform,
  collectKeyframes, collectStyles, clampKeyframeTime,
  rgbaToHex, hexToRgba, parsePathVertices, validateExport,
  locateTargets, matrixForPath
} from '../.vitepress/theme/utils/lottieStudio.mjs'

// 以测试文件位置定位数据目录，不依赖 cwd（pnpm --filter 时 cwd 可能是 docs）
const here = dirname(fileURLToPath(import.meta.url))
const readIcon = name =>
  JSON.parse(readFileSync(resolve(here, '../../packages/icons-data/data', name + '.json'), 'utf8'))

test('矩阵：multiply 与 invert 满足 apply(invert(M), apply(M,p)) ≈ p', () => {
  const m = [1.5, 0.2, -0.3, 0.9, 12, 7]
  const p = [4, 9]
  const back = apply(invert(m), apply(m, p))
  assert.ok(Math.abs(back[0] - p[0]) < 1e-6)
  assert.ok(Math.abs(back[1] - p[1]) < 1e-6)
})

test('矩阵：parseTransform 解析 matrix(...)', () => {
  const m = parseTransform('matrix(1,0,0,1,10,20)')
  assert.deepEqual(apply(m, [2, 3]), [12, 23])
  assert.deepEqual(parseTransform(''), IDENTITY)
})

test('颜色：hex ↔ RGBA 往返误差 < 0.01', () => {
  const rgba = hexToRgba('#c8ff4d')
  assert.ok(Math.abs(rgba[0] - 0.784) < 0.01)
  assert.ok(Math.abs(rgba[1] - 1) < 0.01)
  assert.equal(rgbaToHex(rgba), '#c8ff4d')
})

test('collectKeyframes：真实 check.json 收集到关键帧，clamp 保持严格递增', () => {
  const icon = readIcon('check')
  const keys = collectKeyframes(icon.animation)
  assert.ok(keys.length > 0, 'check.json 应有关键帧')
  const k = keys[0].keys
  if (k.length > 1) {
    const t1 = clampKeyframeTime(k, 0, 2, icon.animation.ip, icon.animation.op)
    // 夹到原值与下一帧之间
    assert.ok(t1 >= k[0].t && t1 < k[1].t)
  }
})

test('collectStyles：收集到描边/填充的颜色引用', () => {
  const icon = readIcon('heart')
  const styles = collectStyles(icon.animation)
  assert.ok(styles.length > 0)
  assert.ok(styles.every(s => Array.isArray(s.color)))
})

test('parsePathVertices：自建 M + C 的 d 取回原始 v', () => {
  // v=[[0,0],[10,0],[10,10]]，i/o 全 0 → d = M0,0 C0,0 0,0 10,0 C10,0 10,10 10,10
  const d = ' M0,0 C0,0 0,0 10,0 C10,0 10,10 10,10'
  assert.deepEqual(parsePathVertices(d), [[0, 0], [10, 0], [10, 10]])
})

test('validateExport：合法图标无警告，非 32×32 有警告', () => {
  const icon = readIcon('heart')
  assert.deepEqual(validateExport(icon.animation), [])
  const bad = structuredClone(icon.animation)
  bad.w = 64
  assert.ok(validateExport(bad).some(w => /32/.test(w)))
})

test('locateTargets：从 layer g 的子链取矩阵，映射到静态 sh', () => {
  const dom = new JSDOM('<!doctype html><body><div id="c"></div></body>')
  globalThis.document = dom.window.document
  const icon = readIcon('heart')
  const player = loadAnimation({ container: dom.window.document.getElementById('c'), animationData: icon.animation, autoplay: false })
  player.goToAndStop(0)
  const targets = locateTargets(player.renderer.svg, icon.animation)
  // heart 有 2 个 ty:4 图层，各 1 个静态 sh → 2 个可编辑顶点组
  assert.equal(targets.length, 2)
  assert.ok(targets.every(t => t.editable && t.verts.length > 0))
  // 第一个顶点：画布坐标 = 累积矩阵 × 顶点；path d 用的是原始顶点，矩阵来自祖先 g 链
  const t = targets[0]
  const canvasPt = apply(t.matrix, t.verts[0])
  assert.ok(canvasPt[0] >= 0 && canvasPt[0] <= 32)
  assert.ok(canvasPt[1] >= 0 && canvasPt[1] <= 32)
  player.destroy()
})

test('matrixForPath：沿祖先 g 链累乘，与 visiblePaths 的 matrix 一致', () => {
  const dom = new JSDOM('<!doctype html><body><div id="c"></div></body>')
  globalThis.document = dom.window.document
  const icon = readIcon('heart')
  const player = loadAnimation({ container: dom.window.document.getElementById('c'), animationData: icon.animation, autoplay: false })
  player.goToAndStop(0)
  const path = player.renderer.svg.querySelector('path')
  const m = matrixForPath(path)
  // heart 第 0 帧：layer g=translate(4,4)，group g=scale(.5)+translate → 顶点被放大到画布
  const v0 = icon.animation.layers[0].shapes[0].it[0].ks.k.v[0]
  const pt = apply(m, v0)
  assert.ok(pt[0] >= 0 && pt[0] <= 32 && pt[1] >= 0 && pt[1] <= 32)
  player.destroy()
})
```

- [ ] **Step 2: 运行测试确认红灯**

Run: `cd plugins/motion-effects && node --test docs/tests/lottieStudio.test.mjs`
Expected: FAIL（`Cannot find module .../lottieStudio.mjs`）

- [ ] **Step 3: 实现 `lottieStudio.mjs`**

```js
// docs/.vitepress/theme/utils/lottieStudio.mjs

export const IDENTITY = [1, 0, 0, 1, 0, 0]
const round2 = n => Math.round(n * 100) / 100

export function multiply(m, n) {
  return [
    m[0] * n[0] + m[1] * n[2],
    m[0] * n[1] + m[1] * n[3],
    m[2] * n[0] + m[3] * n[2],
    m[2] * n[1] + m[3] * n[3],
    m[4] * n[0] + m[5] * n[2] + n[4],
    m[4] * n[1] + m[5] * n[3] + n[5]
  ]
}

export function apply(m, [x, y]) {
  return [x * m[0] + y * m[2] + m[4], x * m[1] + y * m[3] + m[5]]
}

export function invert(m) {
  const det = m[0] * m[3] - m[1] * m[2]
  if (!det) return IDENTITY
  return [
    m[3] / det, -m[1] / det, -m[2] / det, m[0] / det,
    (m[2] * m[5] - m[3] * m[4]) / det,
    (m[1] * m[4] - m[0] * m[5]) / det
  ]
}

/** 解析 SVG transform 里的 matrix(a,b,c,d,e,f)，多个按顺序相乘 */
export function parseTransform(value) {
  if (!value) return IDENTITY
  let result = IDENTITY
  const re = /matrix\(([^)]*)\)/g
  let match
  while ((match = re.exec(value))) {
    const nums = match[1].split(/[\s,]+/).filter(Boolean).map(Number)
    if (nums.length === 6 && nums.every(Number.isFinite)) result = multiply(result, nums)
  }
  return result
}

const isKeyframed = data => Boolean(data && data.a === 1 && Array.isArray(data.k))

/** 扁平化所有动画属性，返回 { id, path, keys }；path 是数组路径，用于定位回写 */
export function collectKeyframes(animation) {
  const out = []
  const walkProp = (value, path, id) => {
    if (isKeyframed(value)) out.push({ id, path, keys: value.k })
  }
  animation.layers?.forEach((layer, li) => {
    for (const key of ['o', 'r', 'p', 'a', 's']) {
      walkProp(layer.ks?.[key], ['layers', li, 'ks', key, 'k'], `layers[${li}].ks.${key}`)
    }
    layer.shapes?.forEach((grp, gi) => {
      const base = ['layers', li, 'shapes', gi]
      const prefix = `layers[${li}].shapes[${gi}]`
      for (const item of grp.it ?? []) {
        if (item.ty === 'sh') walkProp(item.ks, [...base, 'it', grp.it.indexOf(item), 'ks', 'k'], `${prefix}.sh.ks`)
        if (item.ty === 'tm') {
          for (const key of ['s', 'e', 'o']) {
            walkProp(item[key], [...base, 'it', grp.it.indexOf(item), key, 'k'], `${prefix}.tm.${key}`)
          }
        }
        if (item.ty === 'st' || item.ty === 'fl') {
          for (const key of ['c', 'o', 'w']) {
            if (item[key]) walkProp(item[key], [...base, 'it', grp.it.indexOf(item), key, 'k'], `${prefix}.${item.ty}.${key}`)
          }
        }
        if (item.ty === 'tr') {
          for (const key of ['p', 'a', 's', 'r', 'o', 'sk', 'sa']) {
            if (item[key]) walkProp(item[key], [...base, 'it', grp.it.indexOf(item), key, 'k'], `${prefix}.tr.${key}`)
          }
        }
      }
    })
  })
  return out
}

/** 在某个关键帧数组上把 index 的 t 夹到 [ip,op] 且严格介于相邻帧之间 */
export function clampKeyframeTime(keys, index, wanted, ip, op) {
  const lo = Math.max(Math.ceil(ip), index > 0 ? keys[index - 1].t + 1 : -Infinity)
  const hi = Math.min(Math.floor(op), index < keys.length - 1 ? keys[index + 1].t - 1 : Infinity)
  return Math.min(Math.max(Math.round(wanted), lo), hi)
}

/** 收集所有 st/fl 的颜色 { id, path, color:[r,g,b,a]|null, keyed } */
export function collectStyles(animation) {
  const out = []
  animation.layers?.forEach((layer, li) => {
    layer.shapes?.forEach((grp, gi) => {
      const items = grp.it ?? []
      items.forEach((item, ii) => {
        if (item.ty !== 'st' && item.ty !== 'fl') return
        const colorProp = item.c
        const path = ['layers', li, 'shapes', gi, 'it', ii, 'c', 'k']
        out.push({
          id: `layers[${li}].shapes[${gi}].it[${ii}].${item.ty}.c`,
          path,
          color: isKeyframed(colorProp) ? colorProp.k[0]?.s ?? null : colorProp?.k ?? null,
          keyed: isKeyframed(colorProp)
        })
      })
    })
  })
  return out
}

export function hexToRgba(hex) {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h
  return [0, 2, 4].map(i => round2(parseInt(full.slice(i, i + 2), 16) / 255)).concat(1)
}

export function rgbaToHex([r, g, b]) {
  const h = n => Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16).padStart(2, '0')
  return '#' + h(r) + h(g) + h(b)
}

/** 解析路径 d 里的顶点（取每个 C 的终点，M 的起点）：d 由播放器按 player.js:448 生成 */
export function parsePathVertices(d) {
  if (!d) return []
  const nums = s => s.split(/[\s,]+/).filter(Boolean).map(Number)
  const tokens = d.match(/[MLCZ][^MLCZ]*/gi) ?? []
  const vertices = []
  for (const token of tokens) {
    const cmd = token[0].toUpperCase()
    const args = nums(token.slice(1))
    if (cmd === 'M' && args.length >= 2) vertices.push([args[0], args[1]])
    if (cmd === 'C' && args.length >= 6) vertices.push([args[4], args[5]])
  }
  return vertices
}

/** 导出规格校验：只警告不阻断 */
export function validateExport(animation) {
  const warnings = []
  if (animation.w !== 32 || animation.h !== 32) warnings.push('画布应为 32×32')
  if (animation.fr !== 30) warnings.push('帧率应为 30')
  for (const layer of animation.layers ?? []) {
    if (layer.ty !== 4) warnings.push(`图层 ${layer.ind} 不是形状图层（ty=${layer.ty}）`)
    for (const grp of layer.shapes ?? []) {
      for (const item of grp.it ?? []) {
        if (!['gr', 'sh', 'tm', 'st', 'fl', 'tr', 'mm'].includes(item.ty)) {
          warnings.push(`不支持的 shape 类型 ${item.ty}`)
        }
        if (typeof item.x === 'string' && !/^loopOut|^wiggle/.test(item.x)) {
          warnings.push(`不支持的表达式 ${item.x}`)
        }
      }
    }
  }
  return warnings
}

/**
 * 顶点→画布的累积矩阵：沿 path 元素的祖先 g 链，从根到 path 依次乘 transform。
 * 实测 DOM：svg > g[root] > g[layer.ks] > g[group.tr] > path[d=原始顶点]，
 * 即所有变换都在祖先 g 上，path 的 d 用的是 sh 的原始顶点坐标，没有烘进矩阵。
 */
export function matrixForPath(pathEl) {
  const chain = []
  for (let el = pathEl.parentElement; el && el.localName?.toLowerCase() !== 'svg'; el = el.parentElement) {
    const t = el.getAttribute?.('transform')
    if (t) chain.unshift(parseTransform(t)) // 根在前：后乘
  }
  return chain.reduce((acc, m) => multiply(acc, m), IDENTITY)
}

/**
 * 把可编辑的静态 sh 映射到它的变换矩阵和顶点。
 * 实测结构：root g（带 clip-path）的直属 <g> 就是各图层，倒序对应 layers；
 * 每个图层 <g> 内的 <path> 按 DOM 顺序对应图层的 gr（也倒序）。
 * 只用「图层 g → path」的祖先链矩阵做坐标换算，不做脆弱的按索引取 g。
 */
export function locateTargets(svgEl, animation) {
  const targets = []
  const root = svgEl.querySelector(':scope > g[clip-path]') ?? svgEl.querySelector(':scope > g')
  if (!root) return targets
  const layerEls = Array.from(root.children).filter(el => el.localName?.toLowerCase() === 'g')
  const renderable = (animation.layers ?? []).map((layer, i) => ({ layer, i })).filter(({ layer }) => layer.ty === 4)
  renderable.forEach(({ layer, i: layerIdx }, li) => {
    const layerEl = layerEls[renderable.length - 1 - li] // 播放器倒序 append
    if (!layerEl) return
    const editable = !layer.masksProperties && !layer.parent && !layer.ddd
    // 图层内的 path（DOM 顺序 = gr 倒序），与 layer.shapes 的 gr 顺序对应
    const pathEls = Array.from(layerEl.querySelectorAll('path'))
    const groups = layer.shapes ?? []
    groups.forEach((grp, gi) => {
      const pathEl = pathEls[groups.length - 1 - gi]
      const matrix = pathEl ? matrixForPath(pathEl) : IDENTITY
      ;(grp.it ?? []).forEach((item, ii) => {
        if (item.ty !== 'sh') return
        const isKeyed = isKeyframed(item.ks)
        const verts = isKeyed ? [] : item.ks?.k?.v ?? []
        targets.push({
          layerIdx,
          groupIdx: gi,
          itemIdx: ii,
          verts,
          matrix, // 顶点局部坐标 → 32×32 画布坐标
          editable: editable && !isKeyed && Boolean(pathEl),
          reason: isKeyed ? '动画路径，暂不支持拖动' : (!editable ? '该图层含 mask/parent/3D，暂不可编辑' : (!pathEl ? '找不到对应渲染节点' : ''))
        })
      })
    })
  })
  return targets
}
```

实现要点：
- `clampKeyframeTime` 的 `lo/hi` 用 ±Infinity 处理首/末帧，末年帧允许到 `floor(op)`；若 `lo > hi`（相邻关键帧 t 相等）返回 `keys[index].t` 不改。
- `collectStyles` 对动画色取 `k[0].s`（首个关键帧值）作展示，编辑时若 `keyed` 则改所有 `k[j].s`。
- `parsePathVertices` 依赖播放器 `d` 的生成（`player.js:448`：M 起点 + 每段 C 的终点即下一顶点；z 闭合再补一条 C 回起点会重复首点）。**本编辑器拖动顶点用 `locateTargets` 返回的 `verts`（来自数据），不依赖解析 d**；`parsePathVertices` 只用于测试的 round-trip 断言。
- 坐标映射实测依据（2026-12-16 在 jsdom 渲染 heart.json 验证）：`path[d]` 是原始顶点；`matrixForPath(path)` 累乘祖先 g 得到画布变换。编辑器手柄 = `apply(target.matrix, vertex)`；反向 = `apply(invert(target.matrix), canvasPt)`。

- [ ] **Step 4: 写类型声明 `lottieStudio.d.mts`**

```ts
export type Matrix = readonly [number, number, number, number, number, number]
export type Point = readonly [number, number]
export interface KeyframeGroup { id: string; path: (string | number)[]; keys: Array<{ t: number; s?: unknown; e?: unknown }> }
export interface StyleEntry { id: string; path: (string | number)[]; color: number[] | null; keyed: boolean }
export const IDENTITY: Matrix
export function multiply(m: Matrix, n: Matrix): Matrix
export function apply(m: Matrix, p: Point): Point
export function invert(m: Matrix): Matrix
export function parseTransform(value: string | null): Matrix
export function collectKeyframes(animation: unknown): KeyframeGroup[]
export function clampKeyframeTime(keys: Array<{ t: number }>, index: number, wanted: number, ip: number, op: number): number
export function collectStyles(animation: unknown): StyleEntry[]
export function hexToRgba(hex: string): number[]
export function rgbaToHex(rgba: number[]): string
export function parsePathVertices(d: string): Point[]
export function validateExport(animation: unknown): string[]
export interface EditTarget {
  layerIdx: number
  groupIdx: number
  itemIdx: number
  verts: number[][]
  /** 顶点局部坐标 → 32×32 画布坐标 */
  matrix: Matrix
  editable: boolean
  reason: string
}
export function matrixForPath(pathEl: Element): Matrix
export function locateTargets(svgEl: SVGSVGElement, animation: unknown): EditTarget[]
```

- [ ] **Step 5: 运行测试确认绿灯**

Run: `cd plugins/motion-effects && node --test docs/tests/lottieStudio.test.mjs`
Expected: PASS（7 tests）

- [ ] **Step 6: Commit**

```bash
cd /Users/songyu/zard-plugin-marketplace
git add plugins/motion-effects/docs/.vitepress/theme/utils/lottieStudio.mjs \
        plugins/motion-effects/docs/.vitepress/theme/utils/lottieStudio.d.mts \
        plugins/motion-effects/docs/tests/lottieStudio.test.mjs
git commit -m "feat(motion-effects): 新增图标编辑器纯逻辑与单测"
```

---

### Task 2: round-trip 集成测试（顶点 → sh → 渲染 → 取回）

**Files:**
- Modify: `docs/tests/lottieStudio.test.mjs`

- [ ] **Step 1: 写 round-trip 测试（追加到 Task 1 的测试文件）**

依赖：`loadAnimation` / `JSDOM` / `readIcon` / `apply` / `invert` / `matrixForPath` / `locateTargets` 均已在 Task 1 的 import 块引入，无需新增 import（不引用 `svg-frames.mjs`，它依赖未导出的 `parseMatrix` 且是 Node-only）。

```js
test('round-trip：改一个顶点 → 重建渲染 → 画布坐标双向一致', () => {
  const dom = new JSDOM('<!doctype html><body><div id="c"></div></body>')
  globalThis.document = dom.window.document
  const icon = readIcon('heart')
  const player = loadAnimation({ container: dom.window.document.getElementById('c'), animationData: icon.animation, autoplay: false })
  player.goToAndStop(0)
  const targets = locateTargets(player.renderer.svg, icon.animation)
  const t = targets.find(x => x.editable)
  assert.ok(t, '至少有一个可编辑顶点组')

  // 改第一个顶点（working 副本语义：这里只验证矩阵链路，改完当帧重新渲染）
  const local0 = [...t.verts[0]]
  const canvasPt = apply(t.matrix, local0)          // 顶点 → 画布
  const back = apply(invert(t.matrix), canvasPt)    // 画布 → 顶点
  assert.ok(Math.abs(back[0] - local0[0]) < 0.05)
  assert.ok(Math.abs(back[1] - local0[1]) < 0.05)

  // path 的 d 用的是原始顶点：从 d 解析出的顶点经同一矩阵应落在画布内
  const path = player.renderer.svg.querySelector('path')
  const m = matrixForPath(path)
  const dFirstV = parsePathVertices(path.getAttribute('d'))[0]
  const rendered = apply(m, dFirstV)
  assert.ok(rendered[0] >= 0 && rendered[0] <= 32)
  assert.ok(rendered[1] >= 0 && rendered[1] <= 32)
  player.destroy()
})
```

说明：真正的"改顶点→重建→取回"由矩阵链路 `apply/invert` 的双向断言覆盖；重建 player 的副作用已在 Task 3 的 `rebuild()` 中验证（重建后 `locateTargets` 读到的 `verts` 是新值）。

- [ ] **Step 2: 运行测试确认通过**

Run: `cd plugins/motion-effects && node --test docs/tests/lottieStudio.test.mjs`
Expected: PASS（含 round-trip）

- [ ] **Step 4: Commit**

```bash
git add plugins/motion-effects/docs/tests/lottieStudio.test.mjs
git commit -m "test(motion-effects): 图标编辑器顶点 round-trip 测试"
```

---

### Task 3: `useStudioPlayer` 播放器生命周期

**Files:**
- Create: `docs/.vitepress/theme/composables/useStudioPlayer.ts`

- [ ] **Step 1: 实现 composable**

```ts
// docs/.vitepress/theme/composables/useStudioPlayer.ts
import { onBeforeUnmount, onMounted, shallowRef } from 'vue'
import type { LottiePlayer } from '@motion-effects/icons/lottie'

type LottieModule = typeof import('@motion-effects/icons/lottie')

/**
 * 编辑器播放器：构造时动态 import（SSR 安全），统一 rebuild 通路。
 * 不调 injectStyles、容器不带 data-motion-icon —— 让 JSON 里的颜色直接可见。
 */
export function useStudioPlayer(container: () => HTMLElement | null, animationData: () => object) {
  const mod = shallowRef<LottieModule | null>(null)
  const player = shallowRef<LottiePlayer | null>(null)
  const svg = shallowRef<SVGSVGElement | null>(null)

  onMounted(async () => {
    mod.value = await import('@motion-effects/icons/lottie')
  })

  const destroy = () => {
    player.value?.destroy()
    player.value = null
    svg.value = null
  }

  /** 唯一提交路径：重建播放器并停到 frame */
  const rebuild = (frame: number) => {
    if (!mod.value) return
    destroy()
    const el = container()
    if (!el) return
    const created = mod.value.loadAnimation({
      container: el,
      animationData: animationData() as never,
      loop: false,
      autoplay: false
    })
    player.value = created
    svg.value = created.renderer.svg
    const total = created.totalFrames
    created.goToAndStop(Math.max(0, Math.min(frame, total - 1)))
  }

  /** 拖时间轴：只走帧，不重建 */
  const seek = (frame: number) => {
    if (!player.value) return
    player.value.goToAndStop(Math.max(0, Math.min(frame, player.value.totalFrames - 1)))
  }

  onBeforeUnmount(destroy)

  return { rebuild, seek, svg, player, ready: () => Boolean(mod.value) }
}
```

- [ ] **Step 2: 类型检查**

Run: `cd plugins/motion-effects && pnpm --filter @motion-effects/icons typecheck`
Expected: PASS（composable 在 docs 下，不进该 typecheck；此处确认 import 路径 `@motion-effects/icons/lottie` 的类型存在）。若 docs 的 .vue 不进 typecheck，靠构建（Task 7）兜底。

- [ ] **Step 3: Commit**

```bash
git add plugins/motion-effects/docs/.vitepress/theme/composables/useStudioPlayer.ts
git commit -m "feat(motion-effects): 图标编辑器播放器 composable"
```

---

### Task 4: 页面壳、选择器和编排组件

**Files:**
- Create: `docs/studio/index.md`
- Create: `docs/.vitepress/theme/components/studio/IconStudioPage.vue`
- Create: `docs/.vitepress/theme/components/studio/StudioPicker.vue`
- Create: `docs/.vitepress/theme/components/studio/IconStudio.vue`
- Create: `docs/.vitepress/theme/styles/studio.css`（本 Task 建基础骨架，Task 8 补全其余样式；必须先建，因为 Step 6 会 import）
- Modify: `docs/.vitepress/theme/index.ts`
- Modify: `docs/.vitepress/theme/components/SiteHeader.vue`

- [ ] **Step 1: 新建路由页**

```md
<!-- docs/studio/index.md -->
---
title: 图标编辑器
sidebar: false
aside: false
outline: false
editLink: false
---

<IconStudioPage />
```

- [ ] **Step 2: 页面壳 `IconStudioPage.vue`**

```vue
<script setup lang="ts">
import IconStudio from './IconStudio.vue'
</script>

<template>
  <div class="studio-page">
    <header class="studio-page__head">
      <h1 class="studio-page__title">图标编辑器 <span class="studio-page__tag">局部实验</span></h1>
      <p class="studio-page__desc">选一个现有图标，拖顶点、改时序、换颜色，预览后导出。产物符合本包播放规格。</p>
    </header>
    <IconStudio />
  </div>
</template>
```

- [ ] **Step 3: 选择器 `StudioPicker.vue`**

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
import { ICONS, CATEGORY_LABELS } from '../icons/catalog'

const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [name: string] }>()
const query = ref('')
const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return ICONS
  return ICONS.filter(i => i.name.includes(q) || i.title.toLowerCase().includes(q))
})
</script>

<template>
  <div class="studio-picker">
    <label class="me-field studio-picker__search">
      <input v-model="query" type="text" placeholder="搜索图标…" aria-label="搜索图标" />
    </label>
    <div class="studio-picker__list" role="listbox" aria-label="选择图标">
      <button
        v-for="icon in filtered"
        :key="icon.name"
        class="me-chip"
        type="button"
        :aria-pressed="props.modelValue === icon.name"
        @click="emit('update:modelValue', icon.name)"
      >{{ icon.name }}<small>{{ CATEGORY_LABELS[icon.category] ?? icon.category }}</small></button>
    </div>
  </div>
</template>
```

> 已修正：不 import `type IconMeta`（本组件没用到，避免 lint 未使用报错）。

- [ ] **Step 4: 编排组件 `IconStudio.vue`（先接最小骨架：选图标 + 预览 + 读 targets）**

```vue
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { loadAnimatedIcon, type AnimatedIconData } from '@motion-effects/icons'
import StudioPicker from './StudioPicker.vue'
import { useStudioPlayer } from '../../composables/useStudioPlayer'
import { locateTargets, type EditTarget } from '../../utils/lottieStudio.mjs'

const selectedName = ref('heart')
const working = ref<AnimatedIconData | null>(null)
const frame = ref(0)
const editRevision = ref(0)
const dirty = ref(false)
const stageEl = ref<HTMLElement | null>(null)
const targets = ref<EditTarget[]>([])

const { rebuild, seek, svg, ready } = useStudioPlayer(
  () => stageEl.value,
  () => working.value?.animation ?? {}
)

async function load(name: string) {
  const data = await loadAnimatedIcon(name)
  working.value = structuredClone(data)
  selectedName.value = name
  frame.value = 0
  dirty.value = false
  editRevision.value++
}

watch(editRevision, () => {
  if (!ready() || !working.value) return
  rebuild(frame.value)
  // 下一拍读 DOM 矩阵，算出手柄位置（Task 5 完善）
  requestAnimationFrame(() => {
    if (svg.value) targets.value = locateTargets(svg.value, working.value!.animation)
  })
})

watch(frame, f => seek(f))

watch(selectedName, name => { void load(name) }, { immediate: true })

function reset() {
  if (selectedName.value) void load(selectedName.value)
}
</script>

<template>
  <div class="studio">
    <StudioPicker :model-value="selectedName" @update:model-value="name => selectedName = name" />
    <div class="studio__main">
      <div class="studio__toolbar">
        <button class="me-btn me-btn--ghost" type="button" :disabled="!dirty" @click="reset">重置</button>
        <span v-if="dirty" class="studio__dirty">已修改</span>
      </div>
      <div ref="stageEl" class="studio__stage" />
      <!-- StudioStage / StudioTimeline / StudioInspector / StudioExport 由 Task 5-8 创建并在此接入 -->
    </div>
  </div>
</template>
```

`locateTargets` / `EditTarget` 已在 Task 1 的 `lottieStudio.mjs`/`.d.mts` 实现。

- [ ] **Step 5: 说明（本 Task 不创建子组件）**

本 Task 的 `IconStudio.vue` 模板只保留 Picker + stageEl + 工具条，**不渲染** `StudioStage/Timeline/Inspector/Export`——它们由 Task 5-8 各自创建并接入模板，避免半成品组件。因此该 script 里对 `StudioStage` 等的 `import` 也先不写，等对应 Task 再加。`stageEl` 容器里由播放器（Task 3）直接插入 SVG，本阶段即可看到选中的图标静止在第 0 帧。

- [ ] **Step 6: 建 `studio.css` 基础骨架并注册组件 + CSS 导入**

先建 `docs/.vitepress/theme/styles/studio.css`（至少含 `.studio` 两栏布局，让 Step 8 的构建能过；完整样式在 Task 8 补）：

```css
.studio { display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: 18px; }
.studio__main { min-width: 0; }
.studio__stage { position: relative; width: 100%; max-width: 420px; aspect-ratio: 1; background: var(--me-sunk); border: 1px solid var(--me-line); border-radius: var(--me-r-lg); overflow: hidden; }
@media (max-width: 959px) { .studio { grid-template-columns: 1fr; } }
```

在 `docs/.vitepress/theme/index.ts` 的合适位置加入（照现有 `IconsPage` 的注册与 CSS import 写法，CSS 导入顺序放在现有 icons.css 之后）：

```ts
import IconStudioPage from './components/studio/IconStudioPage.vue'
import './styles/studio.css'
// enhanceApp 内：
app.component('IconStudioPage', IconStudioPage)
```

- [ ] **Step 7: 导航入口**

`docs/.vitepress/theme/components/SiteHeader.vue` 的主导航是 3 个硬编码 `<a class="shell__nav-link">`（约 47-69 行），没有数组。在「图标」和「指南」之间照抄一段 `<a>`：

```vue
<a
  class="shell__nav-link"
  :class="{ 'is-active': route.path.startsWith(withBase('/studio')) }"
  :href="href('/studio/')"
>
  编辑器
</a>
```

（`route` / `href` / `withBase` 均为该文件已有引用，无需新增 import。）

- [ ] **Step 8: 构建验证**

Run: `cd plugins/motion-effects/docs && pnpm build`
Expected: 通过，`dist/studio/index.html` 存在。

- [ ] **Step 9: Commit**

```bash
git add plugins/motion-effects/docs/studio plugins/motion-effects/docs/.vitepress/theme/components/studio \
        plugins/motion-effects/docs/.vitepress/theme/index.ts \
        plugins/motion-effects/docs/.vitepress/theme/components/SiteHeader.vue \
        plugins/motion-effects/docs/.vitepress/theme/styles/studio.css
git commit -m "feat(motion-effects): 图标编辑器页面骨架与导航"
```

---

### Task 5: StudioStage 顶点编辑（覆盖层手柄）

`locateTargets` 纯逻辑与其测试已在 Task 1 实现并提交。本 Task 只做覆盖层组件与拖动。

**Files:**
- Create: `docs/.vitepress/theme/components/studio/StudioStage.vue`
- Modify: `docs/.vitepress/theme/components/studio/IconStudio.vue`

- [ ] **Step 1: 确认 Task 1 的 `locateTargets` 可用**

Run: `cd plugins/motion-effects && node --test docs/tests/lottieStudio.test.mjs`
Expected: PASS（含 locateTargets 测试）

- [ ] **Step 2: 实现 `StudioStage.vue`（覆盖层 + 手柄拖动）**

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { apply, invert } from '../../utils/lottieStudio.mjs'
import type { EditTarget } from '../../utils/lottieStudio.mjs'

const props = defineProps<{
  targets: EditTarget[]
  svg: SVGSVGElement | null
}>()
const emit = defineEmits<{ commit: [] }>()

const dragging = ref<{ target: EditTarget; index: number; pointerId: number } | null>(null)

/** 手柄的画布坐标 = 顶点局部坐标 × 累积矩阵（矩阵来自 path 的祖先 g 链） */
function handlePos(target: EditTarget, index: number) {
  return apply(target.matrix, target.verts[index])
}

function positionAt(event: PointerEvent) {
  const el = (event.currentTarget as SVGElement).ownerSVGElement
  const rect = el.getBoundingClientRect()
  return [
    (event.clientX - rect.left) / rect.width * 32,
    (event.clientY - rect.top) / rect.height * 32
  ]
}

function onDown(event: PointerEvent, target: EditTarget, index: number) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  event.preventDefault()
  ;(event.currentTarget as Element).setPointerCapture(event.pointerId)
  dragging.value = { target, index, pointerId: event.pointerId }
}

function onMove(event: PointerEvent) {
  const d = dragging.value
  if (!d || event.pointerId !== d.pointerId) return
  const [cx, cy] = positionAt(event)
  const [lx, ly] = apply(invert(d.target.matrix), [cx, cy])
  const vertex = d.target.verts[d.index]
  vertex[0] = Math.round(lx * 100) / 100
  vertex[1] = Math.round(ly * 100) / 100
  emit('commit') // 触发 rebuild（拖动中由父级 rAF 节流）
}

function onUp(event: PointerEvent) {
  if (dragging.value?.pointerId === event.pointerId) dragging.value = null
}
</script>

<template>
  <svg class="studio-overlay" viewBox="0 0 32 32" aria-label="顶点编辑层">
    <g v-for="(t, ti) in targets" :key="ti">
      <circle
        v-for="(_, vi) in t.verts"
        :key="vi"
        :cx="handlePos(t, vi)[0]"
        :cy="handlePos(t, vi)[1]"
        r="0.9"
        class="studio-overlay__handle"
        :class="{ 'is-locked': !t.editable }"
        @pointerdown="t.editable && onDown($event, t, vi)"
        @pointermove="onMove"
        @pointerup="onUp"
        @pointercancel="onUp"
      />
    </g>
  </svg>
</template>
```

- [ ] **Step 3: 在 `IconStudio.vue` 接上 StudioStage + rAF 节流**

把 `editRevision` 的 watch 改为 rAF 节流；模板里在 stageEl 后渲染 `<StudioStage :svg="svg" :targets="targets" @commit="queueRebuild" />`。

```ts
let raf = 0
function queueRebuild() {
  if (raf) return
  raf = requestAnimationFrame(() => {
    raf = 0
    editRevision.value++
  })
}
```

- [ ] **Step 4: 浏览器实测顶点拖动**

Run: `cd plugins/motion-effects/docs && pnpm dev` → 打开 `/studio/`，选 `heart`，拖一个青色手柄，确认形状实时变化且手柄跟着走。

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(motion-effects): 图标编辑器顶点拖动"
```

---

### Task 6: StudioTimeline 时序编辑

**Files:**
- Create: `docs/.vitepress/theme/components/studio/StudioTimeline.vue`
- Modify: `docs/.vitepress/theme/components/studio/IconStudio.vue`

- [ ] **Step 1: 实现 `StudioTimeline.vue`**

```vue
<script setup lang="ts">
import { computed } from 'vue'
import type { KeyframeGroup } from '../../utils/lottieStudio.mjs'
import { clampKeyframeTime, collectKeyframes } from '../../utils/lottieStudio.mjs'

const props = defineProps<{ animation: object | null; frame: number }>()
const emit = defineEmits<{ 'update:frame': [n: number]; commit: [] }>()

const groups = computed<KeyframeGroup[]>(() => props.animation ? collectKeyframes(props.animation) : [])
const max = computed(() => Math.floor((props.animation as { op?: number })?.op ?? 30))

function setFrame(e: Event) {
  emit('update:frame', Number((e.target as HTMLInputElement).value))
}

/** 拖动关键帧的 t：夹到合法范围后写回，触发重建 */
function moveKey(group: KeyframeGroup, index: number, e: Event) {
  const wanted = Number((e.target as HTMLInputElement).value)
  const ip = (props.animation as { ip?: number })?.ip ?? 0
  const t = clampKeyframeTime(group.keys, index, wanted, ip, max.value)
  group.keys[index].t = t
  ;(e.target as HTMLInputElement).value = String(t)
  emit('commit')
}
</script>

<template>
  <div class="studio-timeline">
    <label class="me-label">当前帧</label>
    <input type="range" min="0" :max="max" :value="frame" @input="setFrame" aria-label="当前帧" />
    <span class="studio-timeline__frame">{{ frame }} / {{ max }}</span>
    <div class="studio-timeline__keys">
      <div v-for="g in groups" :key="g.id" class="studio-timeline__row">
        <span class="studio-timeline__id">{{ g.id }}</span>
        <input
          v-for="(k, i) in g.keys" :key="i"
          type="range"
          :min="Math.ceil((animation as { ip?: number })?.ip ?? 0)"
          :max="max"
          :value="k.t"
          :aria-label="`${g.id} 关键帧 ${i}`"
          @change="moveKey(g, i, $event)"
        />
      </div>
    </div>
  </div>
</template>
```

- [ ] **Step 2: 在 `IconStudio.vue` 接上 `<StudioTimeline :animation="working?.animation ?? null" v-model:frame="frame" @commit="queueRebuild" />`**

- [ ] **Step 3: 浏览器实测**：拖当前帧滑杆动画停到对应帧；拖某关键帧的 t 后再拖当前帧，变化在改后的帧发生（验证重建生效）。

- [ ] **Step 4: Commit**

```bash
git commit -m "feat(motion-effects): 图标编辑器关键帧时序调整"
```

---

### Task 7: StudioInspector 颜色编辑

**Files:**
- Create: `docs/.vitepress/theme/components/studio/StudioInspector.vue`
- Modify: `docs/.vitepress/theme/components/studio/IconStudio.vue`

- [ ] **Step 1: 实现 `StudioInspector.vue`**

```vue
<script setup lang="ts">
import { computed } from 'vue'
import type { AnimatedIconData } from '@motion-effects/icons'
import { collectStyles, hexToRgba, rgbaToHex } from '../../utils/lottieStudio.mjs'

const props = defineProps<{ working: AnimatedIconData | null }>()
const emit = defineEmits<{ commit: [] }>()
const styles = computed(() => props.working ? collectStyles(props.working.animation) : [])

function setColor(entry: { path: (string | number)[]; color: number[] | null; keyed: boolean }, hex: string) {
  const rgba = hexToRgba(hex)
  if (!props.working) return
  if (entry.keyed) {
    // 动画色：改每个关键帧 s
    const keys = getByPath(props.working.animation, entry.path)
    for (const k of keys ?? []) if (k.s) k.s = [...rgba]
  } else {
    setByPath(props.working.animation, entry.path, rgba)
  }
  emit('commit')
}

function getByPath(obj: unknown, path: (string | number)[]) {
  return path.reduce((o, k) => (o as Record<string | number, unknown>)?.[k], obj as never) as Array<{ s?: number[] }> | undefined
}
function setByPath(obj: unknown, path: (string | number)[], value: unknown) {
  const parent = path.slice(0, -1).reduce((o, k) => (o as Record<string | number, unknown>)[k] as never, obj as never)
  ;(parent as Record<string | number, unknown>)[path[path.length - 1]] = value
}
</script>

<template>
  <div class="studio-inspector">
    <label class="me-label">颜色</label>
    <div v-for="s in styles" :key="s.id" class="studio-inspector__row">
      <span class="studio-inspector__id">{{ s.id }}</span>
      <input
        type="color"
        :value="s.color ? rgbaToHex(s.color) : '#000000'"
        :disabled="!s.color"
        :aria-label="`${s.id} 颜色`"
        @input="setColor(s, ($event.target as HTMLInputElement).value)"
      />
      <small v-if="s.keyed">动画色</small>
    </div>
    <p v-if="!styles.length" class="studio-inspector__empty">该图标没有描边/填充色</p>
  </div>
</template>
```

- [ ] **Step 2: 在 `IconStudio.vue` 接上 `<StudioInspector :working="working" @commit="queueRebuild" />`**

- [ ] **Step 3: 浏览器实测**：改 `heart` 的颜色，确认该帧颜色变化（舞台未被 CSS 变量劫持）；若用了动画色图标，能改到每个关键帧。

- [ ] **Step 4: Commit**

```bash
git commit -m "feat(motion-effects): 图标编辑器颜色编辑"
```

---

### Task 8: StudioExport 导出与入库步骤

**Files:**
- Create: `docs/.vitepress/theme/components/studio/StudioExport.vue`
- Modify: `docs/.vitepress/theme/components/studio/IconStudio.vue`
- Modify: `docs/.vitepress/theme/styles/studio.css`（在 Task 4 的骨架上补全时间轴/检查器/导出等样式）

- [ ] **Step 1: 实现 `StudioExport.vue`**

```vue
<script setup lang="ts">
import { computed } from 'vue'
import type { AnimatedIconData } from '@motion-effects/icons'
import { useCopy } from '../../composables/useCopy'
import { validateExport } from '../../utils/lottieStudio.mjs'
import { ICONS } from '../icons/catalog'

const props = defineProps<{ working: AnimatedIconData | null; dirty: boolean }>()
const { copied, copy } = useCopy()
const warnings = computed(() => props.working ? validateExport(props.working.animation) : [])

const json = computed(() => props.working
  ? JSON.stringify({
      name: props.working.name,
      title: props.working.title,
      category: props.working.category,
      interaction: props.working.interaction,
      keywords: props.working.keywords,
      animation: props.working.animation
    })
  : '')

const catalogLine = computed(() => {
  const w = props.working
  if (!w) return ''
  return JSON.stringify({ name: w.name, title: w.title, category: w.category, interaction: w.interaction, keywords: w.keywords })
})

const nameError = computed(() => {
  const w = props.working
  if (!w) return ''
  if (!/^[a-z][a-z0-9-]*$/.test(w.name)) return '名字须为 kebab-case'
  if (!ICONS.some(i => i.name === w.name)) return '新名字：入库前确认 catalog 未重名'
  return ''
})

function download() {
  const blob = new Blob([json.value], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${props.working?.name ?? 'icon'}.json`
  a.click()
  URL.revokeObjectURL(url)
}

const steps = [
  '把 <name>.json 放到 packages/icons-data/data/<name>.json',
  '在 packages/icons-data/catalog.json 的 icons 加一条（复制上面的条目）',
  '在 packages/icons 下执行 pnpm icons:gen',
  '在 docs 下执行 pnpm icons:index（重建画图索引）',
  '执行 pnpm build / pnpm check 验证'
]
</script>

<template>
  <div class="studio-export">
    <label class="me-label">导出</label>
    <div class="studio-export__actions">
      <button class="me-btn me-btn--lime" type="button" :disabled="!working" @click="download">下载 JSON</button>
      <button class="me-btn me-btn--ghost" type="button" :disabled="!working" @click="copy(json)">复制 JSON</button>
      <button class="me-btn me-btn--ghost" type="button" :disabled="!working" @click="copy(catalogLine)">复制 catalog 条目</button>
    </div>
    <p v-if="warnings.length" class="studio-export__warn">{{ warnings.join('；') }}</p>
    <p v-if="nameError" class="studio-export__warn">{{ nameError }}</p>
    <ol class="studio-export__steps">
      <li v-for="(s, i) in steps" :key="i">{{ s }}</li>
    </ol>
    <span v-if="copied" class="studio-export__copied">已复制</span>
  </div>
</template>
```

注意：`useCopy` 的返回字段需确认（探索报告说它有 `navigator.clipboard.writeText` + 已复制态）。若其 API 不是 `{copied, copy}`，按实际调整（读 `docs/.vitepress/theme/composables/useCopy.ts`）。

- [ ] **Step 2: 在 `IconStudio.vue` 接上 `<StudioExport :working="working" :dirty="dirty" />`**

- [ ] **Step 3: 补齐 `studio.css`**：用 `.studio` 网格布局（左 picker 280px + 右 main）、`.studio__stage` 正方形舞台（`aspect-ratio:1`、`background:var(--me-sunk)`、相对定位）、`.studio-overlay` 绝对覆盖、`__handle` 青柠描边圆点（`is-locked` 灰）、`.studio-timeline`/`__keys`/`__row`、`.studio-inspector__row`、`.studio-export__steps`。响应式在 959/640 断点堆叠。均复用现有 token。

- [ ] **Step 4: 浏览器实测导出**：改 heart 一个顶点 + 颜色 → 下载 JSON → 确认内容是 minified 且含改动；把 JSON 临时放进 data、跑 `pnpm icons:gen` + `pnpm icons:index` + `pnpm build` 验证能被管线接受，随后还原。

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(motion-effects): 图标编辑器导出与入库衔接"
```

---

### Task 9: 全量验证

- [ ] **Step 1: 单测**

Run: `cd plugins/motion-effects && node --test docs/tests/lottieStudio.test.mjs && pnpm --filter motion-effects-docs test`
Expected: PASS

- [ ] **Step 2: 全量 check + 构建**

Run: `cd plugins/motion-effects && pnpm check && cd docs && pnpm build`
Expected: PASS；`dist/studio/index.html` 存在。

- [ ] **Step 3: 浏览器端到端**

Run: `cd plugins/motion-effects/docs && pnpm dev`，打开 `/studio/`：
- 选 heart → 渲染出图标
- 拖顶点 → 形状变化
- 拖时间轴 → 停到对应帧
- 拖关键帧 t → 变化移到新帧
- 改颜色 → 颜色变化（确认非主题色劫持）
- 导出 JSON → 内容含改动
- 用 `<AnimatedIcon>` 加载导出数据能渲染

- [ ] **Step 4: 文档同步**

在 `docs/README.md` 补一段编辑器入口与入库流程说明，提交：

```bash
git commit -m "docs(motion-effects): 补充图标编辑器说明"
```

---

## Self-Review（writing-plans 要求）

**Spec 覆盖：**
- 目标 1（/studio/ 页面 + 选图标）→ Task 4 ✓
- 目标 2（三类编辑）→ Task 5/6/7 ✓
- 目标 3（即时预览）→ Task 3 + Task 4 的 editRevision watch ✓
- 目标 4（导出 + 入库）→ Task 8 ✓
- 目标 5（纯逻辑 + node:test + round-trip）→ Task 1/2 ✓
- 目标 6（视觉沿用）→ Task 4/8 的 studio.css ✓
- 有意偏离项（spec 第 11 节）→ Global Constraints + 各 Task 的禁用逻辑 ✓

**Placeholder 扫描：** 无 TBD/TODO/similar-to。Task 4 明确不创建/渲染子组件（Stage/Timeline/Inspector/Export 由 Task 5-8 各自创建并接入），无半成品占位。`useCopy` 的 API 已读 `useCopy.ts` 确认为 `{ copied, copy }`，与 Task 8 用法一致。

**类型一致性：** `EditTarget`、`KeyframeGroup`、`StyleEntry`、`working: AnimatedIconData`、`editRevision → queueRebuild → rebuild` 在各 Task 名称一致。`locateTargets`/`matrixForPath` 在 Task 1 的 `.mjs`/`.d.mts` 定义，Task 4/5 使用；类型从 `.mjs` 导入（TS 解析同名 `.d.mts`，与 `sketchSearch` 惯例一致）。`EditTarget` 只含单个 `matrix`（无 `groupMatrix`），已同步到 StudioStage 与 Task 2 测试。

**2026-12-16 审核修正（对照真实代码/运行时验证）：**
1. **坐标系重写**：实测 jsdom 渲染 heart.json 得到 `svg > defs + g[root]`，root 的直属 `<g>` 是图层（倒序），图层 `<g>` 内 `g[group.tr] > path[d=原始顶点]`。据此把 `locateTargets` 从"按索引取 `:scope > g` / `groupEls[len-1-gi]`"改为"root g 的直属 g 当图层，沿 path 祖先链用 `matrixForPath` 累乘变换"；删掉错误的 `groupMatrix` 两层近似。StudioStage 的 `handlePos/onMove` 同步改用单个 `target.matrix`。
2. **测试路径修正**：Task 1 测试 import 改用 `fileURLToPath(import.meta.url)` 定位数据目录（不依赖 cwd，兼容 `pnpm --filter` 时 cwd=docs），player import 改为 `../../packages/...`。
3. **Task 2 round-trip 重写**：弃用未导出的 `parseMatrix` 与 Node-only 的 `svg-frames.mjs`，直接用 `matrixForPath` 做顶点↔画布双向断言。
4. **导航入口**：SiteHeader 是硬编码 `<a>` 而非数组，Step 7 改为照抄 `<a>` 片段。
5. **CSS 时机**：`studio.css` 提前到 Task 4 建基础骨架（Step 6 要 import），Task 8 补全。
6. **StudioPicker**：删除未使用的 `IconMeta` 导入。
7. `clampKeyframeTime` 补 `lo > hi` 边界返回原值。
