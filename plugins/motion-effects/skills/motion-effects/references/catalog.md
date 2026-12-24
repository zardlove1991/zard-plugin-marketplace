# 特效目录（37 个）

> 路径均相对 `skills/motion-effects/`。
> **全部 37 个都已移植成 Vue 3 组件并发布为 `@motion-effects/vue`**：Vue 3 / Nuxt 项目 `pnpm add @motion-effects/vue` 后，按所用组件装对应可选 peer（`motion-v` / 图标库 / `three` / `gsap` / 字体均不随包安装，矩阵见 `../../packages/vue/README.md`），推荐子路径默认导入；不要复制源码（例外条件见 `SKILL.md` 核心原则）。下表里的 Vue 难度只在**改组件内部 / 移植新特效**时才需要关心。
> **Vue 难度**：`易` ≈ 1–2 小时直译；`中` ≈ 半天，需处理 ref / 生命周期 / motion-v；`难` ≈ 1–2 天，含 WebGL / three.js / canvas 大组件。
> **源文件**默认指 `assets/react/components/ui/`，演示指 `assets/demos/`。

## 场景速查

| 你想要 | 首选 | 备选 |
|---|---|---|
| 营销页首屏 / 滚动叙事 | `scroll-locked-video-hero`、`stone-house-scroll-hero` | `liquid-glass-logo-reveal`、`GridMotion` |
| 移动端列表操作 | `SwipeRow` | `RubberSegment`、`HoldButton` |
| 数据 / 功能展示 | `MagicBento` | `peak-chart`、`glassy-dashboard`、`AnimatedList`、`TiltedCard` |
| 玻璃拟态面板 | `GlassSurface` | `glass-folder-cards`、`liquid-glass-navbar`、`glassy-dashboard` |
| 身份卡 / 票券 / 3D 翻面 | `ReflectiveCard` | `FlipCard` |
| 挂绳证件卡 | `Lanyard` | `ReflectiveCard`、`FlipCard` |
| 导航 | `PillNav` | `liquid-glass-navbar` |
| 液态导航 | `GooeyNav` | `PillNav`、`liquid-glass-navbar` |
| 应用 Dock | `Dock` | `PillNav`、`GooeyNav` |
| 氛围装饰 | `GhostCursor` | `SplashCursor`、`PaperCrumple`、`GridMotion` |
| 拖拽碎纸 / 列表重排 | `Shredder` | `SwipeRow` |
| 卡片光斑 / 悬停高光 | `SpotlightCard` | `ReflectiveCard`、`GlassSurface` |
| 内容演示 | `terminal-replay` | `signature` |
| 图片墙 / 自动滚动网格 | `GridMotion` | `CircularGallery` |
| 环形画廊 / 弧线排布 | `CircularGallery` | `GridMotion` |
| 品牌 Logo 揭示 | `liquid-glass-logo-reveal` | — |
| AI 对话输入框 | `AIPromptBox` | — |
| 分步引导 / 引导流程 | `Stepper` | — |
| 点击反馈 / 火花 | `ClickSpark` | — |
| 微交互动效图标 | `AnimatedIcon` | — |

## 总表

| # | 特效 | 分类 | 一句话 | 依赖 | 样式 | Vue |
|---|---|---|---|---|---|---|
| 1 | `AnimatedList` | 列表与内容 | 带入场/选中动效的列表，支持键盘导航 | Hugeicons（仅默认项图标） | CSS 文件 | 中 |
| 2 | `FlipCard` | 卡片与容器 | 3D 翻面卡片，可拖拽、倾斜、眩光 | `motion` | CSS 文件 | 中 |
| 3 | `GhostCursor` | 氛围与装饰 | WebGL2 流体光标拖尾 | 无 | CSS 文件 | 中 |
| 4 | `GlassSurface` | 卡片与容器 | 折射玻璃面板（SVG + WebGL 双路径） | 无 | CSS 文件 | 中 |
| 5 | `GridMotion` | 氛围与装饰 | 倾斜自动滚动照片/文字墙 + 聚光 | Tailwind | Tailwind | 中 |
| 6 | `HoldButton` | 操作与反馈 | 长按确认按钮（带进度/波浪/发光） | 无 | CSS 文件 | 易 |
| 7 | `MagicBento` | 卡片与容器 | 功能磁贴 Bento，聚光/边框光/粒子 | Hugeicons | CSS 文件 | 难 |
| 8 | `PaperCrumple` | 氛围与装饰 | three.js 纸张揉皱图片 | `three` | CSS 文件 | 难 |
| 9 | `PillNav` | 导航与页面 | 胶囊导航，桌面/移动折叠 | 无 | CSS 文件 | 中 |
| 10 | `ReflectiveCard` | 卡片与容器 | 金属反射证件卡，可选摄像头 | Hugeicons | CSS 文件 | 难 |
| 11 | `RubberSegment` | 操作与反馈 | 橡皮筋分段控件，可拖拽 | `motion` | CSS 文件 | 中 |
| 12 | `SpecularButton` | 操作与反馈 | WebGL 高光描边按钮 | 无 | CSS 文件 | 中 |
| 13 | `SwipeRow` | 操作与反馈 | 移动端滑动操作行（删除/归档） | `motion` + Hugeicons + Tailwind | Tailwind | 中 |
| 14 | `TiltedCard` | 卡片与容器 | 3D 倾斜卡片，鼠标/陀螺仪/翻面 | 无 | CSS 文件 | 中 |
| 15 | `glass-folder-cards` | 卡片与容器 | 玻璃文件夹卡片，canvas 生成封底画 | 无 | 内联 | 难 |
| 16 | `liquid-glass-logo-reveal` | 氛围与装饰 | 液态玻璃 Logo 揭示（WebGL2 + SDF） | `cn` | 内联 + 少量 Tailwind | 难 |
| 17 | `liquid-glass-navbar` | 导航与页面 | 液态玻璃导航栏（WebGL 水体 + 音效） | 无 | 内联 | 难 |
| 18 | `scroll-locked-video-hero` | 导航与页面 | 滚动锁定视频 Hero | 无 | 内联 | 易 |
| 19 | `signature` | 列表与内容 | 手写签名：播放/手写/导出 SVG | 无 | 内联 | 中 |
| 20 | `terminal-replay` | 列表与内容 | 终端会话逐字回放 | 无 | 内联 | 易 |
| 21 | `peak-chart` | 卡片与容器 | canvas 手绘辉光数据卡：曲线描绘 / 峰值脉冲 / 数字滚动 / 周期切换 | 无 | 内联 | 难 |
| 22 | `glassy-dashboard` | 卡片与容器 | 玻璃质感数据看板：四视图 / 图表揭示 / 数字滚动 / 明暗主题 / CSV 导出 | `gsap`、`@gsap/react`、`lucide-react`、`@fontsource-variable/manrope` | 内联 | 难 |
| 23 | `SplashCursor` | 氛围与装饰 | WebGL2 流体墨迹光标：跟手拖尾 / 点击飞溅 / 彩虹渐变 / 明暗主题 | 无 | 内联 | 难 |
| 24 | `Shredder` | 操作与反馈 | 可拖拽碎纸机：切条卷曲飘落 / 重排 / 循环 / 自动播放 / 键盘 shred | 无 | 内联 | 难 |
| 25 | `SpotlightCard` | 卡片与容器 | 光斑卡片：跟随指针的柔光 / 边缘邻近发光 / 光束形态 / 按压 flare / 颗粒 | 无 | CSS 文件 | 中 |
| 26 | `AIPromptBox` | 操作与反馈 | AI 输入框：三种互斥模式 / 图片附件预览 / 语音录音 / 发送 | `motion-v` + `@lucide/vue` | CSS 文件 | 中 |
| 27 | `Stepper` | 操作与反馈 | 分步引导：数字 / 圆点 / 条形指示器，横向与纵向布局，滑动切换与弹簧高度动画 | Hugeicons | CSS 文件 | 中 |
| 28 | `ClickSpark` | 操作与反馈 | 点击火花：短线 / 拖尾 / 圆点 / 星形四种形状，带重力、扇形扩散、辉光与光环 | 无 | 内联 | 中 |
| 29 | `GooeyNav` | 导航与页面 | 液态导航：胶囊碎成液滴飞向新项，途中融合再聚形 | 无 | CSS 文件 | 难 |
| 30 | `Dock` | 导航与页面 | 应用 Dock：指针靠近图标按弹簧放大、点击弹跳，右键弹出玻璃菜单 | Hugeicons | CSS 文件 | 难 |
| 31 | `Lanyard` | 卡片与容器 | three.js 挂绳证件卡：布料摆动 / 拖拽抛掷 / 点击翻面 / 镭射卡面 | `three` | CSS 文件 | 难 |
| 32 | `CircularGallery` | 卡片与容器 | WebGL2 环形画廊：卡片沿弧线排布，拖拽 / 滚轮移动、点击展开大图 | 无 | CSS 文件 | 难 |
| 33 | `Stack` | 卡片与容器 | 卡片堆：拖拽甩出翻卡，四种排布（扇形 / 层叠 / 上叠 / 散落）+ 3D 倾斜 + 自动轮播 | `motion` | CSS 文件 | 难 |
| 35 | `AnimatedIcon` | 操作与反馈 | 301 个 Lottie 微动画图标：悬停 / 点击 / 循环交互自带，支持受控状态与主题色；图标有独立包 `@motion-effects/icons`（仅依赖 Vue，可单独安装）；接入与生成新图标见 `references/icons.md` | 无（图标数据 MIT） | CSS 文件 | 中 |
| 36 | `ReadingMorphCard` | 卡片与容器 | 阅读 Morph 卡片：暗面绘画卡在悬停 / 聚焦 / 点击时 morph 成亮面，画框内嵌场景轮播、标题位移、双色墨迹裁剪 | 无 | CSS 文件 | 难 |
| 34 | `GhostFibers` | 氛围与装饰 | WebGL2 幽灵光纤：发光纤维飘带，鼠标聚焦 / 点击脉冲 + 景深 + 辉光 | 无 | CSS 文件 | 难 |
| 37 | `stone-house-scroll-hero` | 导航与页面 | 滚动位置驱动 20 秒海上石屋逐帧镜头，五轨环境声随镜头混音，末行从泳池边缘升起，后接住处静片舞台 | 无（`framer-motion`、`lucide-react`） | 内联 | 难 |

## Vue 实装进度（0.1）

已移植、带测试、并在文档站有真实组件预览：

