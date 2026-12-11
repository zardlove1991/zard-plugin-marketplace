# @motion-effects/icons

300 个 Lottie 微动画图标与 `AnimatedIcon` 组件，**只依赖 Vue**，图标按需加载（一个图标一个 chunk），不需要安装特效库或任何动画运行时。

- 图标数据来自 useAnimations（MIT），播放器内核已 vendored 在包内。
- 数据在本包构建期由 `@motion-effects/icons-data` 打进产物；运行时不安装数据包。
- 每个图标一个动态 import，只有真正用到的图标才会进入用户的产物。

## 安装

```bash
npm install @motion-effects/icons
```

需要 Vue ≥ 3.5（用到了 `useTemplateRef`）。样式需要引入一次：

```ts
import '@motion-effects/icons/style.css'
// 或只引组件样式：
import '@motion-effects/icons/components/AnimatedIcon.css'
```

## 快速上手

```vue
<script setup lang="ts">
import { AnimatedIcon } from '@motion-effects/icons'
import '@motion-effects/icons/style.css'
</script>

<template>
  <AnimatedIcon name="heart" :size="32" aria-label="点赞" />
</template>
```

## 按子路径引入

```ts
import { AnimatedIcon, loadAnimatedIcon, loadAnimatedIconCatalog } from '@motion-effects/icons'
import { useAnimatedIcon } from '@motion-effects/icons'
import { loadAnimation } from '@motion-effects/icons/lottie'
import Icon from '@motion-effects/icons/components/AnimatedIcon'
import '@motion-effects/icons/components/AnimatedIcon.css'
```

`@motion-effects/icons/lottie` 导出 vendored 播放器内核（`loadAnimation` / `injectStyles` / `isHover` / `toggle` / `replay` / `hoverStart` / `hoverEnd` / `QUERY` / `hasMatchMedia` / `subscribe` 及类型），与 `@motion-effects/vue/lottie` 一致。

## Props 与事件

| Prop | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `name` | `string` | — | 图标名（kebab-case），如 `heart` / `loading` |
| `interaction` | `'' \| 'hover-replay' \| 'hover' \| 'hover-loop' \| 'click-replay' \| 'click-toggle' \| 'loop'` | `''` | 交互方式；留空用图标自带的那种 |
| `active` | `boolean` | — | 受控状态（`click-toggle` 用）：`true` 表示停在末态 |
| `size` | `number` | `24` | 图标尺寸（像素） |
| `speed` | `number` | `1` | 播放速度倍率 |
| `strokeColor` | `string` | — | 描边色；不传继承文字颜色 |
| `fillColor` | `string` | — | 填充色；不传继承描边色 |
| `loop` | `boolean` | — | 强制循环；不传按交互方式推断 |
| `autoplay` | `boolean` | — | 强制自动播放；不传按交互方式推断 |
| `ariaLabel` | `string` | `''` | 无障碍标签；留空视为纯装饰图标 |
| `className` | `string` | `''` | 附加 class |

事件：

| 事件 | 参数 | 说明 |
|---|---|---|
| `toggle` | `[boolean]` | `click-toggle` 切换状态时触发 |
| `complete` | `[]` | 动画播完时触发一次 |

## 交互方式

- `loop`：持续循环播放。
- `click-toggle`：点击在首末态之间切换，可受控。
- `click-replay`：点击从头重播。
- `hover` / `hover-loop` / `hover-replay`：悬停或键盘聚焦时播放，方式各不相同。

系统开启「减少动态效果」时，自动交互会禁用，点击切换仍可用但直接切到目标帧。

## 目录与按需加载

```ts
import { loadAnimatedIconCatalog, loadAnimatedIcon } from '@motion-effects/icons'

const catalog = await loadAnimatedIconCatalog() // 分类 + 300 个图标元信息
const icon = await loadAnimatedIcon('heart')     // 元信息 + Lottie 动画数据
```

`loadAnimatedIconCatalog()` 返回 `{ categories: string[], icons: AnimatedIconMeta[] }`，适合做图标选择器；`loadAnimatedIcon(name)` 返回 `AnimatedIconData`（含 `animation`）。未知图标会抛错。

## 归属与许可

图标数据与播放器内核来自 useAnimations（MIT）。见 [ATTRIBUTION.md](./ATTRIBUTION.md)。构建期数据源为 `@motion-effects/icons-data`，运行时不会安装该包。
