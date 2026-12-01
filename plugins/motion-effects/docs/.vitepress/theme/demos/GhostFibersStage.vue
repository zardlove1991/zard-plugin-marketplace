<script setup lang="ts">
import { computed } from 'vue'
import { GhostFibers } from '@motion-effects/vue'
import { pick, useValues } from '../composables/useValues'

const values = useValues()
const props = computed(() =>
  pick(values, [
    'glowColor', 'lineColor', 'secondaryColor', 'gradient', 'layers', 'waves', 'twist',
    'threads', 'volume', 'spread', 'scale', 'rotation', 'perspective', 'density',
    'thickness', 'fiberStyle', 'tips', 'foldGlow', 'speed', 'flow', 'rollSpeed',
    'depthOfField', 'focusDepth', 'particles', 'sparkle', 'glow', 'brightness',
    'vignette', 'grain', 'mouseInteraction', 'hoverEffect', 'mouseStrength',
    'pulseOnClick', 'intro', 'lightMode', 'paused'
  ])
)
</script>

<template>
  <div class="gf-stage">
    <div class="gf-stage__area">
      <GhostFibers v-bind="props" />
    </div>
    <p class="stage-status">移动鼠标：视角跟随 + 焦点吸附 · 点击飘带：光脉冲 · 参数改动实时生效</p>
  </div>
</template>

<style scoped>
.gf-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 12px;
}
.gf-stage__area {
  position: relative;
  width: 100%;
  height: 420px;
  border-radius: var(--me-r-lg, 18px);
  overflow: hidden;
  background: #07060c;
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 6%);
}
</style>
