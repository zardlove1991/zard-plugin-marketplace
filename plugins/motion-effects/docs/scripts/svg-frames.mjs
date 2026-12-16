/**
 * 「播放器渲染出来的一帧 SVG」长什么样：这一帧里哪些路径看得见、画出来占多大的地方。
 *
 * 画图搜索建索引时用它判断一帧是不是空白（空白的不建）；测试也用它照着画面造查询。
 * 只在 Node 里跑：渲染要用 jsdom 给播放器一个 document。
 */
import { JSDOM } from 'jsdom'
import { loadAnimation } from '../../packages/icons/src/lottie/player.js'

/** 播放器给 clipPath 生成的 id 每次都不一样，统一换成这个值，同一帧的 SVG 才能逐字比较 */
export const CLIP_ID = '__clip'

/* ---------- 渲染某一帧 ---------- */

/** 播放器用全局的 document.createElementNS 建 SVG，Node 里要先给它一个文档 */
let dom = null
function ensureDocument() {
  dom ??= new JSDOM('<!doctype html><html><body></body></html>')
  globalThis.document ??= dom.window.document
  return dom
}

function normalize(svg) {
  for (const [, id] of svg.matchAll(/\bid="([^"]+)"/g)) svg = svg.split(id).join(CLIP_ID)
  return svg
}

/**
 * 把一个图标渲染成三帧的 SVG 字符串：首帧、末帧、中间帧。
 *
 * @param {import('../../packages/icons/src/lottie/player.js').LottieAnimationData} animationData
 * @returns {{ start: string, end: string, mid: string }} 首帧、末帧、中间帧的 SVG 字符串
 */
export function renderIconFrames(animationData) {
  ensureDocument()
  const container = globalThis.document.createElement('div')
  const player = loadAnimation({ container, animationData, autoplay: false })
  try {
    const last = player.totalFrames - 1
    const start = normalize(player.renderer.svg.outerHTML)
    player.goToAndStop(last)
    const end = normalize(player.renderer.svg.outerHTML)
    player.goToAndStop(last / 2)
    const mid = normalize(player.renderer.svg.outerHTML)
    return { start, end, mid }
  } finally {
    player.destroy()
  }
}

/* ---------- 这一帧里哪些路径看得见 ---------- */

const multiply = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5]
]

/** 播放器只输出 matrix(a,b,c,d,e,f)；换成别的写法时宁可报错，也别悄悄算错 */
function parseMatrix(transform) {
  const match = transform.match(/^matrix\(([^)]+)\)$/)
  if (!match) throw new Error(`不认识的 transform 写法：${transform}`)
  const matrix = match[1].split(',').map(Number)
  if (matrix.length !== 6 || matrix.some(Number.isNaN)) throw new Error(`transform 里有非数字：${transform}`)
  return matrix
}

/** 属性没写时用默认值；写了但不是数字（inherit 之类）也按默认值算 */
function attributeNumber(value, fallback) {
  if (value === null || value.trim() === '') return fallback
  const number = Number(value)
  return Number.isNaN(number) ? fallback : number
}

/** 行列式为 0 的变换把图形压成一个点或一条线（比如 loading-v2 里还没冒出来的点），画出来也看不见 */
const isDegenerate = m => Math.abs(m[0] * m[3] - m[1] * m[2]) < 1e-9

/** 一个 path 这一帧有没有画出东西：路径没被修剪成 0 长，并且描边或填充至少一个看得见 */
function drawnPath(el, alpha) {
  const d = el.getAttribute('d') ?? ''
  // 只有一个 M 的路径是被修剪（trim path）到 0 的，等于没画
  if ((d.match(/[a-zA-Z]/g) ?? []).length < 2) return null

  const stroke = el.getAttribute('stroke')
  const fill = el.getAttribute('fill')
  const stroked = stroke !== null && stroke !== 'none' && alpha * attributeNumber(el.getAttribute('stroke-opacity'), 1) > 0
  // SVG 里不写 fill 默认是黑色，所以没写也算有填充
  const filled = (fill ?? 'black') !== 'none' && alpha * attributeNumber(el.getAttribute('fill-opacity'), 1) > 0
  if (!stroked && !filled) return null
  // SVG 里不写 stroke-width 默认是 1
  return { d, stroke, strokeWidth: stroked ? attributeNumber(el.getAttribute('stroke-width'), 1) : null, fill }
}

