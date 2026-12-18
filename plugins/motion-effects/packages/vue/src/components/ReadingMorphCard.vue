<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import {
  useReadingMorphCard,
  type ReadingScene,
  type ReadingStat
} from '../composables/useReadingMorphCard'

interface Props {
  /** 书名 */
  title?: string
  /** 作者（含 by 前缀） */
  author?: string
  /** 简介（亮面） */
  synopsis?: string
  /** 统计项；restOnly 只在暗面显示 */
  stats?: ReadingStat[]
  /** 场景图；第一张是封面，其余进轮播 */
  scenes?: ReadingScene[]
  /** 继续阅读按钮文案 */
  resumeLabel?: string
  /** 受控开合（v-model:open）；不传则按 hover/focus/tap 自由切换 */
  open?: boolean
  /** 卡片宽度，不会超过容器 */
  width?: string
  /** 卡片高度，必须是确定长度 */
  height?: string
  /** Google Fonts 样式表地址；传 null 则自带字体 */
  fontHref?: string | null
}

const props = withDefaults(defineProps<Props>(), {
  title: 'Cinderwake',
  author: 'by Tamsin Ardell',
  synopsis:
    'Sent to carry the last lantern across the ash coast, a ferrywoman follows a light that burns inside the fog itself, toward a shore that remembers everyone who failed to cross, and keeps their names in the tide for whoever comes next.',
  stats: () => [
    { value: '38%', label: 'Progress' },
    { value: '31 min', label: 'Avg. Session' },
    { value: '164', label: 'Pages Read' },
    { value: 'Yesterday', label: 'Last Read', restOnly: true }
  ],
  scenes: () => [
    { src: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=1200&q=80', alt: '雾中山谷的晨光' },
    { src: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1200&q=80', alt: '云雾缭绕的山脉' },
    { src: 'https://images.unsplash.com/photo-1500534623283-312aade485b7?w=1200&q=80', alt: '夜色下的湖面' },
    { src: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1200&q=80', alt: '穿过森林的光' },
    { src: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1200&q=80', alt: '星空下的雪山' }
  ],
  resumeLabel: 'Resume Reading',
  open: undefined,
  width: '460px',
  height: '544px',
  fontHref: 'https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500&display=swap'
})

const emit = defineEmits<{
  'update:open': [value: boolean]
  resume: []
}>()

const card = useTemplateRef<HTMLElement>('card')
const ghostA = useTemplateRef<HTMLElement>('ghostA')
const ghostB = useTemplateRef<HTMLElement>('ghostB')

const hovered = ref(false)
const focusOpen = ref(false)
const tapped = ref(false)
const shownIndex = ref(0)
const n = computed(() => Math.max(props.scenes.length, 1))
const shownStats = computed(() => props.stats.filter((s) => !s.restOnly))
const isOpen = computed(() => props.open ?? (hovered.value || focusOpen.value || tapped.value))

// live 层的引用容器：模板 ref 回调在这里落位
const live = {
  frame: null as HTMLElement | null,
  scrim: null as HTMLElement | null,
  ctl: null as HTMLElement | null,
  title: null as HTMLElement | null,
  author: null as HTMLElement | null,
  btn: null as HTMLElement | null,
  btnShadow: null as HTMLElement | null,
  glass: null as HTMLElement | null,
  solid: null as HTMLElement | null,
  labelL: null as HTMLElement | null,
  labelD: null as HTMLElement | null,
  syn: null as HTMLElement | null,
  slides: [] as (HTMLImageElement | null)[],
  stats: [] as (HTMLElement | null)[],
  dividers: [] as (HTMLElement | null)[]
}

const engine = useReadingMorphCard({
  card,
  ghostA,
  ghostB,
  live,
  count: () => props.scenes.length,
  forcedOpen: () => props.open,
  index: () => shownIndex.value,
  stats: () => props.stats,
  onOpenChange: (next) => emit('update:open', next)
})

watch(isOpen, (v) => engine.setOpen(v), { immediate: true })
watch(shownIndex, (v) => engine.setFrame(v))

const go = (d: number) => {
  shownIndex.value = shownIndex.value + d
}
const goTo = (j: number) => {
  const cur = ((shownIndex.value % n.value) + n.value) % n.value
  let d = j - cur
  if (d > n.value / 2) d -= n.value
  if (d < -n.value / 2) d += n.value
  shownIndex.value = shownIndex.value + d
}
const current = computed(() => ((shownIndex.value % n.value) + n.value) % n.value)
const cardLabel = computed(() => `${props.title}, ${props.author}`)
const sceneLabel = (j: number) => `Show scene ${j} of ${n.value}`

const stop = (e: Event) => e.stopPropagation()

const onPointerUp = (e: PointerEvent) => {
  if (e.pointerType === 'mouse') return
  if ((e.target as Element).closest('button')) return
  tapped.value = !tapped.value
}
const onFocus = (e: FocusEvent) => {
  let visible = false
  try { visible = (e.target as Element).matches(':focus-visible') } catch { visible = true }
  if (visible) focusOpen.value = true
}
const onBlur = (e: FocusEvent) => {
  if (!card.value || !card.value.contains(e.relatedTarget as Node)) focusOpen.value = false
}
const onKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') { focusOpen.value = false; tapped.value = false; return }
  if (!isOpen.value) return
  if (e.key === 'ArrowRight') { e.preventDefault(); go(1) }
  if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1) }
}
const onResume = () => emit('resume')

defineExpose({ go, goTo })
</script>

<template>
  <div
    ref="card"
    class="rmc-card"
    :style="{ width, height }"
    tabindex="0"
    role="group"
    aria-roledescription="book card"
    :aria-label="cardLabel"
    :data-open="isOpen ? 'true' : 'false'"
    @pointerenter="(e) => { if (e.pointerType === 'mouse') hovered = true }"
    @pointerleave="(e) => { if (e.pointerType === 'mouse') hovered = false }"
    @pointerup="onPointerUp"
    @focus="onFocus"
    @blur="onBlur"
    @keydown="onKeyDown"
  >
    <link v-if="fontHref" rel="stylesheet" :href="fontHref" />

    <!-- 暗面 ghost -->
    <div ref="ghostA" class="rmc-ghost rmc-ghost-a" aria-hidden="true">
      <div class="rmc-head">
        <div class="rmc-headtxt">
          <span class="rmc-t" style="font-size: 25">{{ title }}</span>
          <span class="rmc-a">{{ author }}</span>
        </div>
        <span class="rmc-gbtn">{{ resumeLabel }}</span>
      </div>
      <div class="rmc-gstats">
        <div v-for="(s, i) in stats" :key="i" style="position: relative">
          <span v-if="i > 0" class="rmc-gdiv" style="position: absolute; left: 0; top: 2px; bottom: 2px; width: 1px" />
          <div class="rmc-gstat">
            <span class="rmc-gs"><span class="rmc-sv">{{ s.value }}</span><span class="rmc-sl">{{ s.label }}</span></span>
          </div>
        </div>
      </div>
    </div>

    <!-- 亮面 ghost -->
    <div ref="ghostB" class="rmc-ghost rmc-ghost-b" aria-hidden="true">
      <div class="rmc-gframe" />
      <div class="rmc-body">
        <span class="rmc-t" style="font-size: 29">{{ title }}</span>
        <span class="rmc-a">{{ author }}</span>
        <p class="rmc-syn">{{ synopsis }}</p>
        <div class="rmc-foot">
          <div class="rmc-gstats">
            <div v-for="(s, i) in shownStats" :key="i" class="rmc-gstat">
              <span class="rmc-gs"><span class="rmc-sv">{{ s.value }}</span><span class="rmc-sl">{{ s.label }}</span></span>
            </div>
          </div>
          <span class="rmc-gbtn">{{ resumeLabel }}</span>
        </div>
      </div>
    </div>

    <!-- live 层 -->
    <div class="rmc-frame" :ref="(el) => { live.frame = el as HTMLElement | null }">
      <img
        v-for="(sc, j) in scenes"
        :key="sc.src + j"
        :ref="(el) => { live.slides[j] = el as HTMLImageElement | null }"
        class="rmc-slide"
        :src="sc.src"
        :alt="j === current ? sc.alt : ''"
        :aria-hidden="j === current ? undefined : true"
        width="1536"
        height="1024"
        loading="eager"
        decoding="async"
        draggable="false"
        style="max-width: none; width: 100%; height: 100%"
      />
      <div class="rmc-scrim" :ref="(el) => { live.scrim = el as HTMLElement | null }" />
      <div class="rmc-ctl" :ref="(el) => { live.ctl = el as HTMLElement | null }" style="opacity: 0">
        <button type="button" class="rmc-arrow" style="left: 10px" aria-label="Previous scene" @click="go(-1)" @pointerup="stop">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.5 5.5 8l4.5 4.5" /></svg>
        </button>
        <button type="button" class="rmc-arrow" style="right: 10px" aria-label="Next scene" @click="go(1)" @pointerup="stop">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
        </button>
        <div class="rmc-dots">
          <button
            v-for="j in n"
            :key="j"
            type="button"
            class="rmc-dot"
            :aria-label="sceneLabel(j)"
            :aria-current="j - 1 === current ? 'true' : 'false'"
            @click="goTo(j - 1)"
            @pointerup="stop"
          />
        </div>
      </div>
    </div>

    <div class="rmc-live rmc-ink" :ref="(el) => { live.title = el as HTMLElement | null }" style="z-index: 2">
      <span class="rmc-inkl"><span class="rmc-t" style="font-size: inherit">{{ title }}</span></span>
      <span class="rmc-inkd" aria-hidden="true"><span class="rmc-t" style="font-size: inherit">{{ title }}</span></span>
    </div>
    <div class="rmc-live rmc-ink" :ref="(el) => { live.author = el as HTMLElement | null }" style="z-index: 2">
      <span class="rmc-inkl"><span class="rmc-a" style="margin-top: 0">{{ author }}</span></span>
      <span class="rmc-inkd" aria-hidden="true"><span class="rmc-a" style="margin-top: 0">{{ author }}</span></span>
    </div>
    <p class="rmc-live rmc-syn" :ref="(el) => { live.syn = el as HTMLElement | null }" style="margin: 0; opacity: 0; z-index: 1">{{ synopsis }}</p>
    <div
      v-for="(s, i) in stats"
      :key="i"
      class="rmc-live rmc-ink"
      :ref="(el) => { live.stats[i] = el as HTMLElement | null }"
      style="z-index: 2"
    >
      <span class="rmc-inkl"><span class="rmc-sv">{{ s.value }}</span><span class="rmc-sl">{{ s.label }}</span></span>
      <span class="rmc-inkd" aria-hidden="true"><span class="rmc-sv">{{ s.value }}</span><span class="rmc-sl">{{ s.label }}</span></span>
    </div>
    <div
      v-for="i in Math.max(stats.length - 1, 0)"
      :key="i"
      class="rmc-live rmc-div"
      :ref="(el) => { live.dividers[i - 1] = el as HTMLElement | null }"
      style="width: 1px; z-index: 2"
      aria-hidden="true"
    />
    <div class="rmc-btnshadow" :ref="(el) => { live.btnShadow = el as HTMLElement | null }" aria-hidden="true" />
    <button
      type="button"
      class="rmc-btn"
      :ref="(el) => { live.btn = el as HTMLElement | null }"
      @click="onResume"
      @pointerup="stop"
    >
      <span class="rmc-glass" :ref="(el) => { live.glass = el as HTMLElement | null }" />
      <span class="rmc-solid" :ref="(el) => { live.solid = el as HTMLElement | null }" />
      <span class="rmc-bl rmc-bl-l" :ref="(el) => { live.labelL = el as HTMLElement | null }">{{ resumeLabel }}</span>
      <span class="rmc-bl rmc-bl-d" :ref="(el) => { live.labelD = el as HTMLElement | null }" aria-hidden="true">{{ resumeLabel }}</span>
    </button>
  </div>
</template>

<style src="./ReadingMorphCard.css"></style>
