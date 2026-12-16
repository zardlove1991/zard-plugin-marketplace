<script setup lang="ts">
import { nextTick, onMounted, useTemplateRef, watch } from 'vue'
import type { SketchPoint, SketchStroke } from '../../utils/sketchSearch.mjs'

/**
 * 画板：只管画和重画。
 *
 * 笔画归父组件所有——这里每画完一笔就 emit('stroke')，由父组件决定留不留（误触会丢掉）、
 * 什么时候撤销或清空，再通过 `strokes` 让这里重画。
 */
const props = defineProps<{
  strokes: readonly SketchStroke[]
  /** 不能画的时候（索引还在加载）：不响应指针，鼠标变成等待 */
  disabled?: boolean
  /** 一笔都没有时画板中间的提示 */
  placeholder?: string
}>()

const emit = defineEmits<{
  stroke: [points: SketchPoint[]]
}>()

/** 画板坐标系的边长。显示尺寸可以变，笔画一律记成这个坐标系里的点 */
const SIZE = 240
const LINE_WIDTH = 5

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let context: CanvasRenderingContext2D | null = null
let drawing: SketchPoint[] | null = null
let pointerId = -1

/** 指针位置换算成画板坐标 */
function pointAt(event: PointerEvent): SketchPoint {
  const element = canvas.value
  if (!element) return [0, 0]
  const rect = element.getBoundingClientRect()
  const scale = rect.width ? SIZE / rect.width : 1
  return [Math.round((event.clientX - rect.left) * scale), Math.round((event.clientY - rect.top) * scale)]
}

function strokeLine(points: readonly SketchPoint[]) {
  if (!context || points.length < 2) return
  context.beginPath()
  context.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length; i++) context.lineTo(points[i][0], points[i][1])
  context.stroke()
}

function redraw() {
  if (!context) return
  context.clearRect(0, 0, SIZE, SIZE)
  for (const stroke of props.strokes) strokeLine(stroke)
}

function setup() {
  const element = canvas.value
  if (!element) return
  // 按设备像素比铺底：显示多大都清晰。画板是正方形，宽高取同一个数
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const shown = element.getBoundingClientRect().width || SIZE
  element.width = Math.round(shown * ratio)
  element.height = element.width
  context = element.getContext('2d')
  if (!context) return
  // 一个画板单位 = 底图里的这么多像素
  const scale = element.width / SIZE
  context.setTransform(scale, 0, 0, scale, 0, 0)
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.lineWidth = LINE_WIDTH
  context.strokeStyle = getComputedStyle(element).color
  redraw()
}

function onPointerDown(event: PointerEvent) {
  if (props.disabled || !context || drawing) return
  if (event.pointerType === 'mouse' && event.button !== 0) return
  event.preventDefault()
  canvas.value?.setPointerCapture(event.pointerId)
  pointerId = event.pointerId
  drawing = [pointAt(event)]
}

function onPointerMove(event: PointerEvent) {
  if (!drawing || !context || event.pointerId !== pointerId) return
  // 高刷新率的设备一次事件里可能带了好几个点，都连上，快画时线才不断
  const events = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : []
  for (const item of events.length ? events : [event]) {
    const previous = drawing[drawing.length - 1]
    const point = pointAt(item)
    if (Math.hypot(point[0] - previous[0], point[1] - previous[1]) < 1) continue
    drawing.push(point)
    context.beginPath()
    context.moveTo(previous[0], previous[1])
    context.lineTo(point[0], point[1])
    context.stroke()
  }
}

function finish(event: PointerEvent) {
  if (event.pointerId !== pointerId) return
  const done = drawing
  drawing = null
  pointerId = -1
  // 只点了一下不算一笔。画完等父组件更新完再按最终留下的笔画重画，被丢掉的笔迹不会留在板上
  if (done && done.length > 1) emit('stroke', done)
  nextTick(redraw)
}

onMounted(setup)
watch(() => props.strokes, redraw)
</script>

<template>
  <div class="sketch-pad" :class="{ 'is-disabled': disabled }">
    <canvas
      ref="canvas"
      class="sketch-pad__canvas"
      role="img"
      aria-label="画板：在这里画出图标的样子"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="finish"
      @pointercancel="finish"
    ></canvas>
    <span v-if="placeholder" class="sketch-pad__hint">{{ placeholder }}</span>
  </div>
</template>
