<script setup lang="ts">
/**
 * 配方预览页（/icons/forge）：5 个动效配方 × 代表 SVG 的示例矩阵。
 * 数据由 scripts/build-forge-preview.mjs 现场生成到 .vitepress/data/forge-preview.json，
 * 不写入正式图标库 icons-data。
 */
import { useHref } from '../../composables/useHref'
import ForgeUploadPanel from './ForgeUploadPanel.vue'
import ForgePreviewPlayer from './ForgePreviewPlayer.vue'
import previewJson from '../../../data/forge-preview.json'
import type { LottieAnimationData } from '@motion-effects/icons/lottie'

interface ForgeRecipe {
  id: string
  title: string
  defaultDuration: number
  defaultAmplitude: number | null
  requiresStroke: boolean
  enters: boolean
  rigid: boolean
  defaultStagger: number
  summary: string
  notes: string[]
}

interface ForgeExample {
  id: string
  title: string
  kind: string
  svg: string
}

type ForgeCell =
  | { notApplicable: string; animation?: undefined }
  | {
      notApplicable?: undefined
      animation: LottieAnimationData
      durationFrames: number
      op: number
      amplitude: number | null
      requestedAmplitude: number | null
      clamped: boolean
      stagger: number
      pivot: string
    }

interface ForgePreviewData {
  recipes: ForgeRecipe[]
  examples: ForgeExample[]
  cells: Record<string, Record<string, ForgeCell>>
  limitations: string[]
}

const preview = previewJson as unknown as ForgePreviewData
const { href } = useHref()
const defaultSvg = preview.examples.find(example => example.id === 'logo')?.svg ?? preview.examples[0].svg

function cellOf(exampleId: string, recipeId: string): ForgeCell {
  return preview.cells[exampleId][recipeId]
}

/** 配方默认幅度的单位和含义 */
function amplitudeText(recipe: ForgeRecipe): string {
  if (recipe.defaultAmplitude === null) return '—'
  if (recipe.id === 'bounce') return `${recipe.defaultAmplitude}（画布单位）`
  if (recipe.id === 'swing') return `${recipe.defaultAmplitude}°`
  return `${recipe.defaultAmplitude}%`
}
</script>

<template>
  <div class="forge">
    <header class="forge-hero">
      <p class="forge-hero__kicker">Recipe Forge · 05 Systems</p>
      <div class="forge-hero__row">
        <h1 class="forge-hero__title">配方预览</h1>
        <p class="forge-hero__desc">
          把简化的 SVG 交给 5 个动效配方，生成符合本图标库播放器子集的 Lottie 微动画图标。可以在下面直接粘贴或上传自己的
          SVG 现场生成，也可以先看示例矩阵；示例数据只用于预览，不写入正式图标库。
        </p>
      </div>
      <ul class="forge-hero__meta" aria-label="能力说明">
        <li><code>SVG</code> → <code>Lottie</code></li>
        <li>浏览器本地生成 · 不上传</li>
        <li>动画 SVG · Lottie JSON · 图标 JSON</li>
      </ul>
    </header>

    <ForgeUploadPanel :recipes="preview.recipes" :default-svg="defaultSvg" />

    <section class="forge-section" aria-labelledby="forge-matrix-title">
      <h2 id="forge-matrix-title" class="forge-section__title">
        示例矩阵
        <span>{{ preview.examples.length }} 个代表 SVG × {{ preview.recipes.length }} 个配方</span>
      </h2>
      <p class="forge-hint">悬停、聚焦或点击格子播放 / 重播；所有配方使用默认参数，幅度超过画布留白时会自动收敛并标出。</p>
      <div class="forge-matrix-scroll">
        <table class="forge-matrix">
          <thead>
            <tr>
              <th scope="col" class="forge-matrix__corner">SVG \ 配方</th>
              <th v-for="recipe in preview.recipes" :key="recipe.id" scope="col">
                <span class="forge-matrix__recipe">{{ recipe.title }}</span>
                <code>{{ recipe.id }}</code>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="example in preview.examples" :key="example.id">
              <th scope="row" class="forge-matrix__example">
                <span class="forge-matrix__thumb" aria-hidden="true" v-html="example.svg" />
                <span class="forge-matrix__example-text">
                  <strong>{{ example.title }}</strong>
                  <small>{{ example.kind }}</small>
                </span>
              </th>
              <td v-for="recipe in preview.recipes" :key="recipe.id" class="forge-matrix__cell">
                <template v-if="cellOf(example.id, recipe.id).notApplicable">
                  <span class="forge-matrix__na">不适用</span>
                  <small>仅纯描边 SVG</small>
                </template>
                <template v-else>
                  <ForgePreviewPlayer
                    :animation="cellOf(example.id, recipe.id).animation!"
                    :size="48"
                    :label="`${example.title} · ${recipe.title}`"
                  />
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="forge-section" aria-labelledby="forge-recipes-title">
      <h2 id="forge-recipes-title" class="forge-section__title">5 个配方</h2>
      <div class="forge-recipes">
        <article v-for="(recipe, index) in preview.recipes" :key="recipe.id" class="forge-recipe">
          <span class="forge-recipe__index" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
          <header class="forge-recipe__head">
            <h3>{{ recipe.title }}</h3>
            <code>{{ recipe.id }}</code>
          </header>
          <p class="forge-recipe__summary">{{ recipe.summary }}</p>
          <dl class="forge-recipe__facts">
            <div>
              <dt>默认时长</dt>
              <dd>{{ recipe.defaultDuration }}s（{{ Math.round(recipe.defaultDuration * 30) }} 帧）</dd>
            </div>
            <div>
              <dt>默认幅度</dt>
              <dd>{{ amplitudeText(recipe) }}</dd>
            </div>
            <div>
              <dt>适用 SVG</dt>
              <dd>{{ recipe.requiresStroke ? '仅纯描边' : '填充与描边均可' }}</dd>
            </div>
            <div>
              <dt>锚点 / 交错</dt>
              <dd>{{ recipe.rigid ? '整个图标中心 · 不交错' : `各图层中心 · 交错 ${recipe.defaultStagger} 帧` }}</dd>
            </div>
          </dl>
          <ul class="forge-recipe__notes">
            <li v-for="note in recipe.notes" :key="note">{{ note }}</li>
          </ul>
        </article>
      </div>
    </section>

    <section class="forge-section" aria-labelledby="forge-limits-title">
      <h2 id="forge-limits-title" class="forge-section__title">限制说明</h2>
      <ul class="forge-limits">
        <li v-for="limit in preview.limitations" :key="limit">{{ limit }}</li>
      </ul>
      <p class="forge-back">
        <a :href="href('/icons/')">← 返回图标库</a>
      </p>
    </section>
  </div>
</template>