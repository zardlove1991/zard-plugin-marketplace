import { describe, expect, it } from 'vitest'
// @ts-expect-error docs 的 .mjs 清单没有配套类型声明
import { PROP_SCHEMAS } from '../../../docs/.vitepress/data/props/index.mjs'

type SchemaProp = {
  name: string
  type: string
  value?: unknown
  /** 文档面板的示例值或在 composable 内派生的默认值：不参与严格默认值比对 */
  example?: boolean
}
type Schema = { component: string; props: SchemaProp[] }

// AnimatedIcon 已改成 .ts 再导出 @motion-effects/icons，按 key 提供统一的加载函数
const loaders: Record<string, () => Promise<any>> = {
  ...import.meta.glob('../src/components/*.vue'),
  '../src/components/AnimatedIcon.vue': () =>
    import('@motion-effects/icons').then(mod => ({ default: mod.AnimatedIcon }))
}

const loaderFor = (component: string) => loaders[`../src/components/${component}.vue`]

/**
 * Vue 编译产物会带上 v-model 的 xxxModifiers、样式透传等框架胶水 prop，
 * 它们不是公开 API，不需要写进文档清单。新增名字请显式加到这里。
 */
const IMPL_ONLY_ALLOWLIST = new Set([
  'className',
  'style',
  'ariaLabel',
  'actions',
  'label',
  'open',
  'period',
  'active',
  'mixBlendMode',
  'flipped',
  'modelValue',
  'introDelay',
  'alt',
  'resetKey',
  'logoHref',
  'onAdd',
  'onFilesChange',
  'onOpenChange',
  'onFileSelect',
  'logoOffset',
  'tuning',
  'font',
  'fontUrl',
  'dpr'
])

const PRIMITIVE_CTORS: Record<string, string> = {
  boolean: 'Boolean',
  number: 'Number',
  string: 'String',
  object: 'Object',
  array: 'Array'
}

function runtimeCtorNames(prop: any): string[] {
  return ([] as any[])
    .concat(prop?.type)
    .filter(Boolean)
    .map(t => t.name ?? String(t))
}

function runtimeDefault(prop: any): unknown {
  if (!prop || !('default' in prop)) return undefined
  return typeof prop.default === 'function' ? prop.default() : prop.default
}

function isImplOnlyAllowed(name: string): boolean {
  return IMPL_ONLY_ALLOWLIST.has(name) || name.endsWith('Modifiers')
}

const schemas = Object.values(PROP_SCHEMAS) as Schema[]

describe('文档 props 清单 ⇄ 组件实现', () => {
  it('31 份清单都有对应的 Vue 组件', () => {
    expect(schemas).toHaveLength(31)
    for (const schema of schemas) {
      expect(loaderFor(schema.component), `${schema.component} 没有对应的 .vue 文件`).toBeTypeOf(
        'function'
      )
    }
  })

  it.each(schemas)('$component 的 props 与清单一致', async schema => {
    const mod: any = await loaderFor(schema.component)!()
    const runtime: Record<string, any> = mod.default?.props ?? {}
    const runtimeNames = Object.keys(runtime)

    for (const docProp of schema.props) {
      expect(runtimeNames, `${schema.component}.${docProp.name} 只在文档里，实现没有`).toContain(
        docProp.name
      )

      const actual = runtime[docProp.name]
      const expectedCtor = PRIMITIVE_CTORS[docProp.type.trim().toLowerCase()]
      // 类型化 defineModel 编译后不带运行时 type，跳过这一项的类型比对
      const ctors = runtimeCtorNames(actual)
      if (expectedCtor && ctors.length) {
        expect(
          ctors,
          `${schema.component}.${docProp.name} 类型：文档 ${docProp.type}，实现 ${ctors.join('/')}`
        ).toContain(expectedCtor)
      }

      if (docProp.example) continue
      expect(
        runtimeDefault(actual),
        `${schema.component}.${docProp.name} 默认值：文档 ${JSON.stringify(docProp.value)}，实现 ${JSON.stringify(runtimeDefault(actual))}`
      ).toEqual(docProp.value)
    }

    const docNames = schema.props.map(prop => prop.name)
    const undocumented = runtimeNames.filter(
      name => !docNames.includes(name) && !isImplOnlyAllowed(name)
    )
    expect(undocumented, `${schema.component} 有未登记的公开 props`).toEqual([])
    // SwipeRow 等重型组件在全量并行时会拉满默认 15s 上限
  }, 30000)
})