function collectPaths(node, alpha, matrix, out) {
  for (const el of node.children) {
    const tag = el.localName.toLowerCase()
    // defs 里是 clipPath / mask 的定义，不是画面
    if (tag === 'defs' || tag === 'title' || tag === 'desc') continue
    const opacity = alpha * attributeNumber(el.getAttribute('opacity'), 1)
    if (opacity === 0 || (el.getAttribute('display') ?? '') === 'none') continue
    const transform = el.getAttribute('transform')
    const next = transform ? multiply(matrix, parseMatrix(transform)) : matrix
    const drawn = tag === 'path' && !isDegenerate(next) ? drawnPath(el, opacity) : null
    if (drawn) out.push({ ...drawn, matrix: next })
    collectPaths(el, opacity, next, out)
  }
}

/**
 * 这一帧里看得见、画得出来的路径，按绘制顺序。
 * 矩阵是从 SVG 根到这个 path 的累积变换（画布坐标 = matrix × path 自己的坐标）。
 * `strokeWidth` 是 path 自己坐标下的描边宽度（没写按 SVG 默认的 1 算），不描边时为 null。
 *
 * @param {string} svg 播放器渲染出来的一帧
 * @returns {{ d: string, matrix: number[], stroke: string | null, strokeWidth: number | null, fill: string | null }}[] 看得见的路径，按绘制顺序
 */
export function visiblePaths(svg) {
  const root = new (ensureDocument().window.DOMParser)().parseFromString(svg, 'image/svg+xml').documentElement
  const out = []
  collectPaths(root, 1, [1, 0, 0, 1, 0, 0], out)
  return out
}

/* ---------- path → 折线 ---------- */

/**
 * 把 path 的 d 拆成一段段折线（路径自己的坐标），曲线切成小段。
 * 图标数据里只用到 M L H V C Z（大小写都可能有），遇到别的命令直接报错，免得悄悄算错。
 *
 * @param {string} d
 * @returns {[number, number][][]} 一段段折线，每段是一串 [x, y]
 */