| 组件 | Vue 源码 | 测试 |
|---|---|---|
| `HoldButton` | `../../packages/vue/src/components/HoldButton.vue` | `../../packages/vue/tests/hold-button.spec.ts` |
| `SwipeRow` | `../../packages/vue/src/components/SwipeRow.vue` | `../../packages/vue/tests/swipe-row.spec.ts` |
| `SpecularButton` | `../../packages/vue/src/components/SpecularButton.vue` | `../../packages/vue/tests/specular-button.spec.ts` |
| `TerminalReplay` | `../../packages/vue/src/components/TerminalReplay.vue` | `../../packages/vue/tests/terminal-replay.spec.ts` |
| `ScrollLockedVideoHero` | `../../packages/vue/src/components/ScrollLockedVideoHero.vue` | `../../packages/vue/tests/scroll-locked-video-hero.spec.ts` |
| `PeakChart` | `../../packages/vue/src/components/PeakChart.vue` | `../../packages/vue/tests/peak-chart.spec.ts` |
| `GlassyDashboard` | `../../packages/vue/src/components/GlassyDashboard.vue` | `../../packages/vue/tests/glassy-dashboard.spec.ts` |
| `SplashCursor` | `../../packages/vue/src/components/SplashCursor.vue` | `../../packages/vue/tests/splash-cursor.spec.ts` |
| `Shredder` | `../../packages/vue/src/components/Shredder.vue` | `../../packages/vue/tests/shredder.spec.ts` |
| `SpotlightCard` | `../../packages/vue/src/components/SpotlightCard.vue` | `../../packages/vue/tests/spotlight-card.spec.ts` |
| `LiquidNavbar` | `../../packages/vue/src/components/LiquidNavbar.vue` | `../../packages/vue/tests/liquid-navbar.spec.ts` |
| `GlassSurface` | `../../packages/vue/src/components/GlassSurface.vue` | `../../packages/vue/tests/glass-surface.spec.ts` |
| `AnimatedList` | `../../packages/vue/src/components/AnimatedList.vue` | `../../packages/vue/tests/animated-list.spec.ts` |
| `FlipCard` | `../../packages/vue/src/components/FlipCard.vue` | `../../packages/vue/tests/flip-card.spec.ts` |
| `GhostCursor` | `../../packages/vue/src/components/GhostCursor.vue` | `../../packages/vue/tests/ghost-cursor.spec.ts` |
| `GridMotion` | `../../packages/vue/src/components/GridMotion.vue` | `../../packages/vue/tests/grid-motion.spec.ts` |
| `RubberSegment` | `../../packages/vue/src/components/RubberSegment.vue` | `../../packages/vue/tests/rubber-segment.spec.ts` |
| `TiltedCard` | `../../packages/vue/src/components/TiltedCard.vue` | `../../packages/vue/tests/tilted-card.spec.ts` |
| `Signature` | `../../packages/vue/src/components/Signature.vue` | `../../packages/vue/tests/signature.spec.ts` |
| `PaperCrumple` | `../../packages/vue/src/components/PaperCrumple.vue` | `../../packages/vue/tests/paper-crumple.spec.ts` |
| `ReflectiveCard` | `../../packages/vue/src/components/ReflectiveCard.vue` | `../../packages/vue/tests/reflective-card.spec.ts` |
| `PillNav` | `../../packages/vue/src/components/PillNav.vue` | `../../packages/vue/tests/pill-nav.spec.ts` |
| `MagicBento` | `../../packages/vue/src/components/MagicBento.vue` | `../../packages/vue/tests/magic-bento.spec.ts` |
| `GlassFolder` | `../../packages/vue/src/components/GlassFolder.vue` | `../../packages/vue/tests/glass-folder.spec.ts` |
| `GlassIconReveal` | `../../packages/vue/src/components/GlassIconReveal.vue` | `../../packages/vue/tests/liquid-glass-logo-reveal.spec.ts` |
| `AIPromptBox` | `../../packages/vue/src/components/AIPromptBox.vue` | `../../packages/vue/tests/ai-prompt-box.spec.ts` |
| `Stepper` | `../../packages/vue/src/components/Stepper.vue` | `../../packages/vue/tests/stepper.spec.ts` |
| `ClickSpark` | `../../packages/vue/src/components/ClickSpark.vue` | `../../packages/vue/tests/click-spark.spec.ts` |
| `GooeyNav` | `../../packages/vue/src/components/GooeyNav.vue` | `../../packages/vue/tests/gooey-nav.spec.ts` |
| `Dock` | `../../packages/vue/src/components/Dock.vue` | `../../packages/vue/tests/dock.spec.ts` |
| `Lanyard` | `../../packages/vue/src/components/Lanyard.vue` | `../../packages/vue/tests/lanyard.spec.ts` |
| `CircularGallery` | `../../packages/vue/src/components/CircularGallery.vue` | `../../packages/vue/tests/circular-gallery.spec.ts` |
| `Stack` | `../../packages/vue/src/components/Stack.vue` | `../../packages/vue/tests/stack.spec.ts` |
| `GhostFibers` | `../../packages/vue/src/components/GhostFibers.vue` | `../../packages/vue/tests/ghost-fibers.spec.ts` |
| `ReadingMorphCard` | `../../packages/vue/src/components/ReadingMorphCard.vue` | `../../packages/vue/tests/reading-morph-card.spec.ts` |
| `StoneHouseScrollHero` | `../../packages/vue/src/components/StoneHouseScrollHero.vue` | `../../packages/vue/tests/stone-house-scroll-hero.spec.ts` |

全部 37 个特效均已有 Vue 3 实装；React 源码与 vanilla 演示保留作对照真源。

后三十个（`TerminalReplay`、`ScrollLockedVideoHero`、`PeakChart`、`GlassyDashboard`、`SplashCursor`、`Shredder`、`SpotlightCard`、`LiquidNavbar`、`GlassSurface`、`AnimatedList`、`FlipCard`、`GhostCursor`、`GridMotion`、`RubberSegment`、`TiltedCard`、`Signature`、`PaperCrumple`、`ReflectiveCard`、`PillNav`、`MagicBento`、`GlassFolder`、`GlassIconReveal`、`AIPromptBox`、`Stepper`、`ClickSpark`、`GooeyNav`、`Dock`、`Lanyard`、`CircularGallery`、`Stack`、`GhostFibers`、`ReadingMorphCard`、`StoneHouseScrollHero`）与 React 原件有几处有意的行为差异，见 `../../packages/vue/README.md` 的「与 React 原件的差异」。

> Vue 实装自带 CSS，不依赖 Tailwind；需要安装的依赖见下面「依赖安装」。

## 依赖安装（Vue 3 项目，pnpm）

```bash
# 按需安装，不要全量装
pnpm add motion-v @vueuse/core    # FlipCard / RubberSegment / SwipeRow；@vueuse/core 是 motion-v 的 peer
pnpm add @hugeicons/vue @hugeicons/core-free-icons   # AnimatedList / MagicBento / ReflectiveCard / SwipeRow / Stepper
pnpm add three                   # PaperCrumple
pnpm add clsx tailwind-merge     # liquid-glass-logo-reveal 的 cn()
pnpm add gsap @gsap/react lucide-react @fontsource-variable/manrope   # glassy-dashboard（React 原件）
pnpm add gsap @lucide/vue @fontsource-variable/manrope                # glassy-dashboard 的 Vue 3 实装
# splash-cursor 零第三方依赖（纯 WebGL2 + 原生 pointer 事件），React / Vue 都不用额外安装
# GridMotion / SwipeRow 的原生样式用 Tailwind；不装 Tailwind 时复用 demo CSS（见下）
```

React 项目对应：`motion` + `@hugeicons/react`；`glassy-dashboard` 另需 `gsap`、`@gsap/react`、`lucide-react`、`@fontsource-variable/manrope`。Tailwind **不是必装**：只有 `GridMotion` / `SwipeRow` 的原生样式依赖它；Vue 项目不装 Tailwind 时，按下面「Tailwind」一条的替代路径（复用 demo CSS）处理即可。

**样式形态分三类**：

- **CSS 文件**（16 个）：源码旁有同名 `.css`，直接一起复制。
- **Tailwind**（`GridMotion`、`SwipeRow`、`Stepper`）：React 源码没有独立 CSS，样式写死在 JSX 的任意值类里；Vue 项目不用 Tailwind 时，直接复用对应 demo 里的等价 CSS（`grid-motion.html` / `swipe-row.html` / `stepper.html`），不要逐条翻译任意值类。`SwipeRow` 与 `Stepper` 的 Vue 实装已带提取好的同名 CSS。
- **内联**（TSX）：样式在组件文件的 `<style>` / style 对象里，随源码一起搬；`liquid-glass-logo-reveal` 的容器另有 5 个 Tailwind 工具类，可手写成普通 CSS；`glassy-dashboard` 把整份 `dashboardStyles` 以 `<style>{dashboardStyles}</style>` 注入，不依赖 Tailwind。

---

## 1. AnimatedList · 动态列表

- **源码**：`AnimatedList.jsx` + `AnimatedList.css`；**演示**：`animated-list.html`
- **Vue 实装**：`../../packages/vue/src/components/AnimatedList.vue`（已测试；引擎在 `../../packages/vue/src/composables/useAnimatedList.ts`，默认项图标在 `animatedListIcons.ts`）
- **适用**：文件列表、通知流、搜索结果、设置项；需要"逐项入场 + 悬停选中 + 键盘上下选择"。
- **关键 API**：`items`（`{ title, description, meta, icon, image }`）、`onItemSelect`、`renderItem`、`initialSelectedIndex`、`selectOnHover`、`enableArrowNavigation`、`loop`、`animation`（`pop`/`slide`/`fade`）、`animateOnce`、`stagger`、`showGradients`、`displayScrollbar`、`frame`、`theme`（`dark`/`light`）、`accentColor`、`radius`、`gap`、`width`、`maxHeight`。
- **移植要点**：rAF 引擎做滚动与弹簧指示条；Vue 用 `onMounted` + 模板 ref，逐帧状态放普通对象里直接写 DOM（不进响应式）。`renderItem` 换成 `#item` 作用域插槽，`onItemSelect` 换成 `select` 事件，`icon` 从 React 节点换成 Vue 组件（默认项随包导出）。运行中改 `items` / `animation` 走 `watch` 重新同步，不再靠空依赖 effect 偷读 ref。
- **注意**：不是虚拟列表，`items` 很大时需外层分页或虚拟滚动；键盘焦点与 `aria-activedescendant` 要保留。入场由 `IntersectionObserver` 触发，未滚入视口时条目保持隐藏（`animation="none"` 立即显示）。

## 2. FlipCard · 3D 翻面卡片

- **源码**：`FlipCard.jsx` + `FlipCard.css`；**演示**：`flip-card.html`
- **Vue 实装**：`../../packages/vue/src/components/FlipCard.vue`（已测试；引擎在 `../../packages/vue/src/composables/useFlipCard.ts`）
- **适用**：前后信息卡、价格卡翻面、产品详情、抽奖/刮奖式揭示。
- **关键 API**：`front` / `back`（节点 → Vue 插槽）、`flipped`（受控 → `v-model:flipped`）、`defaultFlipped`、`onFlipChange`、`axis`（`x`/`y`）、`flipOnClick`、`draggable`、`dragDistance`、`tilt`、`tiltMax`、`glare`、`glareOpacity`、`hoverScale`、`perspective`、`stiffness`、`damping`、`width`、`height`、`radius`、`background`、`color`、`shadow`、`disabled`、`ariaLabel`。
- **移植要点**：`motion/react` → `motion-v`；`useMotionValue` / `useSpring` / `useTransform` 同名可用。拖拽用 `@pointerdown/move/up` + `setPointerCapture`。翻面角度 `turn` 用 `computed` 派生 `rotate`。
- **注意**：`backface-visibility` 与 Safari 需要保留 CSS 里的 `translateZ`；`prefers-reduced-motion` 下应直接切换正反面，不做旋转。

