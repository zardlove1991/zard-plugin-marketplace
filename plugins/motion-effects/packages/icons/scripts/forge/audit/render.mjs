import { JSDOM } from 'jsdom'
import { loadAnimation } from '../../../src/lottie/player.js'

let dom = null

export function ensureDocument() {
  if (!globalThis.document) {
    dom ??= new JSDOM('<!doctype html><html><body></body></html>')
    globalThis.document = dom.window.document
  }
  return globalThis.document
}

export function normalizeSvg(svg) {
  const aliases = new Map()
  for (const [, id] of svg.matchAll(/\bid="([^"]+)"/g)) {
    if (!aliases.has(id))
      aliases.set(id, `__id${aliases.size + 1}`)
  }
  let result = svg
  for (const [id, alias] of aliases) {
    result = result.split(`id="${id}"`).join(`id="${alias}"`)
    result = result.split(`url(#${id})`).join(`url(#${alias})`)
  }
  return result
}

/**
 * 用现有播放器采样渲染帧。
 * 总帧数小于 samples 时渲染全部可见帧，避免重复帧干扰跳变检测。
 */
export function renderFrames(animationData, { samples = 24 } = {}) {
  const document = ensureDocument()
  const container = document.createElement('div')
  const player = loadAnimation({ container, animationData, autoplay: false })
  try {
    const totalFrames = player.totalFrames
    if (!Number.isFinite(totalFrames) || totalFrames <= 0)
      throw new Error(`动画总帧数无效：${totalFrames}`)
    const totalVisible = Math.max(1, Math.floor(totalFrames))
    const rawSamples = Number(samples)
    const requested = Number.isFinite(rawSamples) && rawSamples > 0
      ? Math.max(12, Math.floor(rawSamples))
      : 24
    const count = Math.min(requested, totalVisible)
    const lastFrame = Math.max(0, totalFrames - 1)
    const frames = []
    let previous = null
    for (let i = 0; i < count; i += 1) {
      const frame = count <= 1 ? 0 : Math.round((i / (count - 1)) * lastFrame)
      if (frame === previous)
        continue
      previous = frame
      player.goToAndStop(frame)
      if (player.failed)
        throw new Error(`渲染在第 ${frame} 帧失败`)
      frames.push({ frame, svg: normalizeSvg(player.renderer.svg.outerHTML) })
    }
    return frames
  }
  finally {
    player.destroy()
  }
}