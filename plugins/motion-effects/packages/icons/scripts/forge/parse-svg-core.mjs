import { shapeToSubpaths } from './svg-path.mjs'

const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon'])
const CONTAINERS = new Set(['g'])
const IGNORED = new Set(['defs', 'title', 'desc', 'metadata'])
const PRESENTATION_ATTRS = [
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'fill-rule',
  'fill-opacity',
  'stroke-opacity',
  'opacity',
  'color',
  'display',
  'visibility',
  'stroke-dasharray',
  'stroke-dashoffset',
]
const STYLE_PROPS = new Set([
  ...PRESENTATION_ATTRS,
  'color',
  'stroke-miterlimit',
  'paint-order',
])
const LINE_CAPS = new Set(['butt', 'round', 'square'])
const LINE_JOINS = new Set(['miter', 'round', 'bevel'])
const FILL_RULES = new Set(['nonzero', 'evenodd'])
const UNSUPPORTED_PAINT_ATTRS = ['clip-path', 'mask', 'filter']
const UNSUPPORTED_STYLE_PROPS = new Set(['clip-path', 'mask', 'filter'])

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

function applyLinear(matrix, vector) {
  const [a, b, c, d] = matrix
  return [a * vector[0] + c * vector[1], b * vector[0] + d * vector[1]]
}

function matrixScale(matrix) {
  const [a, b, c, d] = matrix
  const det = Math.abs(a * d - b * c)
  if (det > 1e-12)
    return Math.sqrt(det)
  return Math.max(Math.hypot(a, b), Math.hypot(c, d), 1e-9)
}

function parseNumberList(text, label) {
  const matches = [...String(text).matchAll(/[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/g)]
  let lastIndex = 0
  const numbers = []
  for (const match of matches) {
    const gap = String(text).slice(lastIndex, match.index)
    if (!/^[\s,]*$/.test(gap))
      throw new SyntaxError(`Invalid numbers in ${label}: "${text}"`)
    const value = Number(match[0])
    if (!Number.isFinite(value))
      throw new SyntaxError(`Invalid numbers in ${label}: "${text}"`)
    numbers.push(value)
    lastIndex = match.index + match[0].length
  }
  if (!/^[\s,]*$/.test(String(text).slice(lastIndex)))
    throw new SyntaxError(`Invalid numbers in ${label}: "${text}"`)
  return numbers
}

function translateMatrix(tx, ty = 0) {
  return [1, 0, 0, 1, tx, ty]
}

/**
 * transform-origin 只接受用户单位（可带 px）。
 * 关键字（center）和百分比依赖参考盒，各浏览器对 SVG 元素的默认值不一致，直接报错。
 */
function parseTransformOrigin(value) {
  if (value === null || String(value).trim() === '')
    return null
  const parts = String(value).trim().split(/[\s,]+/)
  const origin = parts.map(part => parseUnitNumber(part, 'transform-origin'))
  if (origin.length > 2 || origin.includes(undefined))
    throw new Error(`不支持 transform-origin "${value}"：请写成用户单位（如 "5 5"），不要用关键字或百分比`)
  return [origin[0], origin[1] ?? 0]
}

/** 把变换改成绕 origin 进行：T(origin) · M · T(-origin) */
function applyTransformOrigin(matrix, origin) {
  if (!origin)
    return matrix
  return multiply(
    multiply(translateMatrix(origin[0], origin[1]), matrix),
    translateMatrix(-origin[0], -origin[1]),
  )
}

function scaleMatrix(sx, sy = sx) {
  return [sx, 0, 0, sy, 0, 0]
}

function rotateMatrix(degrees, cx = 0, cy = 0) {
  const radians = (degrees * Math.PI) / 180
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  const rotation = [cos, sin, -sin, cos, 0, 0]
  if (cx === 0 && cy === 0)
    return rotation
  return multiply(multiply(translateMatrix(cx, cy), rotation), translateMatrix(-cx, -cy))
}

function parseTransform(value) {
  if (!value || value.trim() === '')
    return IDENTITY
  const regex = /([a-zA-Z]+)\s*\(([^)]*)\)/g
  let match = regex.exec(value)
  let lastIndex = 0
  let matrix = IDENTITY
  while (match) {
    const gap = value.slice(lastIndex, match.index)
    if (!/^[\s,]*$/.test(gap))
      throw new SyntaxError(`Invalid transform "${value}"`)
    const name = match[1].toLowerCase()
    const args = parseNumberList(match[2], `transform ${name}()`)
    let local
    switch (name) {
      case 'translate':
        if (args.length < 1 || args.length > 2)
          throw new SyntaxError(`Invalid translate() in "${value}"`)
        local = translateMatrix(args[0], args[1] ?? 0)
        break
      case 'scale':
        if (args.length < 1 || args.length > 2)
          throw new SyntaxError(`Invalid scale() in "${value}"`)
        local = scaleMatrix(args[0], args[1] ?? args[0])
        break
      case 'rotate':
        if (args.length !== 1 && args.length !== 3)
          throw new SyntaxError(`Invalid rotate() in "${value}"`)
        local = rotateMatrix(args[0], args[1] ?? 0, args[2] ?? 0)
        break
      case 'matrix':
        if (args.length !== 6)
          throw new SyntaxError(`Invalid matrix() in "${value}"`)
        local = args
        break
      case 'skewx':
        if (args.length !== 1)
          throw new SyntaxError(`Invalid skewX() in "${value}"`)
        local = [1, 0, Math.tan((args[0] * Math.PI) / 180), 1, 0, 0]
        break
      case 'skewy':
        if (args.length !== 1)
          throw new SyntaxError(`Invalid skewY() in "${value}"`)
        local = [1, Math.tan((args[0] * Math.PI) / 180), 0, 1, 0, 0]
        break
      default:
        throw new Error(`Unsupported SVG transform "${match[1]}"`)
    }
    matrix = multiply(matrix, local)
    lastIndex = regex.lastIndex
    match = regex.exec(value)
  }
  if (!/^[\s,]*$/.test(value.slice(lastIndex)))
    throw new SyntaxError(`Invalid transform "${value}"`)
  return matrix
}

