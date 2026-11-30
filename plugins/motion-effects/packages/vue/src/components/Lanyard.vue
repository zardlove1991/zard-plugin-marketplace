<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useLanyard } from '../composables/useLanyard'
import { clamp } from '../composables/lanyardPhysics'
import type { LanyardAnchor, LanyardFinish, LanyardImageFit, LanyardMetal, LanyardOrientation, LanyardSettings } from '../composables/lanyardPhysics'

interface Props {
  /** 卡面图；任意尺寸，cover 填满裁切，contain 完整显示 */
  frontImage?: string
  /** 卡背图；不传时回退到 frontImage */
  backImage?: string
  imageFit?: LanyardImageFit
  /** 卡片底色，无图时显示 */
  cardColor?: string
  orientation?: LanyardOrientation
  /** glossy / matte / holographic（镭射）/ metallic（拉丝金属） */
  finish?: LanyardFinish
  /** 圆角 0–1 */
  cornerRadius?: number
  /** 卡片高度占容器的比例 0.15–0.9 */
  size?: number
  anchor?: LanyardAnchor
  /** 挂绳长度 0–1 */
  strapLength?: number
  /** 沿挂绳重复铺的图像 */
  strapImage?: string
  strapColor?: string
  /** 挂绳宽度倍率 0.4–2 */
  strapWidth?: number
  metal?: LanyardMetal
  /** 重力 0–3，0 为关闭 */
  gravity?: number
  /** 阻尼 0–1，越大停得越快 */
  damping?: number
  /** 挂绳弹性 0–1 */
  elasticity?: number
  /** 微风 0–1，无人操作时持续摆动 */
  breeze?: number
  /** 允许拖拽、拉伸、抛掷与点击翻面 */
  interactive?: boolean
  /** 入场时从侧面甩入并摆动 */
  intro?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  frontImage: undefined,
  backImage: undefined,
  imageFit: 'cover',
  cardColor: '#ffffff',
  orientation: 'portrait',
  finish: 'glossy',
  cornerRadius: 0.3,
  size: 0.6,
  anchor: 'center',
  strapLength: 0.5,
  strapImage: undefined,
  strapColor: '#111111',
  strapWidth: 0.65,
  metal: 'silver',
  gravity: 1,
  damping: 0.5,
  elasticity: 0.5,
  breeze: 0.5,
  interactive: true,
  intro: true
})

const root = useTemplateRef<HTMLElement>('root')

const getSettings = (): LanyardSettings => ({
  frontImage: props.frontImage,
  backImage: props.backImage,
  imageFit: props.imageFit === 'contain' ? 'contain' : 'cover',
  cardColor: props.cardColor,
  orientation: props.orientation === 'landscape' ? 'landscape' : 'portrait',
  finish: props.finish,
  cornerRadius: props.cornerRadius,
  size: props.size,
  anchor: props.anchor,
  strapLength: props.strapLength,
  strapImage: props.strapImage,
  strapColor: props.strapColor,
  strapWidth: props.strapWidth,
  metal: props.metal,
  gravity: props.gravity,
  damping: props.damping,
  elasticity: props.elasticity,
  breeze: props.breeze,
  interactive: props.interactive,
  intro: props.intro
})

const { status } = useLanyard({ root, getSettings })

const rootStyle = computed(() => ({
  '--ly-card': props.cardColor,
  '--ly-strap': props.strapColor,
  '--ly-size': `${clamp(props.size, 0.15, 0.9)}`,
  '--ly-strap-length': `${clamp(props.strapLength, 0, 1)}`,
  '--ly-radius': `${Math.round(clamp(props.cornerRadius, 0, 1) * 24)}px`,
  '--ly-anchor': { left: '27%', center: '50%', right: '73%' }[props.anchor] ?? '50%'
}))
const frontStyle = computed(() => ({
  backgroundColor: props.cardColor,
  backgroundImage: props.frontImage ? `url("${props.frontImage}")` : undefined,
  backgroundSize: props.imageFit,
  borderRadius: `${Math.round(clamp(props.cornerRadius, 0, 1) * 24)}px`
}))
const strapStyle = computed(() => ({
  backgroundColor: props.strapColor,
  backgroundImage: props.strapImage ? `url("${props.strapImage}")` : undefined,
  width: `${Math.round(clamp(props.strapWidth, 0.4, 2) * 10)}px`
}))
</script>

<template>
  <div
    ref="root"
    class="lanyard"
    :class="[`lanyard--${orientation}`, `lanyard--${anchor}`]"
    :style="rootStyle"
    :data-status="status"
  >
    <div v-if="status !== 'ready'" class="lanyard-fallback" role="img" aria-label="挂在挂绳上的证件卡">
      <span class="lanyard-strap" :style="strapStyle" aria-hidden="true" />
      <span class="lanyard-ring" aria-hidden="true" />
      <span class="lanyard-card" :style="frontStyle" aria-hidden="true" />
    </div>
  </div>
</template>

<style src="./Lanyard.css"></style>
