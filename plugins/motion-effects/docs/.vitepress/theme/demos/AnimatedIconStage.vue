<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { AnimatedIcon, loadAnimatedIconCatalog, type AnimatedIconMeta } from '@motion-effects/icons'
import { pick, useValues } from '../composables/useValues'

const values = useValues()

// 全量目录按需加载：300 个图标的元信息单独一个 chunk，不用图标的人不用付
const catalog = ref<AnimatedIconMeta[]>([])
const categories = ref<string[]>([])
onMounted(async () => {
  const loaded = await loadAnimatedIconCatalog()
  catalog.value = loaded.icons
  categories.value = loaded.categories
})

const keyword = ref('')
const category = ref('全部')
const onlyInteraction = ref('')
const limit = ref(48)

const props = computed(() =>
  pick(values, ['name', 'interaction', 'size', 'speed', 'strokeColor', 'fillColor', 'ariaLabel'])
)

/**
 * active / loop / autoplay 是三态属性：不勾选时要传 undefined，
 * 让组件按图标自带的交互方式推断；传 false 会被当成「强制关闭」。
 */
const active = computed(() => (values.active === true ? true : undefined))
const loop = computed(() => (values.loop === true ? true : undefined))
const autoplay = computed(() => (values.autoplay === true ? true : undefined))

const interactions = ['loop', 'click-toggle', 'click-replay', 'hover', 'hover-loop', 'hover-replay']

const filtered = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  return catalog.value.filter(icon => {
    if (category.value !== '全部' && icon.category !== category.value) return false
    if (onlyInteraction.value && icon.interaction !== onlyInteraction.value) return false
    if (!q) return true
    return (
      icon.name.includes(q) ||
      icon.title.toLowerCase().includes(q) ||
      icon.keywords.some(word => word.toLowerCase().includes(q))
    )
  })
})

const visible = computed(() => filtered.value.slice(0, limit.value))

const current = computed(() => catalog.value.find(icon => icon.name === values.name) ?? null)

function select(name: string) {
  values.name = name
}

function reset() {
  keyword.value = ''
  category.value = '全部'
  onlyInteraction.value = ''
  limit.value = 48
}
</script>

<template>
  <div class="ai-stage">
    <div class="ai-stage__top">
      <div class="ai-stage__preview">
        <AnimatedIcon
          :name="(props.name as string) || 'heart'"
          :interaction="props.interaction as never"
          :active="active"
          :size="(props.size as number) || 64"
          :speed="(props.speed as number) || 1"
          :stroke-color="props.strokeColor as never"
          :fill-color="props.fillColor as never"
          :loop="loop"
          :autoplay="autoplay"
          :aria-label="(props.ariaLabel as string) || undefined"
        />
        <p class="ai-stage__meta">
          {{ current ? current.title : props.name }} · {{ current ? current.category : '' }}
          <span v-if="current"> · 默认 {{ current.interaction }}</span>
        </p>
      </div>

      <div class="ai-stage__filters">
        <input v-model="keyword" class="ai-input" type="search" placeholder="搜索图标（名称 / 关键词）" />
        <select v-model="category" class="ai-input">
          <option value="全部">全部分类</option>
          <option v-for="name in categories" :key="name" :value="name">{{ name }}</option>
        </select>
        <select v-model="onlyInteraction" class="ai-input">
          <option value="">全部交互</option>
          <option v-for="mode in interactions" :key="mode" :value="mode">{{ mode }}</option>
        </select>
        <button class="ai-btn" type="button" @click="reset">重置筛选</button>
      </div>
    </div>

    <p class="ai-stage__count">共 {{ filtered.length }} 个图标，当前显示 {{ visible.length }} 个</p>

    <div class="ai-grid">
      <button
        v-for="icon in visible"
        :key="icon.name"
        class="ai-cell"
        type="button"
        :aria-pressed="icon.name === values.name"
        :title="`${icon.title} · ${icon.interaction}`"
        @click="select(icon.name)"
      >
        <AnimatedIcon :name="icon.name" :size="30" />
        <span class="ai-cell__label">{{ icon.name }}</span>
      </button>
    </div>

    <button
      v-if="visible.length < filtered.length"
      class="ai-btn ai-btn--more"
      type="button"
      @click="limit += 48"
    >
      再显示 48 个（还剩 {{ filtered.length - visible.length }} 个）
    </button>
  </div>
</template>

<style scoped>
.ai-stage {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
}

.ai-stage__top {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
  justify-content: space-between;
}

.ai-stage__preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  min-width: 200px;
  padding: 18px 22px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 16px;
}

.ai-stage__meta {
  margin: 0;
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.ai-stage__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  flex: 1;
  min-width: 260px;
}

.ai-input {
  height: 34px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 13px;
  min-width: 120px;
}

.ai-btn {
  height: 34px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 13px;
  cursor: pointer;
}

.ai-btn--more {
  align-self: center;
}

.ai-stage__count {
  margin: 0;
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.ai-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
  gap: 8px;
}

.ai-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 4px 8px;
  border-radius: 12px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.15s ease;
}

.ai-cell:hover {
  transform: translateY(-1px);
  border-color: var(--vp-c-brand-1);
}

.ai-cell[aria-pressed='true'] {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}

.ai-cell__label {
  font-size: 10px;
  color: var(--vp-c-text-3);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