export function pathToPolylines(d) {
  const tokens = d.match(/[a-z]|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) ?? []
  /** @type {[number, number][][]} */
  const lines = []
  /** @type {[number, number][]} */
  let line = []
  let x = 0
  let y = 0
  let startX = 0
  let startY = 0
  /** 上一段三次曲线的第二个控制点，S 命令要拿它做对称 */
  let prevCX = 0
  let prevCY = 0
  let prevWasCurve = false
  let index = 0
  let command = ''

  const next = () => Number(tokens[index++])
  const relative = () => command === command.toLowerCase()
  /** 当前命令的坐标换成绝对坐标 */
  const abs = (px, py) => (relative() ? [x + px, y + py] : [px, py])
  const closeLine = () => {
    if (line.length > 1) lines.push(line)
    line = []
  }
  const moveTo = (px, py) => {
    closeLine()
    x = startX = px
    y = startY = py
    line = [[px, py]]
  }
  const lineTo = (px, py) => {
    x = px
    y = py
    line.push([px, py])
  }
  /** 三次贝塞尔：起点是当前点，参数都是绝对坐标。控制多边形越长，切得越细 */
  const cubic = (ax, ay, cx, cy, bx, by) => {
    const x0 = x
    const y0 = y
    const length =
      Math.hypot(ax - x0, ay - y0) + Math.hypot(cx - ax, cy - ay) + Math.hypot(bx - cx, by - cy)
    const steps = Math.min(32, Math.max(4, Math.ceil(length / 0.5)))
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const u = 1 - t
      line.push([
        u * u * u * x0 + 3 * u * u * t * ax + 3 * u * t * t * cx + t * t * t * bx,
        u * u * u * y0 + 3 * u * u * t * ay + 3 * u * t * t * cy + t * t * t * by
      ])
    }
    x = bx
    y = by
    prevCX = cx
    prevCY = cy
    prevWasCurve = true
  }

  while (index < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[index])) command = tokens[index++]
    switch (command) {
      case 'M':
      case 'm':
        moveTo(...abs(next(), next()))
        // M 后面再跟坐标对，相当于接着画线
        command = command === 'M' ? 'L' : 'l'
        prevWasCurve = false
        break
      case 'L':
      case 'l':
        lineTo(...abs(next(), next()))
        prevWasCurve = false
        break
      case 'H':
      case 'h':
        lineTo(relative() ? x + next() : next(), y)
        prevWasCurve = false
        break
      case 'V':
      case 'v':
        lineTo(x, relative() ? y + next() : next())
        prevWasCurve = false
        break
      case 'C':
      case 'c':
        cubic(...abs(next(), next()), ...abs(next(), next()), ...abs(next(), next()))
        break
      case 'S':
      case 's': {
        // 上一段不是曲线时，反射出来的控制点就是当前点
        const rx = prevWasCurve ? 2 * x - prevCX : x
        const ry = prevWasCurve ? 2 * y - prevCY : y
        const [cx, cy] = abs(next(), next())
        const [bx, by] = abs(next(), next())
        cubic(rx, ry, cx, cy, bx, by)
        break
      }
      case 'Z':
      case 'z':
        // 闭合：回到起点；再要画就从起点开始
        if (line.length) {
          line.push([startX, startY])
          x = startX
          y = startY
        }
        closeLine()
        line = [[startX, startY]]
        prevWasCurve = false
        break
      default:
        throw new Error(`不认识路径命令「${command}」，请补上再跑`)
    }
  }
  closeLine()
  return lines
}

/* ---------- 画出来的东西占多大 ---------- */

/** 所有看得见的路径合起来，两边都不足这么多像素，就当作空白（32 的画布） */
const MIN_INK = 2

/** 描边跟着 transform 放大缩小：取最长的那条基向量当缩放倍数（纯旋转、等比缩放时就是精确值） */
const strokeScale = m => Math.max(Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3]))

/**
 * 这一帧画出来的东西占多大的框（画布坐标）。什么都没画时返回 null。
 * 描边算的是最粗的情况：路径两侧各多出半个描边宽度（圆头线帽在两端也多出这么多）。
 *
 * @param {string} svg
 * @returns {{ x: number, y: number, width: number, height: number } | null} 包围盒；什么都没画时是 null
 */
export function inkBox(svg) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const path of visiblePaths(svg)) {
    const [a, b, c, d, e, f] = path.matrix
    const pad = path.strokeWidth === null ? 0 : (path.strokeWidth / 2) * strokeScale(path.matrix)
    for (const polyline of pathToPolylines(path.d)) {
      for (const [px, py] of polyline) {
        const x = a * px + c * py + e
        const y = b * px + d * py + f
        if (x - pad < minX) minX = x - pad
        if (x + pad > maxX) maxX = x + pad
        if (y - pad < minY) minY = y - pad
        if (y + pad > maxY) maxY = y + pad
      }
    }
  }
  return minX === Infinity ? null : { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

/**
 * 这一帧有没有看得见的画面。
 * 除了「什么都没画」，小到看不见的也算没有：比如 loading-v2 的末帧只剩一个 0.2px 的点。
 * @param {string} svg
 */
export function hasVisibleGeometry(svg) {
  const box = inkBox(svg)
  // 细长的线（高或宽为 0）是正常画面，所以是「宽高都太小」才算空白
  return box !== null && (box.width >= MIN_INK || box.height >= MIN_INK)
}