## 3. GhostCursor · 流体光标

- **源码**：`GhostCursor.jsx` + `GhostCursor.css`；**演示**：`ghost-cursor.html`
- **Vue 实装**：`../../packages/vue/src/components/GhostCursor.vue`（已测试；引擎在 `../../packages/vue/src/composables/useGhostCursor.ts`，着色器在 `ghostCursorShaders.ts`）
- **适用**：深色落地页、作品集、发布会页面的全局光标氛围；桌面端。
- **关键 API**：`color`、`brightness`、`size`、`trailLength`、`inertia`、`turbulence`、`drift`、`detail`、`grainIntensity`、`bloomStrength`、`bloomRadius`、`bloomThreshold`、`edgeIntensity`、`clickPuff`、`intro`、`theme`、`mixBlendMode`、`fadeDelayMs`、`fadeDurationMs`、`maxDevicePixelRatio`、`zIndex`。
- **移植要点**：整段 WebGL2 shader 原样保留；Vue 只需 `canvas` ref + `onMounted` 建 context、`onBeforeUnmount` 删 program/buffer/texture 并 `cancelAnimationFrame`。容器 `pointer-events: none; position: fixed; inset: 0`。
- **注意**：最多同时一个；移动端/触屏建议直接不渲染（组件内部已有触摸检测）；GPU 弱机把 `maxDevicePixelRatio` 降到 1–1.5；页面隐藏时暂停。

## 4. GlassSurface · 折射玻璃

- **源码**：`GlassSurface.jsx` + `GlassSurface.css`；**演示**：`glass-surface.html`
- **Vue 实装**：`../../packages/vue/src/components/GlassSurface.vue`（已测试；引擎在 `../../packages/vue/src/composables/useGlassSurface.ts`）
- **适用**：玻璃卡片、磨砂面板、登录框、悬浮工具条；需要真实折射/色散而非普通 `backdrop-filter`。
- **关键 API**：`children`（插槽）、`width`、`height`、`borderRadius`、`borderWidth`、`brightness`、`opacity`、`blur`、`displace`、`backgroundOpacity`、`saturation`、`distortionScale`、`redOffset` / `greenOffset` / `blueOffset`、`xChannel` / `yChannel`、`mixBlendMode`、`refraction`、`renderer`（`auto`/`svg`/`webgl`）、`backdrop`（背景图）、`shape`。
- **移植要点**：组件同时有 SVG filter 与 WebGL2 路径，`renderer: 'auto'` 会探测；Vue 保留两条路径，`fe*` 滤镜原语用 `h()` 生成（写进模板会变成未解析组件），SVG 属性按 spec 保持驼峰 / 连字符的原始写法。置换贴图、通道选择器等高频 DOM 更新走普通变量与 `setAttribute`，不进响应式；`backdrop` 接受 DOM / Vue Ref / `{ current }`，用同源图片避免纹理污染。
- **注意**：玻璃效果依赖"背后有内容"，纯色背景上看不出折射；Chromium 默认走 SVG 折射、其它浏览器给了 `backdrop` 才走 WebGL2，两者都不可用退回雾面；Vue 实装在 `webglcontextlost` 后随浏览器恢复重建资源（上游永久降至降级路径）。不要嵌套多层玻璃，性能与观感都会崩。

## 5. GridMotion · 动感网格墙

- **源码**：`GridMotion.jsx`；**演示**：`grid-motion.html`
- **Vue 实装**：`../../packages/vue/src/components/GridMotion.vue`（已测试；引擎在 `../../packages/vue/src/composables/useGridMotion.ts`，样式从 demo 抽成 `GridMotion.css`）
- **适用**：作品集照片墙、客户 Logo 墙、关键词墙、产品图流。
- **关键 API**：`items`（字符串 → 文字块；`{ src, alt }` → 图片；VNode → 自定义节点）、`rows`、`aspectRatio`、`gap`、`radius`、`angle`、`tilt`、`speed`、`direction`（`alternate`/`up`/`down`/`left`/`right`）、`parallax`、`spotlight`、`dim`、`grayscale`、`fade`、`tileColor`、`textColor`、`theme`。
- **移植要点**：React 版依赖 Tailwind（类名是常量字符串）；Vue 实装直接把 demo 的 `.gm-*` 规则落成 `GridMotion.css` 全局引入，不依赖 Tailwind。滚动 / 聚光用 rAF 写 `transform` 与 `--spot`，逐帧状态是普通数组 / Float32Array，不进响应式；`isValidElement` 的节点项换成 `#tile` 作用域插槽。
- **注意**：图片走 `<img>`，注意 CORS/尺寸；`items` 少于 `rows × perRow` 会循环填充；移动端降低 `rows` 与 `speed`。

## 6. HoldButton · 长按确认

- **源码**：`HoldButton.jsx` + `HoldButton.css`；**演示**：`hold-button.html`
- **Vue 实装**：`../../packages/vue/src/components/HoldButton.vue`（已测试）
- **适用**：删除、支付、重启、危险操作；比二次确认弹窗更顺手。
- **关键 API**：`children`（默认文案）、`doneLabel`、`icon`、`doneIcon`、`backgroundColor`、`fillColor`、`textColor`、`fillTextColor`、`size`、`radius`、`fillDirection`、`holdTime`、`releaseTime`、`pressScale`、`wave`、`waveAmplitude`、`glow`、`resetAfter`、`disabled`、`onHold`、`onTap`。
- **移植要点**：核心是 `pointerdown` 起计时、`pointermove` 出界取消、键盘 Space/Enter 长按、`Escape` 取消；Vue 里 phase 用 `shallowRef`，timer 与逐帧进度放普通对象，卸载清理。进度条用 CSS 变量逐帧写，不要 `setState` 每帧。
- **注意**：长按时长建议 1.2–2.5s；必须阻止右键菜单与文本选择；触屏与鼠标都要测；`onHold` 触发后给可见的成功态。

## 7. MagicBento · 功能磁贴

- **源码**：`MagicBento.jsx` + `MagicBento.css`；**演示**：`magic-bento.html`
- **Vue 实装**：`../../packages/vue/src/components/MagicBento.vue`（已测试；可视化在 `MagicBentoVisual.vue`，引擎在 `useMagicBento.ts`，常量在 `magicBentoHelpers.ts`）
- **适用**：SaaS 功能总览、后台看板、营销页能力矩阵。
- **关键 API**：`items`（`{ title, description, visual, icon, image, content, colSpan, rowSpan, href, onClick, id }`）、`columns`、`rowHeight`、`gap`、`radius`、`theme`、`glowColor`、`textAutoHide`、`enableBorderGlow`、`enableSpotlight`、`spotlightRadius`、`enableStars`、`particleCount`、`enableTilt`、`enableMagnetism`、`clickEffect`、`intro`、`disableAnimations`、`onItemClick`。
- **移植要点**：1131 行 JSX + 1126 行 CSS，是库里最大的组件。建议**整文件 1:1 直译**：模板结构、CSS、rAF 引擎、视觉子组件（`AnalyticsVisual` 等）都保留；把 `items` 的节点字段换成插槽。`useIsomorphicLayoutEffect` → `onMounted` + `nextTick`。
- **注意**：`visual` 预设是示例内容，业务里通常要换成真实图表；粒子/聚光/倾斜同时开会明显吃 GPU；移动端建议关 `enableStars` 与 `enableTilt`。

## 8. PaperCrumple · 纸张揉皱

- **源码**：`PaperCrumple.jsx` + `PaperCrumple.css`；**演示**：`paper-crumple.html`
- **Vue 实装**：`../../packages/vue/src/components/PaperCrumple.vue`（已测试；布料求解在 `paperCrumplePhysics.ts`，three.js 引擎在 `usePaperCrumple.ts`）
- **适用**：图片"揉皱/展开"的戏剧化揭示、失败/删除反馈、艺术化产品图。
- **关键 API**：`src`、`alt`、`backSrc`、`width`、`height`、`sceneHeight`、`imageFit`、`releaseBehavior`（`restore`/`stay`）、`crumpleAmount`、`crumpleDuration`、`releaseDuration`、`foldCount`、`foldSharpness`、`wrinkleDepth`、`creaseStrength`、`paperColor`、`roughness`、`paperTexture`、`lightIntensity`、`lightAngle`、`shadow`、`shadowOpacity`、`draggable`、`dragRotation`、`dragRadius`、`returnToOrigin`、`rotation`、`seed`、`detail`、`disabled`、`resetKey`、`onStateChange`、`onError`。
- **移植要点**：three.js 场景与几何生成逻辑原样保留；Vue 用 `shallowRef`/`markRaw` 存 renderer/scene，`onMounted` 初始化，`onBeforeUnmount` 里 `dispose()` 几何/材质/renderer 并移除 canvas。`three` 建议动态 `import()`。
- **注意**：包体积大（three ~600KB min）；移动端降低 `detail`；图片纹理必须同源或 CORS 允许；`seed` 决定折痕，换 seed 换形态。演示依赖真实 GPU，无硬件加速的 headless 环境可能白屏，以真机为准。

## 9. PillNav · 胶囊导航

- **源码**：`PillNav.jsx` + `PillNav.css`；**演示**：`pill-nav.html`
- **Vue 实装**：`../../packages/vue/src/components/PillNav.vue`（已测试；引擎在 `../../packages/vue/src/composables/usePillNav.ts`，默认项在 `pillNavItems.ts`）
- **适用**：官网顶部导航、产品页分区切换、移动端折叠菜单。
- **关键 API**：`logo`、`logoAlt`、`logoHref`、`items`（`{ label, href, icon }`）、`activeHref`、`defaultActiveIndex`、`onItemClick`、`linkComponent`、`theme`、`layout`（`split`/`center`）、`size`、`surface`（`glass`/`solid`）、`itemStyle`、`hoverEffect`、`indicator`、`highlightColor`、`highlightTextColor`、`barColor`、`textColor`、`bounce`、`stretch`、`intro`、`collapse`、`onMenuToggle`、`ariaLabel`。
- **移植要点**：`linkComponent` → Vue 用 `component :is` 或插槽；内部有测量克隆节点（`MEASURE`），CSS 必须全局引入（scoped 样式加不到克隆节点上）。折叠菜单的 focus trap 与 `Esc` 要保留。
- **注意**：移动端折叠阈值与 `collapse` 参数相关；玻璃表面在低对比背景上要调 `surface`/`barColor`；logo 传 URL 或节点。

