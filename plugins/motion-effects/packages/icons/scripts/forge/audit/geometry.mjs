import { parseSvgPath } from '../svg-path.mjs'
import { ensureDocument } from './render.mjs'

const GRID = 32
const MOTION_SAMPLES = 32
const IDENTITY = [1, 0, 0, 1, 0, 0]

function multiply(m1, m2) {
  const [a1, b1, c1, d1, e1, f1] = m1
  const [a2, b2, c2, d2, e2, f2] = m2
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ]
}

function applyPoint(matrix, point) {
  const [a, b, c, d, e, f] = matrix
  return [a * point[0] + c * point[1] + e, b * point[0] + d * point[1] + f]
}

function matrixScale(matrix) {
  const [a, b, c, d] = matrix
  const det = Math.abs(a * d - b * c)
  if (det > 1e-12)
    return Math.sqrt(det)
  return Math.max(Math.hypot(a, b), Math.hypot(c, d), 1e-9)
}

function parseMatrix(transform) {
  if (!transform)
    return IDENTITY
  const match = /^matrix\(([^)]+)\)$/.exec(transform.trim())
  if (!match)
    throw new Error(`不支持的 transform：${transform}`)
  const values = match[1].split(',').map(Number)
  if (values.length !== 6 || values.some(value => !Number.isFinite(value)))
    throw new Error(`无效的 transform：${transform}`)
  return values
}

function attrNumber(element, name, fallback) {
  const value = element.getAttribute(name)
  if (value === null || value.trim() === '')
    return fallback
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function canonicalColor(value) {
  if (value === null || value === undefined)
    return 'rgb(0,0,0)'
  const text = String(value).trim().toLowerCase()
  const functional = /^rgb\(([^)]+)\)$/.exec(text)
  if (functional) {
    const channels = functional[1].split(',').map(part => Math.round(Number(part.trim())))
    if (channels.length === 3 && channels.every(Number.isFinite))
      return `rgb(${channels.join(',')})`
  }
  if (text === 'black')
    return 'rgb(0,0,0)'
  if (text === 'white')
    return 'rgb(255,255,255)'
  if (text.startsWith('#')) {
    const hex = text.slice(1)
    if (hex.length === 3) {
      const channels = [...hex].map(char => Number.parseInt(char + char, 16))
      return `rgb(${channels.join(',')})`
    }
    if (hex.length === 6) {
      const channels = [0, 2, 4].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16))
      return `rgb(${channels.join(',')})`
    }
  }
  return text
}

function sampleSubpaths(subpaths, matrix) {
  const polylines = []
  for (const subpath of subpaths) {
    const count = subpath.vertices.length
    if (count < 2)
      continue
    const line = []
    const segmentCount = subpath.closed ? count : count - 1
    for (let i = 0; i < segmentCount; i += 1) {
      const start = subpath.vertices[i]
      const end = subpath.vertices[(i + 1) % count]
      const p0 = applyPoint(matrix, start.v)
      const p3 = applyPoint(matrix, end.v)
      const straight = start.o[0] === 0 && start.o[1] === 0 && end.i[0] === 0 && end.i[1] === 0
      if (line.length === 0)
        line.push(p0)
      if (straight) {
        line.push(p3)
        continue
      }
      const c1 = applyPoint(matrix, [start.v[0] + start.o[0], start.v[1] + start.o[1]])
      const c2 = applyPoint(matrix, [end.v[0] + end.i[0], end.v[1] + end.i[1]])
      const steps = 12
      for (let s = 1; s <= steps; s += 1) {
        const t = s / steps
        const mt = 1 - t
        const x = mt * mt * mt * p0[0] + 3 * mt * mt * t * c1[0] + 3 * mt * t * t * c2[0] + t * t * t * p3[0]
        const y = mt * mt * mt * p0[1] + 3 * mt * mt * t * c1[1] + 3 * mt * t * t * c2[1] + t * t * t * p3[1]
        line.push([x, y])
      }
    }
    if (line.length >= 2)
      polylines.push(line)
  }
  return polylines
}

