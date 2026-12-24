# Vue 组件（0.1）

已有 37 个特效移植成 Vue 3 组件，详情页的预览台里直接渲染真实组件。其中 32 个（`HoldButton`、`SwipeRow`、`SpecularButton`、`TerminalReplay`、`PeakChart`、`SpotlightCard`、`LiquidNavbar`、`GlassSurface`、`AnimatedList`、`FlipCard`、`GhostCursor`、`GridMotion`、`RubberSegment`、`TiltedCard`、`Signature`、`PaperCrumple`、`ReflectiveCard`、`PillNav`、`MagicBento`、`GlassFolder`、`GlassIconReveal`、`AIPromptBox`、`Stepper`、`ClickSpark`、`GooeyNav`、`Dock`、`Lanyard`、`CircularGallery`、`Stack`、`GhostFibers`、`AnimatedIcon`、`ReadingMorphCard`）带「自定义」面板：改参数，预览实时跟着变，「代码」页签的用法片段只写出你改过的项。另外 5 个需要独占文档，放在 iframe 里加载：

| 组件 | 详情页 | 测试 |
|---|---|---|
| `HoldButton` | [长按确认](/effects/hold-button) | `packages/vue/tests/hold-button.spec.ts` |
| `SwipeRow` | [滑动操作行](/effects/swipe-row) | `packages/vue/tests/swipe-row.spec.ts` |
| `SpecularButton` | [高光按钮](/effects/specular-button) | `packages/vue/tests/specular-button.spec.ts` |
| `TerminalReplay` | [终端回放](/effects/terminal-replay) | `packages/vue/tests/terminal-replay.spec.ts` |
| `ScrollLockedVideoHero` | [滚动锁定视频](/effects/scroll-video-hero) | `packages/vue/tests/scroll-locked-video-hero.spec.ts` |
| `PeakChart` | [峰值辉光卡片](/effects/peak-chart) | `packages/vue/tests/peak-chart.spec.ts` |
| `GlassyDashboard` | [玻璃质感数据看板](/effects/glassy-dashboard) | `packages/vue/tests/glassy-dashboard.spec.ts` |
| `SplashCursor` | [流体墨迹光标](/effects/splash-cursor) | `packages/vue/tests/splash-cursor.spec.ts` |
| `Shredder` | [碎纸机](/effects/shredder) | `packages/vue/tests/shredder.spec.ts` |
| `SpotlightCard` | [光斑卡片](/effects/spotlight-card) | `packages/vue/tests/spotlight-card.spec.ts` |
| `LiquidNavbar` | [液态玻璃导航](/effects/liquid-glass-navbar) | `packages/vue/tests/liquid-navbar.spec.ts` |
| `GlassSurface` | [折射玻璃面板](/effects/glass-surface) | `packages/vue/tests/glass-surface.spec.ts` |
| `AnimatedList` | [动态列表](/effects/animated-list) | `packages/vue/tests/animated-list.spec.ts` |
| `FlipCard` | [3D 翻面卡片](/effects/flip-card) | `packages/vue/tests/flip-card.spec.ts` |
| `GhostCursor` | [流体光标](/effects/ghost-cursor) | `packages/vue/tests/ghost-cursor.spec.ts` |
| `GridMotion` | [动感网格墙](/effects/grid-motion) | `packages/vue/tests/grid-motion.spec.ts` |
| `RubberSegment` | [橡皮筋分段](/effects/rubber-segment) | `packages/vue/tests/rubber-segment.spec.ts` |
| `TiltedCard` | [3D 倾斜卡片](/effects/tilted-card) | `packages/vue/tests/tilted-card.spec.ts` |
| `Signature` | [手写签名](/effects/signature) | `packages/vue/tests/signature.spec.ts` |
| `PaperCrumple` | [纸张揉皱](/effects/paper-crumple) | `packages/vue/tests/paper-crumple.spec.ts` |
| `ReflectiveCard` | [金属反射卡](/effects/reflective-card) | `packages/vue/tests/reflective-card.spec.ts` |
| `PillNav` | [胶囊导航](/effects/pill-nav) | `packages/vue/tests/pill-nav.spec.ts` |
| `MagicBento` | [功能磁贴](/effects/magic-bento) | `packages/vue/tests/magic-bento.spec.ts` |
| `GlassFolder` | [玻璃文件夹](/effects/glass-folder-cards) | `packages/vue/tests/glass-folder.spec.ts` |
| `GlassIconReveal` | [液态玻璃 Logo](/effects/glass-logo-reveal) | `packages/vue/tests/liquid-glass-logo-reveal.spec.ts` |
| `AIPromptBox` | [AI 输入框](/effects/ai-prompt-box) | `packages/vue/tests/ai-prompt-box.spec.ts` |
| `Stepper` | [分步引导](/effects/stepper) | `packages/vue/tests/stepper.spec.ts` |
| `ClickSpark` | [点击火花](/effects/click-spark) | `packages/vue/tests/click-spark.spec.ts` |
| `GooeyNav` | [液态导航](/effects/gooey-nav) | `packages/vue/tests/gooey-nav.spec.ts` |
| `Dock` | [应用 Dock](/effects/dock) | `packages/vue/tests/dock.spec.ts` |
| `Lanyard` | [挂绳证件卡](/effects/lanyard) | `packages/vue/tests/lanyard.spec.ts` |
| `CircularGallery` | [环形画廊](/effects/circular-gallery) | `packages/vue/tests/circular-gallery.spec.ts` |
| `Stack` | [卡片堆](/effects/stack) | `packages/vue/tests/stack.spec.ts` |
| `GhostFibers` | [幽灵光纤](/effects/ghost-fibers) | `packages/vue/tests/ghost-fibers.spec.ts` |
| `ReadingMorphCard` | [阅读 Morph 卡片](/effects/reading-morph-card) | `packages/vue/tests/reading-morph-card.spec.ts` |
| `StoneHouseScrollHero` | [海上石屋滚动胶片 Hero](/effects/stone-house-scroll-hero) | `packages/vue/tests/stone-house-scroll-hero.spec.ts` |
| `AnimatedIcon` | [微动画图标](/effects/animated-icon) | `packages/icons/tests/animated-icon.spec.ts` |

