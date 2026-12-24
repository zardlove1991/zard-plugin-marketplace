import assert from 'node:assert/strict'
import test from 'node:test'
import { EFFECTS } from '../.vitepress/data/effects.mjs'
import { PROP_SCHEMAS } from '../.vitepress/data/props/index.mjs'
import {
  buildAiPrompt,
  resolveVueSourcePath
} from '../.vitepress/theme/composables/aiPrompt.ts'

function promptFor(effect) {
  const schema = PROP_SCHEMAS[effect.id] ?? null
  const sourcePath = resolveVueSourcePath(
    effect.id,
    effect.name,
    schema?.sourcePath,
    schema?.component
  )
  return buildAiPrompt({
    name: effect.name,
    zh: effect.zh,
    cat: effect.cat,
    desc: effect.desc,
    vue: effect.vue,
    vueReady: effect.vueReady,
    props: effect.props,
    note: effect.note,
    source: effect.source,
    demo: effect.demo,
    sourcePath,
    packageName: schema?.package ?? '@motion-effects/vue',
    styleImport: schema?.styleImport ?? '@motion-effects/vue/style.css',
    deps: schema?.deps ?? [],
    extraDeps: [],
    usage: ''
  })
}

test('resolveVueSourcePath 覆盖 schema、无 schema 与展示名不一致的条目', () => {
  assert.equal(
    resolveVueSourcePath('animated-icon', 'AnimatedIcon', 'packages/icons/src/components/AnimatedIcon.vue', 'AnimatedIcon'),
    'packages/icons/src/components/AnimatedIcon.vue'
  )
  assert.equal(
    resolveVueSourcePath('stone-house-scroll-hero', 'StoneHouseScrollHero'),
    'packages/vue/src/components/StoneHouseScrollHero.vue'
  )
  assert.equal(
    resolveVueSourcePath('scroll-video-hero', 'ScrollVideoHero'),
    'packages/vue/src/components/ScrollLockedVideoHero.vue'
  )
})

test('全部特效的提示词里都不出现 undefined.vue，且给出中文难度与真源路径', () => {
  for (const effect of EFFECTS) {
    const prompt = promptFor(effect)
    assert.doesNotMatch(prompt, /undefined/, `${effect.id} 的提示词含 undefined`)
    assert.match(prompt, /Vue 移植难度：(易|中|难)/, `${effect.id} 的难度未中文化`)
    assert.match(prompt, new RegExp(`skills/motion-effects/assets/${effect.source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))
    assert.match(prompt, new RegExp(`skills/motion-effects/assets/demos/${effect.demo}`))
  }
})

test('无 props schema 的组件提示词给出正确的 Vue 源码路径与 API 说明', () => {
  const effect = EFFECTS.find(e => e.id === 'stone-house-scroll-hero')
  const prompt = promptFor(effect)
  assert.match(prompt, /- Vue 组件：packages\/vue\/src\/components\/StoneHouseScrollHero\.vue/)
  assert.match(prompt, /关键 API：无 props（class \/ style 自动透传）/)
  assert.match(prompt, /优先用发布包：pnpm add @motion-effects\/vue/)
  assert.match(prompt, /Vue 移植难度：难（已有 Vue 3 实装）/)
})

test('未移植的特效不提示安装 Vue 包，而是引导按 React 原件移植', () => {
  const effect = EFFECTS.find(e => e.id === 'reading-morph-card')
  const prompt = promptFor({ ...effect, vueReady: false })
  assert.doesNotMatch(prompt, /优先用发布包/)
  assert.match(prompt, /尚未移植成 Vue 3 组件/)
  assert.match(prompt, /references\/vue-porting\.md/)
})
