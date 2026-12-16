import assert from 'node:assert/strict'
import { test } from 'node:test'
import { match } from 'sketch-svg-match'
import { buildSketchIndex, collectSketchEntries, readCatalog, readIconData } from '../scripts/build-sketch-index.mjs'
import { hasVisibleGeometry, inkBox, pathToPolylines, renderIconFrames, visiblePaths } from '../scripts/svg-frames.mjs'
import { iconNameOf, parseSketchIndex, searchSketch } from '../.vitepress/theme/utils/sketchSearch.mjs'
import { svgToSketch } from './helpers/sketchFromSvg.mjs'

const wrap = inner => `<svg viewBox="0 0 32 32">${inner}</svg>`
const LINE = '<path d="M1 1L9 9" stroke="#000"/>'
const HIDDEN = `<g opacity="0">${LINE}</g>`
const DRAWN = wrap(LINE)
const BLANK = wrap(HIDDEN)

/* ---------- 哪些路径看得见 ---------- */

test('visiblePaths：只返回看得见、画得出来的路径，带着祖先的 transform', () => {
  const paths = visiblePaths(
    wrap(
      HIDDEN + // 透明度为 0
        `<g display="none">${LINE}</g>` + // 不显示
        '<path d="M0 0" stroke="#000"/>' + // 被修剪成 0 长，等于没画
        '<path d="M1 1L9 9" fill-opacity="0"/>' + // 没描边也没填充
        `<defs>${LINE}</defs>` + // 定义区里的不算画面
        `<g transform="matrix(2,0,0,2,1,3)" opacity="0.5"><path d="M1 1L9 9" stroke="rgb(0,0,0)"/></g>`
    )
  )
  assert.deepEqual(
    paths.map(p => ({ d: p.d, matrix: p.matrix, stroke: p.stroke, strokeWidth: p.strokeWidth, fill: p.fill })),
    [{ d: 'M1 1L9 9', matrix: [2, 0, 0, 2, 1, 3], stroke: 'rgb(0,0,0)', strokeWidth: 1, fill: null }]
  )
})

test('visiblePaths：记下描边宽度（没写就是 SVG 默认的 1），不描边的为 null', () => {
  const [thick, thin, filled] = visiblePaths(
    wrap(
      '<path d="M1 1L9 9" stroke="#000" stroke-width="6"/>' +
        '<path d="M1 1L9 9" stroke="#000" stroke-width="1.5" fill="#fff"/>' +
        '<path d="M1 1L9 9" fill="#000"/>'
    )
  )
  assert.deepEqual(
    [thick, thin, filled].map(p => [p.strokeWidth, p.stroke, p.fill]),
    [
      [6, '#000', null],
      [1.5, '#000', '#fff'],
      [null, null, '#000']
    ]
  )
})

test('visiblePaths：多层 transform 会乘起来', () => {
  // 外层把 (x, y) 映到 (4 - y, x)，内层把 (x, y) 映到 (2x + 1, 3y + 1)；合起来 (1, 1) 应该落在 (0, 3)
  const [path] = visiblePaths(
    wrap(
      '<g transform="matrix(0,1,-1,0,4,0)"><g transform="matrix(2,0,0,3,1,1)"><path d="M1 1L9 9" stroke="#000"/></g></g>'
    )
  )
  assert.deepEqual(path.matrix, [0, 2, -3, 0, 3, 1])
  const [e, f] = path.matrix.slice(4)
  assert.deepEqual([0 * 1 + -3 * 1 + e, 2 * 1 + 0 * 1 + f], [0, 3])
})

test('visiblePaths：缩放为 0 的图层看不见（loading-v2 首帧的点都还没冒出来）', () => {
  const dot = '<path d="M-3,3C-3,3 3,3 3,3 3,-3 3,-3 -3,-3 -3,-3 -3,-3 -3,3 -3,3z" fill="#000"/>'
  assert.equal(visiblePaths(wrap(`<g transform="matrix(0,0,0,0,3,3)">${dot}</g>`)).length, 0)
  // 压扁成一条线也算看不见
  assert.equal(visiblePaths(wrap(`<g transform="matrix(1,0,1,0,0,0)">${dot}</g>`)).length, 0)
  assert.equal(visiblePaths(wrap(`<g transform="matrix(0.5,0,0,0.5,3,3)">${dot}</g>`)).length, 1)
})

