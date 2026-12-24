---
name: motion-effects
description: Use when 在 Vue 3（或 React）项目中需要接入高级交互动效/视觉组件——玻璃拟态、3D 卡片、滑动操作、滚动视频、WebGL 光标、胶囊导航、分步引导、终端回放、手写签名、辉光数据卡片等——包括直接安装已发布的 `@motion-effects/vue` npm 包，或从内置 37 个特效中选型、移植、降级、验收时；也覆盖 `@motion-effects/icons` 微动画图标库的接入、换色，以及用 SVG 配方生成/审计/安装新图标（`icons:forge`、`/icons/forge`）
---

# Motion Effects · 特效接入

## 核心原则

本技能自带 **37 个高保真特效**的 React 源码 + 可独立运行的 HTML 演示。接入时**从既有源码/演示出发做保真移植**，禁止从零重画视觉效果，禁止改弹簧刚度、shader、折叠角度等观感常量。

**Vue 3 优先，且先装包**：37 个特效已发布为 `@motion-effects/vue`（npm，ESM + 类型声明，需 Vue ≥ 3.5）。目标项目是 Vue 3 / Nuxt 时**默认 `pnpm add @motion-effects/vue` 直接用**，只有在下面三种情况才把源码复制进项目：

1. 项目加不了依赖（内网、无包管理、必须 vendor）；
2. 要改组件内部实现；
3. 要改观感常量（弹簧刚度、shader、折叠角度）而必须动组件内部。

目标项目是 React 时按 `references/vue-porting.md` 反向对照后直接复制 React 源码；纯静态原型才用演示 HTML。

## 资产地图（相对本 SKILL.md）

| 路径 | 内容 |
|---|---|
| `references/catalog.md` | 37 个特效的适用场景、依赖、Vue 难度、关键 API、移植要点 |
| `references/icons.md` | `@motion-effects/icons` 图标库：`AnimatedIcon` 接入与主题色规则、301 个图标与数据真源、5 个动效配方用 SVG 生成/审计/安装新图标（`icons:forge` / `icons:audit`）、文档站 `/icons/forge` 预览与在线生成 |
| `references/vue-porting.md` | React → Vue 3 完整映射、SFC 骨架、WebGL/three 生命周期、常见坑 |
| `references/production-checklist.md` | 性能、无障碍、SSR、降级、隐私、交付验收清单 |
| `assets/react/components/ui/` | React 源码（JSX/TSX；部分带同名 CSS，少数用 Tailwind/内联样式）——移植的**唯一真源** |
| npm 包 `@motion-effects/vue` | **Vue 3 默认接入方式**：37 个已移植组件（含 Vitest）、`/icons`、`/lottie`、`/components/*` 子路径与 `style.css`；安装、可选 peer、子路径用法见 `../../packages/vue/README.md` |
| npm 包 `@motion-effects/icons` | **图标独立包**：301 个 Lottie 微动画图标 + `AnimatedIcon` + Lottie 播放器，仅依赖 Vue、按需加载，可单独安装；接入与生成见 `references/icons.md`，参数细节见 `../../packages/icons/README.md` |
| `../../packages/vue/src/` | 同一批组件的源码（`src/components/*.vue` + `composables/` + 同名 `.css`）：**仅在复制/改造时**读它 |
| `assets/react/lib/utils.ts` | `cn()` 工具（仅 logo reveal 需要） |
| `assets/demos/*.html` | 37 个独立演示（vanilla），用于对照与原型 |
| `assets/gallery.html` | 可运行的特效 gallery（筛选/搜索/iframe 预览/API 速查） |

## 工作流