function pointInRings(point, rings, evenOdd) {
  const [x, y] = point
  if (evenOdd) {
    let inside = false
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
        const [xi, yi] = ring[i]
        const [xj, yj] = ring[j]
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
          inside = !inside
      }
    }
    return inside
  }
  let winding = 0
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[i]
      const b = ring[(i + 1) % ring.length]
      if (a[1] <= y) {
        if (b[1] > y && (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]) > 0)
          winding += 1
      }
      else if (b[1] <= y && (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]) < 0) {
        winding -= 1
      }
    }
  }
  return winding !== 0
}

function closedRings(polylines) {
  return polylines.map((line) => {
    const first = line[0]
    const last = line[line.length - 1]
    return first[0] === last[0] && first[1] === last[1] ? line : [...line, first]
  })
}

function markFill(occupancy, rings, evenOdd, bounds, size) {
  const cell = size / GRID
  const minCol = Math.max(0, Math.floor(bounds[0] / cell))
  const maxCol = Math.min(GRID - 1, Math.floor(bounds[2] / cell))
  const minRow = Math.max(0, Math.floor(bounds[1] / cell))
  const maxRow = Math.min(GRID - 1, Math.floor(bounds[3] / cell))
  for (let row = minRow; row <= maxRow; row += 1) {
    for (let col = minCol; col <= maxCol; col += 1) {
      const center = [(col + 0.5) * cell, (row + 0.5) * cell]
      if (pointInRings(center, rings, evenOdd))
        occupancy[row * GRID + col] = 1
    }
  }
}

function markStroke(occupancy, polylines, radius, size, limit = null) {
  const cell = size / GRID
  const reach = radius + cell * 0.5
  const mark = (x, y) => {
    // 落在图层裁剪区域之外的区段看不见，不参与占用
    if (limit && (x < limit[0] - reach || x > limit[2] + reach || y < limit[1] - reach || y > limit[3] + reach))
      return
    const minCol = Math.max(0, Math.floor((x - reach) / cell))
    const maxCol = Math.min(GRID - 1, Math.floor((x + reach) / cell))
    const minRow = Math.max(0, Math.floor((y - reach) / cell))
    const maxRow = Math.min(GRID - 1, Math.floor((y + reach) / cell))
    for (let row = minRow; row <= maxRow; row += 1) {
      for (let col = minCol; col <= maxCol; col += 1) {
        const cx = (col + 0.5) * cell
        const cy = (row + 0.5) * cell
        if (Math.hypot(cx - x, cy - y) <= reach)
          occupancy[row * GRID + col] = 1
      }
    }
  }
  const step = cell / 2
  for (const line of polylines) {
    for (let i = 0; i < line.length - 1; i += 1) {
      const [x1, y1] = line[i]
      const [x2, y2] = line[i + 1]
      const length = Math.hypot(x2 - x1, y2 - y1)
      const samples = Math.max(1, Math.ceil(length / step))
      for (let s = 0; s <= samples; s += 1) {
        const t = samples === 0 ? 0 : s / samples
        mark(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)
      }
    }
  }
}

function uniformSamples(polylines) {
  const segments = []
  let total = 0
  for (const line of polylines) {
    for (let i = 0; i < line.length - 1; i += 1) {
      const a = line[i]
      const b = line[i + 1]
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (length > 0) {
        segments.push({ a, b, length, start: total })
        total += length
      }
    }
  }
  if (segments.length === 0) {
    const first = polylines.flat()[0]
    return first ? [first] : []
  }
  const points = []
  let segmentIndex = 0
  for (let i = 0; i < MOTION_SAMPLES; i += 1) {
    const target = (i / (MOTION_SAMPLES - 1)) * total
    while (segmentIndex < segments.length - 1 && target > segments[segmentIndex].start + segments[segmentIndex].length)
      segmentIndex += 1
    const segment = segments[segmentIndex]
    const local = segment.length === 0 ? 0 : (target - segment.start) / segment.length
    points.push([
      segment.a[0] + (segment.b[0] - segment.a[0]) * local,
      segment.a[1] + (segment.b[1] - segment.a[1]) * local,
    ])
  }
  return points
}

/** 一组折线的外接框（可向外扩 pad） */
function polylineBounds(polylines, pad = 0) {
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  for (const line of polylines) {
    for (const [x, y] of line) {
      minX = Math.min(minX, x)
      minY = Math.min(minY, y)
      maxX = Math.max(maxX, x)
      maxY = Math.max(maxY, y)
    }
  }
  return [minX - pad, minY - pad, maxX + pad, maxY + pad]
}