`StoneHouseScrollHero` 靠 780svh 滚动区间逐帧推进镜头、`ScrollLockedVideoHero` 会锁定所在页面的滚动，`GlassyDashboard` 是整屏工作区，`SplashCursor` 会铺满整个视口跟随光标，`Shredder` 需要一个固定宽度的父容器，五者的预览都放在 iframe 里；iframe 里跑的仍是同一个真实组件。

## 安装

组件已发布到 npm，产物是编译好的 ESM + 类型声明，不需要你的项目再编译 `.vue` 源码。要求 Vue ≥ 3.5（用到 `useTemplateRef` / `useId`）。

```bash
pnpm add @motion-effects/vue
```

`vue`（≥3.5）与 `@vueuse/core` 是必需 peer；`motion-v`、图标库、`three`、`gsap`、字体都是**可选 peer，不随包安装**，只装你要用的组件需要的那几个：

| 可选 peer | 需要它的组件 |
|---|---|
| `motion-v` | AIPromptBox、FlipCard、RubberSegment、Stack、SwipeRow |
| `@lucide/vue` | AIPromptBox、GlassyDashboard |
| `@hugeicons/vue` + `@hugeicons/core-free-icons` | AnimatedList、MagicBento、ReflectiveCard、Stepper、SwipeRow |
| `three` | Lanyard、PaperCrumple |
| `gsap` + `@fontsource-variable/manrope` | GlassyDashboard |

```bash
# 例：只用 SwipeRow 与 Lanyard
pnpm add motion-v @hugeicons/vue @hugeicons/core-free-icons three
```

**按组件子路径引入最轻**：零可选依赖的组件（HoldButton、SpotlightCard、AnimatedIcon 等）只装核心包即可。**从主入口引入则需装齐上表全部可选 peer**（主入口 eagerly 导出所有组件），否则构建会因缺失 peer 报错。

样式要引入一次 —— 产物里的 CSS 不会跟着 JS 自动注入：

```ts
import '@motion-effects/vue/style.css'   // 全量样式，约 138 KB
// 或配合子路径按组件引入：import '@motion-effects/vue/components/HoldButton.css'
```

## 导入

```ts
import { AIPromptBox, AnimatedList, CircularGallery, ClickSpark, Dock, GhostFibers, ReadingMorphCard, StoneHouseScrollHero, GooeyNav, Lanyard, Stack, FlipCard, GhostCursor, GlassFolder, GlassIconReveal, GlassReveal21st, GlassSurface, GridMotion, MagicBento, PaperCrumple, PillNav, ReflectiveCard, RubberSegment, Signature, Stepper, TiltedCard, GlassyDashboard, HoldButton, LiquidNavbar, PeakChart, ScrollLockedVideoHero, Shredder, SpecularButton, SpotlightCard, SplashCursor, SwipeRow, TerminalReplay } from '@motion-effects/vue'
import type { SwipeAction } from '@motion-effects/vue'
```

也可以按组件子路径引入（**默认导出**），便于 tree-shaking，样式按组件引入：

```ts
import HoldButton from '@motion-effects/vue/components/HoldButton'
import '@motion-effects/vue/components/HoldButton.css'
import { AnimatedIcon } from '@motion-effects/icons'
```

图标可单独安装：`npm i @motion-effects/icons`；只装了 `@motion-effects/vue` 时用 `@motion-effects/vue/icons`，pnpm 项目想直接写 `@motion-effects/icons` 需要显式安装。全部 300 个图标、安装步骤和可复制的用法见[图标库](/icons/)；记不住名字的话，那一页可以画几笔按形状找。

或用 `unplugin-vue-components` 自动按需引入（解析器默认按组件附带 CSS）：

```ts
import Components from 'unplugin-vue-components/vite'
import { MotionEffectsResolver } from '@motion-effects/vue/resolver'
// plugins: [Components({ resolvers: [MotionEffectsResolver()] })]
```

## 示例

### HoldButton

```vue
<HoldButton
  fill-color="#5182ef"
  fill-text-color="#0b1224"
  :hold-time="1600"
  @hold="onDelete"
  @tap="onTap"
>
  Hold to delete
</HoldButton>
```

### SwipeRow

```vue
<script setup lang="ts">
import { SwipeRow } from '@motion-effects/vue'
import type { SwipeAction } from '@motion-effects/vue'

const actions: SwipeAction[] = [
  { id: 'delete', label: 'Delete' },
  { id: 'archive', label: 'Archive', color: '#2563eb' }
]
</script>

<template>
  <SwipeRow :actions="actions" @commit="onCommit">
    <div>Design review notes</div>
  </SwipeRow>
</template>
```

