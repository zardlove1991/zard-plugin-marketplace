<script setup lang="ts">
/**
 * 在线配方生成：粘贴或上传一个 SVG，选配方和参数，在浏览器里现场生成 Lottie 并审计。
 * 全部在本地完成，不上传服务器，不写入正式图标库；可以下载图标 JSON 或复制 CLI 命令。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { LottieAnimationData } from '@motion-effects/icons/lottie'
import ForgePreviewPlayer from './ForgePreviewPlayer.vue'
import { useCopy } from '../../composables/useCopy'
import { ICON_INTERACTIONS } from '../../../data/icons.mjs'
import { buildIconData, forgeCommand, forgeFromSvg } from '../../utils/forgeBrowser.mjs'
import { animationToAnimatedSvg } from '../../utils/forgeSvg.mjs'

interface RecipeOption {
  id: string
  title: string
  defaultDuration: number
  defaultAmplitude: number | null
  requiresStroke: boolean
  enters: boolean
  rigid: boolean
  defaultStagger: number
}

const props = defineProps<{
  recipes: RecipeOption[]
  defaultSvg: string
}>()

interface UploadResult {
  animation: LottieAnimationData
  recipeMeta: {
    durationFrames: number
    op: number
    amplitude: number | null
    requestedAmplitude: number | null
    clamped: boolean
  }
  audit: {
    score: number
    passed: boolean
    findings: { code: string; severity: string; message: string; frame?: number }[]
  }
  warnings: string[]
  data: ReturnType<typeof buildIconData>
}

const svgText = ref(props.defaultSvg)
const recipeId = ref(props.recipes.some(option => option.id === 'pop') ? 'pop' : props.recipes[0].id)
const duration = ref('')
const amplitude = ref('')
const stagger = ref('')
const inset = ref('0')
const size = ref<'24' | '32'>('32')
const iconName = ref('logo')
const interaction = ref('hover-replay')
const themeable = ref(false)
const colorMode = ref<'source' | 'theme' | 'custom'>('source')
const customColor = ref('#5182ef')
const fileName = ref('')

const result = ref<UploadResult | null>(null)
const error = ref('')
const dragging = ref(false)
const playerRef = ref<InstanceType<typeof ForgePreviewPlayer> | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

const { copied, copy } = useCopy()

const recipe = computed(() => props.recipes.find(option => option.id === recipeId.value) ?? props.recipes[0])

/** 统一颜色：source 保持 SVG 原色；theme 用纯黑跟随主题色；custom 用自选色 */
const forcedColor = computed(() => {
  if (colorMode.value === 'custom') return customColor.value
  if (colorMode.value === 'theme') return '#000000'
  return undefined
})

const amplitudeUnit = computed(() => {
  if (recipeId.value === 'bounce') return 'px'
  if (recipeId.value === 'swing') return '°'
  return '%'
})

const amplitudePlaceholder = computed(() => {
  const value = recipe.value.defaultAmplitude
  if (value === null) return '不适用'
  return recipeId.value === 'bounce' ? `${value} px` : `${value}${amplitudeUnit.value}`
})

function optionalNumber(raw: string, label: string): number | undefined {
  const text = raw.trim()
  if (text === '') return undefined
  const number = Number(text)
  if (!Number.isFinite(number)) throw new Error(`${label}必须是数字，收到 "${raw}"`)
  return number
}

function generate() {
  error.value = ''
  try {
    const next = forgeFromSvg(svgText.value, {
      recipe: recipeId.value,
      duration: optionalNumber(duration.value, '时长'),
      amplitude: recipe.value.defaultAmplitude === null ? undefined : optionalNumber(amplitude.value, '幅度'),
      stagger: optionalNumber(stagger.value, '交错'),
      inset: optionalNumber(inset.value, '安全区') ?? 0,
      size: Number(size.value),
      name: iconName.value.trim() || 'logo',
      interaction: interaction.value,
      themeable: themeable.value,
      color: forcedColor.value
    })
    const data = buildIconData({
      name: iconName.value.trim() || 'logo',
      interaction: interaction.value,
      animation: next.animation
    })
    result.value = { ...next, data }
  } catch (err) {
    result.value = null
    error.value = err instanceof Error ? err.message : String(err)
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
function schedule() {
  clearTimeout(timer)
  timer = setTimeout(generate, 220)
}

watch([svgText, recipeId, duration, amplitude, stagger, inset, size, iconName, interaction, themeable, colorMode, customColor], schedule)

onMounted(generate)
onBeforeUnmount(() => clearTimeout(timer))

/* ---------- 文件选择 / 拖放 ---------- */

function pickFile() {
  fileInput.value?.click()
}

async function loadFile(file: File) {
  if (file.size > 1024 * 1024) {
    error.value = 'SVG 文件超过 1MB，请在本地精简或直接粘贴 SVG 代码'
    return
  }
  try {
    svgText.value = await file.text()
    fileName.value = file.name
    const base = file.name
      .replace(/\.svg$/i, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    if (base) iconName.value = base
  } catch (err) {
    error.value = `读取文件失败：${err instanceof Error ? err.message : String(err)}`
  }
}

async function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) await loadFile(file)
  input.value = ''
}

async function onDrop(event: DragEvent) {
  dragging.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) await loadFile(file)
}

