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

/** 分类名的中文显示；catalog.json 里的 category 保持英文，这里只做展示映射 */
export const CATEGORY_LABELS: Record<string, string> = {
  Action: '动作',
  Alerts: '警告',
  Charts: '图表',
  Commerce: '商业',
  Communication: '通讯',
  Content: '内容',
  'Design & layout': '设计与布局',
  Development: '开发',
  Devices: '设备',
  Form: '表单',
  Loading: '加载',
  'Maps & location': '地图与位置',
  Media: '媒体',
  Navigation: '导航',
  Notifications: '通知',
  Other: '其他',
  'Shapes & math': '形状与数学',
  'Social media': '社交媒体',
  'Text editing': '文本编辑',
  Weather: '天气',
}

/** 按名字取图标；名字不在目录里时返回 undefined，由调用方跳过 */
export function findIcon(name: string): IconMeta | undefined {
  return ICONS.find(icon => icon.name === name)
}
