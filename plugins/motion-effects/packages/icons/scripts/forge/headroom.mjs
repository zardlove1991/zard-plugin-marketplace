/**
 * 配方幅度的留白上限：播放器只显示画布 [0, size] 内的部分，
 * 超出画布的运动会被裁掉，所以生成时把幅度收敛到图形周围的空白所能容纳的范围。
 */

/** 以 pivot 为中心等比放大 k 倍后仍不超出画布的最大 k（已超出时为 0） */
function maxScale(bbox, pivot, size) {
  let limit = Number.POSITIVE_INFINITY
  const edges = [
    [pivot[0], bbox[0], 0],
    [pivot[0], bbox[2], size],
    [pivot[1], bbox[1], 0],
    [pivot[1], bbox[3], size],
  ]
  for (const [origin, edge, bound] of edges) {
    const extent = edge - origin
    if (Math.abs(extent) < 1e-9)
      continue
    const ratio = (bound - origin) / extent
    if (ratio <= 0)
      return 0
    limit = Math.min(limit, ratio)
  }
  return limit
}

/** bbox 的四个角绕 pivot 旋转 ±degrees 后仍在画布内的最大角度 */
function maxRotation(bbox, pivot, size, degrees) {
  const corners = [
    [bbox[0], bbox[1]],
    [bbox[2], bbox[1]],
    [bbox[2], bbox[3]],
    [bbox[0], bbox[3]],
  ].map(([x, y]) => [x - pivot[0], y - pivot[1]])
  const fits = (theta) => {
    for (const sign of [1, -1]) {
      const cos = Math.cos(theta)
      const sin = Math.sin(theta) * sign
      for (const [dx, dy] of corners) {
        const x = pivot[0] + dx * cos - dy * sin
        const y = pivot[1] + dx * sin + dy * cos
        if (x < 0 || x > size || y < 0 || y > size)
          return false
      }
    }
    return true
  }
  const target = degrees * Math.PI / 180
  if (fits(target))
    return degrees
  if (!fits(0))
    return 0
  let low = 0
  let high = target
  // 二分到 0.01° 以内
  for (let i = 0; i < 16; i += 1) {
    const mid = (low + high) / 2
    if (fits(mid))
      low = mid
    else
      high = mid
  }
  return low * 180 / Math.PI
}

/**
 * 返回该配方在这张图上的幅度上限。
 * paths: ForgePath['paths']（bbox 含描边半宽）
 * iconBounds / iconPivot: 整个图标的外接框与中心（刚性配方用）
 */
export function maxAmplitude({ recipeId, paths, size, iconBounds, iconPivot, requested }) {
  if (recipeId === 'bounce')
    return Math.max(0, iconBounds[1])
  if (recipeId === 'swing')
    return maxRotation(iconBounds, iconPivot, size, requested)
  // pop 各层绕自己的中心过冲；pulse 整体绕图标中心放大
  const boxes = recipeId === 'pop'
    ? paths.map(path => ({ bbox: path.bbox, pivot: [(path.bbox[0] + path.bbox[2]) / 2, (path.bbox[1] + path.bbox[3]) / 2] }))
    : [{ bbox: iconBounds, pivot: iconPivot }]
  let limit = Number.POSITIVE_INFINITY
  for (const { bbox, pivot } of boxes)
    limit = Math.min(limit, maxScale(bbox, pivot, size))
  return limit === Number.POSITIVE_INFINITY ? 0 : (limit - 1) * 100
}

/** 收敛后不足请求幅度的这个比例时，运动已经基本消失，改为直接提示留白 */
export const MIN_AMPLITUDE_RATIO = 0.25
