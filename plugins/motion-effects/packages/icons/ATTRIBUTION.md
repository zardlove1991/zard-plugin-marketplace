# Lottie 播放器归属说明

`player.js` 是 **vendored** 的第三方实现，不是本仓库自写。

## 来源

- 项目：react-useanimations v3.1.1
- 地址：https://github.com/useAnimations/react-useanimations · https://useanimations.com
- 版权：Copyright (c) 2018-2026 useAnimations
- 许可：MIT（代码与动画数据都覆盖，署名非必需）

取用的是上游 `index.mjs` 里**与 React 无关的播放器内核**：`src/interactions.ts`、
`src/player/*`（matrix / bezier / properties / shapes / render / index）、`src/styles.ts`。
上游的 React 组件层（`src/index.tsx`）没有取，Vue 侧另写了 `useAnimatedIcon.ts`。

## 与上游的差异

| # | 差异 | 原因 |
|---|---|---|
| 1 | 去掉 `usePrefersReducedMotion`（依赖 `useSyncExternalStore`） | React 专用；Vue 侧在 `useAnimatedIcon.ts` 里自己订阅 `matchMedia` |
| 2 | DOM 标记 `data-useanimations` → `data-motion-icon` | 与本仓库组件命名一致，避免和上游包在同一页面互相覆盖样式 |
| 3 | CSS 变量 `--ua-stroke` / `--ua-fill` / `--ua-knockout` → `--mi-stroke` / `--mi-fill` / `--mi-knockout` | 同上 |
| 4 | 运行时告警前缀 `react-useanimations:` → `@motion-effects/vue:` | 报错要指向本仓库的组件 |
| 5 | 样式 `<style>` 的 id `useanimations-styles` → `motion-effects-icon-styles` | 同上 |
| 6 | 改为显式 ESM 导出 | 上游只导出 React 组件 |

**播放器内核本身（矩阵、贝塞尔、属性插值、形状渲染）一行未改**，方便日后与上游 diff；运行时告警前缀仍是 `@motion-effects/vue:`。

## 图标数据归属

`packages/icons-data/data/*.json` 共 300 个 Lottie 动画文件，同样来自 useAnimations，
MIT 许可。每个文件是一段 Lottie 动画数据（平均约 2.7 KB），没有附加的第三方素材。

构建期数据源为 `@motion-effects/icons-data`，运行时不会安装该包。
