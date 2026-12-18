<script setup lang="ts">
import { computed } from 'vue'
import { ReadingMorphCard } from '@motion-effects/vue'
import { pick, useValues } from '../composables/useValues'

const values = useValues()
const props = computed(() =>
  pick(values, ['title', 'author', 'synopsis', 'resumeLabel', 'width', 'height'])
)
</script>

<template>
  <div class="rmc-stage">
    <div class="rmc-stage__area">
      <ReadingMorphCard
        :title="(props.title as string) || 'Cinderwake'"
        :author="(props.author as string) || 'by Tamsin Ardell'"
        :synopsis="(props.synopsis as string) || undefined"
        :resume-label="(props.resumeLabel as string) || 'Resume Reading'"
        :width="(props.width as string) || '460px'"
        :height="(props.height as string) || '544px'"
        font-href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500&display=swap"
      />
    </div>
    <p class="stage-status">悬停 / 聚焦 / 点击卡片切换两面；亮面用左右箭头或圆点切换场景</p>
  </div>
</template>

<style scoped>
.rmc-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 20px;
}
.rmc-stage__area {
  display: flex;
  justify-content: center;
  width: 100%;
}
.stage-status {
  margin: 0;
  font-size: 12px;
  color: var(--vp-c-text-2);
}
</style>
