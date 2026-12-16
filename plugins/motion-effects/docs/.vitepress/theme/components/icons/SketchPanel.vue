<script setup lang="ts">
import { computed } from 'vue'
import type { SketchPoint, SketchStroke } from '../../utils/sketchSearch.mjs'
import type { SketchStatus } from '../../composables/useSketchSearch'
import type { IconMeta } from './catalog'
import MeIcon from '../MeIcon.vue'
import SketchPad from './SketchPad.vue'
import SketchResult from './SketchResult.vue'

/**
 * 画图搜索面板：画板 + 撤销/清空 + 当前选中的图标。
 * 画图模式下占着右侧详情面板的位置。
 *
 * 状态都不在这里：笔画、候选、加载进度由图标页（IconBrowser）经 useSketchSearch 持有，
 * 这里只负责摆出来，并把按钮和画板的动作原样往上抛。
 */
const props = defineProps<{
  status: SketchStatus
  strokes: readonly SketchStroke[]
  /** 当前选中的图标（画完默认是最像的那个） */
  icon: IconMeta | null
  /** 画出来之后找到多少个候选 */
  matched: number
}>()

const emit = defineEmits<{
  stroke: [points: SketchPoint[]]
  undo: []
  clear: []
  exit: []
  /** 在图标库中查看当前选中的图标 */
  open: []
}>()

const placeholder = computed(() => {
  if (props.status === 'loading') return '正在加载…'
  if (props.status === 'error') return '画板暂时用不了'
  return props.strokes.length ? '' : '在这里画几笔，比如一个对勾、一座房子'
})

const note = computed(() => {
  if (props.status === 'error') return '画图索引没加载出来。上面的搜索框和分类照样能用。'
  if (props.status !== 'ready' || !props.strokes.length) return ''
  return props.matched
    ? `最像的 ${props.matched} 个排在下面，角上的数字是相似度`
    : '当前的搜索词或分类下没有像的图标。换个分类，或清空搜索词试试'
})
</script>

<template>
  <aside class="icon-sketch" aria-label="画图搜索">
    <div class="icon-sketch__head">
      <p class="icon-sketch__title">画图搜索</p>
      <button class="icon-sketch__exit" type="button" aria-label="退出画图搜索" @click="emit('exit')">
        <MeIcon name="close" :size="12" />
        退出
      </button>
    </div>

    <SketchPad :strokes="strokes" :disabled="status !== 'ready'" :placeholder="placeholder" @stroke="emit('stroke', $event)" />

    <p class="icon-sketch__note" aria-live="polite">{{ note }}</p>

    <div v-if="status === 'ready'" class="icon-sketch__actions">
      <button class="icon-sketch__btn" type="button" :disabled="!strokes.length" @click="emit('undo')">
        <MeIcon name="undo" :size="14" />
        撤销
      </button>
      <button class="icon-sketch__btn" type="button" :disabled="!strokes.length" @click="emit('clear')">清空</button>
    </div>

    <SketchResult v-if="icon" :icon="icon" @open="emit('open')" />
  </aside>
</template>