## 10. ReflectiveCard · 金属反射卡

- **源码**：`ReflectiveCard.jsx` + `ReflectiveCard.css`；**演示**：`reflective-card.html`
- **Vue 实装**：`../../packages/vue/src/components/ReflectiveCard.vue`（已测试；着色器 / 渲染器在 `reflectiveCardEngine.ts`，生命周期在 `useReflectiveCard.ts`）
- **适用**：会员卡、工牌、票券、产品防伪卡；金属反射 + 倾斜 + 可选摄像头。
- **关键 API**：`name`、`role`、`badge`、`status`、`statusColor`、`idLabel`、`idValue`、`children`、`theme`、`videoSrc`、`webcam`、`onWebcamError`、`tint`、`metalness`、`roughness`、`blurStrength`、`grayscale`、`warp`、`warpScale`、`shine`、`bevel`、`glare`、`enableTilt`、`tiltStrength`、`intro`、`width`、`height`、`radius`。
- **移植要点**：WebGL2 反射 shader 原样保留；`webcam` 用 `navigator.mediaDevices.getUserMedia`，Vue 在 `onBeforeUnmount` 必须 `track.stop()`；`videoSrc` 跨域视频会污染纹理。
- **注意**：摄像头必须用户手势触发、明确告知用途；无 WebGL2 时要有静态卡降级；不要默认开摄像头。

## 11. RubberSegment · 橡皮筋分段

- **源码**：`RubberSegment.jsx` + `RubberSegment.css`；**演示**：`rubber-segment.html`
- **Vue 实装**：`../../packages/vue/src/components/RubberSegment.vue`（已测试；引擎在 `../../packages/vue/src/composables/useRubberSegment.ts`）
- **适用**：移动端 Tab 切换、筛选器、视图切换；拖拽时有橡皮筋手感。
- **关键 API**：`items`（字符串或 `{ value, label }`）、`value`（受控 → `v-model`）、`defaultValue`、`onChange`、`trackColor`、`thumbColor`、`textColor`、`activeTextColor`、`size`、`radius`、`inset`、`equalSlots`、`stretch`、`squash`、`speed`、`glide`、`draggable`、`disabled`、`aria-label`。
- **移植要点**：`motion/react` → `motion-v`；拖拽/速度/回弹的手感常量（`DILATE`、`HANDOFF`、`FLICK`、`RUBBER`）不要改。`value` 用 `defineModel`。
- **注意**：键盘左右切换与 `role="radiogroup"` 要保留；触屏 `touch-action: none` 只加在轨道上，别锁整页。

## 12. SpecularButton · 高光按钮

- **源码**：`SpecularButton.jsx` + `SpecularButton.css`；**演示**：`specular-button.html`
- **Vue 实装**：`../../packages/vue/src/components/SpecularButton.vue`（已测试，含 WebGL 上下文丢失 / 恢复）
- **适用**：落地页主 CTA、深色界面里的重点按钮、订阅/购买。
- **关键 API**：`children`（插槽）、`size`、`radius`、`tint`、`tintOpacity`、`blur`、`textColor`、`lineColor`、`baseColor`、`intensity`、`idleIntensity`、`shineSize`、`shineFade`、`thickness`、`glow`、`speed`、`followMouse`、`proximity`、`autoAnimate`、`disabled`、`onClick`、`type`。
- **移植要点**：WebGL2 高光 shader 原样保留；Vue 里 `button` 根节点 + `canvas` 子节点，事件透传 `$attrs`；卸载时删 program/buffer 并停 rAF；上下文恢复后重建 program / buffer / VAO（`webglcontextlost` 里调了 `preventDefault` 就必须做）。
- **注意**：`autoAnimate` 适合无鼠标场景；WebGL 不可用时 CSS 边框/渐变要能兜底；按钮的可点击区域与 `disabled` 语义留在真实 `<button>` 上。

## 13. SwipeRow · 滑动操作行

- **源码**：`SwipeRow.jsx`；**演示**：`swipe-row.html`
- **Vue 实装**：`../../packages/vue/src/components/SwipeRow.vue`（已测试，`motion-v` + 手势 + 键盘）
- **适用**：移动端消息/订单/文件列表的左滑删除、归档、置顶。
- **关键 API**：`children`（插槽）、`actions`（`{ id, label, icon, dismiss?, onSelect? }`）、`actionColor`、`drawerColor`、`rowColor`、`textColor`、`height`、`radius`、`actionWidth`、`direction`（`left` = 向左滑、操作区在右侧；`right` 反之）、`snapBounce`、`resistance`、`collapseMs`、`commitAt`、`fullSwipe`、`disabled`、`open`（受控）、`onOpenChange`、`onAction`、`onCommit`、`closeOnAction`、`haptic`、`label`。
- **移植要点**：React 源码没有独立 CSS，样式在 JSX 的 Tailwind 任意值类里；Vue 实装已带从 demo 提取的 `SwipeRow.css`，从 React 源码重新移植时复用 `assets/demos/swipe-row.html` 的 `.sr-*` 规则（与组件等价），不要逐条翻译。逻辑用 `motion-v` + 指针事件；`open` 用 `defineModel`，挂载时同步初始值。`haptic` 是 `navigator.vibrate`，无则静默。键盘 `Delete`/`Backspace` 与 `Escape` 要保留。
- **注意**：`onCommit` 是整行滑到底的提交；组件会折叠该行，**从列表数据中移除由父级负责**。点击 action 时先触发 `onAction(action)`；`dismiss: true`（或首个 action）走提交路径——折叠行 → `collapseMs` 后 `onCommit(action)` → `action.onSelect()`；其余 action 立即 `action.onSelect()`，再由 `closeOnAction` 决定是否收起。桌面端提供可见的操作入口，不要只靠滑动；滑出后点击行内其他链接要先关闭；`touch-action: pan-y` 保垂直滚动。

## 14. TiltedCard · 3D 倾斜卡片

- **源码**：`TiltedCard.jsx` + `TiltedCard.css`；**演示**：`tilted-card.html`
- **Vue 实装**：`../../packages/vue/src/components/TiltedCard.vue`（已测试；引擎在 `../../packages/vue/src/composables/useTiltedCard.ts`，视差层 `TiltedCardLayer.vue`）
- **适用**：图片卡、团队成员、商品卡、作品封面；鼠标跟随倾斜 + 眩光 + 可选翻面。
- **关键 API**：`imageSrc`、`altText`、`captionText`、`containerHeight`、`containerWidth`、`imageHeight`、`imageWidth`、`scaleOnHover`、`rotateAmplitude`、`showTooltip`、`overlayContent`、`displayOverlayContent`、`overlayDepth`、`children`、`backContent`、`flipOnClick`、`flipped`、`onFlip`、`radius`、`perspective`、`smoothness`、`glare`、`glareColor`、`shadow`、`parallax`、`axis`、`reverse`、`trackWindow`、`floating`、`gyroscope`、`intro`、`introDelay`、`onClick`。
- **移植要点**：纯指针/陀螺仪数学，无第三方依赖；Vue 直接把 rAF 引擎搬进 `onMounted`，DOM 引用用模板 ref。`overlayContent`/`backContent` → 插槽。
- **注意**：iOS 陀螺仪需要 `DeviceOrientationEvent.requestPermission()`（用户手势）；`prefers-reduced-motion` 下关倾斜；触屏用 `resize`/滚动位置而不是鼠标。

## 15. glass-folder-cards · 玻璃文件夹

- **源码**：`glass-folder-cards.tsx`（含类型与导出工具函数）；**演示**：`folders.html`
- **适用**：文件/项目集合、相册、课程包、资料库；打开文件夹时文件扇形展开。
- **关键 API**：`label`、`meta`、`tone`（`light`/`dark`）、`art`（`aurora`/`ember`/`dusk`/`glacier`/`verdant`/自定义 recipe/`none`）、`seed`、`image`、`files`（`{ name, ... }`）、`action`（`add`/`more`/`none`）、`onAdd`、`onFilesChange`、`menu`、`labelPlacement`、`open`、`defaultOpen`、`onOpenChange`、`onFileSelect`、`width`、`appear`、`appearDelay`。
- **移植要点**：1326 行 TSX，核心是 canvas 生成的抽象封底画 + 多层 DOM；类型定义（`ArtPreset`、`ArtRecipe`、`GlassFolderProps`）可直接翻成 Vue 的 TS 类型。`files` 是"读一次后组件自持"的语义，Vue 用 `defineModel` 或 `onFilesChange` 同步。
- **注意**：生成艺术按 recipe 缓存，别每帧重画；`width` 决定整体尺寸（高度 = 0.96×width）；文件夹内的文件是真实可聚焦按钮，别用纯装饰替代。

## 16. liquid-glass-logo-reveal · 液态玻璃 Logo

- **源码**：`liquid-glass-logo-reveal.tsx`；**演示**：`reveal.html`
- **适用**：品牌开场、App 图标揭示、落地页首屏标志动画。
- **关键 API**：`logo`（SVG 字符串或图片 URL）、`look`（`light`/`dark`）、`background`、`logoColor`、`plateColor`、`iconPlate`、`keepPlate`、`originalColors`、`tileSize`、`logoScale`、`finalScale`、`logoOffset`、`loop`、`hold`、`speed`、`time`（定格秒数，可做滚动驱动）、`tuning`、`label`。
- **移植要点**：WebGL2 shader + SDF 全在文件内；Vue 只负责 canvas 生命周期与 props 透传。`cn` 换成项目自己的 class 合并工具或直接模板字符串。`GlassIconReveal` 是接受自定义 logo 的导出，`GlassReveal21st` 是 21st.dev 默认标记。
- **注意**：Logo 纹理必须同源/CORS；`background` 要与页面底色一致，否则玻璃边缘会露馅；WebGL2 不可用时用 `fallback` 静态图；`time` 适合滚动进度绑定。

## 17. liquid-glass-navbar · 液态玻璃导航

- **源码**：`liquid-glass-navbar.tsx`；**演示**：`navbar.html`
- **Vue 实装**：`../../packages/vue/src/components/LiquidNavbar.vue`（已测试；引擎在 `../../packages/vue/src/composables/useLiquidNavbar.ts`）
- **适用**：深色官网/产品页底部或顶部导航，点击有水体波纹与音效。
- **关键 API**：`items`（`{ label, href, icon, fx }`，`fx` = `glow`/`spin`/`plane`/`drop`/`wave`/`pop`/`none`）、`defaultActive`、`active`、`onChange`、`tone`（`light`/`dark`）、`compact`、`sound`。
- **移植要点**：单个 TSX 内嵌 WebGL（1）着色器 + CSS 水滴降级 + Web Audio 合成音，零依赖；引擎原样抽进 composable，逐帧状态用普通对象。当前项走 `v-model:active`，不保留 `onChange`；`icon` 从 React 节点换成 Vue 组件（随包导出 `NimbusIcons`），`href` 有值渲染成链接、否则是按钮。水体是 GLSL ES 1.00（`gl_FragColor`），走 `getContext('webgl')`，和库里其它组件的 WebGL2 不是一回事。
- **注意**：音效需要用户手势后才能播放；`compact` 是三态（不传时 520px 以下自动收成纯图标）；无 WebGL 或着色器编译失败时自动退回 CSS 水滴，别额外做第二套；折射（`backdrop-filter: url(#…)`）只有 Chromium 支持；移动端底部安全区（`env(safe-area-inset-bottom)`）要留。Vue 实装的上下文丢失后会随浏览器恢复并重建着色器，`prefers-reduced-motion` 下帧循环在到位后停下。

