<script setup lang="ts">
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import MeIcon from '../MeIcon.vue'
import { REPO } from '../../../data/nav.mjs'
import { useCopy, useUsage, type PropDef } from '../../composables/useUsage'
import { useValues } from '../../composables/useValues'

interface Effect {
  id: string
  name: string
  zh?: string
  cat?: string
  desc?: string
  vue?: string
  vueReady?: boolean
  demo: string
  source: string
  props: string[]
  note: string
}

interface Schema {
  component: string
  deps: string[]
  /** 已拆包的组件用独立包名；其余回落到 @motion-effects/vue */
  package?: string
  sourcePath?: string
  styleImport?: string
  slot?: string | null
  props: PropDef[]
  events?: { name: string; args?: string; desc: string }[]
  expose?: { name: string; desc: string }[]
}

const props = defineProps<{ effect: Effect; schema: Schema | null }>()
const values = useValues()
const { copied, copy } = useCopy()

type Tok = [cls: string, text: string]

/* ---------- 用法：随 Customize 的值实时生成 ---------- */

const showAll = ref(false)
const usage = props.schema
  ? useUsage({ schema: props.schema, values, all: computed(() => showAll.value) })
  : null

/** 不随包安装的可选 peer：用到对应组件才需要 */
const OPTIONAL_PEERS = new Set(['three', 'gsap', '@fontsource-variable/manrope'])
/** deps 里可能混着说明性条目（如「Lottie 数据」），只有真正的包名才拼进命令 */
const PKG_NAME = /^(@[\w.-]+\/)?[\w.-]+$/

const packageName = computed(() => props.schema?.package ?? '@motion-effects/vue')
const styleImport = computed(() => props.schema?.styleImport ?? '@motion-effects/vue/style.css')

/** 命令行：装发布包（推荐）+ 复制源码时的自装依赖 */
const installLines = computed(() => {
  // 包名本身已经在安装命令里，别再当成「复制源码要自装的依赖」重复打印一行
  const deps = (props.schema?.deps ?? []).filter(dep => PKG_NAME.test(dep) && dep !== packageName.value)
  const optionalPeers = deps.filter(dep => OPTIONAL_PEERS.has(dep))
  const requiredDeps = deps.filter(dep => !OPTIONAL_PEERS.has(dep))
  const lines: [string, string][] = [
    ['# 装发布包（推荐）', ''],
    ['pnpm add', ` ${packageName.value}`]
  ]
  if (optionalPeers.length) {
    lines.push(['# 该组件还要可选 peer，用到才装', ''], ['pnpm add', ` ${optionalPeers.join(' ')}`])
  }
  if (requiredDeps.length) {
    lines.push(
      [' ', ''],
      ['# 改成复制源码进项目时，这些依赖由项目自己装', ''],
      ['pnpm add', ` ${requiredDeps.join(' ')}`]
    )
  }
  return lines
})
const installText = computed(() => installLines.value.map(([head, rest]) => head + rest).join('\n'))

// useUsage 返回的是普通对象，里面的 ref 在模板里不会自动解包，这里先摊平
const usageLines = computed<Tok[][]>(() => (usage ? usage.lines.value : []))
const usageText = computed(() => (usage ? usage.text.value : ''))

/* ---------- 源码链接 ---------- */