test('pathToPolylines：绝对坐标、相对坐标、H/V、闭合都能拆成折线', () => {
  assert.deepEqual(
    pathToPolylines('M1 1L9 1 9 9H1'),
    [
      [
        [1, 1],
        [9, 1],
        [9, 9],
        [1, 9]
      ]
    ]
  )
  // 同一个方块用相对坐标画，再闭合回起点
  assert.deepEqual(
    pathToPolylines('m1 1l8 0v8h-8z'),
    [
      [
        [1, 1],
        [9, 1],
        [9, 9],
        [1, 9],
        [1, 1]
      ]
    ]
  )
})

test('pathToPolylines：贝塞尔曲线切成小段，起点终点落在线段两端', () => {
  const [line] = pathToPolylines('M0 0C0 0 10 0 10 10')
  assert.ok(line.length > 5, '曲线应该被切成多段')
  assert.deepEqual(line[0], [0, 0])
  assert.deepEqual(line.at(-1), [10, 10])
  // 曲线一直在起点和终点连线的下方（控制点把曲线往右下带）
  for (const [x, y] of line) assert.ok(y <= x, `点 (${x}, ${y}) 跑到连线上方去了`)
})

test('pathToPolylines：遇到不认识的命令直接报错，不悄悄描错', () => {
  assert.throws(() => pathToPolylines('M1 1A4 4 0 0 1 9 9'), /不认识/)
})

test('inkBox：画出来的东西占多大的框（画布坐标），要算上 transform', () => {
  // 一个 8×8 的方块，放大 2 倍再挪到 (1, 3)
  assert.deepEqual(inkBox(wrap('<g transform="matrix(2,0,0,2,1,3)"><path d="M1 1L9 1 9 9z" fill="#000"/></g>')), {
    x: 3,
    y: 5,
    width: 16,
    height: 16
  })
  assert.equal(inkBox(BLANK), null)
})

test('hasVisibleGeometry：画出来的东西小到看不见，也算空白', () => {
  // loading-v2 末帧：一个 6px 的实心点缩到 0.03 倍，只剩 0.18px
  const speck = wrap('<g transform="matrix(0.03,0,0,0.03,25,25)"><path d="M-3,3L3,-3 -3,-3z" fill="#000"/></g>')
  assert.ok(Math.abs(inkBox(speck).width - 0.18) < 1e-9, `应该宽 0.18，实际 ${inkBox(speck).width}`)
  assert.equal(hasVisibleGeometry(speck), false)
})

test('inkBox：描边要算进去（loading-v3 的转圈点是一段 0.18px 的线，配 6px 粗的圆头）', () => {
  const box = inkBox(wrap('<path d="M3,3C3,3 3,3.062 3,3.18" fill-opacity="0" stroke="#000" stroke-width="6"/>'))
  // 两侧各多出 3；圆头在线的两端也各多出 3
  assert.ok(Math.abs(box.width - 6) < 1e-6, `宽度应该是 6，实际 ${box.width}`)
  assert.ok(Math.abs(box.height - 6.18) < 1e-6, `高度应该是 6.18，实际 ${box.height}`)
  assert.ok(Math.abs(box.x) < 1e-6 && Math.abs(box.y) < 1e-6, `左边和上边应该贴着 0，实际 (${box.x}, ${box.y})`)
  assert.equal(hasVisibleGeometry(wrap('<path d="M3,3C3,3 3,3.062 3,3.18" stroke="#000" stroke-width="6"/>')), true)
})

test('inkBox：描边宽度跟着 transform 一起缩放', () => {
  // 长 1 的线放大 2 倍是 2；描边 2 放大后是 4，两端各多出 2
  const box = inkBox(wrap('<g transform="matrix(2,0,0,2,10,10)"><path d="M0 0L1 0" stroke="#000" stroke-width="2"/></g>'))
  assert.ok(Math.abs(box.width - 6) < 1e-6, `宽度应该是 6，实际 ${box.width}`)
  assert.ok(Math.abs(box.height - 4) < 1e-6, `高度应该是 4，实际 ${box.height}`)
})