## 18. scroll-locked-video-hero · 滚动锁定视频 Hero

- **源码**：`scroll-locked-video-hero.tsx`；**演示**：`index-video-hero.html`
- **Vue 实装**：`../../packages/vue/src/components/ScrollLockedVideoHero.vue`（已测试；会锁定页面滚动，文档站的 live 预览放在 iframe 里）
- **适用**：品牌首屏、产品发布页、沉浸式滚动叙事。
- **关键 API**：`videoSrc`、`title`、`scrollHint`、`tagline`、`signature`（`{ name, url }` 或 `false`）、`scrubDistance`（滚满整段视频的像素距离，默认 3200）、`className`、`style`。
- **移植要点**：挂载时把 `body` 设成 `position: fixed` 锁住页面，`window` 上的 `wheel` / `touchmove`（非 passive，另在元素上用捕获阶段再绑一次）只用来累计进度；rAF 里按每帧 18% 的缓动把进度 seek 到 `video.currentTime`，同时更新标题 / 提示 / 进度线；卸载时移除监听并恢复 `body`。视频 `muted`、`playsInline`、`preload="auto"` 保留。Vue 实装把 `scrubDistance` 做成惰性读取，改它不会重置状态。
- **注意**：**挂载期间页面无法滚动，而且不会自行解锁**，不要内嵌进还有其它内容的页面。移动端 iOS 需要 `playsInline` 且可能不允许精确 seek，准备 poster/降级；视频体积大，建议 H.264 + CDN 分段；`scrubDistance` 要按视频时长调；`prefers-reduced-motion` 下不做动画，直接停在 92% 处的一帧。

## 19. signature · 手写签名

- **源码**：`signature.tsx`；**演示**：`signature.html`
- **Vue 实装**：`../../packages/vue/src/components/Signature.vue`（已测试；引擎在 `../../packages/vue/src/composables/useSignature.ts`，默认笔迹在 `signatureStrokes.ts`）
- **适用**：电子签名、合同确认、证书、品牌手写标语。
- **关键 API**：`mode`（`play`/`sign`）、`strokes`、`text`、`pen`（`fountain`/`ballpoint`/`marker`）、`thickness`、`speed`、`autoplay`、`loop`、`pause`、`frame`、`line`、`name`、`role`、`placeholder`、`aspect`、`intro`、`theme`、`inkColor`、`surfaceColor`、`onChange`、`onComplete`；暴露 `play` / `clear` / `undo` / `getStrokes` / `toSVG` / `toDataURL`。
- **移植要点**：SVG path + 指针绘制；Vue 用 `defineExpose` 暴露同样的方法，`ref` 调用。`sign` 模式要处理高 DPI 与坐标归一化。
- **注意**：签名是敏感数据，别默认上传；`toDataURL` 产物给业务方保存；触屏 `touch-action: none`；提供清除/撤销。

## 20. terminal-replay · 终端回放

- **源码**：`terminal-replay.tsx`；**演示**：`terminal-replay.html`
- **Vue 实装**：`../../packages/vue/src/components/TerminalReplay.vue`（已测试）
- **适用**：安装教程、CLI 产品演示、开发者文档、CI 日志展示。
- **关键 API**：`script`（`command`/`output`/`spinner`/`progress`/`pause`/`clear` 步骤）、`title`、`prompt`、`directory`、`chrome`、`frame`、`dots`、`theme`、`accentColor`、`windowColor`、`textColor`、`fontFamily`、`fontSize`、`lineHeight`、`height`、`radius`、`typingSpeed`、`variance`、`lineDelay`、`startDelay`、`hold`、`loop`、`autoplay`、`cursor`、`copyable`、`interactive`、`onComplete`。
- **移植要点**：纯定时器 + 状态机；Vue 用 `onMounted` 启动、`onBeforeUnmount` 清所有 timer 与 IntersectionObserver。挂载即开始播放，`autoplay=false` 只是关闭离屏暂停（与 prop 的名字不符，上游如此）；手动重播通过 ref 调 `play()`。步骤数据可直接复用 `PROJECT_SETUP_SCRIPT` 的结构。
- **注意**：`loop` 与 `onComplete` 不要同时依赖；`copyable` 要处理 `navigator.clipboard` 失败；等宽字体与行高要锁死，避免回放时抖动。行内标签的闭合写作 `[/]`；上游 React 源码的正则要求 `[/success]`，所以标签在 React 版里不会被解析、是原样打印的。

## 21. peak-chart · 峰值辉光卡片

- **源码**：`peak-chart.tsx`；**演示**：`peak-chart.html`
- **Vue 实装**：`../../packages/vue/src/components/PeakChart.vue`（已测试；引擎在 `../../packages/vue/src/composables/usePeakChart.ts`）
- **适用**：转化率 / 活跃用户等指标卡、深色数据看板、营销页数据亮点；需要"曲线描绘 + 峰值脉冲 + 数字滚动"的揭示动效。
- **关键 API**：`data`、`labels`、`value`、`valueSuffix`、`decimals`、`title`、`caption`、`updatedText`、`trend`（`up`/`down`/`none`）、`periods`、`period`（受控 → Vue 用 `v-model:period`）、`defaultPeriod`、`onPeriodChange`、`accent`、`width`、`loop`、`backdrop`、`formatValue`、`font`。
- **移植要点**：纯 canvas 2d + rAF，零第三方依赖。辉光场是逐像素程序化绘制（`buildField`：蓝色底 + 高斯阴影 + 三层内 rim + 颗粒），静态层只建一次缓存，不要每帧重画；曲线是 Steffen 单调三次插值，保证最高数据点就是曲线顶点；时间轴常量（`T_DRAW` / `T_NUM` / `T_REST` 等）与缓动不要改。Vue 实装把引擎抽进 `usePeakChart.ts`，逐帧状态用普通对象直写 DOM；`period` 用 `defineModel`；`accent` 偏离参考蓝 `#4f8ef7` 时对 canvas 做 `hue-rotate` + `saturate`。
- **注意**：`width` 决定全部尺寸（高度 = width × 696/540），运行中改 `width` 会重建画布并重播揭示（上游语义）；圆点静息在 `peakX + 8`（`DOT_DX`），hover 读数取圆点处的值；hover 期间静息窗口暂停时钟；`loop` > 0 按秒循环（最小 6s）；`prefers-reduced-motion` 直接停终态；无 2d 上下文时静态显示终态数字（Vue 版对上游 `grainTile()` 抛错加了守卫）。

## 22. glassy-dashboard · 玻璃质感数据看板

- **源码**：`glassy-dashboard.tsx`（用法示例 `glassy-dashboard-demo.tsx`）；**演示**：`glassy-dashboard.html`
- **Vue 实装**：`../../packages/vue/src/components/GlassyDashboard.vue`（已测试；数据与格式化在 `useGlassyDashboard.ts`，GSAP 时间线在 `useGlassyDashboardMotion.ts`）
- **适用**：SaaS 运营控制台、数据看板演示、玻璃拟态设计系统示例；需要"四视图切换 + 图表揭示 + 数字滚动 + 明暗主题 + 本地 CSV 导出"的完整工作区。
- **关键 API**：`backgroundImage`、`backgroundCredit`、`workspaceName`、`panelFrost`（0–36px，主玻璃模糊半径）、`initialTheme`（`light`/`dark`）。内部状态：当前视图、周期（7/30/90 天）、明暗主题、弹窗与工单状态；视图切换走 hash 路由，back/forward 可恢复。
- **移植要点**：`useGSAP` + gsap 时间线驱动入场：`[data-gd-enter]` 交错上浮、柱条 `scaleY`、曲线 `clipPath` 揭示、环形 `stroke-dasharray`、进度条 `scaleX`、数字计数；`prefers-reduced-motion` 下直接落到终态。CSS 是组件内的 `dashboardStyles` 模板字符串，整套 `.gd-*` 命名空间随组件搬，Tailwind 不是依赖。图标用 `lucide-react`；演示版改成本地 vendored 的 `lucide.min.js` + `gsap.min.js`，并把 CSS / 数据从 React 源码逐字提取，观感常量不改。
- **注意**：背景图为 Unsplash 远程图片（离线时只有底色，需自备素材时传 `backgroundImage`）；所有数据都是组件内样例，数据时区/口径不要当真实业务值；导出 CSV 在浏览器本地生成，不上传；`panelFrost` 超范围会被夹到 0–36px；`prefers-reduced-transparency` / `forced-colors` 下玻璃会退化为实色。Vue 版把 GSAP 时间线收进 `gsap.context`，切页前 `revert`、卸载时清理；逐帧数字走普通对象直写 DOM，不进响应式；浏览器 API 只在 `onMounted` 后访问。

## 23. SplashCursor · 流体墨迹光标

- **源码**：`SplashCursor.tsx`（TypeScript + Tailwind 变体，含所有 WebGL shader）；**演示**：`splash-cursor.html`
- **Vue 实装**：`../../packages/vue/src/components/SplashCursor.vue`（已测试；WebGL 引擎在 `../../packages/vue/src/composables/useSplashCursor.ts`）
- **适用**：深色落地页、作品集、发布会页面的全局光标氛围；跟随鼠标留下流体墨迹拖尾，点击时爆散出飞溅。
- **关键 API**：`colors`（默认 `['#4f8cff', '#2dd4bf', '#ffd166']`）、`rainbow`（默认 `true`，按全色环循环）、`colorSpeed`（默认 1，0 = 单笔一色）、`intensity`（默认 1，墨量）、`size`（默认 1，笔触 / 飞溅宽度）、`force`（默认 1，推力）、`swirl`（默认 3，涡流强度）、`trail`（默认 1，墨迹留存时间）、`momentum`（默认 1，停手后的惯性）、`shading`（默认 1，涟漪深度阴影）、`glow`（默认 0，亮部柔光）、`quality`（`low`/`medium`/`high`，默认 `high`）、`clickSplash`（默认 `true`）、`intro`（默认 `true`，挂载时划过屏幕一笔）、`contained`（默认 `false`，只填充父元素并只在其中响应）、`theme`（`dark`/`light`，默认 `dark`）、`zIndex`（默认 50）、`className`、`style`。
- **移植要点**：整段 WebGL2 流体模拟原样保留 — FBO 双缓冲、advection / divergence / pressure / curl shaders、bloom 链、上下文丢失 / 恢复处理、pointer + touch 跟踪。`quality` 决定 sim/dye 分辨率与迭代次数（16–20 次），弱机降到 `low`。Vue 把引擎抽进 `useSplashCursor.ts`：`onMounted` 建 context，`onBeforeUnmount` 删 program / buffer / texture / FBO 并 `cancelAnimationFrame`；逐帧状态放普通对象，不进响应式；`prefers-reduced-motion` 下直接不启动并渲染静态兜底。容器固定定位、`pointer-events: none`，只在 `contained` 时变 `absolute` 并限制在父元素内。
- **注意**：**WebGL2 必需**，不支持时组件显示降级提示（不会崩）；同一页面最多一个实例；移动端 / 触屏建议关掉或降 `quality`；`theme: light` 是"吸收型"墨迹，要配浅色背景才对味；演示与 React 原件都是纯 WebGL，**零第三方依赖**，离线也能跑。日志里 GPU 软件渲染回退警告（SwiftShader）在 headless 环境属正常，以真机为准。

