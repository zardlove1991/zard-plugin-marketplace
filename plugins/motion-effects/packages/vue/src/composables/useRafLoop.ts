import { onBeforeUnmount, watch } from 'vue'
import { createRafLoop, type RafLoop, type RafLoopOptions } from './rafLoop'

export type { RafLoop, RafLoopOptions }

/**
 * 一个受管的 requestAnimationFrame 循环（组件版 createRafLoop）。
 *
 * 库里的组件过去各自写 rAF + `cancelAnimationFrame`，卸载时容易漏清理。
 * 这里统一处理：delta 截断、enabled 门控、回调里 stop() 防重入、组件卸载时自动停。
 *
 *   const loop = useRafLoop({ onFrame: (delta, _elapsed, now) => draw(delta, now) })
 *   loop.start()
 *
 * 约定：
 *   - 必须在 setup 顶层同步调用（或 composable 的函数体里），不能放进 onMounted / watch /
 *     事件回调——那里没有当前组件实例，卸载自动停会失效。
 *   - 引擎会反复重建时（props 变了就 start() 一次），循环只建一个，重建时只替换逐帧函数：
 *
 *       let tick: ((delta: number, now: number) => void) | null = null
 *       const loop = useRafLoop({ onFrame: (delta, _elapsed, now) => tick?.(delta, now) })
 *       // startEngine() 里：tick = (delta, now) => { …; if (停了) loop.stop() }
 *       // 原来 wake() 的位置：loop.start()
 *
 *   - enabled 里引用的变量必须在调用 useRafLoop 之前声明：它会被立刻读一次来收集依赖。
 *   - 组件卸载后这个循环就作废：迟到的回调（IntersectionObserver、没清掉的定时器、
 *     Promise 续体）再 start() 也不会排帧，不会在后台空转。
 */
export function useRafLoop(options: RafLoopOptions): RafLoop {
  const loop = createRafLoop(options)
  let disposed = false

  // 帧循环是客户端-only：SSR 期间不注册 enabled 侦听。否则 watch 会立刻执行 getter
  // 收集依赖，而 enabled 常读 document.hidden / window 等浏览器全局，服务端没有会抛错。
  if (options.enabled && typeof window !== 'undefined') {
    // 同步刷新，和「事件回调里当场 cancelAnimationFrame」的时序一致
    watch(
      options.enabled,
      () => {
        if (!disposed) loop.refresh()
      },
      { flush: 'sync' }
    )
  }

  onBeforeUnmount(() => {
    disposed = true
    loop.stop()
  })

  return {
    start: () => {
      if (!disposed) loop.start()
    },
    stop: loop.stop,
    refresh: () => {
      if (!disposed) loop.refresh()
    },
    isRunning: loop.isRunning
  }
}
