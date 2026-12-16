import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createIndex, serializeIndex } from 'sketch-svg-match'
import {
  MAX_HITS,
  appendStroke,
  entryId,
  iconNameOf,
  loadSketchIndex,
  parseSketchIndex,
  searchSketch,
  undoStroke
} from '../.vitepress/theme/utils/sketchSearch.mjs'

/* ---------- 测试用的小索引：四个形状差别很大的图标，toggle 首末两帧各一条 ---------- */

const stroke = 'fill="none" stroke="#000" stroke-width="2"'
const svg = d => `<svg viewBox="0 0 24 24"><path ${stroke} d="${d}"/></svg>`

const index = createIndex([
  { id: 'plus', svg: svg('M12 5v14M5 12h14') },
  { id: 'circle', svg: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" ${stroke}/></svg>` },
  { id: 'arrow', svg: svg('M5 12h14M13 5l7 7-7 7') },
  { id: entryId('toggle'), svg: svg('M5 12l5 5 9-10') },
  { id: entryId('toggle', 'end'), svg: svg('M6 6l12 12M18 6L6 18') }
])

/** 画在 600×600 画布正中间的一个叉（故意不用图标的坐标和尺寸） */
const cross = [
  [
    [200, 200],
    [400, 400]
  ],
  [
    [400, 200],
    [200, 400]
  ]
]

const plus = [
  [
    [300, 60],
    [300, 540]
  ],
  [
    [60, 300],
    [540, 300]
  ]
]

const names = hits => hits.map(hit => hit.name)

/* ---------- 条目 id ---------- */

test('entryId：首帧条目就是图标名，末帧条目带 #end 后缀', () => {
  assert.equal(entryId('heart'), 'heart')
  assert.equal(entryId('heart', 'end'), 'heart#end')
})

test('iconNameOf：从条目 id 取回图标名，末帧的后缀去掉', () => {
  assert.equal(iconNameOf('heart'), 'heart')
  assert.equal(iconNameOf('heart#end'), 'heart')
})

/* ---------- 笔画栈 ---------- */

test('appendStroke：追加一笔，返回新数组，原数组不动', () => {
  const before = [[[10, 10], [20, 20]]]
  const after = appendStroke(before, [[30, 30], [40, 40]])
  assert.equal(after.length, 2)
  assert.deepEqual(after[1], [[30, 30], [40, 40]])
  assert.equal(before.length, 1)
})

test('appendStroke：只有一个点的笔画是误触，丢弃并原样返回', () => {
  const before = [[[10, 10], [20, 20]]]
  const after = appendStroke(before, [[30, 30]])
  assert.equal(after, before)
})

test('appendStroke：空数组同样丢弃', () => {
  const before = []
  assert.equal(appendStroke(before, []), before)
})

test('appendStroke：几个点挤在不到 2px 里的笔画也是误触，丢弃', () => {
  const before = []
  assert.equal(appendStroke(before, [[10, 10], [10, 10]]), before)
  assert.equal(appendStroke(before, [[10, 10], [11, 10.4], [10.6, 11.5]]), before)
})

test('appendStroke：细长的笔画要保留，不能只看宽高里较小的那一边', () => {
  // 一条 40px 的横线，高度为 0
  assert.equal(appendStroke([], [[10, 10], [50, 10]]).length, 1)
})

test('undoStroke：去掉最后一笔；没有笔画时还是空数组', () => {
  const strokes = [[[10, 10], [20, 20]], [[30, 30], [40, 40]]]
  assert.deepEqual(undoStroke(strokes), [[[10, 10], [20, 20]]])
  assert.deepEqual(undoStroke([]), [])
})

/* ---------- 匹配 ---------- */

test('searchSketch：没有笔画时返回空数组', () => {
  assert.deepEqual(searchSketch(index, []), [])
})

test('searchSketch：按形状匹配，和画布大小、位置无关', () => {
  assert.equal(names(searchSketch(index, cross))[0], 'toggle')
  assert.equal(names(searchSketch(index, plus))[0], 'plus')
})

test('searchSketch：镜像着画也能命中', () => {
  // 箭头朝左：箭杆从右往左，箭头两撇落在左端
  const arrowLeft = [
    [
      [540, 300],
      [60, 300]
    ],
    [
      [130, 230],
      [60, 300],
      [130, 370]
    ]
  ]
  assert.equal(names(searchSketch(index, arrowLeft))[0], 'arrow')
})

test('searchSketch：同一图标的首帧和末帧合并成一条结果，不重复', () => {
  const hits = searchSketch(index, cross)
  assert.equal(new Set(names(hits)).size, hits.length, '同一个图标只出现一次')
  assert.ok(names(hits).includes('toggle'))
})

test('searchSketch：结果按分数从高到低，分数在 0 到 1 之间', () => {
  const hits = searchSketch(index, cross)
  for (let i = 1; i < hits.length; i++) assert.ok(hits[i - 1].score >= hits[i].score)
  for (const hit of hits) {
    assert.ok(hit.score >= 0 && hit.score <= 1, `${hit.name} 的分数 ${hit.score} 超出范围`)
  }
})

test('searchSketch：names 限定只在指定图标里找', () => {
  assert.deepEqual(names(searchSketch(index, plus, { names: ['circle'] })), ['circle'])
  assert.deepEqual(names(searchSketch(index, plus, { names: new Set(['arrow', 'plus']) })).sort(), ['arrow', 'plus'])
})

test('searchSketch：names 里一个图标都不在索引里时返回空数组', () => {
  assert.deepEqual(searchSketch(index, plus, { names: ['not-exist'] }), [])
})

test('searchSketch：最多返回 limit 个图标，默认 48 个', () => {
  assert.equal(MAX_HITS, 48)
  assert.ok(searchSketch(index, cross, { limit: 2 }).length <= 2)
})

/* ---------- 索引文件的读取 ---------- */

test('parseSketchIndex：读回序列化后的索引，条目和内容与原索引一致', () => {
  const restored = parseSketchIndex(serializeIndex(index))
  assert.deepEqual([...restored.ids], [...index.ids])
  assert.deepEqual(names(searchSketch(restored, cross)), names(searchSketch(index, cross)))
})

test('parseSketchIndex：接受 Uint8Array，不是索引文件时抛错', () => {
  const bytes = new Uint8Array(serializeIndex(index))
  assert.deepEqual([...parseSketchIndex(bytes).ids], [...index.ids])
  assert.throws(() => parseSketchIndex(new TextEncoder().encode('<html>404</html>')), /画图索引/)
  assert.throws(() => parseSketchIndex(new Uint8Array(3)), /画图索引/)
})

test('loadSketchIndex：同一个地址只请求一次，两次拿到的是同一份索引', async t => {
  const body = serializeIndex(index)
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1
    return new Response(body, { status: 200 })
  })

  const [a, b] = await Promise.all([loadSketchIndex('/sketch-index.bin'), loadSketchIndex('/sketch-index.bin')])
  assert.equal(a, b)
  assert.equal(calls, 1)
  assert.equal(names(searchSketch(a, cross))[0], 'toggle')
})

test('loadSketchIndex：地址变了会重新请求', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(serializeIndex(index)))
  const a = await loadSketchIndex('/a.bin')
  const b = await loadSketchIndex('/b.bin')
  assert.notEqual(a, b)
})

test('loadSketchIndex：请求失败时抛错，下次再试会重新请求', async t => {
  let fail = true
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1
    return fail ? new Response('nope', { status: 404 }) : new Response(serializeIndex(index))
  })

  await assert.rejects(loadSketchIndex('/missing.bin'), /404/)
  fail = false
  await loadSketchIndex('/missing.bin')
  assert.equal(calls, 2)
})

test('loadSketchIndex：拿到的不是索引文件时抛错', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<html></html>'))
  await assert.rejects(loadSketchIndex('/bad.bin'), /画图索引/)
})
