/**
 * 测试辅助：把播放器渲染出来的某一帧 SVG，变成「一个人照着它描出来的几笔」。
 *
 * 画图搜索的准确率回归测试用它造查询：
 * - 描边路径取中心线（人画的就是这条线），实心路径取轮廓；
 * - 看不见的部分（透明度为 0、被修剪成 0 长的路径）不描；
 * - 逐点加一点手抖，整张图再微微转一点、缩放一点、挪一点，模拟画得不那么正。
 *
 * 哪些路径看得见、怎么把路径拆成折线，用的是建索引时的同一段逻辑（scripts/svg-frames.mjs）；
 * 这里只负责加手抖。
 */
import { pathToPolylines, visiblePaths } from '../../scripts/svg-frames.mjs'

/** 页面背景色的描边是用来在图形上「抠」出缺口的，页面上看不见，人不会去描它 */
const KNOCKOUT = 'rgb(255,255,255)'

/** 固定种子的随机数（mulberry32）：同样的参数每次生成同样的笔迹 */
function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * @param {string} svg 播放器渲染出来的一帧
 * @param {{ seed?: number, jitter?: number }} [options] `jitter` 是每个点最多抖动的像素（32 的画布）
 * @returns {[number, number][][]} 几笔，每笔是一串 [x, y]
 */
export function svgToSketch(svg, { seed = 1, jitter = 0.5 } = {}) {
  /** @type {[number, number][][]} */
  const lines = []
  for (const path of visiblePaths(svg)) {
    if (path.stroke === KNOCKOUT) continue
    const [a, b, c, d, e, f] = path.matrix
    for (const polyline of pathToPolylines(path.d)) {
      if (polyline.length < 2) continue
      lines.push(polyline.map(([x, y]) => [a * x + c * y + e, b * x + d * y + f]))
    }
  }

  const rand = mulberry32(seed)
  const angle = (rand() - 0.5) * 0.14 // ±4°
  const scale = 0.94 + rand() * 0.12
  const dx = (rand() - 0.5) * 1.2
  const dy = (rand() - 0.5) * 1.2
  const cos = Math.cos(angle) * scale
  const sin = Math.sin(angle) * scale

  // 围绕画布中心 (16, 16) 转、缩、挪，再逐点加手抖
  return lines.map(line =>
    line.map(([x, y]) => {
      const px = x - 16
      const py = y - 16
      return [
        16 + cos * px - sin * py + dx + (rand() - 0.5) * 2 * jitter,
        16 + sin * px + cos * py + dy + (rand() - 0.5) * 2 * jitter
      ]
    })
  )
}
