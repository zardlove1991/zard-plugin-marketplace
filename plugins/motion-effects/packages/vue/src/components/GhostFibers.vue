<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useGhostFibers } from '../composables/useGhostFibers'
import {
  FIBER_STYLES,
  GRADIENTS,
  HOVER_EFFECTS,
  type GhostFibersFiberStyle,
  type GhostFibersGradient,
  type GhostFibersHoverEffect
} from '../composables/ghostFibersCore'

interface Props {
  /** 纤维的主色 */
  glowColor?: string
  /** 折痕 / 亮点的颜色；不传时用主色的浅色调 */
  lineColor?: string
  /** 渐变混合的第二个颜色；不传时用主色的深色调 */
  secondaryColor?: string
  /** 两种颜色的混合方式：按深度 / 沿长度 / 跨宽度 */
  gradient?: GhostFibersGradient
  /** 飘带数量 1–3 */
  layers?: number
  /** 飘带的起伏幅度，0 为直线 */
  waves?: number
  /** 飘带沿长度方向翻转的频率 */
  twist?: number
  /** 每条飘带上的纤维数 */
  threads?: number
  /** 纤维的画法：点 / 短划 / 连续线 */
  fiberStyle?: GhostFibersFiberStyle
  /** 景深强度，0 为全清晰 */
  depthOfField?: number
  /** 焦平面位置，负值更近、正值更远 */
  focusDepth?: number
  /** 鼠标悬停效果：跟随焦点 / 拨开纤维 / 无 */
  hoverEffect?: GhostFibersHoverEffect
  /** 鼠标悬停效果强度 */
  mouseStrength?: number
  /** 点击时沿纤维送出一道光脉冲 */
  pulseOnClick?: boolean
  /** 视角跟随鼠标 */
  mouseInteraction?: boolean
  /** 入场时从一端画出飘带 */
  intro?: boolean
  /** 飘带的厚度，0 为单张薄片 */
  volume?: number
  /** 飘带宽度 */
  spread?: number
  /** 整体缩放 */
  scale?: number
  /** 整体旋转角度 */
  rotation?: number
  /** 飘带没入远景的程度 */
  perspective?: number
  /** 每根纤维上的点密度 */
  density?: number
  /** 点的大小 */
  thickness?: number
  /** 切断纤维并点亮末端（光纤效果） */
  tips?: number
  /** 飘带侧视折痕处的亮度 */
  foldGlow?: number
  /** 波动与翻转的速度，0 为静止 */
  speed?: number
  /** 点沿纤维流动的速度，负值反向 */
  flow?: number
  /** 飘带绕自身轴滚动的速度 */
  rollSpeed?: number
  /** 周围漂浮的尘埃量 */
  particles?: number
  /** 单点闪烁的频率 */
  sparkle?: number
  /** 高亮区的辉光强度 */
  glow?: number
  /** 整体亮度 */
  brightness?: number
  /** 边缘渐隐 0–1 */
  vignette?: number
  /** 胶片颗粒强度 */
  grain?: number
  /** 浅色背景下画成彩色墨迹 */
  lightMode?: boolean
  /** 冻结动画 */
  paused?: boolean
  /** 最大设备像素比，默认取 devicePixelRatio 并封顶 2 */
  dpr?: number
}

const props = withDefaults(defineProps<Props>(), {
  glowColor: '#8b5cf6',
  lineColor: undefined,
  secondaryColor: undefined,
  gradient: 'depth',
  layers: 3,
  waves: 1,
  twist: 1.2,
  threads: 72,
  fiberStyle: 'dots',
  depthOfField: 0.85,
  focusDepth: 0,
  hoverEffect: 'focus',
  mouseStrength: 1,
  pulseOnClick: true,
  mouseInteraction: true,
  intro: true,
  volume: 0.7,
  spread: 1,
  scale: 1,
  rotation: 18,
  perspective: 0.65,
  density: 1,
  thickness: 1,
  tips: 0,
  foldGlow: 1,
  speed: 0.5,
  flow: 0.4,
  rollSpeed: 0.15,
  particles: 0.5,
  sparkle: 0.5,
  glow: 0.8,
  brightness: 1,
  vignette: 0.3,
  grain: 0.06,
  lightMode: false,
  paused: false,
  dpr: undefined
})

const root = useTemplateRef<HTMLElement>('root')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')

const getSettings = () => ({
  glowColor: String(props.glowColor),
  lineColor: props.lineColor ? String(props.lineColor) : '',
  secondaryColor: props.secondaryColor ? String(props.secondaryColor) : '',
  gradient: GRADIENTS[props.gradient] ?? 0,
  speed: Math.max(0, props.speed),
  scale: Math.min(3, Math.max(0.3, props.scale)),
  rotation: props.rotation * (Math.PI / 180),
  rollSpeed: props.rollSpeed,
  layers: Math.min(3, Math.max(1, Math.round(props.layers))),
  waves: Math.max(0, props.waves),
  twist: Math.max(0, props.twist),
  threads: Math.min(180, Math.max(6, Math.round(props.threads))),
  volume: Math.min(2, Math.max(0, props.volume)),
  spread: Math.min(3, Math.max(0.2, props.spread)),
  density: Math.min(3, Math.max(0.2, props.density)),
  thickness: Math.min(4, Math.max(0.2, props.thickness)),
  flow: props.flow,
  dotLength: FIBER_STYLES[props.fiberStyle] ?? 0,
  tips: Math.min(1, Math.max(0, props.tips)),
  foldGlow: Math.min(3, Math.max(0, props.foldGlow)),
  perspective: Math.min(1, Math.max(0, props.perspective)),
  depthOfField: Math.min(2, Math.max(0, props.depthOfField)),
  focusDepth: Math.min(1, Math.max(-1, props.focusDepth)),
  particles: Math.min(2, Math.max(0, props.particles)),
  sparkle: Math.min(2, Math.max(0, props.sparkle)),
  glow: Math.max(0, props.glow),
  brightness: Math.max(0, props.brightness),
  vignette: Math.min(1, Math.max(0, props.vignette)),
  grain: Math.max(0, props.grain),
  mouseInteraction: props.mouseInteraction,
  hover: HOVER_EFFECTS[props.hoverEffect] ?? 0,
  mouseStrength: Math.max(0, props.mouseStrength),
  pulseOnClick: props.pulseOnClick,
  intro: props.intro,
  lightMode: props.lightMode,
  paused: props.paused,
  dpr: props.dpr
})

const { status } = useGhostFibers({ root, canvas, getSettings })

const containerStyle = computed(() => ({
  background: props.lightMode ? '#f7f5fb' : 'transparent'
}))
</script>

<template>
  <div
    ref="root"
    class="ghost-fibers-container"
    :style="containerStyle"
    :data-status="status"
    :data-light-mode="lightMode ? '' : undefined"
  >
    <canvas ref="canvas" class="ghost-fibers-canvas" aria-hidden="true" />
  </div>
</template>

<style src="./GhostFibers.css"></style>