### SpecularButton

```vue
<SpecularButton auto-animate @click="onClick">
  Get Started
</SpecularButton>
```

### TerminalReplay

```vue
<TerminalReplay @complete="onComplete" />
```

挂载即开始播放。点击或按回车 / 空格：播放中跳过当前步骤，播完后重播。通过 ref 调 `play()` 可以手动重播。

### ScrollLockedVideoHero

```vue
<ScrollLockedVideoHero video-src="/hero.mp4" title="THE CITY OPENS" :scrub-distance="3200" />
```

**挂载期间页面无法滚动，而且不会自行解锁。** 只放在独占一页的首屏，或用 iframe 承载。

### PeakChart

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { PeakChart } from '@motion-effects/vue'
import { PEAK_CHART_SERIES } from '@motion-effects/vue/presets'

const period = ref('Monthly')
</script>

<template>
  <PeakChart
    v-model:period="period"
    :data="PEAK_CHART_SERIES[period].data"
    :labels="PEAK_CHART_SERIES[period].labels"
    accent="#2ec99a"
    :width="360"
  />
</template>
```

canvas 手绘辉光数据卡片，零新增依赖。不传 `data` 时按当前周期用内置演示数据；`data` 变化曲线 morph，`value` 变化数字重新滚动。`width` 决定全部尺寸（高度 = width × 696/540），运行中改 `width` 会重播揭示动画。

### GlassyDashboard

```vue
<script setup lang="ts">
import { GlassyDashboard } from '@motion-effects/vue'
</script>

<template>
  <GlassyDashboard
    workspace-name="ATLAS"
    :panel-frost="12"
    initial-theme="light"
  />
</template>
```

四视图（Command / Trends / Metrics / Operations）、周期切换、明暗主题、图表 hover 读数与本地 CSV 导出。样式随 SFC 引入，不依赖 Tailwind；背景图默认取 Unsplash 远程资源，可传 `backgroundImage` / `backgroundCredit` 替换。

### SplashCursor

```vue
<script setup lang="ts">
import { SplashCursor } from '@motion-effects/vue'
</script>

<template>
  <SplashCursor rainbow :size="1" :force="1" :swirl="3" :trail="1" click-splash />
</template>
```

WebGL2 流体墨迹光标：跟随鼠标留下带涡流的拖尾，点击爆散飞溅。零第三方依赖；`rainbow` 按全色环循环，关掉则用 `colors` 调色板；`quality` 在弱机上降到 `low`；`theme="light"` 是吸收型墨迹，要配浅色背景。无 WebGL2 时显示静态降级提示，不会白屏。

### Shredder

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Shredder } from '@motion-effects/vue'

const files = ref([
  { id: 1, name: 'Harbour at dusk', size: '4.1 MB' },
  { id: 2, name: 'Studio, take two', size: '2.8 MB' }
])
</script>

<template>
  <Shredder
    :items="files"
    :width="340"
    :height="460"
    :feed-speed="180"
    :bite="18"
    @shred="files = files.filter(f => f.id !== $event.id)"
    @reorder="files = $event"
  >
    <template #item="{ item, index }">
      <div class="row">{{ index }} · {{ item.name }} · {{ item.size }}</div>
    </template>
  </Shredder>
</template>
```

把行拖到滚轮口即可切条、卷曲、飘落、淡出；拖到列表其它位置可重排，聚焦后按 Delete / Backspace 也能送入碎纸机。React 原件的 `renderItem` 在 Vue 里用 `#item` 作用域插槽替代（快照取自插槽渲染出的 DOM）。`shred` / `reorder` 只回传数据，增删由父组件完成；`loop` / `loopAfterDelete` / `autoAnimate` 打开时要把行一直留在列表里。零第三方依赖，但父容器必须给出固定宽度（否则组件 `min(var(--sh-w),100%)` 会塌陷）。

### SpotlightCard

```vue
<script setup lang="ts">
import { SpotlightCard } from '@motion-effects/vue'
</script>

<template>
  <SpotlightCard
    theme="dark"
    spotlight-color="#7aa8ff"
    :intensity="0.18"
    :spotlight-size="260"
    shape="circle"
    :grain="0.14"
  >
    <h3>Ethan Harrison</h3>
    <p>Product designer</p>
    <button>Get in touch</button>
  </SpotlightCard>
</template>
```

### LiquidNavbar

```vue
<script setup lang="ts">
import { LiquidNavbar } from '@motion-effects/vue'
import { NimbusIcons } from '@motion-effects/vue/presets'
import type { LiquidNavItem } from '@motion-effects/vue'

const items: LiquidNavItem[] = [
  { label: 'Home', href: '/', icon: NimbusIcons.home, fx: 'glow' },
  { label: 'Docs', href: '/docs', icon: NimbusIcons.globe, fx: 'spin' }
]
</script>

<template>
  <LiquidNavbar :items="items" tone="dark" sound />
</template>
```

亮背景用 `tone="light"`，深色背景用 `tone="dark"`；`sound` 打开时点击有一声合成的"叮"。

### GlassSurface

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { GlassSurface } from '@motion-effects/vue'

