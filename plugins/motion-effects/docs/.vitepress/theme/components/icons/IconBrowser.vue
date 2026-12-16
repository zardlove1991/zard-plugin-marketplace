<script setup lang="ts">
import { computed, nextTick, onBeforeMount, onBeforeUnmount, onMounted, reactive, ref, shallowRef, useTemplateRef, watch } from 'vue'
import type { ComponentPublicInstance } from 'vue'
import { withBase } from 'vitepress'
import { AnimatedIcon } from '@motion-effects/icons'
import MeIcon from '../MeIcon.vue'
import { useSketchSearch } from '../../composables/useSketchSearch'
import { CATEGORY_LABELS, findIcon, ICON_CATEGORIES, ICONS } from './catalog'
import type { IconMeta } from './catalog'
import IconDetail from './IconDetail.vue'
import SketchPanel from './SketchPanel.vue'

const ALL = '全部'

const query = ref('')
const category = ref(ALL)
const selectedName = ref(ICONS[0]?.name ?? '')

function matchesQuery(icon: IconMeta) {
  const q = query.value.trim().toLowerCase()
  if (!q) return true
  return (
    icon.name.includes(q) ||
    icon.title.toLowerCase().includes(q) ||
    icon.keywords.some(word => word.toLowerCase().includes(q))
  )
}

const filtered = computed(() =>
  ICONS.filter(
    icon => (category.value === ALL || icon.category === category.value) && matchesQuery(icon)
  )
)

function count(cat: string) {
  return ICONS.filter(icon => matchesQuery(icon) && (cat === ALL || icon.category === cat)).length
}

/** 分类 tab 显示中文名；没配映射的（含「全部」）按原文显示 */
function labelOf(cat: string) {
  return CATEGORY_LABELS[cat] ?? cat
}

const selected = computed(() => ICONS.find(icon => icon.name === selectedName.value) ?? null)

/* ---------- 播放器按需挂载 ---------- */

/**
 * 300 个图标同时跑 Lottie 太重：滚到视口附近才挂载，滚出去就卸掉。
 * `lazy` 默认开，SSR 和首帧都只出占位；浏览器不支持 IntersectionObserver 时关掉、全部直接挂。
 */
const lazy = ref(true)
const mounted = reactive(new Set<string>())
const observer = shallowRef<IntersectionObserver | null>(null)

function onIntersect(entries: IntersectionObserverEntry[]) {
  for (const entry of entries) {
    const name = (entry.target as HTMLElement).dataset.name
    if (!name) continue
    if (entry.isIntersecting) mounted.add(name)
    else mounted.delete(name)
  }
}

/** 模板 ref：图标格子一挂上就开始观察。observe 对同一元素重复调用是空操作，不用去重 */
function observeTile(el: Element | ComponentPublicInstance | null) {
  const node = el instanceof Element ? el : el?.$el
  if (node instanceof Element) observer.value?.observe(node)
}

// 必须在首帧的模板 ref 被调用之前建好，所以放在 onBeforeMount（只在客户端执行）
onBeforeMount(() => {
  if (!('IntersectionObserver' in window)) return
  observer.value = new IntersectionObserver(onIntersect, { rootMargin: '240px 0px' })
})

onMounted(() => {
  if (!observer.value) lazy.value = false
})

onBeforeUnmount(() => observer.value?.disconnect())

/* ---------- 画图搜索 ---------- */

/** 相似度低于这个数的候选变暗：形状差得比较远，多半不是要找的 */
const DIM_BELOW = 0.6

// 只在搜索词和分类筛剩下的图标里找，所以画图和筛选可以叠加
const { status: sketchStatus, strokes: sketchStrokes, hits: sketchHits, enable, draw, undo, clear } =
  useSketchSearch(() => filtered.value.map(icon => icon.name))
const sketchMode = shallowRef(false)
const panel = useTemplateRef<InstanceType<typeof SketchPanel>>('panel')

/** 开关画图模式。匹配引擎和索引在第一次打开时才下载 */
async function toggleSketch() {
  if (sketchMode.value) {
    sketchMode.value = false
    return
  }
  sketchMode.value = true
  await nextTick()
  revealPanel()
  // 必须是以 / 开头的站内路径：不带的话 withBase 当成相对当前页面的路径
  await enable(withBase('/sketch-index.bin'))
}

