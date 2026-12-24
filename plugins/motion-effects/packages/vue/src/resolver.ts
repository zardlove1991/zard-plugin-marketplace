export interface MotionEffectsResolverOptions {
  /** 可选组件名前缀，例如 'Me' 时 <MeHoldButton /> 解析为 HoldButton */
  prefix?: string
  /** 是否自动附带组件样式：'css'（默认，按组件引入）、'all'（全量 style.css）或 false（不引入） */
  importStyle?: 'css' | 'all' | false
}

export interface ComponentResolveResult {
  name: string
  from: string
  sideEffects?: string | string[]
}

export interface MotionEffectsComponentResolver {
  type: 'component'
  resolve: (componentName: string) => ComponentResolveResult | undefined
}

/** 所有对外公开的组件名清单 */
export const MOTION_EFFECTS_COMPONENTS: ReadonlySet<string> = new Set([
  'AIPromptBox',
  'AnimatedIcon',
  'AnimatedList',
  'CircularGallery',
  'ClickSpark',
  'Dock',
  'DockMenu',
  'FlipCard',
  'GhostCursor',
  'GhostFibers',
  'GlassFolder',
  'GlassIconReveal',
  'GlassReveal21st',
  'GlassSurface',
  'GlassyDashboard',
  'GooeyNav',
  'GridMotion',
  'HoldButton',
  'Lanyard',
  'LiquidNavbar',
  'MagicBento',
  'PaperCrumple',
  'PeakChart',
  'PillNav',
  'ReadingMorphCard',
  'ReflectiveCard',
  'RubberSegment',
  'ScrollLockedVideoHero',
  'Shredder',
  'Signature',
  'SpecularButton',
  'SplashCursor',
  'SpotlightCard',
  'Stack',
  'Stepper',
  'StoneHouseScrollHero',
  'SwipeRow',
  'TerminalReplay',
  'TiltedCard',
  'TiltedCardLayer'
])

/** 无独立 CSS 文件的纯模板/内联样式组件 */
const STYLELESS_COMPONENTS: ReadonlySet<string> = new Set([
  'DockMenu',
  'GlassReveal21st',
  'PeakChart',
  'ScrollLockedVideoHero',
  'Signature',
  'TerminalReplay',
  'TiltedCardLayer'
])

/**
 * 适配 unplugin-vue-components 的自动按需导入解析器。
 *
 *   import Components from 'unplugin-vue-components/vite'
 *   import { MotionEffectsResolver } from '@motion-effects/vue/resolver'
 *
 *   export default {
 *     plugins: [Components({ resolvers: [MotionEffectsResolver()] })]
 *   }
 */
export function MotionEffectsResolver(
  options: MotionEffectsResolverOptions = {}
): MotionEffectsComponentResolver {
  const componentPrefix = options.prefix ?? ''
  const importStyle = options.importStyle ?? 'css'

  return {
    type: 'component',
    resolve(componentName: string) {
      if (componentPrefix && !componentName.startsWith(componentPrefix)) return undefined
      const rawName = componentPrefix ? componentName.slice(componentPrefix.length) : componentName
      if (!MOTION_EFFECTS_COMPONENTS.has(rawName)) return undefined

      let sideEffects: string | undefined
      if (importStyle === 'all') {
        sideEffects = '@motion-effects/vue/style.css'
      } else if (importStyle === 'css' && !STYLELESS_COMPONENTS.has(rawName)) {
        sideEffects = `@motion-effects/vue/components/${rawName}.css`
      }

      return {
        name: 'default',
        from: `@motion-effects/vue/components/${rawName}`,
        ...(sideEffects ? { sideEffects } : {})
      }
    }
  }
}