const photo = ref<HTMLImageElement | null>(null)
</script>

<template>
  <img ref="photo" src="/sunset.jpg" alt="" />
  <GlassSurface :backdrop="photo" :width="320" :height="190" :displace="0.35">
    <strong>折射玻璃面板</strong>
  </GlassSurface>
</template>
```

默认在 Chromium 走 SVG 色散折射；其它浏览器给了 `backdrop` 才走 WebGL2，两者都拿不到就退回雾面玻璃。`width` / `height` 数字按 px 处理，字符串（如 `"60%"`）原样使用；`shape` 传同源轮廓图可按 alpha 通道描出边缘发光与遮罩。

### AnimatedList

```vue
<script setup lang="ts">
import { AnimatedList } from '@motion-effects/vue'
import type { AnimatedListItem } from '@motion-effects/vue'

const items: AnimatedListItem[] = [
  { title: 'Brand assets', description: '24 files', meta: '2m' },
  { title: 'Launch hero.png', description: '2.4 MB', meta: '18m' }
]
</script>

<template>
  <AnimatedList :items="items" animation="pop" @select="onSelect">
    <template #item="{ item, selected }">
      <b>{{ item.title }}{{ selected ? ' ✓' : '' }}</b>
    </template>
  </AnimatedList>
</template>
```

`renderItem` 换成 `#item` 作用域插槽，`onItemSelect` 换成 `select` 事件。选中项跟着弹簧指示条平滑移动，悬停 / 键盘都能切换；`animation="none"` 关掉入场动画。默认图标可直接换项目图标。

### FlipCard

```vue
<script setup lang="ts">
import { FlipCard } from '@motion-effects/vue'
</script>

<template>
  <FlipCard axis="y" :width="300" :height="400">
    <template #front><strong>Front</strong></template>
    <template #back><strong>Back</strong></template>
  </FlipCard>
</template>
```

`front` / `back` 换成具名插槽，`flipped` 用 `v-model:flipped` 受控（另发 `flip-change`）。支持点击、Enter / 空格与拖拽甩动翻面；`prefers-reduced-motion` 下直接切面、不做旋转。

### GhostCursor

```vue
<script setup lang="ts">
import { GhostCursor } from '@motion-effects/vue'
</script>

<template>
  <GhostCursor color="#B497CF" :size="80" :trail-length="50" click-puff />
</template>
```

零依赖的 WebGL2 流体光标：跟手拖尾、涡流、点击爆散。整屏 fixed + `pointer-events:none`，同页只放一个；WebGL2 不可用时静默降级。弱机调低 `maxDevicePixelRatio` / `targetPixels`，亮色主题配浅色背景。

### GridMotion

```vue
<script setup lang="ts">
import { GridMotion } from '@motion-effects/vue'

const items = ['/a.jpg', { src: '/b.jpg', alt: 'B' }, 'Hello']
</script>

<template>
  <div style="height: 400px">
    <GridMotion :items="items" :rows="4" angle="-12" :spotlight="0.6" />
  </div>
</template>
```

不依赖 Tailwind（随包自带 `.gm-*` CSS）。相邻行反向漂移、指针聚光与视差；`#tile` 插槽可渲染自定义节点。父容器要有明确高度，移动端降低 `rows` / `speed`。

### RubberSegment

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RubberSegment } from '@motion-effects/vue'

const value = ref('Day')
</script>

<template>
  <RubberSegment v-model="value" :items="['Day', 'Week', 'Month']" @change="onChange" />
</template>
```

拖拽滑块越界会橡皮筋回拉，快速甩动按速度投影落点；键盘方向键 / Home / End 可达。`icon` 传 Vue 组件，`v-model` 受控并另发 `change`。

### TiltedCard

```vue
<script setup lang="ts">
import { TiltedCard, TiltedCardLayer } from '@motion-effects/vue'
</script>

<template>
  <TiltedCard image-src="/photo.jpg" caption-text="悬停看看">
    <TiltedCardLayer :depth="28"><h3>维链通</h3></TiltedCardLayer>
    <template #back><div>Back face</div></template>
  </TiltedCard>
</template>
```

指针 / 陀螺仪 / 自动漂浮三种输入自动切换，逐帧状态不进响应式。默认 / `#back` / `#overlay` 插槽分别放正面、背面与浮层；提供 `#back` 才获得按钮语义与翻面交互。

### Signature

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Signature } from '@motion-effects/vue'

const sig = ref<InstanceType<typeof Signature> | null>(null)
</script>

<template>
  <Signature ref="sig" mode="sign" name="Ada" role="Designer" />
  <button @click="sig?.undo()">撤销</button>
  <button @click="console.log(sig?.toSVG())">导出 SVG</button>
</template>
```

`play` 模式逐点写出归一化笔迹（传 `text` 写文字），`sign` 模式按住指针手写。通过 ref 暴露 `play` / `clear` / `undo` / `getStrokes` / `toSVG` / `toDataURL`，并发出 `change` / `complete` 事件。

### PaperCrumple

```vue
<script setup lang="ts">
import { PaperCrumple } from '@motion-effects/vue'
</script>

<template>
  <PaperCrumple src="/poster.jpg" :width="320" :height="400" release-behavior="creased" />