/**
 * 面板没完整露在视口里，就把它滚到顶栏下面。
 * 手机上工具栏很高，面板插在工具栏和网格之间，点完开关往往只露出一个头；桌面上页面停在顶部时也一样。
 */
function revealPanel() {
  const element = panel.value?.$el as HTMLElement | undefined
  if (!element) return
  const rect = element.getBoundingClientRect()
  const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--me-header-h')) || 0
  const top = header + 18
  if (rect.top >= top && rect.bottom <= window.innerHeight) return
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: window.scrollY + rect.top - top, behavior: calm ? 'auto' : 'smooth' })
}

// 画出来的结果变了，最像的那个就是当前选中的图标
watch(sketchHits, hits => {
  if (sketchMode.value && hits.length) selectedName.value = hits[0].name
})

/** 网格里摆哪些图标：画图模式下按相似度从高到低，其余时候就是筛选出来的顺序 */
const visible = computed(() => {
  if (!sketchMode.value || !sketchHits.value.length) return filtered.value
  return sketchHits.value.map(hit => findIcon(hit.name)).filter((icon): icon is IconMeta => Boolean(icon))
})

/** 画图模式下每个候选的相似度；其余时候是 null，格子不显示数字 */
const scores = computed(() =>
  sketchMode.value && sketchHits.value.length ? new Map(sketchHits.value.map(hit => [hit.name, hit.score])) : null
)

const percent = (score: number) => Math.round(score * 100)
</script>

<template>
  <div class="icon-browser">
    <div class="browse__toolbar icon-browser__toolbar">
      <label class="me-field browse__search">
        <MeIcon name="search" :size="15" />
        <input
          v-model="query"
          type="text"
          placeholder="搜索图标、关键词…"
          autocomplete="off"
          spellcheck="false"
          aria-label="搜索图标"
        />
        <button v-if="query" class="browse__clear" type="button" aria-label="清除搜索" @click="query = ''">
          <MeIcon name="close" :size="13" />
        </button>
      </label>

      <div class="browse__chips" role="group" aria-label="分类">
        <button
          v-for="cat in [ALL, ...ICON_CATEGORIES]"
          :key="cat"
          class="me-chip"
          type="button"
          :title="CATEGORY_LABELS[cat] && cat !== ALL ? cat : undefined"
          :aria-pressed="category === cat"
          @click="category = cat"
        >
          {{ labelOf(cat) }}
          <small>{{ count(cat) }}</small>
        </button>
      </div>

      <button
        class="me-chip icon-browser__sketch"
        type="button"
        :aria-pressed="sketchMode"
        title="在画板上画几笔，找出长得像的图标"
        @click="toggleSketch"
      >
        <MeIcon name="pencil" :size="14" />
        画图搜索
      </button>
    </div>

    <div class="icon-browser__results">
      <div v-if="visible.length" class="icon-grid">
        <button
          v-for="icon in visible"
          :key="icon.name"
          :ref="observeTile"
          class="icon-tile"
          :class="{
            'is-active': icon.name === selectedName,
            'is-match': scores?.has(icon.name),
            'is-dim': scores !== null && (scores.get(icon.name) ?? 1) < DIM_BELOW
          }"
          type="button"
          :data-name="icon.name"
          :title="`${icon.title} · ${icon.interaction}`"
          :aria-label="`${icon.title}（${icon.name}）`"
          :aria-pressed="icon.name === selectedName"
          @click="selectedName = icon.name"
        >
          <span v-if="scores?.has(icon.name)" class="icon-tile__score">{{ percent(scores.get(icon.name) ?? 0) }}</span>
          <AnimatedIcon v-if="!lazy || mounted.has(icon.name)" :name="icon.name" :size="34" />
          <span v-else class="icon-tile__ph" aria-hidden="true"></span>
          <span class="icon-tile__name">{{ icon.name }}</span>
        </button>
      </div>
      <div v-else class="browse__empty">没有匹配的图标。换个关键词，或切回「全部」。</div>
    </div>

    <SketchPanel
      v-if="sketchMode"
      ref="panel"
      :status="sketchStatus"
      :strokes="sketchStrokes"
      :icon="sketchHits.length || !sketchStrokes.length ? selected : null"
      :matched="sketchHits.length"
      @stroke="draw"
      @undo="undo"
      @clear="clear"
      @exit="sketchMode = false"
      @open="sketchMode = false"
    />
    <IconDetail v-else-if="selected" :icon="selected" />
  </div>
</template>
