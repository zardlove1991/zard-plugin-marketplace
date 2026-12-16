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

## 上游许可原文

播放器和图标数据都取自 npm 包 `react-useanimations@3.1.1`，适用该包里的 LICENSE，原文如下：

```
MIT License

Copyright (c) 2018-2026 useAnimations (https://useanimations.com)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 只从 npm 包取，不从官网下载

useAnimations 官网的「Licencing and Terms」页（<https://useanimations.com/licencing-and-terms>）对**从官网下载的文件**写的是另一套条款：CC BY、必须署名、不得再分发。本仓库没有从官网下载过文件，用的全部是 npm 包里的内容，按上面的 MIT 走。

以后给图标库补充 useAnimations 的图标，同样只从 npm 包取，或者自己制作；不要从官网下载后放进包里。
