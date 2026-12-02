import { computed, onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue'
import {
  hoverEnd,
  hoverStart,
  injectStyles,
  isHover,
  loadAnimation,
  QUERY,
  replay,
  toggle,
  type AnimatedIconInteraction,
  type LottiePlayer
} from '../lottie/player'
import { loadAnimatedIcon, type AnimatedIconMeta } from '../icons/registry'

export interface UseAnimatedIconOptions {
  /** 承载动画的容器元素 */
  root: Ref<HTMLElement | null>
  /** 图标名（注册表里的 kebab-case 名） */
  name: () => string
  /** 交互方式；不传则用图标自带的默认交互 */
  interaction: () => AnimatedIconInteraction | undefined
  /** 受控状态（click-toggle 用）；undefined 表示组件自己管 */
  active: () => boolean | undefined
  /** 播放速度倍率 */
  speed: () => number
  /** 是否循环；undefined 表示按交互方式推断 */
  loop: () => boolean | undefined
  /** 是否自动播放；undefined 表示按交互方式推断 */
  autoplay: () => boolean | undefined
  /** 内部状态变化时通知外部（click-toggle 切换） */
  emitToggle: (next: boolean) => void
  /** 动画播完 */
  emitComplete: () => void
}

const focusVisible = (element: Element | null): boolean => {
  if (!element) return false
  try {
    return element.matches(':focus-visible')
  } catch {
    return false
  }
}

export function useAnimatedIcon(options: UseAnimatedIconOptions) {
  const { root, name, interaction, active, speed, loop, autoplay, emitToggle, emitComplete } = options

  const ready = ref(false)
  const failed = ref(false)
  /** 当前图标的元信息（默认交互方式从这里取） */
  const meta = ref<AnimatedIconMeta | null>(null)
  const reducedMotion = ref(false)

  let player: LottiePlayer | null = null
  let observer: IntersectionObserver | null = null
  let atEnd = false
  let stopAfterCycle = false
  let lastPointer = ''
  /** 组件自管的激活态（active 未受控时用） */
  const internalActive = ref(false)

  /* ---------- 减少动态效果 ---------- */

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    const media = window.matchMedia(QUERY)
    reducedMotion.value = media.matches
    const onChange = (event: MediaQueryListEvent) => {
      reducedMotion.value = event.matches
    }
    media.addEventListener('change', onChange)
    onBeforeUnmount(() => media.removeEventListener('change', onChange))
  }

  /* ---------- 播放器生命周期 ---------- */

  /**
   * 建播放器的轮次号。setup 时 watch 会立即跑一次（此时模板 ref 还是空的），
   * 挂载后又跑一次，两次异步加载会打架：晚到的那一轮会把玩家挂到已经换掉的
   * 元素上，DOM 里留下两份 SVG，交互还作用在看不见的那份上。
   * 每次建播放器领一个号，号对不上就作废。
   */
  let generation = 0

  const dispose = () => {
    observer?.disconnect()
    observer = null
    player?.destroy()
    player = null
    ready.value = false
  }

  const create = async (iconName: string) => {
    const token = ++generation
    dispose()
    failed.value = false
    let icon
    try {
      icon = await loadAnimatedIcon(iconName)
    } catch {
      if (token === generation) failed.value = true
      return
    }
    // 已经有更新的一轮了，这一轮直接作废
    if (token !== generation) return
    const container = root.value
    if (!container) return

    meta.value = icon
    // 空字符串等于「不指定」，用图标自带的交互方式
    const mode = interaction() || icon.interaction || 'click-replay'
    const shouldLoop = loop() ?? (mode === 'loop' || mode === 'hover-loop')
    const shouldAutoplay = autoplay() ?? (mode === 'loop' && !reducedMotion.value)

    injectStyles(container)
    const created = loadAnimation({
      container,
      animationData: icon.animation,
      loop: shouldLoop,
      autoplay: shouldAutoplay
    })
    created.setSpeed(speed())

    const stopCycle = () => {
      if (!stopAfterCycle) return
      stopAfterCycle = false
      created.goToAndStop(0)
    }
    created.addEventListener('loopComplete', stopCycle)
    created.addEventListener('complete', () => {
      stopCycle()
      emitComplete()
    })

    atEnd = mode === 'click-toggle' && (active() ?? internalActive.value)
    if (atEnd) created.goToAndStop(created.totalFrames - 1)

    if (token !== generation) {
      created.destroy()
      return
    }
    player = created
    ready.value = true

    // 自动播放的图标滚出视口就暂停，省电
    if (shouldAutoplay && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(([entry]) => {
        if (!player) return
        if (entry.isIntersecting) player.play()
        else player.pause()
      })
      observer.observe(container)
    }
  }

  const sync = () => {
    const iconName = name()
    // 模板 ref 还没挂上时不要建播放器，等 ref 到位再触发
    if (!iconName || !root.value) {
      generation += 1
      dispose()
      return
    }
    void create(iconName)
  }

  watch([root, name], sync, { immediate: true, flush: 'post' })

  // 速度变化
  watch(speed, value => player?.setSpeed(value))

  // 受控状态变化：只有和当前状态不一致时才补一次切换
  watch([active, interaction], ([value, mode]) => {
    if (value === undefined) return
    if (mode !== 'click-toggle') return
    const current = active() ?? internalActive.value
    if (current === value) return
    internalActive.value = value
    atEnd = value
    if (player) toggle(player, value, reducedMotion.value)
  })

  onBeforeUnmount(() => {
    generation += 1
    dispose()
  })

  /* ---------- 交互 ---------- */

  const currentInteraction = (): AnimatedIconInteraction =>
    interaction() || meta.value?.interaction || 'click-replay'

  const startHover = () => {
    if (!player || !isHover(currentInteraction()) || reducedMotion.value) return
    stopAfterCycle = false
    hoverStart(player, currentInteraction())
  }

  const endHover = () => {
    if (!player || !isHover(currentInteraction()) || reducedMotion.value) return
    stopAfterCycle = hoverEnd(player, currentInteraction()) ?? false
  }

  const onClick = (event: MouseEvent) => {
    const current = player
    if (!current || event.defaultPrevented) return
    const mode = currentInteraction()
    if (mode === 'click-toggle' && active() === undefined) {
      atEnd = !atEnd
      internalActive.value = atEnd
      toggle(current, atEnd, reducedMotion.value)
      emitToggle(atEnd)
    } else if (mode === 'click-replay' && !reducedMotion.value) {
      replay(current)
    }
  }

  const onMouseEnter = (event: MouseEvent) => {
    if (event.defaultPrevented) return
    if (lastPointer === 'touch') return
    startHover()
  }

  const onMouseLeave = (event: MouseEvent) => {
    if (event.defaultPrevented) return
    if (lastPointer === 'touch') return
    endHover()
  }

  const onPointerEnter = (event: PointerEvent) => {
    lastPointer = event.pointerType
  }

  const onFocus = (event: FocusEvent) => {
    if (event.defaultPrevented) return
    if (focusVisible(event.target as Element)) startHover()
  }

  const onBlur = () => {
    endHover()
  }

  /** 供外部手动播放 */
  const play = () => player?.play()
  const pause = () => player?.pause()
  /** 从头重播 */
  const restart = () => {
    if (!player) return
    replay(player)
  }

  return {
    ready,
    failed,
    meta,
    mode: computed(currentInteraction),
    reducedMotion,
    internalActive,
    play,
    pause,
    restart,
    onClick,
    onMouseEnter,
    onMouseLeave,
    onPointerEnter,
    onFocus,
    onBlur
  }
}
