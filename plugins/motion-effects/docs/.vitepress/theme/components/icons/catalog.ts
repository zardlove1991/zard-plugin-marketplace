/**
 * 站点用的图标目录：构建期直接从 @motion-effects/icons-data 读进来，
 * 首屏（含 SSR）就能列出全部图标名，不用等客户端再拉一次。
 */
import type { AnimatedIconInteraction, AnimatedIconMeta } from '@motion-effects/icons'
import catalogJson from '@motion-effects/icons-data/catalog.json'

export interface IconMeta extends Omit<AnimatedIconMeta, 'interaction'> {
  interaction: AnimatedIconInteraction
}

const catalog = catalogJson as unknown as { categories: string[]; icons: IconMeta[] }

export const ICON_CATEGORIES: string[] = catalog.categories
export const ICONS: IconMeta[] = catalog.icons

/** 按名字取图标；名字不在目录里时返回 undefined，由调用方跳过 */
export function findIcon(name: string): IconMeta | undefined {
  return ICONS.find(icon => icon.name === name)
}