## 24. Shredder · 碎纸机

- **源码**：`Shredder.tsx`（TypeScript + Tailwind 变体）；**演示**：`shredder.html`
- **Vue 实装**：`../../packages/vue/src/components/Shredder.vue`（已测试；引擎在 `../../packages/vue/src/composables/useShredder.ts`）
- **适用**：文件管理 / 收件箱演示、销毁确认的可视化、带拖拽重排的交互玩具；把任意行拖到滚轮口，夹住后切成纸带卷曲飘落。
- **关键 API**：`items`（每行需唯一 `id`）、`renderItem`（React）/ 插槽（Vue，渲染被切的快照）、`onShred`（行通过滚轮时触发）、`onReorder`（行被放到别处时回传新顺序）、`width`（340）、`height`（460）、`inset`（14）、`gap`（10）、`slitHeight`（4）、`fallHeight`（140）、`feedSpeed`（180px/s）、`bite`（18px）、`autoFeed`（true）、`stripWidth`（10px）、`curl`（1）、`autoAnimate`（false）、`loop`（false）、`loopAfterDelete`（false）、`dragTilt`（6°）、`lift`（1.02）、`slitColor`（`#3f3f46`）、`color`（`#f5f5f5`）、`disabled`、`className`。
- **移植要点**：行内容先用 `XMLSerializer` + `foreignObject` 快照成 canvas 纹理，再按 `stripWidth` 等分列，每列用 2D canvas 逐帧绘制卷曲 / 波动 / 下落 / 淡出；拖拽用 pointer 事件 + 弹簧缓动，命中滚轮口后进入 feed 状态。`autoAnimate` 自下而上自动播放再带回；`loop` / `loopAfterDelete` 需要保留列表项。Vue 版把 React hook 状态改成普通对象（逐帧状态不进响应式），`onMounted` 建引擎、`onBeforeUnmount` 移除监听 / observer 并 `cancelAnimationFrame`；插槽替代 `renderItem`，通过 DOM 快照读取。
- **注意**：**零第三方依赖**，离线可跑；`onShred` 触发后需自行从列表移除该项，除非开启 `loop` / `loopAfterDelete` / `autoAnimate`，否则列表会被"切空"；内联图片 / SVG 能切，**跨域图片需要 CORS** 否则快照被污染；`prefers-reduced-motion` 下落更短；演示机台父容器需给显式宽度，否则组件 `min(var(--sh-w),100%)` 在 auto 宽度父级里会塌陷成窄条（React 原件同样语义）。

## 25. SpotlightCard · 光斑卡片

- **源码**：`SpotlightCard.jsx` + `SpotlightCard.css`（JavaScript + CSS 变体）；**演示**：`spotlight-card.html`
- **Vue 实装**：`../../packages/vue/src/components/SpotlightCard.vue`（已测试；引擎在 `../../packages/vue/src/composables/useSpotlightCard.ts`）
- **适用**：团队 / 人物卡片、定价卡、功能卡等任何希望"指针扫过时被照亮"的卡片；相邻卡片通过 `proximity` 共享一团光。
- **关键 API**：`theme`（`dark`/`light`，默认 `dark`）、`spotlightColor`（任意 CSS 颜色，默认深色卡用白、浅色卡用近黑）、`intensity`（0–1，默认 0.15）、`spotlightSize`（px，默认 240）、`softness`（0–1，默认 0.7）、`shape`（`circle`/`beam`，默认 `circle`）、`borderGlow`（0–1，默认 0.6）、`proximity`（卡外多少 px 开始照到，默认 80）、`smoothing`（光斑落后指针的程度，默认 0.3）、`ambient`（无指针时缓慢漂移，默认 false）、`flare`（按住膨胀变亮，默认 true）、`grain`（0–1 胶片颗粒，默认 0）、`className`；其余 div 属性透传。可用 `--spotlight-card-surface` / `--spotlight-card-border` 覆盖表面与边框色。
- **移植要点**：纯 DOM，无 canvas：两枚绝对定位 span 承载 `radial-gradient` 光斑与边缘光（颜色经 `color-mix` 生成 15 档渐隐），一枚 span 用 `mask-composite` 画 1px 边框，另一枚叠加 SVG 噪点颗粒。指针用窗口级 `pointermove` + `getBoundingClientRect` 换算到卡片局部坐标；`IntersectionObserver` 控制环境漂移是否运行。Vue 把引擎收进 `useSpotlightCard.ts`：`onMounted` 绑定监听 / observer，`onBeforeUnmount` 全部解绑并 `cancelAnimationFrame`；逐帧状态放普通对象，不进响应式。
- **注意**：**零第三方依赖**，离线可跑；依赖 `color-mix` 与 `mask-composite`（现代浏览器均支持）；`proximity > 0` 时卡片在指针靠近但未进入时也会亮，相邻卡片会一起被照亮；`prefers-reduced-motion` 下关闭平滑 / environ 漂移、按压不 flare，光斑直接跟随；`grain` 用 `mix-blend-overlay`，在纯黑 / 纯白表面上颗粒会偏弱，需要明显颗粒时把 `grain` 调到 0.2 以上。

## 26. AIPromptBox · AI 输入框

- **源码**：`ai-prompt-box.tsx`（TypeScript + Tailwind 变体）；**演示**：`ai-prompt-box.html`
- **Vue 实装**：`../../packages/vue/src/components/AIPromptBox.vue`（已测试；逻辑拆分在 `../../packages/vue/src/composables/useAIPromptBox.ts`）
- **适用**：AI 对话 / 客服输入框、需要联网 / 深度思考 / 画板模式切换与图片附件的输入场景。
- **关键 API**：`value` / `onValueChange`（Vue 用 `v-model`）、`isLoading`、`placeholder`、`onSend`（Vue 用 `send` 事件）、`onStop`、`className`。Vue 额外提供 `mode`（`v-model:mode`，`search` / `think` / `canvas` / `null`）、`showUpload` / `showVoice` / `showToggles`、`accept`、`maxFileSize`（10MB）、`labels`、`files-change` / `file-error` / `recording-start` / `recording-stop` / `mode-change` 事件，以及 `focus` / `submit` / `clear` ref 方法。
- **移植要点**：React 的三个布尔 `showSearch` / `showThink` / `showCanvas` 合并成互斥 `mode`；`onSend` 换成 `send` 事件，`value` / `onValueChange` 换成 `v-model`。无 UI 逻辑拆成四个组合式函数：录音计时（`setInterval` + 随机可视化柱，开始录音时生成一次）、预览弹层（Escape / 锁滚动 / 焦点归还）、附件（accept + 体积校验 + FileReader data URL + 只保留一张）、拖拽（只认带文件的拖拽，depth 计数防抖）。浏览器 API 只在挂载后或事件处理器里访问，SSR 安全。
- **注意**：**零 WebGL 依赖**，离线可跑；图片只保留一张（新图替换旧图），跨域图片不上传、仅本地预览；录音用计时模拟，不接真实 `MediaRecorder`，停录按上游语义自动发一条语音占位消息；`prefers-reduced-motion` 下弹层过渡时长为 0；Enter 发送、Shift+Enter / 输入法组字不发送。

## 27. Stepper · 分步引导

- **源码**：`Stepper.tsx`（TypeScript + Tailwind 变体）；**演示**：`stepper.html`
- **Vue 实装**：`../../packages/vue/src/components/Stepper.vue`（已测试；状态机在 `../../packages/vue/src/composables/useStepper.ts`）
- **适用**：新手引导、结算流程、多步表单、配置向导；需要"指示器跟步 + 内容滑动切换"的成套交互。
- **关键 API**：`steps`（Vue：步骤数组 `{ title?, description?, icon?, content? }`）、`step`（受控 → Vue 用 `v-model:step`）、`initialStep`、`onStepChange`（Vue：`step-change`）、`onFinalStepCompleted`（Vue：`final-step-completed`）、`indicator`（`numbers` / `dots` / `bars`）、`orientation`（`horizontal` / `vertical`）、`transition`（`slide` / `fade` / `none`）、`linear`、`disableStepIndicators`、`renderStepIndicator`（Vue：`#indicator` 插槽）、`showFooter`、`backButtonText`（Vue 默认 `上一步`）、`nextButtonText`（`下一步`）、`completeButtonText`（`完成`）、`completedContent`、`theme`、`accentColor`、`frame`、`radius`、`width`。
- **移植要点**：React 原件用 `children` + `<Step>` 子组件组织步骤，Vue 改用 `steps` 数组 + `#step` 作用域插槽（`{ index, step, current, status }`）；`Step` 的 `icon` 从 React 节点换成 Vue 组件。指示器下方的"滑块"靠 `translate3d` 跟随当前步，位置测量只看**轨道**的尺寸——盯根节点会被内容高度变化打断动画。主题是同一组 `--stepper-*` 变量，`accentColor` 会连同 `--stepper-solid-ink`（按亮度自动选黑或白）一起覆盖。
- **注意**：纵向布局在面板宽度 < 520px 时自动折叠成紧凑的横向排布（`width` 默认 440，所以默认宽度下看不到竖排 rail）；Vue 实装的三个按钮默认文案已中文化，React 原件仍是上游英文默认值（演示与文档站用中文）；**当前步的指示器是禁用的**（React 原件如此），`linear` 打开时只能点回走过的步骤。`prefers-reduced-motion` 下切换退化为淡入。React 源码依赖 Tailwind 与 `@hugeicons/react`，Vue 实装自带普通 CSS，只需 `@hugeicons/vue`。

## 28. ClickSpark · 点击火花

