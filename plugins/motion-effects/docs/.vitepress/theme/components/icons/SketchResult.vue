<script setup lang="ts">
import { computed } from 'vue'
import { AnimatedIcon } from '@motion-effects/icons'
import MeIcon from '../MeIcon.vue'
import { useCopy } from '../../composables/useCopy'
import type { IconMeta } from './catalog'

/**
 * 画图搜索的结果卡片：当前选中的那个图标，带可复制的名字和用法。
 * 退出画图模式后右侧的详情面板接手，所以这里只放最常用的两样。
 */
const props = defineProps<{ icon: IconMeta }>()

const emit = defineEmits<{
  /** 「在图标库中查看」：带着这个图标退出画图模式 */
  open: []
}>()

const code = computed(() => `<AnimatedIcon name="${props.icon.name}" />`)

const { copied, copy } = useCopy()
</script>

<template>
  <div class="sketch-result">
    <div class="sketch-result__icon">
      <AnimatedIcon :name="icon.name" :size="40" />
    </div>

    <div class="sketch-result__meta">
      <p class="icon-detail__name">
        <span>{{ icon.name }}</span>
        <button
          class="icon-detail__copy"
          type="button"
          :aria-label="copied === 'name' ? '已复制' : '复制图标名'"
          @click="copy(icon.name, 'name')"
        >
          <MeIcon :name="copied === 'name' ? 'check' : 'copy'" :size="13" />
        </button>
      </p>
      <p class="icon-detail__title">{{ icon.title }} · {{ icon.category }}</p>
    </div>

    <div class="icon-detail__code sketch-result__code">
      <code>{{ code }}</code>
      <button
        class="icon-detail__copy icon-detail__copy--code"
        type="button"
        :aria-label="copied === 'code' ? '已复制' : '复制代码'"
        @click="copy(code, 'code')"
      >
        <MeIcon :name="copied === 'code' ? 'check' : 'copy'" :size="14" />
        {{ copied === 'code' ? '已复制' : '复制' }}
      </button>
    </div>

    <button class="sketch-result__open" type="button" @click="emit('open')">
      在图标库中查看
      <MeIcon name="arrow-right" :size="13" />
    </button>
  </div>
</template>