</template>
```

three.js 纸张揉皱：按住揉成团、拖拽移动、松手留折痕。通过 ref 暴露 `reset` / `cancel`，发出 `state-change` / `error`。图片需同源或 CORS；WebGL 不可用时显示静态图降级。

### ReflectiveCard

```vue
<script setup lang="ts">
import { ReflectiveCard } from '@motion-effects/vue'
</script>

<template>
  <ReflectiveCard name="Alexander Doe" video-src="/bg.mp4" :metalness="1" :warp="0.6" />
</template>
```

WebGL2 金属反射证件卡：视频 / 摄像头画面经模糊后成为环境贴图，按指针姿态反射。默认插槽可替换卡面；摄像头需 HTTPS 与授权，失败时发 `webcam-error`。无 WebGL2 时只显示 CSS 卡面。

### PillNav

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { PillNav } from '@motion-effects/vue'

const active = ref('#')
const items = [
  { label: 'Home', href: '#' },
  { label: 'Work', href: '#work' }
]
</script>

<template>
  <PillNav v-model:active-href="active" :items="items" logo="/logo.svg" />
</template>
```

`v-model:activeHref` 受控当前项，另发 `item-click` / `menu-toggle`；`#logo` 插槽可替换 logo。指示条是两组弹簧状态驱动的拉伸动画，窄屏自动折叠成汉堡菜单。

### MagicBento

```vue
<script setup lang="ts">
import { MagicBento } from '@motion-effects/vue'

const items = [
  { title: 'Analytics', description: 'Track behavior', visual: 'analytics' },
  { title: 'Collaboration', description: 'Work together', visual: 'collaboration', colSpan: 2 }
]
</script>

<template>
  <MagicBento :items="items" :columns="4" @item-click="onSelect" />
</template>
```

`renderItem` 换成 `#item` 作用域插槽，`onItemClick` 换成 `item-click`。六种内置可视化（analytics / dashboard / collaboration / automation / integration / security）可直接按名字引用；聚光、粒子、倾斜等动效都能单独关闭。

### GlassFolder

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { GlassFolder } from '@motion-effects/vue'

const open = ref(false)
</script>

<template>
  <GlassFolder v-model:open="open" label="My Files" art="aurora" action="add" />
</template>
```

玻璃文件夹：封面画由 canvas 按配方实时生成，文件堆扇形展开；`open` 用 `v-model:open` 受控，另发 `files-change` / `file-select` 事件。`art="none"` 可关掉封面生成。

### GlassIconReveal / GlassReveal21st

```vue
<script setup lang="ts">
import { GlassReveal21st } from '@motion-effects/vue'
</script>

<template>
  <GlassReveal21st :tile-size="360" :loop="true" :hold="1.2" />
