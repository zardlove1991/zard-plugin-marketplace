<script setup lang="ts">
import type { CSSProperties } from 'vue'

withDefaults(
  defineProps<{
    depth?: number
    className?: string
    style?: CSSProperties
    /** 纯装饰层：打开后整层对辅助技术隐藏，交互内容仍可放在 slot 里 */
    decorative?: boolean
  }>(),
  { depth: 20, className: '', style: () => ({}), decorative: false }
)
</script>

<template>
  <div
    class="tilted-card__layer"
    :class="className"
    :style="{ '--tc-depth': depth, ...style }"
    :aria-hidden="decorative ? 'true' : undefined"
  >
    <slot />
  </div>
</template>