const PLUGIN = `${REPO}/blob/main/plugins/motion-effects`
const sourcePath = props.schema?.sourcePath ?? `packages/vue/src/components/${props.schema?.component}.vue`
const vueSource = props.schema ? `${PLUGIN}/${sourcePath}` : null
const links = [
  vueSource && { href: vueSource, label: 'Vue 组件源码', meta: sourcePath.split('/').pop() ?? sourcePath, external: true },
  { href: `${PLUGIN}/skills/motion-effects/assets/${props.effect.source}`, label: 'React 原件', meta: props.effect.source.replace(/^react\/components\/ui\//, ''), external: true },
  { href: withBase(`/demos/${props.effect.demo}`), label: 'vanilla 演示', meta: `demos/${props.effect.demo}`, external: false },
  { href: `${PLUGIN}/skills/motion-effects/references/catalog.md`, label: '选型与移植要点', meta: 'catalog.md', external: true }
].filter(Boolean) as { href: string; label: string; meta: string; external: boolean }[]

/* ---------- 给 AI 的一键提示词：路径 + 安装 + 用法 + 注意 ---------- */

const promptText = computed(() => {
  const e = props.effect
  const deps = props.schema?.deps ?? []
  const extraDeps = deps.filter(dep => PKG_NAME.test(dep) && dep !== packageName.value)
  const api = usageText.value ||
    (e.props.length ? `关键 API（React 原件入参）：${e.props.join(' / ')}` : '关键 API：无 props（class / style 自动透传）')
  return [
    `接入 motion-effects 的 ${e.name}${e.zh ? ` · ${e.zh}` : ''} 特效。`,
    e.desc ? `场景：${e.cat ? `${e.cat} — ` : ''}${e.desc}` : '',
    `依赖：${deps.length ? deps.join('、') : '无'}；Vue 移植难度：${e.vue ?? '未知'}${e.vueReady ? '（已有 Vue 3 实装）' : ''}。`,
    '',
    `优先用发布包：pnpm add ${packageName.value}`,
    `并引一次样式：import '${styleImport.value}'`,
    ...(extraDeps.length ? [`按需再装依赖：pnpm add ${extraDeps.join(' ')}`] : []),
    '',
    '仓库内真源（相对 plugins/motion-effects/）：',
    `- Vue 组件：${sourcePath}`,
    `- React 原件：skills/motion-effects/assets/${e.source}`,
    `- vanilla 演示：skills/motion-effects/assets/demos/${e.demo}`,
    '- 选型与移植要点：skills/motion-effects/references/catalog.md（搜组件名）',
    '- 包内说明与差异：packages/vue/README.md（搜组件名）',
    '',
    api,
    '',
    `注意：${e.note}`
  ].filter(line => line !== '').join('\n')
})

</script>

<template>
  <div class="fx-codetab">
    <section class="fx-panel">
      <header class="fx-panel__head">
        <h2 class="fx-panel__title">安装</h2>
        <button
          class="fx-iconbtn"
          type="button"
          :aria-label="copied === 'install' ? '已复制' : '复制命令'"
          @click="copy(installText, 'install')"
        >
          <MeIcon :name="copied === 'install' ? 'check' : 'copy'" :size="14" />
        </button>
      </header>
      <div class="fx-panel__body">
        <p class="fx-prose">
          组件已发布到 npm（<code>{{ packageName }}</code>），<code>pnpm add</code> 之后直接用；样式要
          <code>import '{{ styleImport }}'</code> 引一次，产物里的 CSS 不会随 JS 自动注入。
          需要改组件内部实现、或项目不能加依赖时，再把
          <code v-if="vueSource"
            ><a :href="vueSource" target="_blank" rel="noopener">{{ sourcePath.split('/').pop() }}</a></code
          >
          <template v-if="schema?.deps.length"> 和它依赖的 composable、CSS 一起复制进项目。</template>
          <template v-else> 和它用到的 composable、CSS 一起复制进项目即可，没有额外依赖。</template>
        </p>
        <div class="studio__code fx-code">
          <span v-for="([head, rest], i) in installLines" :key="i" class="studio__line"
            ><span class="tok-kw">{{ head }}</span
            ><span>{{ rest }}</span></span
          >
        </div>
      </div>
    </section>

    <section v-if="schema && usage" class="fx-panel">
      <header class="fx-panel__head">
        <h2 class="fx-panel__title">用法</h2>
        <label class="fx-toggle">
          <input v-model="showAll" type="checkbox" />
          显示全部参数
        </label>
        <button
          class="fx-iconbtn"
          type="button"
          :aria-label="copied === 'usage' ? '已复制' : '复制代码'"
          @click="copy(usageText, 'usage')"
        >
          <MeIcon :name="copied === 'usage' ? 'check' : 'copy'" :size="14" />
        </button>
      </header>
      <div class="studio__code fx-code">
        <span v-for="(line, index) in usageLines" :key="index" class="studio__line"><span
            v-for="([cls, text], tokIndex) in line"
            :key="tokIndex"
            :class="cls ? `tok-${cls}` : undefined"
          >{{ text }}</span></span>
      </div>
    </section>

    <section v-if="schema && (schema.events?.length || schema.expose?.length)" class="fx-panel">
      <header class="fx-panel__head">
        <h2 class="fx-panel__title">事件与方法</h2>
      </header>
      <table class="props">
        <tbody>
          <tr v-for="event in schema.events" :key="event.name">
            <td><code class="props__name">@{{ event.name }}</code></td>
            <td><code class="props__type">{{ event.args ?? '[]' }}</code></td>
            <td class="props__desc">{{ event.desc }}</td>
          </tr>
          <tr v-for="method in schema.expose" :key="method.name">
            <td><code class="props__name">ref.{{ method.name }}()</code></td>
            <td><code class="props__type">() =&gt; void</code></td>
            <td class="props__desc">{{ method.desc }}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section v-if="!schema" class="fx-panel">
      <header class="fx-panel__head">
        <h2 class="fx-panel__title">关键 API</h2>
        <span class="fx-panel__meta">尚未移植成 Vue 组件，下面是 React 原件的入参</span>
      </header>
      <div class="fx-chips">
        <code v-for="name in effect.props" :key="name">{{ name }}</code>
      </div>
    </section>

    <section class="fx-panel fx-panel--note">
      <header class="fx-panel__head">
        <h2 class="fx-panel__title">注意</h2>
      </header>
      <p class="fx-panel__body fx-prose">{{ effect.note }}</p>
    </section>

    <section class="fx-panel">
      <header class="fx-panel__head">
        <h2 class="fx-panel__title">源码与演示</h2>
        <button
          class="fx-copy-prompt"
          type="button"
          :aria-label="copied === 'prompt' ? '已复制提示词' : '复制给 AI 的提示词'"
          @click="copy(promptText, 'prompt')"
        >
          <MeIcon :name="copied === 'prompt' ? 'check' : 'copy'" :size="14" />
          {{ copied === 'prompt' ? '已复制' : '复制提示词' }}
        </button>
      </header>
      <div class="fx-links">
        <a
          v-for="link in links"
          :key="link.href"
          class="fx-link"
          :href="link.href"
          :target="link.external ? '_blank' : undefined"
          :rel="link.external ? 'noopener' : undefined"
        >
          <span>
            {{ link.label }}
            <small>{{ link.meta }}</small>
          </span>
          <MeIcon :name="link.external ? 'external' : 'arrow-right'" :size="14" />
        </a>
      </div>
    </section>
  </div>
</template>
