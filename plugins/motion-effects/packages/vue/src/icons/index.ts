/**
 * 统一图标层
 *
 * - 动效图标：300 个 Lottie 微动画（useAnimations，MIT），由 @motion-effects/icons 提供
 * - 静态图标：Lucide / Hugeicons 两个命名空间，见 `lucide` / `hugeicons`
 * - 静态图标注册表：项目可注册自有图标，见 `registerStaticIcon`
 *
 * 组件内部只从这里取图标，图标包不再是使用方的直接依赖。
 */
export { AnimatedIcon } from '@motion-effects/icons'
export {
  loadAnimatedIcon,
  loadAnimatedIconCatalog
} from '@motion-effects/icons'
export type {
  AnimatedIconCatalog,
  AnimatedIconData,
  AnimatedIconMeta
} from '@motion-effects/icons'
export * from './staticRegistry'
export * as lucide from './lucide'
export * as hugeicons from './hugeicons'