test('hasVisibleGeometry：这一帧有没有画出来的东西', () => {
  assert.equal(hasVisibleGeometry(BLANK), false)
  assert.equal(hasVisibleGeometry(wrap('<path d="M0 0" stroke="#000"/>')), false)
  assert.equal(hasVisibleGeometry(DRAWN), true)
  assert.equal(hasVisibleGeometry(wrap('<path d="M1 1L9 9 1 9z" fill="#000"/>')), true)
})

/* ---------- 渲染某一帧 ---------- */

test('renderIconFrames：返回首帧、末帧、中间帧的 SVG；自动生成的 id 归一化，每次渲染结果一样', () => {
  const { animation } = readIconData('heart')
  const frames = renderIconFrames(animation)
  for (const svg of [frames.start, frames.end, frames.mid]) {
    assert.match(svg, /^<svg viewBox="0 0 32 32"/)
    assert.match(svg, /<clipPath id="__clip">/)
    assert.match(svg, /clip-path="url\(#__clip\)"/)
  }
  assert.deepEqual(renderIconFrames(animation), frames)
})

test('renderIconFrames：heart 首帧空心、末帧实心，中间帧已经在过渡', () => {
  const { start, end, mid } = renderIconFrames(readIconData('heart').animation)
  assert.notEqual(start, end)
  // 首帧只有描边那一圈看得见；末帧多出实心那块
  assert.equal(svgToSketch(start).length, 1)
  assert.equal(svgToSketch(end).length, 2)
  assert.equal(svgToSketch(mid).length, 2)
})

test('renderIconFrames：首末两帧一样的图标（chevron-left），start 和 end 相同', () => {
  const { start, end } = renderIconFrames(readIconData('chevron-left').animation)
  assert.equal(start, end)
})

test('renderIconFrames：动画数据不对时抛错', () => {
  assert.throws(() => renderIconFrames({}), /Lottie/)
})

/* ---------- 几帧 → 索引条目 ---------- */

test('collectSketchEntries：首末两帧一样只建一条，不一样各建一条', () => {
  const other = wrap('<path d="M1 9L9 1" stroke="#000"/>')
  assert.deepEqual(collectSketchEntries('same', [DRAWN, DRAWN]), [{ id: 'same', svg: DRAWN }])
  assert.deepEqual(collectSketchEntries('toggle', [DRAWN, other]), [
    { id: 'toggle', svg: DRAWN },
    { id: 'toggle#end', svg: other }
  ])
})

test('collectSketchEntries：空白的帧不进索引，第一条条目的 id 就是图标名', () => {
  const other = wrap('<path d="M1 9L9 1" stroke="#000"/>')
  assert.deepEqual(collectSketchEntries('drawn-at-end', [BLANK, other]), [{ id: 'drawn-at-end', svg: other }])
  assert.deepEqual(collectSketchEntries('nothing', [BLANK, BLANK]), [])
})

/* ---------- 整个索引（用真实数据建一次，后面几个测试共用） ---------- */

const built = buildSketchIndex()

test('buildSketchIndex：每个图标都有条目，id 不重复；首末两帧不同时才多一条 #end', async () => {
  const { entries } = await built
  const { icons } = readCatalog()
  const ids = new Set(entries.map(entry => entry.id))

  assert.equal(ids.size, entries.length, '条目 id 不重复')
  for (const { name } of icons) assert.ok(ids.has(name), `${name} 没有条目`)

  const ends = entries.filter(entry => entry.id.endsWith('#end'))
  assert.ok(ends.length > 0, '应该有首末两帧不同的图标')
  assert.ok(ends.length < icons.length, '不应该每个图标都多一条')
  for (const entry of ends) assert.ok(ids.has(iconNameOf(entry.id)), `${entry.id} 没有对应的首帧条目`)
})

test('buildSketchIndex：空白的帧没有进索引', async () => {
  const { entries, midFrame } = await built
  const byId = new Map(entries.map(entry => [entry.id, entry]))

  // checkmark 首帧什么都没画：只有一条，用的是末帧的画面
  assert.equal(byId.get('checkmark').svg, renderIconFrames(readIconData('checkmark').animation).end)
  assert.equal(byId.has('checkmark#end'), false)

  // 首末两帧都是空的（loading-v2 是点都缩成了 0）：退而用中间帧
  for (const name of ['loading', 'loading-v2']) {
    assert.equal(byId.get(name).svg, renderIconFrames(readIconData(name).animation).mid, name)
    assert.equal(byId.has(`${name}#end`), false, name)
  }
  assert.ok(midFrame.includes('loading-v2'), 'loading-v2 应该记在「用了中间帧」的名单里')
  assert.equal(midFrame.length, 5, `用了中间帧的正好是这 5 个：${midFrame.join(' ')}`)
})