/** 两个外接框的交集；不相交时返回 null */
function intersectBounds(a, b) {
  const minX = Math.max(a[0], b[0])
  const minY = Math.max(a[1], b[1])
  const maxX = Math.min(a[2], b[2])
  const maxY = Math.min(a[3], b[3])
  return minX <= maxX && minY <= maxY ? [minX, minY, maxX, maxY] : null
}

/** 裁剪区域里没有任何图形：引用它的图层整块不可见 */
const EMPTY_CLIP = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY]

/**
 * 裁剪/遮罩元素里所有图形的外接框，乘上引用它的那个图层的矩阵。
 * 不求裁剪区域的具体形状，只按外接框近似——足以判断图形有没有被整块裁掉。
 */
function clipBoundsOf(clipElement, matrix) {
  let bounds = null
  const collect = (element, local) => {
    const next = multiply(local, parseMatrix(element.getAttribute('transform')))
    const tag = element.localName
    let box = null
    if (tag === 'path') {
      const subpaths = parseSvgPath(element.getAttribute('d') ?? '').filter(subpath => subpath.vertices.length >= 2)
      const polylines = sampleSubpaths(subpaths, next)
      if (polylines.length > 0)
        box = polylineBounds(polylines)
    }
    else if (tag === 'rect') {
      const x = attrNumber(element, 'x', 0)
      const y = attrNumber(element, 'y', 0)
      const [first, second] = [[x, y], [x + attrNumber(element, 'width', 0), y + attrNumber(element, 'height', 0)]]
        .map(point => applyPoint(next, point))
      box = [
        Math.min(first[0], second[0]),
        Math.min(first[1], second[1]),
        Math.max(first[0], second[0]),
        Math.max(first[1], second[1]),
      ]
    }
    if (box) {
      bounds = bounds
        ? [Math.min(bounds[0], box[0]), Math.min(bounds[1], box[1]), Math.max(bounds[2], box[2]), Math.max(bounds[3], box[3])]
        : box
    }
    for (const child of element.children)
      collect(child, next)
  }
  for (const child of clipElement.children)
    collect(child, matrix)
  return bounds
}

/**
 * 解析播放器渲染出的单帧 SVG，换算成画布空间的几何/样式统计。
 */
