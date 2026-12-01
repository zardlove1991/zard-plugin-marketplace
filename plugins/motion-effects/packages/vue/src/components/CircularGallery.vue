<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useCircularGallery } from '../composables/useCircularGallery'
import {
  DEFAULT_FONT,
  DEFAULT_ITEMS,
  type CircularGalleryItem
} from '../composables/circularGalleryCore'

interface Props {
  /** 图片列表：image 必填，text 是标题，description 在展开时显示，alt 是无障碍名称 */
  items?: CircularGalleryItem[]
  /** 弧度：正值两端下沉，负值上翘，0 拉平 */
  bend?: number
  /** 卡片高度占容器的比例 0.2–2 */
  itemSize?: number
  /** 卡片宽高比 */
  itemAspect?: number
  /** 卡片间距（相对卡片宽度） */
  gap?: number
  /** 圆角（相对卡片尺寸）0–0.5 */
  borderRadius?: number
  /** 移动时的波纹强度，0 为平整 */
  wave?: number
  /** 左右边缘渐隐宽度 0–0.5 */
  fadeEdges?: number
  /** 卡片投影强度 0–1 */
  shadow?: number
  /** 标题、焦点环与占位色 */
  textColor?: string
  /** 标题字体 CSS 简写 */
  font?: string
  /** 标题字体：样式表 URL 或字体文件地址 */
  fontUrl?: string
  /** 是否显示标题 */
  showTitles?: boolean
  /** 拖拽 / 滚轮时的位移倍率 */
  scrollSpeed?: number
  /** 跟随速度 0.001–1 */
  scrollEase?: number
  /** 停稳后吸附到最近一张 */
  snap?: boolean
  /** 自动漂移速度，1 ≈ 每 4 秒走一张 */
  autoScroll?: number
  /** 图像转灰 */
  grayscale?: boolean
  /** 点击卡片展开大图；关闭时点击只居中 */
  openOnClick?: boolean
  /** 入场滑入动画 */
  intro?: boolean
  /** 最大设备像素比，默认取 devicePixelRatio 并封顶 2 */
  dpr?: number
}

const props = withDefaults(defineProps<Props>(), {
  items: undefined,
  bend: 3,
  itemSize: 1,
  itemAspect: 0.78,
  gap: 0.26,
  borderRadius: 0.05,
  wave: 1,
  fadeEdges: 0.12,
  shadow: 0.25,
  textColor: '#ffffff',
  font: DEFAULT_FONT,
  fontUrl: undefined,
  showTitles: true,
  scrollSpeed: 2,
  scrollEase: 0.05,
  snap: true,
  autoScroll: 0,
  grayscale: false,
  openOnClick: true,
  intro: true,
  dpr: undefined
})

const emit = defineEmits<{
  /** 点击某张卡片 */
  'item-click': [item: CircularGalleryItem, index: number]
  /** 居中的卡片变化 */
  'active-change': [index: number]
}>()

const root = useTemplateRef<HTMLElement>('root')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const labels = useTemplateRef<HTMLElement>('labels')
const caption = useTemplateRef<HTMLElement>('caption')

const list = computed(() =>
  Array.isArray(props.items) && props.items.length ? props.items : DEFAULT_ITEMS
)

const getSettings = () => ({
  items: list.value,
  bend: props.bend,
  textColor: props.textColor,
  borderRadius: props.borderRadius,
  scrollSpeed: props.scrollSpeed,
  scrollEase: props.scrollEase,
  itemSize: props.itemSize,
  itemAspect: props.itemAspect,
  gap: props.gap,
  wave: props.wave,
  fadeEdges: props.fadeEdges,
  shadow: props.shadow,
  grayscale: props.grayscale,
  showTitles: props.showTitles,
  snap: props.snap,
  autoScroll: props.autoScroll,
  openOnClick: props.openOnClick,
  intro: props.intro,
  dpr: props.dpr,
  font: props.font,
  fontUrl: props.fontUrl
})

const { status, active, open, openItem, focusItem, close } = useCircularGallery({
  root,
  canvas,
  labels,
  caption,
  getSettings,
  onActiveChange: index => emit('active-change', index),
  onItemClick: (item, index) => emit('item-click', item, index)
})

const current = computed(() => list.value[active.value % list.value.length] ?? list.value[0])

defineExpose({ openItem, focusItem, close })
</script>

<template>
  <div
    ref="root"
    class="circular-gallery"
    :style="{ color: textColor }"
    role="region"
    aria-roledescription="carousel"
    aria-label="图片画廊"
    :data-status="status"
  >
    <canvas ref="canvas" class="circular-gallery-canvas" aria-hidden="true" />
    <div ref="labels" class="circular-gallery-labels" aria-hidden="true" />
    <div ref="caption" class="circular-gallery-caption" :aria-hidden="!open">
      <p v-if="current?.description" class="circular-gallery-caption-text">
        {{ current.description }}
      </p>
    </div>
    <button
      type="button"
      class="circular-gallery-close"
      data-gallery-close=""
      :data-visible="open ? '' : undefined"
      :tabindex="open ? 0 : -1"
      aria-label="关闭"
      @click="close()"
    >
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
        <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </svg>
    </button>
    <ul class="circular-gallery-hidden" data-gallery-list="">
      <li v-for="(item, index) in list" :key="`${item.image}-${index}`">
        <button
          type="button"
          :tabindex="index === active ? 0 : -1"
          :aria-label="`${item.text || item.alt || '图片'}, ${index + 1} / ${list.length}`"
          :aria-current="index === active ? 'true' : undefined"
          @focus="focusItem(index)"
          @click="openItem(index)"
        >
          {{ item.text || item.alt || `图片 ${index + 1}` }}
        </button>
      </li>
    </ul>
    <div class="circular-gallery-hidden" aria-live="polite">
      {{ open && current ? `${current.text || current.alt || '图片'} 已展开` : '' }}
    </div>
  </div>
</template>

<style src="./CircularGallery.css"></style>