/* ---------- 结果操作 ---------- */

function replay() {
  playerRef.value?.play()
}

function saveFile(text: string, type: string, filename: string) {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

// 独立的 SMIL 动画 SVG：浏览器直接打开或内联进 HTML 都能动
function downloadSvg() {
  if (!result.value) return
  saveFile(animationToAnimatedSvg(result.value.animation), 'image/svg+xml', `${result.value.data.name}.svg`)
}

// 纯 Lottie 数据（只有 animation）：给 lottie-web / LottieFiles 等标准播放器
function downloadLottie() {
  if (!result.value) return
  saveFile(JSON.stringify(result.value.animation), 'application/json', `${result.value.data.name}.lottie.json`)
}

// 图标库格式（name + title + ... + animation）：放进 icons-data 用
function download() {
  if (!result.value) return
  saveFile(JSON.stringify(result.value.data), 'application/json', `${result.value.data.name}.json`)
}

const command = computed(() =>
  forgeCommand({
    name: (iconName.value.trim() || 'logo'),
    recipe: recipeId.value,
    interaction: interaction.value,
    duration: duration.value,
    amplitude: recipe.value.defaultAmplitude === null ? undefined : amplitude.value,
    stagger: stagger.value,
    inset: inset.value,
    themeable: themeable.value,
    color: forcedColor.value
  })
)
</script>

<template>
  <section class="forge-section forge-upload" aria-labelledby="forge-upload-title">
    <h2 id="forge-upload-title" class="forge-section__title">
      在线生成
      <span>上传或粘贴自己的 SVG，浏览器里现场生成并审计</span>
    </h2>
    <p class="forge-hint">
      全部在浏览器本地完成，不上传服务器，也不会写入正式图标库。生成后可以下载图标 JSON，或复制 CLI
      命令回到仓库里收录。
    </p>

    <div class="forge-upload__grid">
      <div class="forge-upload__input">
        <div class="forge-upload__toolbar">
          <span class="forge-upload__label">SVG 内容</span>
          <button class="forge-btn" type="button" @click="pickFile">选择 .svg 文件</button>
          <input
            ref="fileInput"
            class="forge-upload__file"
            type="file"
            accept=".svg,image/svg+xml"
            tabindex="-1"
            aria-hidden="true"
            @change="onFileChange"
          />
        </div>
        <textarea
          v-model="svgText"
          class="forge-upload__area"
          :class="{ 'is-dragging': dragging }"
          spellcheck="false"
          aria-label="SVG 内容"
          placeholder="在这里粘贴 SVG 代码，或把 .svg 文件拖进来"
          @dragover.prevent="dragging = true"
          @dragleave.prevent="dragging = false"
          @drop.prevent="onDrop"
        />
        <p v-if="fileName" class="forge-upload__file-name">已读取 {{ fileName }}</p>

        <div class="forge-upload__recipes" role="group" aria-label="配方">
          <button
            v-for="option in props.recipes"
            :key="option.id"
            class="me-chip"
            type="button"
            :aria-pressed="recipeId === option.id"
            @click="recipeId = option.id"
          >
            {{ option.title }}
            <small>{{ option.id }}</small>
          </button>
        </div>

        <div class="forge-upload__fields">
          <label>
            <span>时长（秒）</span>
            <input v-model="duration" type="number" min="0.1" step="0.05" :placeholder="String(recipe.defaultDuration)" />
          </label>
          <label>
            <span>幅度</span>
            <input
              v-model="amplitude"
              type="number"
              min="0"
              step="1"
              :placeholder="amplitudePlaceholder"
              :disabled="recipe.defaultAmplitude === null"
            />
          </label>
          <label>
            <span>交错（帧）</span>
            <input v-model="stagger" type="number" min="0" step="1" :placeholder="String(recipe.defaultStagger)" />
          </label>
          <label>
            <span>安全区（%）</span>
            <input v-model="inset" type="number" min="0" max="39" step="1" />
          </label>
          <label>
            <span>画布尺寸</span>
            <select v-model="size">
              <option value="32">32 × 32</option>
              <option value="24">24 × 24</option>
            </select>
          </label>
          <label>
            <span>图标名</span>
            <input v-model="iconName" type="text" spellcheck="false" placeholder="logo" />
          </label>
          <label>
            <span>交互方式</span>
            <select v-model="interaction">
              <option v-for="item in ICON_INTERACTIONS" :key="item" :value="item">{{ item }}</option>
            </select>
          </label>
          <label>
            <span>图标颜色</span>
            <select v-model="colorMode">
              <option value="source">保持 SVG 原色</option>
              <option value="theme">纯黑（跟随主题色）</option>
              <option value="custom">自定义颜色</option>
            </select>
          </label>
          <label v-if="colorMode === 'custom'">
            <span>自定义色 {{ customColor }}</span>
            <input v-model="customColor" type="color" />
          </label>
        </div>

        <label class="forge-upload__toggle" :title="colorMode === 'source' ? undefined : '已设置图标颜色时不需要'">
          <input v-model="themeable" type="checkbox" :disabled="colorMode !== 'source'" />
          <span>渐变 / 图案填充转纯黑（跟随主题色）</span>
        </label>
      </div>

      <div class="forge-upload__output" aria-live="polite">
        <p v-if="error" class="forge-upload__error" role="alert">{{ error }}</p>
        <template v-else-if="result">
          <div class="forge-upload__stage">
            <div class="forge-upload__viewport">
              <span class="forge-upload__viewport-tag">Preview</span>
              <ForgePreviewPlayer
                ref="playerRef"
                :animation="result.animation"
                :size="108"
                :color="colorMode === 'custom' ? customColor : undefined"
                :label="`${iconName || 'logo'} · ${recipe.title}`"
              />
            </div>
            <div class="forge-upload__meta">
              <div class="forge-upload__title-row">
                <p class="forge-upload__title">{{ recipe.title }} <code>{{ recipe.id }}</code></p>
                <button class="forge-btn forge-btn--ghost forge-upload__replay" type="button" @click="replay">↻ 重播</button>
              </div>
              <dl class="forge-upload__stats">
                <div>
                  <dt>审计</dt>
                  <dd :class="result.audit.passed ? 'is-pass' : 'is-fail'">
                    {{ result.audit.score }}<small>分 · {{ result.audit.passed ? '通过' : '未通过' }}</small>
                  </dd>
                </div>
                <div>
                  <dt>帧数</dt>
                  <dd>
                    {{ result.recipeMeta.op }}<small>帧 · {{ (result.recipeMeta.durationFrames / 30).toFixed(2) }}s</small>
                  </dd>
                </div>
                <div>
                  <dt>幅度</dt>
                  <dd v-if="result.recipeMeta.amplitude !== null">
                    {{ Number(result.recipeMeta.amplitude.toFixed(2)) }}<small>{{ amplitudeUnit }}</small>
                  </dd>
                  <dd v-else>—<small>不适用</small></dd>
                </div>
              </dl>
            </div>
          </div>
          <ul v-if="result.warnings.length" class="forge-upload__warnings">
            <li v-for="warning in result.warnings" :key="warning">{{ warning }}</li>
          </ul>
          <ul v-if="result.audit.findings.length" class="forge-upload__findings">
            <li v-for="finding in result.audit.findings" :key="finding.code">
              <code>{{ finding.code }}</code>
              {{ finding.message }}
            </li>
          </ul>
          <p v-else class="forge-upload__ok">没有审计告警，这个图标可以直接使用。</p>
          <div class="forge-upload__actions">
            <button class="me-btn me-btn--lime" type="button" @click="downloadSvg">下载动画 SVG</button>
            <button class="me-btn me-btn--ghost" type="button" @click="downloadLottie">下载 Lottie JSON</button>
            <button class="me-btn me-btn--ghost" type="button" @click="download">下载图标 JSON</button>
            <button class="me-btn me-btn--ghost" type="button" @click="copy(command, 'command')">
              {{ copied === 'command' ? '已复制命令' : '复制 CLI 命令' }}
            </button>
          </div>
          <p class="forge-upload__format-hint">
            <strong>动画 SVG</strong>可直接用浏览器打开或内联进 HTML（SMIL 动画，不依赖播放器）；
            <strong>Lottie JSON</strong>是纯 <code>animation</code>，可直接给 lottie-web / LottieFiles 等播放器；
            <strong>图标 JSON</strong>是图标库格式（名称 + <code>animation</code>），放进 <code>icons-data</code> 用。
          </p>
          <pre class="forge-upload__command">{{ command }}</pre>
        </template>
        <p v-else class="forge-upload__placeholder">粘贴 SVG 或选择文件后，这里会显示播放预览和审计结果。</p>
      </div>
    </div>
  </section>
</template>