export function analyzeFrame(svg, { size = 32 } = {}) {
  const document = ensureDocument()
  const Parser = document.defaultView?.DOMParser ?? globalThis.DOMParser
  const parsed = new Parser().parseFromString(svg, 'image/svg+xml')
  const root = parsed.documentElement
  if (!root || root.localName === 'parsererror' || parsed.querySelector('parsererror'))
    throw new Error('渲染帧 SVG 解析失败')
  const viewBox = (root.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number)
  const canvasSize = Number.isFinite(viewBox[2]) && viewBox[2] > 0 ? viewBox[2] : size

  const occupancy = new Uint8Array(GRID * GRID)
  const colors = new Set()
  const fillColors = new Set()
  const strokeWidths = []
  const styleParts = []
  const pathSamples = []
  let pathCount = 0
  let bounds = null

  const includeBounds = (next) => {
    if (!bounds) {
      bounds = [...next]
      return
    }
    bounds[0] = Math.min(bounds[0], next[0])
    bounds[1] = Math.min(bounds[1], next[1])
    bounds[2] = Math.max(bounds[2], next[2])
    bounds[3] = Math.max(bounds[3], next[3])
  }

  const byId = new Map([...root.querySelectorAll('[id]')].map(element => [element.getAttribute('id'), element]))

  const visit = (element, alpha, matrix, clip) => {
    const tag = element.localName
    if (tag === 'defs' || tag === 'title' || tag === 'desc')
      return
    if ((element.getAttribute('display') ?? '') === 'none')
      return
    const nextAlpha = alpha * attrNumber(element, 'opacity', 1)
    if (nextAlpha <= 0)
      return
    const nextMatrix = multiply(matrix, parseMatrix(element.getAttribute('transform')))
    // 图层的裁剪/遮罩让画布外的部分看不见。根节点的画布裁剪除外：出界检测靠的就是画布外的部分
    let nextClip = clip
    const reference = (element.getAttribute('clip-path') ?? element.getAttribute('mask') ?? '').match(/^url\(#([^)]+)\)$/)
    if (reference && element.parentElement !== root) {
      const clipElement = byId.get(reference[1])
      const cut = clipElement ? clipBoundsOf(clipElement, nextMatrix) : null
      nextClip = cut ? ((clip ? intersectBounds(clip, cut) : cut) ?? EMPTY_CLIP) : EMPTY_CLIP
    }
    if (tag !== 'path') {
      for (const child of element.children)
        visit(child, nextAlpha, nextMatrix, nextClip)
      return
    }

    const d = element.getAttribute('d') ?? ''
    const subpaths = parseSvgPath(d).filter(subpath => subpath.vertices.length >= 2)
    if (subpaths.length === 0)
      return
    const fillAttr = element.getAttribute('fill')
    const fillVisible = fillAttr !== 'none'
      && nextAlpha * attrNumber(element, 'fill-opacity', 1) > 0
    const strokeAttr = element.getAttribute('stroke')
    const strokeWidthAttr = attrNumber(element, 'stroke-width', 1)
    const strokeWidth = strokeWidthAttr * matrixScale(nextMatrix)
    const strokeVisible = strokeAttr !== null && strokeAttr !== 'none'
      && nextAlpha * attrNumber(element, 'stroke-opacity', 1) > 0
      && strokeWidth > 0
    if (!fillVisible && !strokeVisible)
      return
    const polylines = sampleSubpaths(subpaths, nextMatrix)
    if (polylines.length === 0)
      return
    // 被裁剪整个挡住的 path 不算可见图形
    const visible = nextClip ? intersectBounds(polylineBounds(polylines, strokeVisible ? strokeWidth / 2 : 0), nextClip) : true
    if (!visible)
      return
    pathCount += 1

    const fillAlpha = nextAlpha * attrNumber(element, 'fill-opacity', 1)
    const strokeAlpha = nextAlpha * attrNumber(element, 'stroke-opacity', 1)
    const fillColor = canonicalColor(fillAttr)
    const strokeColor = canonicalColor(strokeAttr)
    const rings = closedRings(polylines)

    if (fillVisible) {
      colors.add(fillColor)
      fillColors.add(fillColor)
      const evenOdd = element.getAttribute('fill-rule') === 'evenodd'
      const box = polylineBounds(polylines)
      const shown = nextClip ? intersectBounds(box, nextClip) : box
      if (shown)
        markFill(occupancy, rings, evenOdd, shown, canvasSize)
      styleParts.push(`f:${fillColor}:${Math.round(fillAlpha * 100) / 100}`)
      if (shown)
        includeBounds(shown)
    }
    if (strokeVisible) {
      colors.add(strokeColor)
      markStroke(occupancy, polylines, strokeWidth / 2, canvasSize, nextClip)
      const roundedWidth = Math.round(strokeWidth * 100) / 100
      strokeWidths.push(roundedWidth)
      styleParts.push(`s:${strokeColor}:${Math.round(strokeAlpha * 100) / 100}:${roundedWidth}`)
      const box = polylineBounds(polylines, strokeWidth / 2)
      const shown = nextClip ? intersectBounds(box, nextClip) : box
      if (shown)
        includeBounds(shown)
    }
    pathSamples.push(uniformSamples(polylines))
  }

  for (const child of root.children)
    visit(child, 1, IDENTITY, null)

  if (pathCount === 0) {
    return {
      bounds: null,
      center: null,
      size: [0, 0],
      pathCount: 0,
      strokeWidths: [],
      colors: [],
      fillColors: [],
      geometrySignature: 'empty',
      pathSamples: [],
    }
  }
  const uniqueWidths = [...new Set(strokeWidths)].sort((a, b) => a - b)
  const uniqueColors = [...colors].sort()
  const signature = `${Array.from(occupancy).join('')}|${styleParts.join('||')}`
  return {
    bounds,
    center: [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2],
    size: [bounds[2] - bounds[0], bounds[3] - bounds[1]],
    pathCount,
    strokeWidths: uniqueWidths,
    colors: uniqueColors,
    fillColors: [...fillColors].sort(),
    geometrySignature: signature,
    pathSamples,
  }
}