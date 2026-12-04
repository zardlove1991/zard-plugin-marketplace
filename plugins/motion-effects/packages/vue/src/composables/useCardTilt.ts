import { computed, onUnmounted, ref, type CSSProperties, type Ref } from 'vue'

/**
 * 轻量鼠标跟随 3D 倾斜（CSS 3D，零外部依赖）。
 *
 * 与 useTiltedCard 的区别：不绑定特定 DOM 契约，attach to any element。
 * 适用于卡片封面、专辑封面、视频缩略图等只需倾斜不需翻面的场景。
 *
 * 用法：
 *   const tilt = useCardTilt({ maxAngle: 12, scale: 1.05 })
 *   onMounted(() => { if (cardRef.value) tilt.bind(cardRef.value) })
 *   <div ref="cardRef" :style="tilt.style">...</div>
 *
 * 平台注入缝：enabled getter 返回 false 时完全不挂监听（TV / 低端机）。
 * 自动跳过：prefers-reduced-motion / (pointer: coarse)。
 */
export interface CardTiltOptions {
  /** 最大倾斜角度（度）。默认 10。 */
  maxAngle?: number
  /** hover 时整体缩放。默认 1.04。 */
  scale?: number
  /** 透视距离（px），越小倾斜越夸张。默认 900。 */
  perspective?: number
  /** rAF lerp 跟随系数 (0-1)，越大越跟手。默认 0.18。 */
  follow?: number
  /** Y 轴方向反转：true → 卡片上沿朝向鼠标。默认 true。 */
  invertY?: boolean
  /** 平台注入缝：返回 false 时禁用倾斜（TV / 无障碍）。每帧检查。 */
  enabled?: () => boolean
}

export interface CardTiltReturn {
  bind: (el: HTMLElement) => void
  unbind: () => void
  transform: import('vue').ComputedRef<string>
  transition: string
  isHovering: Ref<boolean>
  style: import('vue').ComputedRef<CSSProperties>
}

const REDUCED_MOTION = typeof window !== 'undefined'
  && !!window.matchMedia
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const COARSE_POINTER = typeof window !== 'undefined'
  && !!window.matchMedia
  && window.matchMedia('(pointer: coarse)').matches

export function useCardTilt(options: CardTiltOptions = {}): CardTiltReturn {
  const {
    maxAngle = 10,
    scale = 1.04,
    perspective = 900,
    follow = 0.18,
    invertY = true,
    enabled,
  } = options

  const disabled = REDUCED_MOTION || COARSE_POINTER

  const targetX = ref(0)
  const targetY = ref(0)
  const currentX = ref(0)
  const currentY = ref(0)
  const isHovering = ref(false)

  let rafId: number | null = null
  let el: HTMLElement | null = null

  function lerp(a: number, b: number, t: number) {
    return a + (b - a) * t
  }

  function tick() {
    currentX.value = lerp(currentX.value, targetX.value, follow)
    currentY.value = lerp(currentY.value, targetY.value, follow)
    if (Math.abs(currentX.value - targetX.value) < 0.05
      && Math.abs(currentY.value - targetY.value) < 0.05) {
      currentX.value = targetX.value
      currentY.value = targetY.value
      rafId = null
      return
    }
    rafId = requestAnimationFrame(tick)
  }

  function startLoop() {
    if (rafId === null) rafId = requestAnimationFrame(tick)
  }

  function onMouseMove(e: MouseEvent) {
    if (!el) return
    if (enabled && !enabled()) return
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
    targetY.value = nx * maxAngle
    targetX.value = (invertY ? -ny : ny) * maxAngle
    if (!isHovering.value) isHovering.value = true
    startLoop()
  }

  function onMouseLeave() {
    isHovering.value = false
    targetX.value = 0
    targetY.value = 0
    startLoop()
  }

  function bind(target: HTMLElement) {
    if (disabled) return
    el = target
    target.addEventListener('mousemove', onMouseMove)
    target.addEventListener('mouseleave', onMouseLeave)
  }

  function unbind() {
    if (el) {
      el.removeEventListener('mousemove', onMouseMove)
      el.removeEventListener('mouseleave', onMouseLeave)
      el = null
    }
    if (rafId !== null) {
      cancelAnimationFrame(rafId)
      rafId = null
    }
  }

  onUnmounted(unbind)

  const transform = computed(() => {
    if (disabled || (enabled && !enabled())) return ''
    const s = isHovering.value ? scale : 1
    return `perspective(${perspective}px) rotateX(${currentX.value.toFixed(2)}deg) rotateY(${currentY.value.toFixed(2)}deg) scale3d(${s},${s},${s})`
  })

  const transition = 'transform 0.32s cubic-bezier(0.2, 0.7, 0.2, 1)'

  const style = computed<CSSProperties>(() => {
    if (disabled || (enabled && !enabled())) return {}
    return {
      transform: transform.value,
      transition,
      willChange: 'transform',
    }
  })

  return { bind, unbind, transform, transition, isHovering, style }
}
