<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { AnimatedIcon } from '@motion-effects/icons'
import type { AnimatedIconInteraction } from '@motion-effects/icons'
import MeIcon from '../MeIcon.vue'
import { useCopy } from '../../composables/useCopy'
import { ICON_INTERACTIONS } from '../../../data/icons.mjs'
import type { IconMeta } from './catalog'

const props = defineProps<{ icon: IconMeta }>()

const SIZES = [16, 24, 32, 48]
const DEFAULT_SIZE = 24

/** 空串 = 不传 interaction，交给图标自带的交互方式 */
const interaction = ref<'' | AnimatedIconInteraction>('')
const size = ref(DEFAULT_SIZE)

// 换了图标就回到它的默认玩法
watch(
  () => props.icon.name,
  () => {
    interaction.value = ''
    size.value = DEFAULT_SIZE
  }
)

/** 与默认写法一致的属性不进代码，复制出来就是最短可用的一行 */
const code = computed(() => {
  const attrs = [`name="${props.icon.name}"`]
  if (interaction.value) attrs.push(`interaction="${interaction.value}"`)
  if (size.value !== DEFAULT_SIZE) attrs.push(`:size="${size.value}"`)
  return `<AnimatedIcon ${attrs.join(' ')} />`
})

const { copied, copy } = useCopy()
</script>

<template>
  <aside class="icon-detail" aria-label="图标详情">
    <div class="icon-detail__layout">
      <div class="icon-detail__stage">
        <AnimatedIcon :name="icon.name" :interaction="interaction || undefined" :size="72" />
      </div>
      <div class="icon-detail__meta">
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

      <label class="icon-detail__field icon-detail__field--interaction">
        <span>交互</span>
        <select v-model="interaction" class="browse__sort" aria-label="交互方式">
          <option value="">图标自带 · {{ icon.interaction }}</option>
          <option v-for="mode in ICON_INTERACTIONS" :key="mode" :value="mode">{{ mode }}</option>
        </select>
      </label>

      <div class="icon-detail__field icon-detail__field--sizes">
        <span>尺寸</span>
        <div class="icon-detail__sizes" role="group" aria-label="图标尺寸">
          <button v-for="item in SIZES" :key="item" type="button" :aria-pressed="size === item" @click="size = item">
            {{ item }}
          </button>
        </div>
      </div>

      <div class="icon-detail__code">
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

      <p class="icon-detail__keywords">关键词：{{ icon.keywords.join('、') }}</p>
    </div>
  </aside>
</template>