function parseStyleAttribute(value) {
  const declarations = {}
  if (!value)
    return declarations
  for (const part of value.split(';')) {
    const trimmed = part.trim()
    if (!trimmed)
      continue
    const colon = trimmed.indexOf(':')
    if (colon === -1)
      throw new Error(`Invalid inline style declaration "${trimmed}"`)
    const property = trimmed.slice(0, colon).trim().toLowerCase()
    const raw = trimmed.slice(colon + 1).trim()
    if (UNSUPPORTED_STYLE_PROPS.has(property))
      throw new Error(`不支持内联样式 ${property}，请先把遮罩/裁剪/滤镜效果应用到路径`)
    // CSS transform 的写法带单位，和 transform 属性不是一套语法；静默忽略会让图形错位
    if (property === 'transform' || property.startsWith('transform-'))
      throw new Error('不支持内联 style 里的 transform / transform-origin，请改用 transform 属性')
    if (!STYLE_PROPS.has(property))
      continue
    declarations[property] = raw
  }
  return declarations
}

function parseUnitNumber(value, label) {
  if (value === undefined || value === null || String(value).trim() === '')
    return undefined
  const match = /^\s*([+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?)\s*(px)?\s*$/.exec(String(value))
  if (!match)
    throw new Error(`Invalid ${label}: "${value}"`)
  const number = Number(match[1])
  if (!Number.isFinite(number))
    throw new TypeError(`Invalid ${label}: "${value}"`)
  return number
}

function parseOpacity(value, label) {
  const text = String(value).trim()
  const percent = text.endsWith('%')
  const number = Number(percent ? text.slice(0, -1) : text)
  if (!Number.isFinite(number))
    throw new TypeError(`Invalid ${label}: "${value}"`)
  const normalized = percent ? number / 100 : number
  if (normalized < 0)
    throw new Error(`Invalid ${label}: "${value}"`)
  return Math.min(1, normalized)
}

function parseColor(value) {
  const text = String(value).trim()
  const lower = text.toLowerCase()
  if (lower === 'black' || lower === 'currentcolor')
    return [0, 0, 0, 1]
  if (lower === 'white')
    return [1, 1, 1, 1]
  if (lower === 'transparent')
    return null
  if (lower.startsWith('url('))
    throw new Error(`不支持渐变/pattern 填充（${text}），请先转为纯色或路径`)
  if (lower.startsWith('#')) {
    const hex = lower.slice(1)
    if (![3, 4, 6, 8].includes(hex.length) || !/^[0-9a-f]+$/.test(hex))
      throw new Error(`Invalid SVG color "${text}"`)
    const channel = (offset, length) => {
      const part = hex.slice(offset, offset + length)
      return length === 1 ? Number.parseInt(part + part, 16) / 255 : Number.parseInt(part, 16) / 255
    }
    if (hex.length === 3)
      return [channel(0, 1), channel(1, 1), channel(2, 1), 1]
    if (hex.length === 4)
      return [channel(0, 1), channel(1, 1), channel(2, 1), channel(3, 1)]
    if (hex.length === 6)
      return [channel(0, 2), channel(2, 2), channel(4, 2), 1]
    return [channel(0, 2), channel(2, 2), channel(4, 2), channel(6, 2)]
  }
  const functional = /^rgba?\((.*)\)$/i.exec(text)
  if (functional) {
    const parts = functional[1].trim().split(/\s*[,/]\s*|\s+/).filter(Boolean)
    if (parts.length !== 3 && parts.length !== 4)
      throw new Error(`Invalid SVG color "${text}"`)
    const channel = (part) => {
      if (part.endsWith('%')) {
        const percent = Number(part.slice(0, -1)) / 100
        if (!Number.isFinite(percent))
          throw new TypeError(`Invalid SVG color "${text}"`)
        return Math.max(0, Math.min(1, percent))
      }
      const number = Number(part)
      if (!Number.isFinite(number))
        throw new TypeError(`Invalid SVG color "${text}"`)
      return Math.max(0, Math.min(1, number / 255))
    }
    let alpha = 1
    if (parts.length === 4) {
      if (parts[3].endsWith('%'))
        alpha = Math.max(0, Math.min(1, Number(parts[3].slice(0, -1)) / 100))
      else
        alpha = Math.max(0, Math.min(1, Number(parts[3])))
      if (!Number.isFinite(alpha))
        throw new TypeError(`Invalid SVG color "${text}"`)
    }
    return [channel(parts[0]), channel(parts[1]), channel(parts[2]), alpha]
  }
  throw new Error(`Unsupported SVG color "${text}"`)
}

function formatColor([r, g, b, alpha = 1]) {
  const hex = [r, g, b].map(value => Math.round(value * 255).toString(16).padStart(2, '0')).join('')
  return alpha < 1 ? `#${hex}（不透明度 ${Math.round(alpha * 100) / 100}）` : `#${hex}`
}

/** url(#id) 形式的 paint 引用；其它写法返回 null */
function paintReference(value) {
  const match = String(value).match(/^url\(\s*['"]?#([^'")\s]+)['"]?\s*\)$/i)
  return match ? match[1] : null
}

/** 宽松读取内联 style 里的个别属性（stop-color / stop-opacity 等） */
function inlineStyleProps(value) {
  const props = {}
  if (!value)
    return props
  for (const part of String(value).split(';')) {
    const index = part.indexOf(':')
    if (index === -1)
      continue
    props[part.slice(0, index).trim().toLowerCase()] = part.slice(index + 1).trim()
  }
  return props
}

/** 收集文档里所有渐变与图案定义（不局限在 defs 里） */
function collectPaintServers(root) {
  const servers = new Map()
  const walk = (element) => {
    const tag = element.localName
    if (tag === 'linearGradient' || tag === 'radialGradient' || tag === 'pattern') {
      const id = element.getAttribute('id')
      if (id && !servers.has(id))
        servers.set(id, element)
    }
    for (const child of element.children)
      walk(child)
  }
  walk(root)
  return servers
}

/** 取渐变里第一个可用色标近似成纯色；支持 href / xlink:href 继承 */
function solidFromGradient(element, servers, seen = new Set()) {
  const stops = [...element.children].filter(child => child.localName === 'stop')
  if (stops.length === 0) {
    const href = element.getAttribute('href') || element.getAttribute('xlink:href') || ''
    const inherited = href.startsWith('#') ? servers.get(href.slice(1)) : null
    if (inherited && !seen.has(inherited)) {
      seen.add(inherited)
      return solidFromGradient(inherited, servers, seen)
    }
    return null
  }
  for (const stop of stops) {
    const inline = inlineStyleProps(stop.getAttribute('style'))
    const rawColor = inline['stop-color'] ?? stop.getAttribute('stop-color')
    if (!rawColor || ['none', 'transparent'].includes(rawColor.trim().toLowerCase()))
      continue
    let color
    try { color = parseColor(rawColor.trim()) }
    catch { continue }
    if (!color)
      continue
    let alpha = color[3]
    const rawOpacity = inline['stop-opacity'] ?? stop.getAttribute('stop-opacity')
    if (rawOpacity !== undefined && rawOpacity !== null && rawOpacity.trim() !== '') {
      try { alpha *= parseOpacity(rawOpacity, 'stop-opacity') }
      catch { /* 非法的 stop-opacity 按不透明处理 */ }
    }
    return [color[0], color[1], color[2], Math.min(1, alpha)]
  }
  return null
}

/** 图案没有单一颜色：取图案内容里第一个纯色，否则退回黑色 */
function solidFromPattern(element) {
  for (const child of element.querySelectorAll('*')) {
    for (const attr of ['fill', 'stroke']) {
      const value = child.getAttribute(attr)
      if (!value)
        continue
      const trimmed = value.trim()
      const lower = trimmed.toLowerCase()
      if (!trimmed || lower === 'none' || lower === 'transparent' || lower === 'inherit' || lower.startsWith('url('))
        continue
      try {
        const color = parseColor(trimmed)
        if (color)
          return color
      }
      catch { /* 试下一个 */ }
    }
  }
  return [0, 0, 0, 1]
}

function resolvePaint(value, currentColor, paints, label = '填充') {
  if (value === null || value === undefined)
    return null
  const text = String(value).trim()
  const lower = text.toLowerCase()
  if (text === '' || lower === 'none' || lower === 'transparent')
    return null
  if (lower === 'inherit')
    return null
  if (lower === 'currentcolor')
    return paints?.forceColor ? [...paints.forceColor] : [...currentColor]
  const ref = paintReference(text)
  if (ref) {
    const server = paints?.servers.get(ref)
    if (!server)
      throw new Error(`${label} url(#${ref}) 引用的渐变/图案不存在：找不到 id="${ref}" 的定义`)
    const isPattern = server.localName === 'pattern'
    const kind = isPattern ? '图案' : '渐变'
    // 统一颜色：渐变/图案直接换成指定颜色
    if (paints?.forceColor) {
      paints.warn(`${label}是${kind}（url(#${ref})），已统一为 ${formatColor(paints.forceColor)}`)
      return [...paints.forceColor]
    }
    // themeable：渐变/图案直接当纯黑用，AnimatedIcon 会把纯黑换成主题色
    if (paints?.fallback === 'black') {
      paints.warn(`${label}是${kind}（url(#${ref})），已改成纯黑 #000（跟随主题色）`)
      return [0, 0, 0, 1]
    }
    const color = isPattern ? solidFromPattern(server) : solidFromGradient(server, paints.servers)
    if (!color)
      throw new Error(`${label} url(#${ref}) 的渐变里没有可用的 stop-color，请改成纯色`)
    paints.warn(`${label}是${kind}（url(#${ref})），图标只支持纯色：已近似为 ${formatColor(color)}；想跟随主题色请改成纯黑 #000（或用 --themeable）`)
    return color
  }
  if (paints?.forceColor)
    return [...paints.forceColor]
  return parseColor(text)
}

function assertNoUnsupportedPaintEffects(element) {
  for (const attr of UNSUPPORTED_PAINT_ATTRS) {
    const value = element.getAttribute(attr)
    if (value === null)
      continue
    const normalized = value.trim().toLowerCase()
    if (normalized !== '' && normalized !== 'none')
      throw new Error(`不支持 ${attr}（<${element.localName}>），请先展开为普通路径`)
  }
}

function defaultStyle(parent) {
  if (parent)
    return { ...parent }
  return {
    fill: 'black',
    stroke: 'none',
    strokeWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    fillRule: 'nonzero',
    fillOpacity: 1,
    strokeOpacity: 1,
    opacity: 1,
    display: 'inline',
    visibility: 'visible',
    color: [0, 0, 0, 1],
    miterLimit: 4,
    paintOrder: 'fill-first',
  }
}

function readNodeStyle(element, parentStyle) {
  if (element.hasAttribute('class'))
    throw new Error(`不支持 class 样式（<${element.localName}>），请先把 CSS 内联到 style 或呈现属性`)
  const own = {}
  for (const attr of PRESENTATION_ATTRS) {
    if (element.hasAttribute(attr))
      own[attr] = element.getAttribute(attr)
  }
  // 只作用于自身、不继承的两个属性
  for (const attr of ['stroke-miterlimit', 'paint-order']) {
    if (element.hasAttribute(attr))
      own[attr] = element.getAttribute(attr)
  }
  const inline = parseStyleAttribute(element.getAttribute('style'))
  for (const [property, value] of Object.entries(inline)) {
    if (property === 'stroke-dasharray' || property === 'stroke-dashoffset') {
      if (value.toLowerCase() !== 'none' && value.trim() !== '0')
        throw new Error('不支持虚线描边（stroke-dasharray/stroke-dashoffset）')
      continue
    }
    own[property] = value
  }
  if (own['stroke-dasharray'] !== undefined) {
    const dash = own['stroke-dasharray'].trim().toLowerCase()
    if (dash !== 'none' && dash !== '' && dash !== '0')
      throw new Error('不支持虚线描边（stroke-dasharray）')
  }
  if (own['stroke-dashoffset'] !== undefined) {
    const dashOffset = own['stroke-dashoffset'].trim().toLowerCase()
    if (dashOffset !== 'none' && dashOffset !== '' && dashOffset !== '0' && dashOffset !== '0px')
      throw new Error('不支持虚线描边（stroke-dashoffset）')
  }

  const style = defaultStyle(parentStyle)
  const get = (key, current) => {
    if (own[key] === undefined)
      return current
    const raw = String(own[key]).trim()
    return raw.toLowerCase() === 'inherit' ? current : raw
  }

  style.fill = get('fill', style.fill)
  style.stroke = get('stroke', style.stroke)
  const widthRaw = get('stroke-width', String(style.strokeWidth))
  const widthParsed = parseUnitNumber(widthRaw, 'stroke-width')
  style.strokeWidth = widthParsed === undefined || widthParsed < 0 ? style.strokeWidth : widthParsed
  if (widthParsed !== undefined && widthParsed < 0)
    throw new Error(`Invalid stroke-width "${widthRaw}"`)
  const cap = get('stroke-linecap', style.lineCap).toLowerCase()
  if (!LINE_CAPS.has(cap))
    throw new Error(`Invalid stroke-linecap "${cap}"`)
  style.lineCap = cap
  const join = get('stroke-linejoin', style.lineJoin).toLowerCase()
  if (!LINE_JOINS.has(join))
    throw new Error(`Invalid stroke-linejoin "${join}"`)
  style.lineJoin = join
  const rule = get('fill-rule', style.fillRule).toLowerCase()
  if (!FILL_RULES.has(rule))
    throw new Error(`Invalid fill-rule "${rule}"`)
  style.fillRule = rule
  if (own['fill-opacity'] !== undefined && own['fill-opacity'].trim().toLowerCase() !== 'inherit')
    style.fillOpacity = parseOpacity(own['fill-opacity'], 'fill-opacity')
  if (own['stroke-opacity'] !== undefined && own['stroke-opacity'].trim().toLowerCase() !== 'inherit')
    style.strokeOpacity = parseOpacity(own['stroke-opacity'], 'stroke-opacity')
  const parentOpacity = parentStyle ? parentStyle.opacity : 1
  let ownOpacity = 1
  if (own.opacity !== undefined && own.opacity.trim().toLowerCase() !== 'inherit')
    ownOpacity = parseOpacity(own.opacity, 'opacity')
  style.opacity = parentOpacity * ownOpacity
  const display = get('display', style.display).toLowerCase()
  style.display = display === 'none' ? 'none' : 'inline'
  const visibility = get('visibility', style.visibility).toLowerCase()
  style.visibility = visibility === 'hidden' || visibility === 'collapse' ? 'hidden' : 'visible'
  // currentColor 取这里的 color（继承属性）
  if (own.color !== undefined && own.color.trim().toLowerCase() !== 'inherit')
    style.color = parseColor(own.color)
  if (own['stroke-miterlimit'] !== undefined && own['stroke-miterlimit'].trim().toLowerCase() !== 'inherit') {
    const limit = parseUnitNumber(own['stroke-miterlimit'], 'stroke-miterlimit')
    if (limit === undefined || limit < 1)
      throw new Error(`Invalid stroke-miterlimit "${own['stroke-miterlimit']}"`)
    style.miterLimit = limit
  }
  if (own['paint-order'] !== undefined && own['paint-order'].trim().toLowerCase() !== 'inherit')
    style.paintOrder = /^stroke(?:\s|$)/.test(own['paint-order'].trim()) ? 'stroke-first' : 'fill-first'
  return style
}

function transformSubpaths(subpaths, matrix) {
  return subpaths.map(subpath => ({
    closed: subpath.closed,
    vertices: subpath.vertices.map(vertex => ({
      v: applyPoint(matrix, vertex.v),
      i: applyLinear(matrix, vertex.i),
      o: applyLinear(matrix, vertex.o),
    })),
  }))
}

function boundsOf(subpaths, strokeWidth = 0) {
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  const include = (point) => {
    minX = Math.min(minX, point[0])
    minY = Math.min(minY, point[1])
    maxX = Math.max(maxX, point[0])
    maxY = Math.max(maxY, point[1])
  }
  for (const subpath of subpaths) {
    const count = subpath.vertices.length
    if (count === 0)
      continue
    if (count === 1) {
      include(subpath.vertices[0].v)
      continue
    }
    const segmentCount = subpath.closed ? count : count - 1
    for (let i = 0; i < segmentCount; i += 1) {
      const start = subpath.vertices[i]
      const end = subpath.vertices[(i + 1) % count]
      const p0 = start.v
      const c1 = [p0[0] + start.o[0], p0[1] + start.o[1]]
      const c2 = [end.v[0] + end.i[0], end.v[1] + end.i[1]]
      const p3 = end.v
      const steps = (start.o[0] === 0 && start.o[1] === 0 && end.i[0] === 0 && end.i[1] === 0) ? 0 : 24
      include(p0)
      include(p3)
      for (let s = 1; s < steps; s += 1) {
        const t = s / steps
        const mt = 1 - t
        const x = mt * mt * mt * p0[0] + 3 * mt * mt * t * c1[0] + 3 * mt * t * t * c2[0] + t * t * t * p3[0]
        const y = mt * mt * mt * p0[1] + 3 * mt * mt * t * c1[1] + 3 * mt * t * t * c2[1] + t * t * t * p3[1]
        include([x, y])
      }
    }
  }
  const half = strokeWidth / 2
  return [minX - half, minY - half, maxX + half, maxY + half]
}

function parseViewBox(root) {
  const viewBox = root.getAttribute('viewBox')
  if (viewBox) {
    const values = parseNumberList(viewBox, 'viewBox')
    if (values.length !== 4 || values[2] <= 0 || values[3] <= 0)
      throw new Error(`Invalid viewBox "${viewBox}"`)
    return values
  }
  const width = parseUnitNumber(root.getAttribute('width'), 'width')
  const height = parseUnitNumber(root.getAttribute('height'), 'height')
  if (width !== undefined && height !== undefined && width > 0 && height > 0)
    return [0, 0, width, height]
  return [0, 0, 24, 24]
}

function fitMatrix(viewBox, size, inset, preserveAspectRatio) {
  const [vx, vy, vw, vh] = viewBox
  // preserveAspectRatio：对齐方式 xMin/xMid/xMax + yMin/yMid/yMax，meet 留边 / slice 铺满
  const tokens = String(preserveAspectRatio ?? '').trim().split(/\s+/).filter(Boolean)
  const align = tokens[0] || 'xMidYMid'
  if (align === 'none')
    throw new Error('不支持 preserveAspectRatio="none"（会把图形拉变形），请先把图形变换成方形 viewBox')
  const match = align.match(/^(x)(Min|Mid|Max)(y)(Min|Mid|Max)$/i)
  if (!match)
    throw new Error(`Invalid preserveAspectRatio "${preserveAspectRatio}"`)
  const fit = Math.min(size / vw, size / vh)
  const stretch = tokens.includes('slice') ? Math.max(size / vw, size / vh) : fit
  // inset：四周预留的安全区（占画布的百分比），给运动留出空间
  const scale = stretch * (1 - inset / 100)
  const alignAxis = (part, box) => (part === 'Min' ? 0 : part === 'Max' ? size - box : (size - box) / 2)
  const offsetX = alignAxis(match[2], vw * scale) - vx * scale
  const offsetY = alignAxis(match[4], vh * scale) - vy * scale
  return { matrix: [scale, 0, 0, scale, offsetX, offsetY], scale }
}

/**
 * 把已经解析好的 SVG 文档归一化成 ForgeSource。
 * 不依赖具体环境：Node 的 jsdom 文档和浏览器的 DOMParser 文档都能用（见 parse-svg.mjs 与 forgeBrowser.mjs）。
 */
export function parseSvgDocument(document, { size = 32, inset = 0, paintServerFallback = 'first-stop', forceColor = null } = {}) {
  if (!Number.isFinite(size) || size <= 0)
    throw new Error(`Invalid target size "${size}"`)
  if (!Number.isFinite(inset) || inset < 0 || inset >= 40)
    throw new Error(`inset 必须在 [0, 40) 之间（百分比），收到 ${inset}`)
  if (paintServerFallback !== 'first-stop' && paintServerFallback !== 'black')
    throw new Error(`paintServerFallback 只能是 "first-stop" 或 "black"，收到 "${paintServerFallback}"`)
  let forcedColor = null
  if (forceColor !== null && forceColor !== undefined && String(forceColor).trim() !== '') {
    const parsed = parseColor(String(forceColor).trim())
    if (!parsed)
      throw new Error(`Invalid color "${forceColor}"`)
    forcedColor = parsed
  }
  const root = document.documentElement
  if (!root || root.localName === 'parsererror' || document.querySelector('parsererror'))
    throw new Error('SVG 解析失败：XML 格式错误')
  if (root.localName !== 'svg')
    throw new Error(`SVG 根元素必须是 <svg>，实际为 <${root.localName}>`)
  if (root.hasAttribute('class'))
    throw new Error('不支持 class 样式（<svg>），请先把 CSS 内联到 style 或呈现属性')
  assertNoUnsupportedPaintEffects(root)
  const rootStyle = readNodeStyle(root, null)
  const rootTransform = applyTransformOrigin(
    parseTransform(root.getAttribute('transform')),
    parseTransformOrigin(root.getAttribute('transform-origin')),
  )

  const viewBox = parseViewBox(root)
  const fit = fitMatrix(viewBox, size, inset, root.getAttribute('preserveAspectRatio'))
  const rootMatrix = multiply(fit.matrix, rootTransform)
  const paths = []
  // 被近似替换掉的渐变/图案（比如 url(#g) 退成第一个色标的纯色）记在这里，交给调用方提示用户
  const warnings = []
  const warned = new Set()
  const paints = {
    servers: collectPaintServers(root),
    fallback: paintServerFallback,
    forceColor: forcedColor,
    warn(message) {
      if (!warned.has(message)) {
        warned.add(message)
        warnings.push(message)
      }
    },
  }

  const walk = (element, parentStyle, parentMatrix) => {
    const tag = element.localName
    if (IGNORED.has(tag))
      return
    if (tag === 'style')
      throw new Error('不支持 <style> 标签，请把样式内联到属性或 style')
    if (tag === 'svg' && element !== root)
      throw new Error('不支持嵌套 <svg>')
    if (!SHAPES.has(tag) && !CONTAINERS.has(tag))
      throw new Error(`不支持的 SVG 元素 <${tag}>`)
    if (element.hasAttribute('class'))
      throw new Error(`不支持 class 样式（<${tag}>），请先把 CSS 内联到 style 或呈现属性`)
    assertNoUnsupportedPaintEffects(element)

    const style = readNodeStyle(element, parentStyle)
    if (style.display === 'none')
      return
    const localTransform = applyTransformOrigin(
      parseTransform(element.getAttribute('transform')),
      parseTransformOrigin(element.getAttribute('transform-origin')),
    )
    const matrix = multiply(parentMatrix, localTransform)

    if (CONTAINERS.has(tag)) {
      for (const child of Array.from(element.children))
        walk(child, style, matrix)
      return
    }
    if (style.visibility === 'hidden' || style.visibility === 'collapse')
      return
    const attrs = {}
    for (const attr of element.attributes)
      attrs[attr.name] = attr.value
    const rawSubpaths = shapeToSubpaths(tag, attrs)
    const subpaths = transformSubpaths(rawSubpaths, matrix).filter(subpath => subpath.vertices.length > 0)
    if (subpaths.length === 0)
      return

    const fillColor = resolvePaint(style.fill, style.color, paints, '填充')
    const strokeColor = resolvePaint(style.stroke, style.color, paints, '描边')
    const fillAlpha = fillColor ? fillColor[3] * style.fillOpacity * style.opacity : 0
    const strokeAlpha = strokeColor ? strokeColor[3] * style.strokeOpacity * style.opacity : 0
    const strokeWidth = style.strokeWidth * matrixScale(matrix)
    const fill = fillColor && fillAlpha > 0
      ? [fillColor[0], fillColor[1], fillColor[2], Math.min(1, fillAlpha)]
      : null
    const stroke = strokeColor && strokeAlpha > 0 && strokeWidth > 0
      ? [strokeColor[0], strokeColor[1], strokeColor[2], Math.min(1, strokeAlpha)]
      : null
    // <line> 没有内部区域，填充不画任何东西：没有描边就不可见，不该生成一个看不见的图层
    if (tag === 'line' && !stroke)
      return
    if (!fill && !stroke)
      return

    const name = element.getAttribute('id') || element.getAttribute('data-name') || `${tag}-${paths.length}`
    const bbox = boundsOf(subpaths, stroke ? strokeWidth : 0)
    paths.push({
      name,
      subpaths,
      style: {
        fill,
        stroke,
        strokeWidth,
        lineCap: style.lineCap,
        lineJoin: style.lineJoin,
        miterLimit: style.miterLimit,
        paintOrder: style.paintOrder,
        fillRule: style.fillRule,
        opacity: 1,
      },
      bbox,
    })
  }

  for (const child of Array.from(root.children))
    walk(child, rootStyle, rootMatrix)
  if (paths.length === 0)
    throw new Error('SVG 中没有可绘制的图形')
  return { size, paths, warnings }
}