1. **选型**：先读 `references/catalog.md` 的「场景速查」与总表，按场景、依赖、Vue 难度选 **1–2 个**特效；不要为了丰富而堆特效。
2. **定轨道（按目标项目选一条，不要混着来）**：
   - **Vue 3 / Nuxt（默认）**：`pnpm add @motion-effects/vue` → `import '@motion-effects/vue/style.css'` 引一次样式 → 从根入口具名引入，或按组件子路径 `@motion-effects/vue/components/<Name>` 按需引入。组件用到的 `three` / `gsap` / 字体是可选 peer，用到再装（见 `../../packages/vue/README.md`）；37 个可用组件见 `references/catalog.md`。
   - **Vue 3，但要改组件内部或项目加不了依赖**：复制 `../../packages/vue/src/` 下该组件、它引用的 composable 与同名 `.css`，依赖清单见 `references/vue-porting.md` §1。
   - **catalog 里尚未移植的特效**：按 `references/vue-porting.md` 从 React 源码移植。
   - **React 项目**：直接拷 `assets/react/components/ui/` 对应文件。
   - **静态页 / 原型**：只引 `assets/demos/<id>.html`。
3. **读全材料**：直接装包时，读该组件的 props / 事件清单（`../../packages/vue/README.md` + `../../docs/.vitepress/data/props/<id>.mjs`）；走复制 / 移植路径时，还要读该特效的 `.jsx/.tsx`、同名 `.css`（若有）与对应 demo，理解 DOM 结构、常量、事件与降级路径。**不要只读 catalog 就动手。**
4. **依赖来源**：优先从 npm 包 `import`；走复制路径时才把源码放进目标项目的 `components/ui/` 或约定目录再改造。任何情况下都不要用相对路径从本 skill 目录 `import`。
5. **移植/改造**：保留 CSS 与动画常量；Vue 里 CSS 用**全局引入**（见 vue-porting §7），逐帧状态不要走响应式；props/事件/插槽按 §2–§6 映射。
6. **验收**：按 `references/production-checklist.md` 逐项过，并在浏览器实测；未执行的项必须在交付说明里标注。

### 图标相关任务

处理 `@motion-effects/icons` 时先读 `references/icons.md`：

- 接入 `AnimatedIcon`、主题色（`strokeColor` / `fillColor` / CSS `color`）、交互方式、按需加载；
- 用 SVG 配方生成 / 审计 / 安装新图标：`icons:forge` / `icons:audit`，或文档站 `/icons/forge` 的「在线生成」（导出动画 SVG / Lottie JSON / 图标 JSON / CLI 命令）；
- 现有图标 301 个（300 个 useAnimations + `logo`），数据真源在 `../../packages/icons-data/`（构建期数据源，不是运行时依赖）；不要手改 `../../packages/icons/src/loaders.ts`，用 `icons:gen` 生成。

## 快速选型

| 需求 | 特效 |
|---|---|
| 营销首屏 / 滚动叙事 | `scroll-locked-video-hero`、`stone-house-scroll-hero`、`liquid-glass-logo-reveal` |
| 移动端列表操作 | `SwipeRow`、`RubberSegment`、`HoldButton` |
| 数据 / 功能展示 | `MagicBento`、`peak-chart`、`AnimatedList`、`TiltedCard` |
| 玻璃拟态 | `GlassSurface`、`glass-folder-cards`、`liquid-glass-navbar` |
| 身份卡 / 3D 翻面 | `ReflectiveCard`、`FlipCard` |
| 挂绳证件卡 | `Lanyard` | `ReflectiveCard` |
| 卡片堆 / 拖拽翻卡 | `Stack` | `FlipCard`、`TiltedCard` |
| 图片墙 / 环形画廊 | `CircularGallery` | `GridMotion` |
| 导航 | `PillNav`、`liquid-glass-navbar` |
| 应用 Dock | `Dock` | `PillNav` |
| 液态导航 | `GooeyNav` | `PillNav`、`liquid-glass-navbar` |
| 氛围装饰 | `GhostCursor`、`PaperCrumple`、`GridMotion`、`GhostFibers` |
| 卡片与容器 | `ReadingMorphCard`、`FlipCard`、`TiltedCard`、`GlassFolder` |
| 内容演示 | `terminal-replay`、`signature` |
| 分步引导 / 引导流程 | `Stepper` | — |
| 点击反馈 / 火花 | `ClickSpark` | — |
| 微交互动效图标 | `AnimatedIcon`（详见 `references/icons.md`） | — |

