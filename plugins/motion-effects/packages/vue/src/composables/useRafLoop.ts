import { onBeforeUnmount } from 'vue'

export interface RafLoopOptions {
  /** 每帧回调：delta 是距上一帧的毫秒数（已做上限截断），elapsed 是累计毫秒 */
  onFrame: (delta: number, elapsed: number) => void
  /** 返回 false 时暂停循环（一般接「减少动态效果」或「是否在视口内」） */
  enabled?: () => boolean
  /** 单帧最大步长（毫秒）：切后台回来时不要一次跳太多 */
  maxDelta?: number
}

/**
 * 一个受管的 requestAnimationFrame 循环。
 *
 * 库里的组件过去各自写 rAF + `cancelAnimationFrame`，卸载时容易漏清理。
 * 这里统一处理：delta 截断、enabled 门控、组件卸载时自动停。
 *
 *   const loop = useRafLoop({ onFrame: (delta) => draw(delta), enabled: () => !reduced.value })
 *   loop.start()
 */
export function useRafLoop(options: RafLoopOptions) {
  const { onFrame, enabled } = options
  const maxDelta = options.maxDelta ?? 64

  let raf = 0
  let last = 0
  let elapsed = 0

  const frame = (now: number) => {
    raf = 0
    if (enabled && !enabled()) {
      last = 0
      return
    }
    const delta = last === 0 ? 0 : Math.min(maxDelta, Math.max(0, now - last))
    last = now
    elapsed += delta
    onFrame(delta, elapsed)
    raf = requestAnimationFrame(frame)
  }

  const start = () => {
    if (raf) return
    last = 0
    elapsed = 0
    raf = requestAnimationFrame(frame)
  }

  const stop = () => {
    if (!raf) return
    cancelAnimationFrame(raf)
    raf = 0
    last = 0
  }

  const isRunning = () => raf !== 0

  onBeforeUnmount(stop)

  return { start, stop, isRunning }
}
