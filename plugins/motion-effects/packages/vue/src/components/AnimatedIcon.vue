<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useAnimatedIcon } from '../composables/useAnimatedIcon'
import type { AnimatedIconInteraction } from '../lottie/player'
import './AnimatedIcon.css'

interface Props {
  /** 图标名，取注册表里的 kebab-case 名，例如 heart / bell-ring / loading */
  name: string
  /** 交互方式；不传则用图标自带的默认交互 */
  interaction?: AnimatedIconInteraction
  /** 受控状态（click-toggle 用）：true 表示停在末态 */
  active?: boolean
  /** 尺寸（像素） */
  size?: number
  /** 播放速度倍率 */
  speed?: number
  /** 描边色；不传继承文字颜色 */
  strokeColor?: string
  /** 填充色；不传继承描边色 */
  fillColor?: string
  /** 是否循环；不传按交互方式推断 */
  loop?: boolean
  /** 是否自动播放；不传按交互方式推断 */
  autoplay?: boolean
  /** 无障碍标签；不传视为纯装饰 */
  ariaLabel?: string
  className?: string
}

const props = withDefaults(defineProps<Props>(), {
  interaction: undefined,
  active: undefined,
  size: 24,
  speed: 1,
  strokeColor: undefined,
  fillColor: undefined,
  loop: undefined,
  autoplay: undefined,
  ariaLabel: '',
  className: ''
})

const emit = defineEmits<{
  /** click-toggle 切换状态时触发 */
  (event: 'toggle', active: boolean): void
  /** 动画播完时触发 */
  (event: 'complete'): void
}>()

const root = useTemplateRef<HTMLElement>('root')

const {
  ready,
  failed,
  mode,
  onClick,
  onMouseEnter,
  onMouseLeave,
  onPointerEnter,
  onFocus,
  onBlur
} = useAnimatedIcon({
  root,
  name: () => props.name,
  interaction: () => props.interaction,
  active: () => props.active,
  speed: () => props.speed,
  loop: () => props.loop,
  autoplay: () => props.autoplay,
  emitToggle: next => emit('toggle', next),
  emitComplete: () => emit('complete')
})

// 只有传了颜色才写 CSS 变量：空值会让浏览器报「不是合法颜色」
const style = computed(() => {
  const next: Record<string, string> = {
    width: `${props.size}px`,
    height: `${props.size}px`
  }
  if (props.strokeColor) next['--mi-stroke'] = props.strokeColor
  if (props.fillColor) next['--mi-fill'] = props.fillColor
  return next
})
</script>

<template>
  <span
    ref="root"
    class="mi-icon"
    :class="[props.className, { 'is-ready': ready, 'is-failed': failed }]"
    data-motion-icon
    :data-mode="mode"
    :style="style"
    :role="ariaLabel ? 'img' : undefined"
    :aria-label="ariaLabel || undefined"
    :aria-hidden="ariaLabel ? undefined : 'true'"
    @click="onClick"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
    @pointerenter="onPointerEnter"
    @focus="onFocus"
    @blur="onBlur"
  />
</template>
