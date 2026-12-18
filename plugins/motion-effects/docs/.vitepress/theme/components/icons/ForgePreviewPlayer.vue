<script setup lang="ts">
/**
 * 配方预览用的小播放器：直接复用 @motion-effects/icons 的 Lottie 播放器内核。
 * 停在第 0 帧（完整图标），悬停、聚焦或点击时从头播放一次，播完停在末帧（完整图标）。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  injectStyles,
  loadAnimation,
  replay,
  type LottieAnimationData,
  type LottiePlayer
} from '@motion-effects/icons/lottie'

const props = withDefaults(
  defineProps<{
    animation: LottieAnimationData
    size?: number
    label?: string
    /** 预览描边颜色（自定义颜色时传入，让描边也显示成所选颜色；不传则跟随 currentColor） */
    color?: string
  }>(),
  { size: 54, label: '', color: undefined }
)

const buttonStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  ...(props.color ? { '--mi-stroke': props.color } : {})
}))

const stage = ref<HTMLElement | null>(null)
let player: LottiePlayer | null = null

function play() {
  // hover-replay：点一下或悬停时从头重播，播完停在末帧
  if (player) replay(player)
}

function createPlayer() {
  const container = stage.value
  if (!container) return
  player?.destroy()
  player = null
  // 给图标注入主题色样式：默认黑色填充/描边跟随 currentColor（深色主题下可见）
  injectStyles(container)
  player = loadAnimation({
    container,
    animationData: props.animation,
    loop: false,
    autoplay: false
  })
}

onMounted(createPlayer)
// 在线生成面板里换 SVG / 配方 / 参数后 animation 会换成新对象，必须重建播放器，否则画面还停在上一份
watch(() => props.animation, createPlayer)

onBeforeUnmount(() => {
  player?.destroy()
  player = null
})

defineExpose({ play })
</script>

<template>
  <button
    type="button"
    class="forge-player"
    :style="buttonStyle"
    :title="props.label ? `${props.label}（悬停或点击播放）` : '悬停或点击播放'"
    :aria-label="props.label ? `播放 ${props.label}` : '播放配方示例'"
    @mouseenter="play"
    @focus="play"
    @click="play"
  >
    <span ref="stage" class="forge-player__stage" data-motion-icon aria-hidden="true"></span>
  </button>
</template>