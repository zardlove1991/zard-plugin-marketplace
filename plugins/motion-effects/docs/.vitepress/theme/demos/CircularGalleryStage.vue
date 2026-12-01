<script setup lang="ts">
import { computed } from 'vue'
import { withBase } from 'vitepress'
import { CircularGallery } from '@motion-effects/vue'
import { pick, useValues } from '../composables/useValues'

/** 与 demo 共用同一批风景照，放在 public/demos/assets/scenes 下 */
const SCENES = [
  { file: 'scene-10.jpg', text: '海岫', description: '越过松林望见远海' },
  { file: 'scene-13.jpg', text: '鹅卵滩', description: '浮木与远山之间的浅滩' },
  { file: 'scene-15.jpg', text: '溪瀑', description: '苔石之间的跌水' },
  { file: 'scene-17.jpg', text: '林径', description: '穿过草甸的林间小道' },
  { file: 'scene-29.jpg', text: '雪岭', description: '云下的连绵雪峰' },
  { file: 'scene-46.jpg', text: '金丘', description: '蓝天下起伏的金色山丘' },
  { file: 'scene-54.jpg', text: '云顶', description: '岩峰之上的流云' },
  { file: 'scene-110.jpg', text: '暮野', description: '树影里的日落原野' },
  { file: 'scene-116.jpg', text: '托斯卡纳', description: '柏树与山丘上的乡野' }
]

const items = SCENES.map(scene => ({
  text: scene.text,
  description: scene.description,
  image: withBase(`/demos/assets/scenes/${scene.file}`)
}))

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