- **源码**：`ClickSpark.jsx`（JavaScript 变体，样式写在 JSX 的 style 对象里）；**演示**：`click-spark.html`
- **Vue 实装**：`../../packages/vue/src/components/ClickSpark.vue`（已测试；引擎在 `../../packages/vue/src/composables/useClickSpark.ts`）
- **适用**：按钮 / 卡片的点击反馈、提交成功庆祝、抽奖与彩蛋交互；需要"点一下就炸开"的即时反馈。
- **关键 API**：`sparkColor`（单色或颜色数组，按顺序轮换）、`sparkSize`、`sparkRadius`、`sparkCount`、`sparkWidth`、`duration`、`easing`（`linear` / `ease-in` / `ease-out` / `ease-in-out` / `spring`）、`extraScale`、`shape`（`line` / `streak` / `dot` / `star`）、`randomness`、`gravity`、`spread`（扇形张角）、`direction`、`glow`、`ring`、`layer`（`front` / `back`）、`disabled`；React 的 `ref.spark(x, y)` 在 Vue 里同样通过 ref 暴露。
- **移植要点**：整段引擎是纯 canvas 2d + 原生 pointer 事件，**零第三方依赖**。每次点击按需在火花层里建一张只覆盖爆点附近的 canvas（按 DPR 放大，最多并发 32 次），画完即从 DOM 移除——不要改成整屏一张大 canvas，否则每次点击都要重绘全屏。Vue 实装没有 `className` prop（`class` / `style` 自动透传），根节点与火花层的样式落在 `ClickSpark.css`。**帧时间要取 `performance.now()` 而不是 rAF 回调的时间戳**：上游用时间戳，在 jsdom 等两者不同源的环境里会算出负的 `elapsed`，火花永远画不出来（仓库里 `PeakChart` / `SpotlightCard` 也是这个约定）。 **测量口径**：画布位置与尺寸按布局像素算（点击点先换算成宿主内的坐标），不要直接用 `getBoundingClientRect()`——页面被 CSS `zoom` 放大时它返回的是放大后的值，画布会整体错位（录预览视频时整页就是 `zoom` 放大的）。
- **注意**：鼠标走 `pointerdown` 触发，触摸与键盘走 `click`（`detail === 0` 视为键盘激活，在目标中心爆开）；同一次交互不会重复触发（700ms 内、位移小于 12px 视为同一次）。`prefers-reduced-motion` 下寿命压到 320ms 且不做位移与淡出。星形依赖 `sin` 的闪烁包络，起始半径接近 0，第一帧几乎不可见——这是上游行为，不是渲染失败。

## 29. GooeyNav · 液态导航

- **源码**：`GooeyNav.jsx` + `GooeyNav.css`（JavaScript + CSS 变体）；**演示**：`gooey-nav.html`
- **Vue 实装**：`../../packages/vue/src/components/GooeyNav.vue`（已测试；着色器与引擎在 `../../packages/vue/src/composables/gooeyNavEngine.ts` / `useGooeyNav.ts`）
- **适用**：官网顶部导航、产品分区切换、标签式主导航；需要"切换时液体飞溅"的品牌感。
- **关键 API**：`items`（`{ label?, href?, icon? }`）、`activeIndex`（Vue 用 `v-model:activeIndex`）、`initialActiveIndex`、`onChange`（Vue：`change` 事件）、`theme`（`dark` / `light`）、`color`、`activeTextColor`、`colors`（液滴配色）、`size`（`sm` / `md` / `lg`）、`frame`、`animationTime`（600ms）、`particleCount`（15）、`spread`（56）、`timeVariance`（300）、`gooeyness`（0.5）、`wobble`（0.5）、`hoverEffect`。
- **移植要点**：纯 WebGL2 + SDF 着色器，**零第三方依赖**（不引 GLSL 库）。着色器里用 smooth-min 把胶囊与液滴的 SDF 融合，React 原件把整段着色器写在组件里，Vue 实装拆到 `gooeyNavEngine.ts`。两处必须与上游一致：`blend()` 里 w 通道的 `mix(b.w, a.w, h)` 参数顺序（写反会让场值停在 1e5 哨兵上、液滴整个不画），以及 `uPills[4]` / `uDrops[32]` 的 uniform 数组上限。**帧时间要取 `performance.now()` 而不是 rAF 回调的时间戳**：上游用时间戳，在 jsdom 等两者不同源的环境里会算出负的 dt，动画不动。
- **注意**：拿不到 WebGL2 时组件退回 CPU 侧的等值线追踪 + `clip-path`（同一份 SDF 公式），液体照样有，只是没有 GPU 的柔光与阴影。`prefers-reduced-motion` 下不做液滴飞行，直接切到新项。指针移到某一项会出现柔和高亮（`hoverEffect`）。
- **测量口径**：画布尺寸与液滴位置一律用 `offset*`（布局像素），不要用 `getBoundingClientRect()`——页面被 CSS `zoom` 放大时后者返回的是放大后的值，画布会被撑大、液滴整体错位（文档站录预览视频时整页就是 `zoom` 放大的，症状就是液滴飘到导航条外面）。

## 30. Dock · 应用 Dock

- **源码**：`Dock.jsx` + `Dock.css`（JavaScript + CSS 变体，1030 + 514 行，库里最大的组件）；**演示**：`dock.html`
- **Vue 实装**：`../../packages/vue/src/components/Dock.vue` + `DockMenu.vue`（已测试；引擎在 `../../packages/vue/src/composables/useDock.ts`）
- **适用**：桌面端应用启动器、工具栏、后台系统的主导航；需要"指针靠近就放大"的拟物交互。
- **关键 API**：`items`（`{ icon?, label?, onClick?, active?, badge?, menu? }`，用 `{ separator: true }` 分组）、`position`（`bottom` / `top` / `left` / `right`）、`theme`、`baseItemSize`（50）、`magnification`（70）、`distance`（200）、`panelHeight`（68）、`gap`（10）、`roundness`（0.5）、`spring`（`mass 0.1 / stiffness 150 / damping 12`）、`bounce`、`autoHide`、`tiles`、`showLabels`、`showIndicators`、`showBadges`、`badgeColor`、`accentColor`。
- **移植要点**：放大是**弹簧积分**出来的：每个图标一个 `size / velocity` 状态，按指针到该图标的距离算目标尺寸，再用 `velocity = (velocity + h·k·(target − size)) / (1 + h·c + h²·k)` 逼近（`h = dt / 240` 的子步）。菜单是独立组件：玻璃层用 `clip-path: path(...)` + SVG 路径画带小尾巴的圆角面板，子菜单递归渲染。**指针坐标要换算成宿主内的布局像素**：页面被 CSS `zoom` 放大时 `getBoundingClientRect()` 返回的是放大后的值，跟布局坐标混用会让放大范围整体偏移。WAAPI 不可用时（jsdom 等）菜单动画直接落终态，不要抛错。
- **注意**：面板放不下时整条 dock 会等比缩小到 0.4 倍（按父容器可用宽度算）。`autoHide` 打开时初始就是收起的，指针靠近对应边缘才展开。菜单支持右键 / 长按 450ms / 菜单键三种打开方式，键盘上下键切换、`ArrowRight` 开子菜单、`Esc` 关闭。图标是 Vue 组件（React 原件是节点）。

## 31. Lanyard · 挂绳证件卡

- **源码**：`Lanyard.jsx` + `Lanyard.css`（JavaScript + CSS 变体，约 750 行，含镭射 shader 与布料模拟）；**演示**：`lanyard.html`
- **Vue 实装**：`../../packages/vue/src/components/Lanyard.vue`（已测试；常量 / shader / 几何 / 布料求解在 `../../packages/vue/src/composables/lanyardPhysics.ts`，引擎在 `useLanyard.ts`）
- **适用**：身份卡 / 员工牌 / 活动票券的首屏展示；需要"卡片挂在绳上自然摆动、可拖拽甩动、点击翻面"的拟物交互。
- **关键 API**：`frontImage`、`backImage`（缺省回退到正面图）、`strapImage`、`imageFit`（`cover` / `contain`）、`cardColor`（`#ffffff`）、`orientation`（`portrait` / `landscape`）、`finish`（`glossy` / `matte` / `holographic` / `metallic`）、`cornerRadius`（0.3）、`size`（0.6）、`anchor`（`left` / `center` / `right`）、`strapLength`（0.5）、`strapColor`（`#111111`）、`strapWidth`（0.65）、`metal`（`graphite` / `silver` / `gold`）、`gravity`（1）、`damping`（0.5）、`elasticity`（0.5）、`breeze`（0.5）、`interactive`、`intro`。Vue 没有 `className` / `style` prop（`class` / `style` 自动透传），也没有回调 prop（交互在组件内部完成）。
- **移植要点**：整段 three.js 场景逐字保留——`ExtrudeGeometry` 卡片（含穿绳孔）、`CatmullRomCurve3` 挂绳带、`PMREMGenerator` 环境贴图、物理材质 + 镭射箔 shader 注入（`onBeforeCompile`）、4 节布料 + 刚体耦合（`solveSegment` / `solvePin`，子步 1/960）。Vue 把常量 / shader / 数值算法拆到 `lanyardPhysics.ts`（`// @ts-nocheck` 保留原算法），生命周期在 `useLanyard.ts`：`onMounted` 探测 WebGL 并建引擎，`getSettings()` 取值器 + 缓存 key 增量 `apply()`，逐帧状态是普通对象不进响应式；`prefers-reduced-motion` 关闭入场与风力；`webglcontextlost` 暂停 rAF、恢复后继续；卸载时释放几何 / 材质 / 纹理 / renderer 与全部监听 / observer。
- **注意**：依赖 `three` 与 WebGL，父容器必须有明确高度。图像必须同源或允许 CORS（`img.crossOrigin = 'anonymous'`），否则纹理被污染；无 WebGL 时渲染静态卡面 / 挂绳兜底（根节点 `data-status="error"`），不会白屏。镭射效果由 ink 亮度驱动，浅色卡面几乎看不到箔光，想要明显镭射请用深色卡面图；同页 GPU 重特效建议不超过 2 个，移动端降低 `size` 与 `strapWidth`。

## 32. CircularGallery · 环形画廊