</template>
```

`GlassIconReveal` 接任意 SVG / 图片 logo，`GlassReveal21st` 内置 21st 标记与预设参数。WebGL2 SDF 驱动玻璃抬起、边缘色散与弹簧时间线；`time` 可冻结到指定秒数，`tuning` 可微调光学参数。无 WebGL2 时显示静态遮罩 logo。

指针扫过卡片时打出一团柔光，边缘在靠近时被照亮。`shape="beam"` 把光从顶边打下来；`proximity` 让指针还没进入卡片就开始照亮（相邻卡片共享一团光）；`ambient` 让无指针时缓慢漂移；`flare` 在按住时膨胀变亮；`grain` 叠加胶片颗粒。零第三方依赖，主题用 `theme` 或 `--spotlight-card-surface` / `--spotlight-card-border` 覆盖。

## 契约与限制

完整的 props / slots / emits 见
[packages/vue/README.md](https://github.com/zardlove1991/zard-plugin-marketplace/blob/main/plugins/motion-effects/packages/vue/README.md)。

- `SwipeRow` 支持 `v-model:open`；删除行数据由父级在 `commit` 中完成。运行中修改 `actions` / `actionWidth` / `direction` 会自动重新归位。
- `SpecularButton` 无 WebGL2 时退回 CSS；上下文丢失时暂停渲染，浏览器恢复后自动重建。
- `TerminalReplay`、`ScrollLockedVideoHero`、`PeakChart` 和 `GlassyDashboard` 按 Vue 习惯设计：没有 `className` prop，`class` / `style` 自动透传到根元素；受控状态只走 `v-model`。
- `PeakChart` 的周期用 `v-model:period`；无 canvas 2d 上下文时静态显示终态，不白屏。
- `GlassyDashboard` 依赖 `gsap` / `@lucide/vue`，字体 `Manrope` 为可选 peer（文档站已在主题里引入，库组件本身不 import CSS）；`panelFrost` 夹在 0–36px，视图走 hash 路由，数据全是浏览器内样例，CSV 本地生成不上传。
- `SplashCursor` 无 WebGL2 时显示降级提示；同页最多一个实例；props 变化时整体重启引擎（装饰性组件），浏览器上下文丢失后自动重建。
- `Shredder` 用 `#item` 插槽替代 `renderItem`；行快照对跨域图片敏感（需要 CORS）；`shred` 后需自行从 `items` 移除该项，除非开启循环类 props；props 变化会整体重建引擎。
- `SpotlightCard` 用默认插槽放卡片内容；`class` / `style` 与其它 div 属性自动透传到根元素；`theme` 只切换表面 / 边框 / 阴影与光色，文字颜色仍由内容自己决定。
- `LiquidNavbar` 的当前项走 `v-model:active`；`items` 里 `href` 有值渲染成链接、`icon` 传 Vue 组件；`compact` 不传时 520px 以下自动收成纯图标；没有 WebGL 时退回 CSS 水滴。
- `GlassSurface` 的默认插槽放内容；`className` / `style` 保留为 props，其余 div 属性自动透传到根元素；`backdrop` 接受 DOM 或模板 ref，`renderer` 可强制 `auto` / `webgl` / `svg`。
- `AnimatedList` 用 `#item` 作用域插槽替代 `renderItem`、`select` 事件替代 `onItemSelect`；键盘 ↑ / ↓ / Home / End 切换、Enter 确认；`items` 很大时仍要外层分页。
- `FlipCard` 用 `#front` / `#back` 放两面内容，`flipped` 走 `v-model:flipped`，另发 `flip-change`；拖拽甩动按角速度吸附到 180° 的整数倍，reduced-motion 下直接切面。
- `GhostCursor` 零依赖、整屏 fixed；WebGL2 不可用时静默降级，弱机调低 `maxDevicePixelRatio` / `targetPixels`；上下文恢复重放引擎。
- `GridMotion` 不依赖 Tailwind（自带 `.gm-*` CSS）；节点项用 `#tile` 插槽替代 React 的 VNode item；父容器要有明确高度。
- `RubberSegment` 用 `v-model` 受控、另发 `change`；拖拽橡皮筋回弹、甩动投影落点；键盘 ↑ / ↓ / ← / → / Home / End 可达。
- `TiltedCard` 用默认 / `#back` / `#overlay` 插槽替代 React 节点 props，`v-model:flipped` 受控另发 `flip`；`TiltedCardLayer` 用 `depth` 做视差层。
- `Signature` 通过 ref 暴露 `play` / `clear` / `undo` / `getStrokes` / `toSVG` / `toDataURL`；`play` 模式逐点画示例笔迹，`sign` 模式手写；`theme="auto"` 从父背景推断明暗。
- `PaperCrumple` 通过 ref 暴露 `reset` / `cancel`，发出 `state-change` / `error`；依赖 `three`，图片需同源或 CORS，无 WebGL 时显示静态图。
- `ReflectiveCard` 用默认插槽替换卡面内容，发 `webcam-error`；WebGL2 环境反射，摄像头需 HTTPS 与授权。
- `PillNav` 用 `v-model:activeHref` 受控、另发 `item-click` / `menu-toggle`；`#logo` 插槽替换 logo 节点，窄屏自动折叠成汉堡菜单。
- `MagicBento` 用 `#item` 插槽替代 `renderItem`、`item-click` 替代 `onItemClick`；六种内置可视化在 `MagicBentoVisual.vue` 里按 `visual` 名选择。
- `GlassFolder` 的 `open` 用 `v-model:open` 受控并另发 `open-change` / `files-change` / `file-select`；封面画由 canvas 生成，`art="none"` 可关闭。
- `GlassIconReveal` 支持任意 SVG / 图片 logo；`GlassReveal21st` 是内置 21st 标记的便捷封装。WebGL2 SDF 折射，`time` 可冻结到指定秒数做滚动驱动。

### AIPromptBox

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { AIPromptBox } from '@motion-effects/vue'
import type { AIPromptMode } from '@motion-effects/vue'

const text = ref('')
const mode = ref<AIPromptMode | null>(null)
</script>

<template>
  <AIPromptBox v-model="text" v-model:mode="mode" @send="onSend" />
</template>
```

`mode` 为 `search` / `think` / `canvas` / `null`，互斥；选中后消息自动加 `[Search: …]` 等前缀。上传按钮支持图片选择 / 粘贴 / 拖拽，只保留一张；麦克风录音，停录后自动发一条语音占位消息。`labels` 可整体替换英文文案。

### Stepper

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Stepper } from '@motion-effects/vue'
import type { StepperStep } from '@motion-effects/vue'

const steps: StepperStep[] = [
  { title: '欢迎', description: '几步就能把工作区搭好' },
  { title: '选择方案', description: '挑一个适合团队的方案' },
  { title: '填写资料', description: '告诉我们你是谁' },
  { title: '确认', description: '开工前再检查一遍' }
]
const step = ref(1)
</script>

<template>
  <Stepper v-model:step="step" :steps="steps" indicator="numbers">
    <template #step="{ index }">
      <strong>第 {{ index + 1 }} 步</strong>
    </template>
    <template #completed><strong>全部完成</strong></template>
  </Stepper>
</template>
```

### ClickSpark

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ClickSpark } from '@motion-effects/vue'

const spark = ref<InstanceType<typeof ClickSpark> | null>(null)
</script>

<template>
  <ClickSpark ref="spark" shape="star" spark-color="#5182ef" :glow="0.5" :gravity="0.35">
    <button class="my-button">点一下，看火花</button>
  </ClickSpark>
</template>
```

包住任意内容即可，点击内容所在区域就会炸出火花；通过 ref 调 `spark(x, y)` 可以在组件内任意位置手动触发。零第三方依赖（纯 canvas 2d + 原生 pointer 事件），每次点击按需建一张只覆盖爆点附近的小画布，画完即移除。

### GooeyNav

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { GooeyNav } from '@motion-effects/vue'
import type { GooeyNavItem } from '@motion-effects/vue'

const items: GooeyNavItem[] = [
  { label: '首页', href: '#' },
  { label: '作品', href: '#' },
  { label: '关于', href: '#' }
]
const active = ref(0)
</script>

<template>
  <GooeyNav v-model:active-index="active" :items="items" color="#5182ef" />
</template>
```

