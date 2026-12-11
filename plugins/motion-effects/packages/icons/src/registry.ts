/**
 * 动画图标注册表：300 个 Lottie 微动画图标。
 *
 * 数据来源：useAnimations（MIT，Copyright (c) 2018-2026 useAnimations）
 *      https://useanimations.com · https://github.com/useAnimations/react-useanimations
 * 每个图标是一个独立模块（约 2.7 KB），按需动态加载：只有真正用到的图标才会进包。
 * 加载表与全量目录都不进主 chunk——选择器才需要它们。
 *
 * 与上游的差异：上游只提供 React 组件与 camelCase 模块名，这里改成 kebab-case 的
 * name + 动态 import，交互方式、分类、关键词沿用上游 catalog。
 */
import type { AnimatedIconInteraction, LottieAnimationData } from './lottie/player'

export interface AnimatedIconMeta {
  /** 图标名（kebab-case），组件的 name 属性用它 */
  name: string
  /** 英文名 */
  title: string
  /** 分类 */
  category: string
  /** 图标自带的默认交互方式 */
  interaction: AnimatedIconInteraction
  /** 搜索关键词 */
  keywords: string[]
}

export interface AnimatedIconData extends AnimatedIconMeta {
  /** Lottie 动画数据 */
  animation: LottieAnimationData
}

export interface AnimatedIconCatalog {
  categories: string[]
  icons: AnimatedIconMeta[]
}

/**
 * 加载单个图标：元信息与动画数据一次拿到。
 * 加载表本身也是按需加载，所以主 chunk 里不会留下 300 个 import 存根。
 */
export async function loadAnimatedIcon(name: string): Promise<AnimatedIconData> {
  const { loadIconModule } = await import('./loaders')
  return loadIconModule(name)
}

/** 加载全量目录（只有元信息）：给图标选择器用，按需加载 */
export async function loadAnimatedIconCatalog(): Promise<AnimatedIconCatalog> {
  const mod = (await import('@motion-effects/icons-data/catalog.json')) as { default: AnimatedIconCatalog }
  return mod.default
}