## 硬规则

- **不重画**：所有效果从 `assets/react/` 或 `assets/demos/` 出发；观感常量、shader、CSS 关键帧不改。
- **先装包**：Vue 3 项目默认用 `@motion-effects/vue`；复制源码只在「加不了依赖 / 要改内部实现 / 要改观感常量」三种情况发生，并在交付说明里写明选了复制而不是装包。
- **先读后写**：读 catalog → 读源码与 demo → 再改目标项目；禁止凭记忆写效果。
- **Vue 3 规范**：`<script setup lang="ts">` + Composition API；props 用 `defineProps`/`withDefaults`，双向绑定用 `defineModel`，事件用 `defineEmits`，节点型 props 换插槽。
- **SSR 安全**：`window`/`document`/WebGL/three/摄像头只在 `onMounted` 或 `<ClientOnly>` 内。
- **清理**：rAF、事件监听、observer、timer、mediaStream、WebGL/three 资源在 `onBeforeUnmount` 全部释放。
- **降级**：WebGL2 不可用、`prefers-reduced-motion`、触屏、低端机都要有明确行为，不能白屏或卡死。
- **性能预算**：同屏 GPU 重特效 ≤ 2；`three` 与 WebGL 大组件按需加载；移动端降 DPR/粒子/几何细分。
- **如实汇报**：没测 Safari、没测无 WebGL 就写明，不得声称"已验证"。
- **图标不手改数据**：新增/修改图标走 `icons:forge`（或 `/icons/forge` 在线生成）并过审计；`icons-data` 保持单行 JSON，`src/loaders.ts` 由 `icons:gen` 生成；不要改 vendored 播放器 `packages/icons/src/lottie/player.js`。
- **劫持全局输入的特效**（锁定 `body` 滚动、在 `window` 上拦截滚轮 / 触摸，如 `ScrollLockedVideoHero`）只能放在独占的文档里：独立页面，或用 iframe 加载。不要内嵌进还有其它内容的页面。

## 常见失败模式

| 症状 | 原因 | 先看 |
|---|---|---|
| 组件样式全丢 | Vue `<style scoped>` 加不到运行时节点 | vue-porting §7 |
| 装了包但样式没生效 | 没 `import '@motion-effects/vue/style.css'`：产物里的 CSS 不会随 JS 自动注入 | 包 README「安装与使用」 |
| 找不到 `Xxx.css` | `SwipeRow` / `GridMotion` 的 React 源码没有独立 CSS（Tailwind 写死在 JSX） | vue-porting §1/§7，复用 demo CSS；`SwipeRow` 的 Vue 实装自带 `SwipeRow.css` |
| 动画卡顿 / CPU 飙高 | 每帧写 `ref` 触发响应式 | vue-porting §4.1 |
| 切页后仍在跑 | 没清 rAF / 监听 / WebGL | vue-porting §8–§9 |
| WebGL 报错或黑屏 | DPR 过高、纹理跨域、context 未处理 | production-checklist §4/§6 |
| 移动端交互冲突 | 整页 `touch-action: none`、只做 hover | vue-porting §4.3（touch-action）、§12–§13（hover） |
| Nuxt 构建报 `window is not defined` | 模块顶层访问浏览器 API | vue-porting §11 |
| motion 元素的 DOM ref 拿不到 | `motion.div` 是组件，ref 是实例不是 DOM | vue-porting §5 |
| 改了 props，动画值停在旧位置 | `useTransform(input, fn)` 不追踪 Vue 响应式 | vue-porting §5 |
| 模板里的 SVG 滤镜不生效 | `feTurbulence` 等原语不在 Vue 的 SVG 标签表里，被当成未解析的组件，元素名是错的 | vue-porting §13 |

## Gallery

```bash
cd <本 SKILL.md 所在目录>/assets
npx serve .          # 或 python -m http.server
# 打开 http://localhost:3000/gallery.html
```

gallery 里可逐个预览、看依赖/难度/关键 API/源码路径；也可直接打开 `demos/<id>.html` 对照。