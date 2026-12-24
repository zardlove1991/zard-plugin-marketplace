import { LEVEL_TEXT } from '../../data/effects.mjs'

/** 展示名与 Vue 组件文件名不一致的条目 */
export const VUE_COMPONENT_BY_ID: Readonly<Record<string, string>> = {
  'scroll-video-hero': 'ScrollLockedVideoHero'
}

/** Vue 组件源码路径（相对 plugins/motion-effects/）；未登记 props schema 时按 id / name 推导 */
export function resolveVueSourcePath(
  effectId: string,
  name: string,
  schemaSourcePath?: string,
  schemaComponent?: string
): string {
  return (
    schemaSourcePath ??
    `packages/vue/src/components/${VUE_COMPONENT_BY_ID[effectId] ?? schemaComponent ?? name}.vue`
  )
}

export interface AiPromptInput {
  name: string
  zh?: string
  cat?: string
  desc?: string
  vue?: string
  vueReady?: boolean
  props: string[]
  note: string
  source: string
  demo: string
  sourcePath: string
  packageName: string
  styleImport: string
  deps: string[]
  extraDeps: string[]
  usage?: string
}

/** 生成给 AI 的一键提示词：路径 + 安装 + 用法 + 注意 */
export function buildAiPrompt(input: AiPromptInput): string {
  const level = LEVEL_TEXT[input.vue as keyof typeof LEVEL_TEXT] ?? input.vue ?? '未知'
  const api =
    input.usage ||
    (input.props.length
      ? `关键 API（React 原件入参）：${input.props.join(' / ')}`
      : '关键 API：无 props（class / style 自动透传）')
  const install = input.vueReady === false
    ? [
        '尚未移植成 Vue 3 组件：按 React 原件与 vanilla 演示移植，参考 skills/motion-effects/references/vue-porting.md',
        ...(input.extraDeps.length ? [`所需依赖：pnpm add ${input.extraDeps.join(' ')}`] : [])
      ]
    : [
        `优先用发布包：pnpm add ${input.packageName}`,
        `并引一次样式：import '${input.styleImport}'`,
        ...(input.extraDeps.length ? [`按需再装依赖：pnpm add ${input.extraDeps.join(' ')}`] : [])
      ]
  return [
    `接入 motion-effects 的 ${input.name}${input.zh ? ` · ${input.zh}` : ''} 特效。`,
    input.desc ? `场景：${input.cat ? `${input.cat} — ` : ''}${input.desc}` : '',
    `依赖：${input.deps.length ? input.deps.join('、') : '无'}；Vue 移植难度：${level}${input.vueReady ? '（已有 Vue 3 实装）' : ''}。`,
    '',
    ...install,
    '',
    '仓库内真源（相对 plugins/motion-effects/）：',
    `- Vue 组件：${input.sourcePath}`,
    `- React 原件：skills/motion-effects/assets/${input.source}`,
    `- vanilla 演示：skills/motion-effects/assets/demos/${input.demo}`,
    '- 选型与移植要点：skills/motion-effects/references/catalog.md（搜组件名）',
    '- 包内说明与差异：packages/vue/README.md（搜组件名）',
    '',
    api,
    '',
    `注意：${input.note}`
  ]
    .filter(line => line !== '')
    .join('\n')
}