切换时胶囊碎成液滴飞向新项，途中互相融合，落地再聚成新的胶囊。纯 WebGL2 + SDF 着色器，零第三方依赖；拿不到 WebGL2 时退回 CPU 等值线 + `clip-path`，液体照样有。`v-model:active-index` 受控，另发 `change` 事件。

### Dock

```vue
<script setup lang="ts">
import { Dock } from '@motion-effects/vue'
import type { DockItem } from '@motion-effects/vue'

const items: DockItem[] = [
  { label: '访达', icon: HomeIcon },
  { label: '邮件', icon: MailIcon, badge: 3 },
  { separator: true },
  { label: '废纸篓', icon: TrashIcon }
]
</script>

<template>
  <Dock :items="items" position="bottom" :magnification="80" />
</template>
```

macOS 风格 Dock：指针靠近时图标按弹簧放大、点击弹跳，右键 / 长按 / 菜单键弹出玻璃质感菜单（带小尾巴、子菜单与键盘导航）。纯 DOM + CSS 变量，零第三方依赖；`icon` 传 Vue 组件。

### Stack

```vue
<script setup lang="ts">
import { Stack } from '@motion-effects/vue'
import type { StackCard } from '@motion-effects/vue'

const cards: StackCard[] = [
  { image: '/photo-1.jpg', title: '海岫' },
  { image: '/photo-2.jpg', title: '鹅卵滩' }
]
</script>

<template>
  <div style="width: 260px; height: 320px">
    <Stack :cards="cards" layout="fan" :spread="0.6" @change="onChange" />
  </div>
</template>
```

卡片堆：拖住最上面那张甩出去就能翻到下一张，支持扇形 / 层叠 / 上叠 / 散落四种排布、3D 侧倾与自动轮播。需要 `motion-v`（及其 peer `@vueuse/core`）。容器要留出溢出空间——扇形与散落排布时后面的卡片会伸出卡片区。

### GhostFibers

```vue
<script setup lang="ts">
import { GhostFibers } from '@motion-effects/vue'
</script>

<template>
  <div style="width: 100%; height: 600px">
    <GhostFibers
      glow-color="#8b5cf6"
      :layers="3"
      :twist="1.2"
      :threads="72"
      fiber-style="dots"
      :depth-of-field="0.85"
      hover-effect="focus"
    />
  </div>
</template>
```

WebGL2 幽灵光纤：发光纤维飘带沿曲线缠绕，鼠标移动时视角跟随并把焦平面拉到光标所在的飘带上，点击飘带会送出一道光脉冲。零第三方依赖；需要 WebGL2（拿不到时根节点标 `data-status="error"`）；渲染分辨率封顶 2400px，弱机建议把 `dpr` 降到 1；父容器需明确高度。

### ReadingMorphCard

```vue
<script setup lang="ts">
import { ReadingMorphCard } from '@motion-effects/vue'
</script>

<template>
  <ReadingMorphCard
    title="Cinderwake"
    author="by Tamsin Ardell"
    width="460px"
    height="544px"
  />
</template>
```

悬停 / 聚焦 / 点击卡片在暗面与亮面之间 morph；亮面用左右箭头或圆点切换场景。可用 `v-model:open` 受控开合，`@resume` 监听按钮点击。

### StoneHouseScrollHero

```vue
<script setup lang="ts">
import { StoneHouseScrollHero } from '@motion-effects/vue'
</script>

<template>
  <StoneHouseScrollHero />
</template>
```

滚动位置就是播放头：单调三次变速曲线把 780svh 的滚动映射到 20 秒镜头，按 24fps 整帧 seek；五轨 Web Audio 环境声随镜头混音（只在用户点击开关后创建并拉取音频），末行从泳池边缘后升起，后接四张静片的住处舞台。无 props，`class` / `style` 自动透传；素材来自 21st.dev CDN（需联网）。组件需要独占滚动容器，`prefers-reduced-motion` 下显示停帧静图与 plain stills。

### CircularGallery

```vue
<script setup lang="ts">
import { CircularGallery } from '@motion-effects/vue'
import type { CircularGalleryItem } from '@motion-effects/vue'

const items: CircularGalleryItem[] = [
  { image: '/photo-1.jpg', text: 'Bridge', description: '晨雾里的桥' },
  { image: '/photo-2.jpg', text: 'Waterfall' }
]
</script>

<template>
  <div style="width: 100%; height: 600px">
    <CircularGallery :items="items" :bend="3" @item-click="onPick" />
  </div>
</template>
```

WebGL2 环形画廊：卡片沿弧线排布，可拖拽 / 滚轮移动，点击展开大图（`Esc` 或点外面关闭）。零第三方依赖；需要 WebGL2，图片要同源或允许 CORS；父容器需明确高度。

### Lanyard

```vue
<script setup lang="ts">
import { Lanyard } from '@motion-effects/vue'
</script>

<template>
  <div style="width: 100%; height: 600px">
    <Lanyard
      front-image="/card-front.png"
      back-image="/card-back.png"
      strap-image="/band.png"
      finish="holographic"
      anchor="center"
      :strap-length="0.5"
    />
  </div>
</template>
```