test('buildSketchIndex：每一帧都有看得见的画面的图标，首末两帧各建一条（loading-v3 是转圈的点）', async () => {
  const { entries, midFrame } = await built
  const ids = entries.map(entry => entry.id)
  assert.ok(ids.includes('loading-v3') && ids.includes('loading-v3#end'))
  assert.equal(midFrame.includes('loading-v3'), false)
})

test('buildSketchIndex：每条不超过 220 字节，体积不会悄悄涨上去', async () => {
  const { entries, buffer } = await built
  assert.ok(buffer.byteLength > 0)
  assert.ok(buffer.byteLength < entries.length * 220, `${entries.length} 条占了 ${buffer.byteLength} 字节`)
})

test('buildSketchIndex：序列化后读得回来，条目顺序不变', async () => {
  const { entries, buffer } = await built
  assert.deepEqual([...parseSketchIndex(buffer).ids], entries.map(entry => entry.id))
})

test('buildSketchIndex：每一帧拿自己去查，自己的分数都接近满分', async () => {
  const { entries, buffer } = await built
  const index = parseSketchIndex(buffer)
  for (const entry of entries) {
    const self = match(index, entry.svg, { limit: index.ids.length }).find(m => m.id === entry.id)
    assert.ok(self, `${entry.id} 查不到自己`)
    assert.ok(self.score > 0.99, `${entry.id} 查自己的分数只有 ${self.score}`)
  }
})

/* ---------- 准确率回归 ---------- */

/**
 * 照着每个条目的画面描一遍（带手抖），看能不能把原图标找回来。
 * 这不是真人手写的准确率，只是同一批「笔迹」下的回归基线：
 * 图标数据、取帧方式、匹配库升级之后，命中率的涨跌都能看出来。
 */
function recall(entries, index, seed) {
  let top1 = 0
  let top5 = 0
  const missed = []
  for (const [i, entry] of entries.entries()) {
    const hits = searchSketch(index, svgToSketch(entry.svg, { seed: seed + i }), { limit: 600 })
    const rank = hits.findIndex(hit => hit.name === iconNameOf(entry.id))
    if (rank === 0) top1 += 1
    if (rank !== -1 && rank < 5) top5 += 1
    else missed.push(entry.id)
  }
  return { n: entries.length, top1, top5, missed }
}

const percent = (a, b) => `${Math.round((100 * a) / b)}%`

test('准确率回归：照着图标描一遍（带手抖），绝大多数能在前 5 名里找回', async () => {
  const { entries, buffer } = await built
  const index = parseSketchIndex(buffer)
  const isEnd = entry => entry.id.endsWith('#end')

  const first = recall(entries.filter(entry => !isEnd(entry)), index, 1000)
  const last = recall(entries.filter(isEnd), index, 5000)

  // 2026-12-16 的实测：首帧第 1 名 86%、前 5 名 98%；末帧第 1 名 80%、前 5 名 96%。
  // 阈值各留约 6 个点：图标变多（干扰项变多）不至于误报，取帧取错、匹配库变了则会报出来。
  assert.ok(
    first.top5 / first.n >= 0.95,
    `首帧：第 1 名 ${percent(first.top1, first.n)}，前 5 名 ${percent(first.top5, first.n)}；没进前 5：${first.missed.join(' ')}`
  )
  assert.ok(
    first.top1 / first.n >= 0.8,
    `首帧排第 1 的只有 ${percent(first.top1, first.n)}（前 5 名 ${percent(first.top5, first.n)}）`
  )
  assert.ok(
    last.top5 / last.n >= 0.9,
    `末帧：第 1 名 ${percent(last.top1, last.n)}，前 5 名 ${percent(last.top5, last.n)}；没进前 5：${last.missed.join(' ')}`
  )
  assert.ok(
    last.top1 / last.n >= 0.72,
    `末帧排第 1 的只有 ${percent(last.top1, last.n)}（前 5 名 ${percent(last.top5, last.n)}）`
  )
})
