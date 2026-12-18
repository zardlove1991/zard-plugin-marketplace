/**
 * 本仓库播放器/数据使用的缓动 token 与 Lottie 属性构造器。
 * 注意：播放器 vectorAt 使用当前关键帧自己的 o 与 i 计算到下一帧的缓动，
 * 所以每个非末尾关键帧同时写 o 和 i，而不是把 i 写到下一帧（标准 Lottie 写法）。
 */
export const EASINGS = {
  easeOut: [0.22, 1, 0.36, 1],
  easeInOut: [0.65, 0, 0.35, 1],
  easeIn: [0.55, 0, 1, 0.45],
}

const roundTime = t => Math.round(t * 1000) / 1000

function toValueArray(value, dims, label) {
  const array = Array.isArray(value) ? value.map(Number) : [Number(value)]
  if (array.some(number => !Number.isFinite(number)))
    throw new Error(`${label} 必须包含有限数值`)
  if (dims !== undefined && array.length !== dims)
    throw new Error(`${label} 维度应为 ${dims}，实际为 ${array.length}`)
  return array
}

export function staticProp(value) {
  if (Array.isArray(value) && value.some(number => !Number.isFinite(number)))
    throw new Error('静态属性必须包含有限数值')
  if (typeof value === 'number' && !Number.isFinite(value))
    throw new TypeError('静态属性必须是有限数值')
  return { a: 0, k: value }
}

/**
 * points: [{ t, s, ease?, hold? }]，s 可为数字或数组。
 * hold: true 的关键帧在下一帧到来前保持自己的值（播放器的 h: 1），不带缓动。
 * 返回本仓库播放器可用的动画属性对象；最后一个关键帧不带 i/o。
 */
export function animatedProp(points, { dims } = {}) {
  if (!Array.isArray(points) || points.length < 2)
    throw new Error('动画属性至少需要两个关键帧')
  let expectedDims = dims
  const normalized = points.map((point, index) => {
    if (!point || typeof point !== 'object')
      throw new Error(`第 ${index} 个关键帧无效`)
    const t = roundTime(Number(point.t))
    if (!Number.isFinite(t) || t < 0)
      throw new Error(`第 ${index} 个关键帧时间无效：${point.t}`)
    if (index > 0 && t <= roundTime(Number(points[index - 1].t)))
      throw new Error(`关键帧时间必须严格递增：${points[index - 1].t} -> ${point.t}`)
    const s = toValueArray(point.s, expectedDims, `第 ${index} 个关键帧`)
    expectedDims ??= s.length
    const ease = point.ease ?? 'easeInOut'
    if (!EASINGS[ease])
      throw new Error(`未知缓动 "${ease}"`)
    return { t, s, ease, hold: point.hold === true }
  })
  const keyframes = normalized.map((point, index) => {
    if (index === normalized.length - 1)
      return { t: point.t, s: point.s }
    if (point.hold)
      return { t: point.t, s: point.s, h: 1 }
    const [x1, y1, x2, y2] = EASINGS[point.ease]
    const fill = value => new Array(expectedDims).fill(value)
    return {
      t: point.t,
      s: point.s,
      o: { x: fill(x1), y: fill(y1) },
      i: { x: fill(x2), y: fill(y2) },
    }
  })
  return { a: 1, k: keyframes }
}

export function shiftFrames(points, offset) {
  const delta = Number(offset)
  if (!Number.isFinite(delta))
    throw new TypeError(`无效的时间偏移：${offset}`)
  return points.map(point => ({ ...point, t: point.t + delta }))
}