three.js 挂绳证件卡：布料模拟的挂绳带动卡片摆动，可拖拽 / 拉伸 / 抛掷，轻点翻面；`finish` 支持亮面 / 磨砂 / 镭射 / 金属。父容器需明确高度，图像要同源或允许 CORS；无 WebGL 时渲染静态卡面兜底。

步骤内容用 `#step` 作用域插槽（`{ index, step, current, status }`），步序可用 `v-model:step` 受控；`indicator` 可切 `numbers` / `dots` / `bars`，`orientation="vertical"` 是左侧竖排（面板宽度 < 520px 时自动折叠成紧凑横向排布）。当前步的指示器是禁用的，`linear` 打开时只能点回走过的步骤。 按钮默认文案是中文（`上一步` / `下一步` / `完成`），需要英文时传 `back-button-text` / `next-button-text` / `complete-button-text`。
- 后三十二个与 React 原件有几处有意的行为差异，清单见上面那份 README 的「与 React 原件的差异」。
- 三十七个组件都做了 SSR 安全处理，浏览器 API 只在 `onMounted` 或用户事件中访问；`AnimatedIcon` 的 `matchMedia` 订阅与播放器内核都在 `typeof window` 守卫内。
- `AIPromptBox` 用互斥的 `v-model:mode` 替代 React 的三个布尔开关，发出 `send` / `files-change` / `recording-stop` 等事件；图片只留一张，支持选择 / 粘贴 / 拖拽，文案用 `labels` 覆盖。
- `Stepper` 用 `steps` 数组 + `#step` 作用域插槽替代 React 的 `children` 与 `<Step>` 子组件，步序走 `v-model:step`，发出 `step-change` / `final-step-completed`；指示器下方的滑块用弹簧曲线跟步；三个按钮的默认文案已中文化（React 原件仍是英文默认值）。
- `ClickSpark` 没有 `className` prop（`class` / `style` 自动透传）；通过 ref 暴露 `spark(x, y)`；帧时间取 `performance.now()`，上游用 rAF 时间戳（后者在 jsdom 等环境会算出负的 elapsed）。
- `GooeyNav` 用 `v-model:active-index` 受控、`change` 事件替代 `onChange`；帧时间取 `performance.now()`，上游用 rAF 时间戳（后者在 jsdom 等环境会算出负的 dt）。
- `Dock` 的 `icon` 传 Vue 组件（React 原件是节点），点了某一项发 `select` 事件；指针坐标按布局像素换算，避免页面被 CSS `zoom` 放大时放大范围整体偏移。
- `Lanyard` 没有 `className` prop（`class` / `style` 自动透传），无事件（拖拽 / 翻面在组件内部完成）；常量 / shader / 布料求解搬到 `lanyardPhysics.ts`，引擎在 `useLanyard.ts`；无 WebGL 时静态卡面兜底。
- `CircularGallery` 没有 `className` prop（`class` / `style` 自动透传），`onItemClick` / `onActiveChange` 换成 `item-click` / `active-change` 事件；常量 / 着色器 / 字体解析搬到 `circularGalleryCore.ts`，引擎在 `useCircularGallery.ts`；无 WebGL2 时根节点标 `data-status="error"`，不白屏。
- `GhostFibers` 没有 `className` prop（`class` / `style` 自动透传），无事件；常量 / 着色器 / 矩阵工具搬到 `ghostFibersCore.ts`，引擎在 `useGhostFibers.ts`；无 WebGL2 时根节点标 `data-status="error"`，不白屏；`prefers-reduced-motion` 下不播入场、也不跟随鼠标。
- `ReadingMorphCard` 没有 `className` prop（`class` / `style` 自动透传）；受控开合走 `v-model:open`，点击「继续阅读」发 `resume`；弹簧 / 双布局测量 / 双色墨迹裁剪在 `useReadingMorphCard.ts`，纯函数独立导出；场景图默认 Unsplash（需联网），`fontHref` 传 `null` 自带字体；`prefers-reduced-motion` 下两面直接切换不做 morph。
- `StoneHouseScrollHero` 没有 `className` / `style` props（自动透传）；去掉 `framer-motion` 依赖，滚动进度、弹簧、入视口入场与住处舞台由 `useRafLoop` + IntersectionObserver 驱动，内联样式搬出为独立 CSS；纯函数与混音曲线在 `stoneHouseCore.ts`，引擎在 `useStoneHouseScrollHero.ts`，逐帧状态不进响应式。
- `Stack` 的 `cards` 从 React 节点数组换成 `{ image, alt, title }` 数组 + `#card` 作用域插槽；`onChange` 换成 `change` 事件；常量 / 弹簧参数搬到 `stackCore.ts`，引擎在 `useStack.ts`，用 motion-v 的 `animate()` + `MotionValue` 驱动。
- 当前包已产物化：发布 `dist/` 下的 ESM + 类型声明，支持 `@motion-effects/vue/components/<Name>` 按组件引入与 `@motion-effects/vue/style.css` 统一样式；`three` / `gsap` 为 peer 依赖，用到对应组件时再装。安装与降级原语见包 README。

## 本地测试

```bash
cd plugins/motion-effects
pnpm test
pnpm typecheck
pnpm check
```