- **源码**：`CircularGallery.jsx` + `CircularGallery.css`（JavaScript + CSS 变体，约 1100 行，含两段 GLSL 与 WebGL2 渲染循环）；**演示**：`circular-gallery.html`
- **Vue 实装**：`../../packages/vue/src/components/CircularGallery.vue`（已测试；常量 / 着色器 / 字体解析在 `../../packages/vue/src/composables/circularGalleryCore.ts`，引擎在 `useCircularGallery.ts`）
- **适用**：作品集 / 图库 / 产品图墙的首屏展示；需要"卡片沿弧线排开、可拖可点、点开看大图"的观感。
- **关键 API**：`items`（`{ image, text?, description?, alt? }`）、`bend`（3）、`itemSize`（1）、`itemAspect`（0.78）、`gap`（0.26）、`borderRadius`（0.05）、`wave`（1）、`fadeEdges`（0.12）、`shadow`（0.25）、`textColor`（`#ffffff`）、`font`（`bold 30px Figtree`）、`fontUrl`、`showTitles`、`scrollSpeed`（2）、`scrollEase`（0.05）、`snap`、`autoScroll`（0）、`grayscale`、`openOnClick`、`intro`、`dpr`。Vue 没有 `className` / `style` prop（`class` / `style` 自动透传），`onItemClick` / `onActiveChange` 换成 `item-click` / `active-change` 事件。
- **移植要点**：整段 WebGL2 渲染逐字保留——顶点着色器做圆角矩形的透视弯曲与波纹位移，片元着色器用 SDF（`roundBox`）画卡片、投影与焦点环，图像按 cover 裁切；布局（`layout`）、命中测试（`hit`）、拖拽 / 滚轮 / 键盘逻辑与上游一致。Vue 把常量 / 着色器 / 字体解析拆到 `circularGalleryCore.ts`，生命周期在 `useCircularGallery.ts`：`onMounted` 建 WebGL2 上下文与 program，逐帧状态是普通对象不进响应式，`getSettings()` 取值器保证 props 改动即时生效；`prefers-reduced-motion` 跳过入场与波纹；卸载时释放 program / buffer / 纹理 / VAO 并移除全部监听 / observer。
- **注意**：需要 WebGL2（拿不到时根节点 `data-status="error"`，不白屏）。图片必须同源或允许 CORS，否则纹理被污染。演示与文档站共用 `assets/demos/assets/scenes/` 下的风景照（Unsplash 源，经 picsum 下载）。父容器必须有明确高度。标题字体若用 `fontUrl` 指向外部样式表，需要网络；失败时退回 `font` 里写的字族。`Escape` 关大图依赖容器拿到焦点，容器本身不可聚焦，建议外层加键盘可达的替代入口。

## 33. Stack · 卡片堆

- **源码**：`Stack.jsx` + `Stack.css`（JavaScript + CSS 变体，约 610 行，含 7 组弹簧参数与拖拽状态机）；**演示**：`stack.html`
- **Vue 实装**：`../../packages/vue/src/components/Stack.vue`（已测试；常量与纯函数在 `../../packages/vue/src/composables/stackCore.ts`，引擎在 `useStack.ts`）
- **适用**：作品集 / 图片卡片堆 / 竖版封面翻页；需要"拖住最上面那张甩出去、露出下一张"的拟物交互。
- **关键 API**：`cards`（React 节点数组）、`layout`（`fan` / `cascade` / `deck` / `pile`）、`visible`（4）、`spread`（0.5）、`depth`（0.5）、`radius`（16）、`frame`（0）、`frameColor`（`#ffffff`）、`shadow`（true）、`tilt`（30）、`threshold`（90）、`speed`（1）、`sendToBackOnClick`、`autoplay`、`autoplayDelay`（3000）、`pauseOnHover`、`onChange`。Vue 用 `cards: StackCard[]`（`{ image?, alt?, title? }`）+ `#card` 作用域插槽替代 React 节点数组；`onChange` 换成 `change` 事件。
- **移植要点**：弹簧参数与 React 原件逐字对应——`place 260/24`、`settle 320/34`、`tuck 240/28`、`face 240/30`、`lean 240/28`、`press 420/34`、`fling 650/42`，速度按 `speed²` 缩放刚度、按 `speed` 缩放阻尼。拖拽时卡片跟指针位移，并按速度与位移侧倾（`tilt`，绕住手的那点转），松手时按拖拽距离与甩动速度决定翻卡或回弹。`fan` 排布以右下角为原点旋转，所以容器不能裁剪溢出，否则后面的卡片会被切掉。Vue 实装用 motion-v 的 `animate()` + `MotionValue` 驱动，逐帧状态不进响应式。
- **注意**：依赖 `motion`（Vue 侧用 `motion-v`，需一并安装 peer `@vueuse/core`）。`visible` 之外的卡片透明但仍在 DOM 里，图片多时注意内存。`prefers-reduced-motion` 下不做 3D 侧倾、直接落位。父容器要留出溢出空间（扇形 / 散落排布时后面的卡片会超出卡片区）。

## 34. GhostFibers · 幽灵光纤

- **源码**：`GhostFibers.jsx` + `GhostFibers.css`（JavaScript + CSS 变体，约 1090 行，含 6 段 GLSL 与 5 级 bloom 链）；**演示**：`ghost-fibers.html`
- **Vue 实装**：`../../packages/vue/src/components/GhostFibers.vue`（已测试；常量 / 着色器 / 矩阵工具在 `../../packages/vue/src/composables/ghostFibersCore.ts`，引擎在 `useGhostFibers.ts`）
- **适用**：产品页首屏 / 品牌氛围层 / 登录页背景；需要"发光纤维飘带随鼠标流动、点击泛起光脉冲"的观感。
- **关键 API**：`glowColor`（`#8b5cf6`）、`lineColor`、`secondaryColor`、`gradient`（`depth` / `along` / `across`）、`layers`（3）、`waves`（1）、`twist`（1.2）、`threads`（72）、`volume`（0.7）、`spread`（1）、`scale`（1）、`rotation`（18）、`perspective`（0.65）、`density`（1）、`thickness`（1）、`fiberStyle`（`dots` / `dashes` / `lines`）、`tips`（0）、`foldGlow`（1）、`speed`（0.5）、`flow`（0.4）、`rollSpeed`（0.15）、`depthOfField`（0.85）、`focusDepth`（0）、`particles`（0.5）、`sparkle`（0.5）、`glow`（0.8）、`brightness`（1）、`vignette`（0.3）、`grain`（0.06）、`mouseInteraction`（true）、`hoverEffect`（`focus` / `part` / `none`）、`mouseStrength`（1）、`pulseOnClick`（true）、`intro`（true）、`lightMode`（false）、`paused`（false）、`dpr`、`className`。Vue 没有 `className` prop（`class` / `style` 自动透传），其余同名。
- **移植要点**：整段 WebGL2 渲染逐字保留——飘带几何在顶点着色器里算（`centerLocal` / `twistAt` / `ribbonPoint`），每根纤维用 4 顶点条带画成点 / 短划 / 连续线，景深用圆圈弥散（CoC）近似；亮部经 5 级降采样 bloom 链后再与场景合成，`lightMode` 改走墨迹通道。鼠标命中靠对每条飘带采样 97 个点求最近点，命中后按 `hoverEffect` 决定是把焦平面拉过去（`focus`）还是把纤维拨开（`part`）。Vue 把常量 / 着色器 / 矩阵工具拆到 `ghostFibersCore.ts`，生命周期在 `useGhostFibers.ts`：`onMounted` 建 WebGL2 上下文与 program，逐帧状态是普通对象不进响应式，`getSettings()` 取值器保证 props 改动即时生效。
- **注意**：需要 WebGL2（拿不到时根节点 `data-status="error"`，不白屏）。渲染分辨率封顶 2400px，弱机建议把 `dpr` 降到 1。`threads` × `density` 决定实例数（默认 72×260×3 约 5.6 万个点），调高前先看帧率。`prefers-reduced-motion` 下不播入场、也不跟随鼠标。父容器必须有明确高度。

## 36. ReadingMorphCard · 阅读 Morph 卡片

- **源码**：`ReadingMorphCard.tsx`（TypeScript 变体，自包含内联 CSS 与弹簧逻辑）；**演示**：`reading-morph-card.html`
- **Vue 实装**：`../../packages/vue/src/components/ReadingMorphCard.vue`（已测试；弹簧 / 几何 / 裁剪纯函数在 `../../packages/vue/src/composables/useReadingMorphCard.ts`）
- **适用**：阅读类 App 的「继续阅读」卡片 / 书籍展示；需要"一张卡从暗面绘画 morph 成亮面阅读视图"的转场。
- **关键 API**：`title`（`Cinderwake`）、`author`、`synopsis`、`stats`（`ReadingStat[]`，`restOnly` 只在暗面）、`scenes`（`ReadingScene[]`，首张封面）、`resumeLabel`、`open`（Vue 用 `v-model:open` 受控）、`width`（`460px`）、`height`（`544px`）、`fontHref`（Google Fonts 地址，`null` 自带字体）。Vue 没有 `className` prop（`class` / `style` 自动透传）；`onResume` 换成 `resume` 事件；暴露 `go` / `goTo` 控制轮播。
- **移植要点**：弹簧临界阻尼、双 ghost 布局测量、双色墨迹裁剪逐字保留——两套 face 在流内真实布局后被测量，所有 live 层由一个弹簧值驱动到两个盒子之间，帧宽高与标题字号都真实变化（不靠 transform 缩放），文字带亮 / 暗双份墨迹按画框底边裁剪，保证中途不灰、不丢对比度。Vue 把纯函数（弹簧 / 缓动 / 几何 / 裁剪 / 环形偏移）单独导出便于单测，逐帧状态是普通对象不进响应式，`getSettings()` 取值器保证 props 改动即时生效。
- **注意**：场景图默认 Unsplash（需联网），`fontHref` 走外链、可传 `null`；`prefers-reduced-motion` 下两面直接切换不做 morph；只编辑 `ty:4` 之外的限制不适用（本组件不用 Lottie）。

## 37. stone-house-scroll-hero · 海上石屋滚动胶片 Hero

- **源码**：`stone-house-scroll-hero.tsx`（TypeScript，自包含内联 `STILE` 与 Web Audio 五轨混音）；**演示**：`stone-house-scroll-hero.html`
- **Vue 实装**：`../../packages/vue/src/components/StoneHouseScrollHero.vue`（已测试；纯曲线 / 节拍 / 混音在 `../../packages/vue/src/composables/stoneHouseCore.ts`，DOM 引擎在 `useStoneHouseScrollHero.ts`，样式在同名 `.css`）
- **适用**：建筑 / 度假地产 / 品牌故事的品牌首屏与滚动叙事；需要"滚动位置就是播放头 + 空间环境声"的沉浸式长卷。
- **关键 API**：无 props（`class` / `style` 自动透传到根元素），零事件；声音由首屏「Turn the sound on」与右上角开关切换。
- **移植要点**：单调三次变速曲线（慢区留给阅读、陡区留给移动）、24fps 整帧 seek（两段 3× / 4× 补帧）、泳池远边裁切、玻璃竖梃联动、五轨 Web Audio 随镜头混音与弹簧住处舞台逐值移植；逐帧样式只写变化的属性，不进 Vue 响应式；帧循环统一走 `useRafLoop`，减少动态效果走 `usePrefersReducedMotion`。
- **注意**：视频 / 静图 / 音频全部来自 21st.dev CDN（需联网）；声音只在用户点击后创建 `AudioContext` 与 `fetch`；组件占 780svh + 住处舞台，需独占滚动容器（文档站放在 iframe 里）；`prefers-reduced-motion` 下显示停帧静图、四张 plain stills，不渲染声音控件。
