<script setup lang="ts">
import { computed } from 'vue'
import { withBase } from 'vitepress'
import { Stack } from '@motion-effects/vue'
import type { StackCard } from '@motion-effects/vue'
import { pick, useValues } from '../composables/useValues'

/** 与 demo 共用同一批风景照，放在 public/demos/assets/scenes 下 */
const SCENES = [
  { file: 'scene-10.jpg', title: '海岫' },
  { file: 'scene-13.jpg', title: '鹅卵滩' },
  { file: 'scene-15.jpg', title: '溪瀑' },
  { file: 'scene-17.jpg', title: '林径' },
  { file: 'scene-29.jpg', title: '雪岭' },
  { file: 'scene-46.jpg', title: '金丘' },
  { file: 'scene-54.jpg', title: '云顶' },
  { file: 'scene-110.jpg', title: '暮野' },
  { file: 'scene-116.jpg', title: '托斯卡纳' }
]

const cards: StackCard[] = SCENES.map(scene => ({
  image: withBase(`/demos/assets/scenes/${scene.file}`),
  title: scene.title,
  alt: scene.title
}))

const values = useValues()
const props = computed(() =>
  pick(values, [
    'layout', 'visible', 'spread', 'depth', 'radius', 'frame', 'frameColor',
    'shadow', 'tilt', 'threshold', 'speed', 'sendToBackOnClick', 'autoplay',
    'autoplayDelay', 'pauseOnHover'
  ])
)
</script>

<template>
  <div class="stack-stage">
    <div class="stack-stage__area">
      <Stack :cards="cards" v-bind="props" />
    </div>
    <p class="stage-status">拖住最上面那张可以甩出去翻卡 · 方向键 / 回车也能翻 · 参数改动实时生效</p>
  </div>
</template>

<style scoped>
.stack-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 12px;
}
.stack-stage__area {
  position: relative;
  width: 260px;
  height: 320px;
  border-radius: var(--me-r-lg, 18px);
  background: radial-gradient(120% 100% at 50% 0%, #262a3a, #10121a 72%);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 6%);
  /* 不裁剪：扇形 / 散落排布时后面的卡片会溢出卡片区 */
}
</style>
