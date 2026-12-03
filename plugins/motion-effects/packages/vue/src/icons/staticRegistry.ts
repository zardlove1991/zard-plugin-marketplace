import type { Component } from 'vue'

/**
 * 静态图标注册表：项目可以把自己的图标接进来，用法与动效图标一致——
 * 先注册，再用名字取。
 *
 *   import { registerStaticIcon } from '@motion-effects/vue/icons'
 *   import MyIcon from './MyIcon.vue'
 *   registerStaticIcon('my-icon', MyIcon)
 */
const registry = new Map<string, Component>()

/** 注册一个静态图标；同名会覆盖 */
export function registerStaticIcon(name: string, component: Component): void {
  registry.set(name, component)
}

/** 按名字取静态图标；没注册过返回 undefined */
export function resolveStaticIcon(name: string): Component | undefined {
  return registry.get(name)
}

/** 已注册的静态图标名 */
export function staticIconNames(): string[] {
  return [...registry.keys()]
}

/** 清空注册表（主要给测试用） */
export function clearStaticIcons(): void {
  registry.clear()
}
