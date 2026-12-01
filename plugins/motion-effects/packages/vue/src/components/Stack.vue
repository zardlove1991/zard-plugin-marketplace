<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { motion } from 'motion-v'
import { useStack } from '../composables/useStack'
import { ORIGINS, SHADOW, type StackCard, type StackLayout } from '../composables/stackCore'

interface Props {
  /** 卡片列表，从上到下 */
  cards?: StackCard[]
  /** 后面卡片的排布：fan 扇形 / cascade 层叠 / deck 上叠 / pile 散落 */
  layout?: StackLayout
  /** 可见卡片数（含最上面一张） */
  visible?: number
  /** 后面卡片的散开程度 0–2 */
  spread?: number
  /** 后面卡片变小变暗的程度 0–1 */
  depth?: number
  /** 卡片圆角（px） */
  radius?: number
  /** 卡片外框宽度（px），像相纸的白边 */
  frame?: number
  /** 外框颜色 */
  frameColor?: string
  /** 卡片投影 */
  shadow?: boolean
  /** 拖拽时最上面那张的 3D 倾斜角度 */
  tilt?: number
  /** 拖多远算翻到最底下（px） */
  threshold?: number
  /** 动画速度倍率 */
  speed?: number
  /** 点击最上面那张也把它送到底下 */
  sendToBackOnClick?: boolean
  /** 自动轮播 */
  autoplay?: boolean
  /** 自动轮播间隔（ms） */
  autoplayDelay?: number
  /** 指针悬停时暂停自动轮播 */
  pauseOnHover?: boolean
  /** 无障碍名称 */
  ariaLabel?: string
}

const props = withDefaults(defineProps<Props>(), {
  cards: undefined,
  layout: 'fan',
  visible: 4,
  spread: 0.5,
  depth: 0.5,
  radius: 16,
  frame: 0,
  frameColor: '#ffffff',
  shadow: true,
  tilt: 30,
  threshold: 90,
  speed: 1,
  sendToBackOnClick: false,
  autoplay: false,
  autoplayDelay: 3000,
  pauseOnHover: false,
  ariaLabel: '卡片堆'
})

const emit = defineEmits<{
  /** 顶层卡片变化 */
  change: [index: number]
}>()

const root = useTemplateRef<HTMLElement>('root')

const list = computed<StackCard[]>(() => (Array.isArray(props.cards) ? props.cards : []))

const getSettings = () => ({
  layout: (['fan', 'cascade', 'deck', 'pile'] as const).includes(props.layout)
    ? props.layout
    : ('fan' as StackLayout),
  visible: props.visible,
  spread: props.spread,
  depth: props.depth,
  tilt: props.tilt,
  threshold: props.threshold,
  speed: props.speed,
  sendToBackOnClick: props.sendToBackOnClick,
  count: list.value.length
})

const { order, dragging, hovered, stylesFor, onDown, onKeyDown, onMouseEnter, onMouseLeave, sendToBack } =
  useStack({
    root,
    getSettings,
    onChange: index => emit('change', index)
  })

/** 自动轮播：指针悬停或正在拖拽时暂停 */
let autoplayTimer = 0
const scheduleAutoplay = () => {
  clearTimeout(autoplayTimer)
  if (!props.autoplay || list.value.length < 2 || dragging.value) return
  if (props.pauseOnHover && hovered.value) return
  autoplayTimer = window.setTimeout(() => {
    sendToBack()
    scheduleAutoplay()
  }, Math.max(300, props.autoplayDelay))
}

watch(
  () => [
    props.autoplay,
    props.autoplayDelay,
    props.pauseOnHover,
    hovered.value,
    dragging.value,
    order.value.join(',')
  ],
  scheduleAutoplay,
  { immediate: true, flush: 'post' }
)

const origin = computed(() => ORIGINS[props.layout] ?? ORIGINS.fan)
const innerRadius = computed(() => Math.max(0, props.radius - props.frame))
const isTop = (index: number) => order.value[0] === index
const cardCursor = (index: number) =>
  isTop(index) ? (dragging.value ? 'grabbing' : 'grab') : 'default'
</script>

<template>
  <div
    ref="root"
    class="stack"
    tabindex="0"
    role="group"
    :aria-label="ariaLabel"
    :data-layout="props.layout"
    @keydown="onKeyDown"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
  >
    <motion.div
      v-for="(card, index) in list"
      :key="index"
      class="stack-card"
      :data-top="isTop(index) ? '' : undefined"
      :aria-hidden="isTop(index) ? undefined : true"
      :style="{
        ...stylesFor(index).card,
        originX: origin[0],
        originY: origin[1],
        cursor: cardCursor(index),
        touchAction: isTop(index) ? 'pan-y' : 'auto'
      }"
      @pointerdown="onDown($event, index)"
    >
      <motion.div
        class="stack-card-face"
        :style="{
          ...stylesFor(index).face,
          borderRadius: `${props.radius}px`,
          padding: `${props.frame}px`,
          backgroundColor: props.frame > 0 ? props.frameColor : 'transparent',
          boxShadow: props.shadow ? SHADOW : 'none'
        }"
      >
        <div class="stack-card-content" :style="{ borderRadius: `${innerRadius}px` }">
          <slot name="card" :card="card" :index="index">
            <img
              v-if="card.image"
              :src="card.image"
              :alt="card.alt ?? card.title ?? ''"
              draggable="false"
            />
            <span v-else-if="card.title" class="stack-card-title">{{ card.title }}</span>
          </slot>
        </div>
        <motion.div class="stack-card-shade" :style="stylesFor(index).shade" />
      </motion.div>
    </motion.div>
  </div>
</template>

<style src="./Stack.css"></style>
