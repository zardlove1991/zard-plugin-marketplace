/**
 * 引擎级导出：供自定义 shell / 非 SFC 消费方直接操作渲染器。
 *
 * 用法：import { startEngine, loadLogo, LOOKS } from '@motion-effects/vue/engines'
 *
 * 这些是组件内部的渲染引擎原语，API 面向「自己管 DOM + 生命周期」的高级场景。
 * 普通消费方应优先使用 index.ts 导出的 SFC 组件。
 */

// ─── 液态玻璃 Logo 揭示 ───
export { startEngine } from './composables/useLiquidGlassReveal'
export {
  loadLogo,
  loadImage,
  isMarkup,
  svgToUrl,
  logoUrl,
  fitToTexture,
  buildSdf,
  LOOKS,
  LIGHT,
  TEX,
  BOX,
} from './composables/liquidGlassRevealEngine'
export type { LogoData } from './composables/liquidGlassRevealEngine'

// ─── 金属反射卡 ───
export { createRenderer as createReflectiveRenderer } from './composables/reflectiveCardEngine'

// ─── Gooey 导航 ───
export {
  build as buildGooeyProgram,
  VERTEX as GOOEY_VERTEX,
  FRAGMENT as GOOEY_FRAGMENT,
  MAX_DROPS,
  MAX_PILLS,
  MARGIN,
  UNIFORMS as GOOEY_UNIFORMS,
  parse as parseGooeyColor,
  contrastInk,
  travelEase,
} from './composables/gooeyNavEngine'
export { useGooeyNav } from './composables/useGooeyNav'
export type {
  GooeyNavItem,
  GooeyNavSettings,
  GooeyNavTheme,
  GooeyNavSize,
  UseGooeyNavOptions,
} from './composables/useGooeyNav'

// ─── GridMotion ───
export { useGridMotion, fadeMask, toTile } from './composables/useGridMotion'
export type { GridLayout, UseGridMotionOptions } from './composables/useGridMotion'

// ─── 轻量卡片倾斜 ───
// 放在 engines 而非 index：index 会加载全部组件 chunk（连带可选 peer），
// 只想要 useCardTilt 的消费方走 engines 子路径即可零 peer 依赖。
export { useCardTilt } from './composables/useCardTilt'
export type { CardTiltOptions, CardTiltReturn } from './composables/useCardTilt'
