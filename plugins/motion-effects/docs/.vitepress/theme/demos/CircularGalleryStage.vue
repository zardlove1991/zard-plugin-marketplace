<script setup lang="ts">
import { computed } from 'vue'
import { CircularGallery } from '@motion-effects/vue'
import { pick, useValues } from '../composables/useValues'

/** 内置样例图用 data URL 保持预览台自包含 */
const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

const TITLES = ['Bridge', 'Desk Setup', 'Waterfall', 'Strawberries', 'Deep Diving', 'Train Track']
const PALETTES = [
  ['#1d2540', '#2a1d4d', '#7cf7d2'],
  ['#2b1b3a', '#3a1f2c', '#ff8ec7'],
  ['#122c33', '#1d3a2c', '#8affc1'],
  ['#2d1f14', '#3a2a17', '#ffc46b'],
  ['#1a1f3a', '#122a4d', '#8aa4ff'],
  ['#331a1a', '#4d1f2d', '#ff9a8a']
]

const items = TITLES.map((text, i) => {
  const [a, b, accent] = PALETTES[i % PALETTES.length]
  return {
    text,
    description: `${text} · 示例图 ${i + 1}`,
    image: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/>
      </linearGradient></defs>
      <rect width="800" height="600" fill="url(#g)"/>
      <circle cx="${140 + i * 90}" cy="180" r="150" fill="${accent}" opacity="0.16"/>
      <circle cx="660" cy="440" r="190" fill="${accent}" opacity="0.10"/>
      <rect x="60" y="470" width="${120 + i * 18}" height="8" rx="4" fill="${accent}"/>
      <text x="60" y="540" fill="#ffffff" font-family="Arial, sans-serif" font-size="46" font-weight="bold">${text}</text>
    </svg>`)
  }
})

const values = useValues()
const props = computed(() =>
  pick(values, [
    'bend', 'itemSize', 'itemAspect', 'gap', 'borderRadius', 'wave', 'fadeEdges',
    'shadow', 'textColor', 'showTitles', 'scrollSpeed', 'scrollEase', 'snap',
    'autoScroll', 'grayscale', 'openOnClick', 'intro'
  ])
)
</script>

<template>
  <div class="cg-stage">
    <div class="cg-stage__area">
      <CircularGallery :items="items" v-bind="props" />
    </div>
    <p class="stage-status">拖拽或滚动移动画廊 · 点击卡片展开 · Esc 关闭 · 参数改动实时生效</p>
  </div>
</template>

<style scoped>
.cg-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 12px;
}
.cg-stage__area {
  width: min(100%, 860px);
  height: 460px;
  border-radius: var(--me-r-lg, 18px);
  background: radial-gradient(120% 100% at 50% 0%, #262a3a, #10121a 72%);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 6%);
  overflow: hidden;
}
</style>
