/**
 * 与框架无关的帧循环内核：只管「什么时候排队、什么时候停」。
 *
 * 组件里用 useRafLoop（多两样：卸载自动停、enabled 读响应式状态时自动暂停与恢复）；
 * 不依赖 Vue 的引擎（如 shredderEngine）或模块级的共享队列直接用这里的 createRafLoop。
 *
 * 统一处理的事：
 *   - delta 截断：切后台回来时两帧之间可能隔了几秒，一次跳太多会让物理、缓动算爆
 *   - enabled 门控：返回 false 时不排下一帧，也不丢掉「已启动」这个状态
 *   - 回调里 stop()：停在当前这一帧，不会再排下一帧
 *   - 没有 requestAnimationFrame 的环境退回 setTimeout（与有 rAF 时同一套启停语义）
 */
export interface RafLoopOptions {
  /**
   * 每帧回调。
   * delta 是距上一帧的毫秒数（已按 maxDelta 截断；start() 或从暂停恢复之后的第一帧为 0），
   * elapsed 是这次启动以来累计的毫秒数，now 是这一帧的时间戳。
   */
  onFrame: (delta: number, elapsed: number, now: number) => void
  /** 返回 false 时不排下一帧；再次变回 true 时由 refresh()（useRafLoop 会自动调用）从暂停处恢复 */
  enabled?: () => boolean
  /** 单帧最大步长（毫秒）：切后台回来时不要一次跳太多 */
  maxDelta?: number
}

export interface RafLoop {
  /** 启动。已经在跑时再调用无效，所以事件回调里可以放心反复调用 */
  start: () => void
  /** 停止，并取消还没到来的那一帧 */
  stop: () => void
  /** 重新读一次 enabled：门控关上就取消排队的帧，重新打开就从暂停处接着跑 */
  refresh: () => void
  /** 是否有排队中的帧（被 enabled 暂停时为 false） */
  isRunning: () => boolean
}

/** 一帧排上队之后的凭据：cancel 与排队方式配对，不会拿定时器句柄去调 cancelAnimationFrame */
interface QueuedFrame {
  cancel: () => void
}

/** 每次调用时才取全局函数：测试会替换它，import 时捕获会拿到被替换前的旧函数 */
function queueFrame(callback: FrameRequestCallback): QueuedFrame {
  if (typeof requestAnimationFrame === 'function') {
    const handle = requestAnimationFrame(callback)
    return { cancel: () => cancelAnimationFrame(handle) }
  }
  const handle = setTimeout(() => callback(performance.now()), 16)
  return { cancel: () => clearTimeout(handle) }
}

export function createRafLoop(options: RafLoopOptions): RafLoop {
  const { onFrame, enabled } = options
  const maxDelta = options.maxDelta ?? 64

  let active = false
  /** 还没到来的那一帧；null 表示当前没有排队的帧 */
  let queued: QueuedFrame | null = null
  /** 上一帧的时间戳；null 表示下一帧是（重新）启动后的第一帧 */
  let last: number | null = null
  let elapsed = 0

  const schedule = () => {
    if (!active || queued) return
    if (enabled && !enabled()) return
    queued = queueFrame(frame)
  }

  const frame = (now: number) => {
    queued = null
    if (!active) return
    if (enabled && !enabled()) {
      last = null
      return
    }
    const delta = last === null ? 0 : Math.min(maxDelta, Math.max(0, now - last))
    last = now
    elapsed += delta
    onFrame(delta, elapsed, now)
    // 回调里可能 stop()（甚至 stop() 后又 start()），所以统一走 schedule 再判断一次
    schedule()
  }

  const cancelQueued = () => {
    if (!queued) return
    queued.cancel()
    queued = null
  }

  return {
    start() {
      if (active && queued) return
      active = true
      last = null
      elapsed = 0
      schedule()
    },

    stop() {
      active = false
      last = null
      cancelQueued()
    },

    refresh() {
      if (!active) return
      if (enabled && !enabled()) {
        last = null
        cancelQueued()
      } else {
        schedule()
      }
    },

    isRunning: () => queued !== null
  }
}
