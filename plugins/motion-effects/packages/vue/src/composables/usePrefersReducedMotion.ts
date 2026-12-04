import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** 系统的「减少动态效果」偏好 */
const QUERY = '(prefers-reduced-motion: reduce)'

/**
 * 一次性读取系统的「减少动态效果」偏好。
 * 用于事件回调或无法调用 composable 的位置；组件 setup 里请用 usePrefersReducedMotion()。
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia(QUERY).matches
}

/**
 * 订阅系统的「减少动态效果」偏好。
 *
 * 为什么不用 motion-v 的 useReducedMotion：它绑在 motion-v 上，
 * 而库里有一批组件是零第三方依赖的（只用 DOM + CSS），这些组件需要一份
 * 不依赖任何动画库的判断依据。
 *
 * 初始值为 false，在 onMounted 时再同步真实系统偏好并订阅变化，
 * 避免 SSR 服务端与客户端水合结果不一致（Hydration Mismatch）。
 * 返回的 ref 在组件卸载时自动取消订阅。
 */
export function usePrefersReducedMotion(): Ref<boolean> {
  const reduced = ref(false)
  let media: MediaQueryList | null = null
  const onChange = (event: MediaQueryListEvent) => {
    reduced.value = event.matches
  }

  onMounted(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    media = window.matchMedia(QUERY)
    reduced.value = media.matches
    media.addEventListener('change', onChange)
  })

  onBeforeUnmount(() => {
    media?.removeEventListener('change', onChange)
    media = null
  })

  return reduced
}
