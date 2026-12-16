/**
 * 画图搜索的纯逻辑：手写的几笔 → 最像的图标，按相似度排好。
 *
 * 构建脚本（scripts/build-sketch-index.mjs）、测试、图标页三处共用，所以这里不依赖 Vue、不碰 DOM。
 * 匹配引擎是 sketch-svg-match（antfu，MIT，零依赖）：把笔画和图标都光栅化后比形状，
 * 画布多大、画在哪个位置都不影响结果。类型见 sketchSearch.d.mts。
 */
import { deserializeIndex, isSketchIndexBuffer, match } from 'sketch-svg-match'

/** 末帧条目的后缀：一个图标首末两帧长得不一样时，两帧各建一条索引 */
export const END_SUFFIX = '#end'

/** 画图模式下网格里最多摆多少个候选 */
export const MAX_HITS = 48

/** 一笔至少要两个点才算画过，单个点当作误触 */
const MIN_POINTS = 2

/** 一笔的宽和高都不到这么多 CSS 像素，就是拿笔点了一下，不算画过 */
const MIN_SPAN = 2

/** 图标在索引里的条目 id。第二帧（末帧）的条目带 `#end` 后缀 */
export function entryId(name, frame = 'start') {
  return frame === 'end' ? name + END_SUFFIX : name
}

/** 从条目 id 取回图标名（末帧条目的后缀去掉） */
export function iconNameOf(id) {
  return id.endsWith(END_SUFFIX) ? id.slice(0, -END_SUFFIX.length) : id
}

/**
 * 追加一笔。不改原数组；这一笔是误触（点太少，或者挤在原地没画开）时原样返回。
 * 误触留下的小点会算进查询的形状里，把匹配分数拉低，所以要在入口丢掉。
 */
export function appendStroke(strokes, points) {
  if (points.length < MIN_POINTS) return strokes
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const [x, y] of points) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  // 细长的线（高或宽为 0）是正常笔画，所以是「宽高都太小」才丢
  if (maxX - minX < MIN_SPAN && maxY - minY < MIN_SPAN) return strokes
  return [...strokes, points]
}

/** 撤销最后一笔。不改原数组 */
export function undoStroke(strokes) {
  return strokes.slice(0, -1)
}

/**
 * 条目是按分数从高到低进来的：同一个图标首末两帧都可能命中，只留它分数最高的那一条。
 */
function toIconHits(matches) {
  const best = new Map()
  for (const { id, score } of matches) {
    const name = iconNameOf(id)
    if (!best.has(name)) best.set(name, { name, score })
  }
  return [...best.values()]
}

/**
 * 找出和这几笔最像的图标，按相似度从高到低。
 *
 * `options.names`：只在这些图标里找（分类、关键词筛剩下的那些）；
 * `options.limit`：最多返回几个图标。
 */
export function searchSketch(index, strokes, options = {}) {
  if (!strokes.length) return []
  const { names, limit = MAX_HITS } = options

  let filterIds
  if (names) {
    const allowed = new Set(names)
    filterIds = new Set(index.ids.filter(id => allowed.has(iconNameOf(id))))
    // 这些图标一个都不在索引里（或索引是旧的），不用再比了
    if (!filterIds.size) return []
  }

  // 一个图标最多占两条（首帧、末帧），要多取一些，合并后才够 limit 个图标
  const matches = match(index, strokes, { limit: limit * 2, mirror: true, filterIds })
  return toIconHits(matches).slice(0, limit)
}

/** 把索引文件的字节还原成可查询的索引。内容不对时抛错 */
export function parseSketchIndex(bytes) {
  if (!isSketchIndexBuffer(bytes)) throw new Error('拿到的不是画图索引文件')
  return deserializeIndex(bytes)
}

/** 已经在请求或请求成功的索引，按地址记一笔，反复进出画图模式不用重新下载 */
const loaded = new Map()

/** 下载并还原索引。同一个地址只请求一次；请求失败不缓存，下次再试 */
export function loadSketchIndex(url) {
  let pending = loaded.get(url)
  if (!pending) {
    pending = fetch(url)
      .then(response => {
        if (!response.ok) throw new Error(`画图索引请求失败：${response.status}`)
        return response.arrayBuffer()
      })
      .then(parseSketchIndex)
      .catch(error => {
        loaded.delete(url)
        throw error
      })
    loaded.set(url, pending)
  }
  return pending
}
