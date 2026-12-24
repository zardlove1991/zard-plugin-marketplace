# @motion-effects/vue

`motion-effects` 的 Vue 3 实装包（0.1）。当前包含 37 个已完成移植并有 Vitest 覆盖的组件：

| 组件 | 说明 | 依赖 |
|---|---|---|
| `HoldButton` | 长按确认，进度填充 / 波浪 / 发光 | 无 |
| `SwipeRow` | 移动端滑动操作行，键盘可达 | `motion-v`（及其 peer `@vueuse/core`）、Hugeicons |
| `SpecularButton` | WebGL2 高光描边按钮 | 无 |
| `TerminalReplay` | 终端会话逐字回放，可跳过、可循环 | 无 |
| `ScrollLockedVideoHero` | 滚动锁定视频 Hero，滚动进度驱动视频 | 无 |
| `PeakChart` | canvas 手绘辉光数据卡片：曲线描绘 / 峰值脉冲 / 数字滚动 / 周期切换 | 无 |
| `GlassyDashboard` | 玻璃质感数据看板：四视图 / 图表揭示 / 数字滚动 / 明暗主题 / CSV 导出 | `gsap`、`@lucide/vue`、`@fontsource-variable/manrope` |
| `SplashCursor` | WebGL2 流体墨迹光标：跟手拖尾 / 点击飞溅 / 彩虹渐变 / 明暗主题 | 无 |
| `Shredder` | 可拖拽碎纸机：切条卷曲飘落 / 重排 / 循环 / 键盘 shred | 无 |
| `SpotlightCard` | 光斑卡片：跟随指针的柔光 / 边缘邻近发光 / 光束形态 / 按压 flare | 无 |
| `LiquidNavbar` | 液态玻璃导航：WebGL 水体滑向当前项、点击波纹、图标小动画、合成音效；无 WebGL 时退回 CSS 水滴 | 无 |
| `GlassSurface` | 折射玻璃面板：SVG 色散折射 / WebGL2 双路径，按形状描边发光，无 GPU 时退回雾面玻璃 | 无 |
| `AnimatedList` | 动态列表：逐项入场 / 悬停高亮 / 键盘导航、跟随选中项的弹簧指示条、滚动渐隐 | Hugeicons（仅默认项图标） |
| `FlipCard` | 3D 翻面卡片：拖拽甩动翻面、悬停倾斜与眩光、键盘可达 | `motion-v`（及其 peer `@vueuse/core`） |
| `GhostCursor` | WebGL2 流体光标拖尾：跟手、涡流、点击爆散，整屏氛围层 | 无 |
| `GridMotion` | 动感网格墙：倾斜滚动的图片 / 文字墙、聚光、视差与边缘羽化 | 无（不依赖 Tailwind） |
| `RubberSegment` | 橡皮筋分段控件：拖拽滑块、弹性回弹、甩动切换、键盘可达 | `motion-v`（及其 peer `@vueuse/core`） |
| `TiltedCard` | 3D 倾斜卡片：指针 / 陀螺仪 / 自动漂浮、聚光、视差层、翻面与跟随提示 | 无 |
| `Signature` | 手写签名：播放示例笔迹 / 手写输入 / 撤销清除 / 导出 SVG 与 PNG | 无 |
| `PaperCrumple` | three.js 纸张揉皱：按住揉成团 / 拖拽移动 / 键盘操作 / 折痕残留 | `three` |
| `ReflectiveCard` | 金属反射证件卡：WebGL2 环境反射 / 倾斜眩光 / 可选摄像头反射 | Hugeicons（内置内容） |
| `PillNav` | 胶囊导航：弹簧滑动指示条 / 悬停填充 / 窄屏折叠菜单 | Hugeicons（仅项目图标） |
| `MagicBento` | 功能磁贴 Bento：聚光 / 边框光 / 粒子 / 倾斜磁吸 / 六种内置可视化 | Hugeicons（仅内置可视化） |
| `GlassFolder` | 玻璃文件夹：canvas 生成封面画、扇形文件堆、开合与添加 / 菜单操作 | 无 |
| `GlassIconReveal` / `GlassReveal21st` | 液态玻璃 Logo 揭示：WebGL2 SDF 折射 / 色散 / 弹簧时间线，内置 21st 标记 | 无 |
| `AIPromptBox` | AI 输入框：文本 / 三种模式 / 图片附件预览 / 语音录音 / 发送与停止 | `motion-v`、`@lucide/vue` |
| `Stepper` | 分步引导：数字 / 圆点 / 条形指示器，横向与纵向布局，滑动切换与弹簧高度动画 | Hugeicons（仅内置箭头与对勾） |
| `ClickSpark` | 点击火花：短线 / 拖尾 / 圆点 / 星形，带重力、扇形扩散、辉光与光环 | 无 |
| `GooeyNav` | 液态导航：胶囊碎成液滴飞向新项，途中融合再聚形 | 无 |
| `Dock` | 应用 Dock：指针靠近按弹簧放大、点击弹跳，右键玻璃菜单 | 无 |
| `Lanyard` | three.js 挂绳证件卡：布料摆动、拖拽抛掷、点击翻面，镭射 / 金属卡面 | `three` |
| `CircularGallery` | WebGL2 环形画廊：卡片沿弧线排布，拖拽 / 滚轮移动、点击展开大图 | 无 |
| `Stack` | 卡片堆：拖拽甩出翻卡，四种排布 + 3D 侧倾 + 自动轮播 | `motion-v`（及其 peer `@vueuse/core`） |
| `GhostFibers` | WebGL2 幽灵光纤：发光纤维飘带，鼠标聚焦 / 点击脉冲 + 景深 + 辉光 + 胶片颗粒 | 无 |
| `AnimatedIcon` | 微动画图标：300 个 Lottie 图标，悬停 / 点击 / 循环交互自带，支持受控状态、主题色与减少动态效果 | 无（播放器内核 vendored，图标数据为 MIT 素材） |
| `ReadingMorphCard` | 阅读 Morph 卡片：暗面绘画卡在悬停 / 聚焦 / 点击时 morph 成亮面，画框内嵌场景轮播、标题位移、双色墨迹裁剪，弹簧驱动 | 无 |
| `StoneHouseScrollHero` | 滚动胶片 Hero：滚动位置逐帧 seek 20 秒海上石屋镜头，五轨环境声随镜头混音，末行从泳池边缘升起，后接住处静片舞台 | 无（仅 `@lucide/vue` 图标） |

全部 37 个特效都已移植 + vanilla 演示为真源，按需按 `references/vue-porting.md` 移植。

> `TerminalReplay`、`ScrollLockedVideoHero`、`PeakChart`、`GlassyDashboard` 和 `LiquidNavbar` 按 Vue 习惯设计：没有 `className` prop，`class` / `style` 自动透传到根元素；受控状态只走 `v-model`，不另发 `xxx-change` 事件。前三个组件仍保留 React 式的 `className` 与 `open-change`；`SplashCursor` / `GlassSurface` / `AnimatedList` 保留了 React 原件的 `className` / `style` props；`Shredder` 保留 React 的 `className` prop，但用 `#item` 插槽替代 `renderItem`，事件改走 `shred` / `reorder`；`SpotlightCard` 保留 `className` 与默认插槽，其余 div 属性自动透传；`Stepper` 没有 `className` prop（`class` / `style` 自动透传），步序走 `v-model:step`，步骤内容用 `#step` 作用域插槽。

## 安装与使用

发布产物是编译好的 ESM + 类型声明，不需要消费方编译 `.vue` 源码。需要 Vue ≥ 3.5（用到了 `useTemplateRef` / `useId`）。

```bash
npm install @motion-effects/vue
```

图标可单独安装：`npm i @motion-effects/icons`；只装了 `@motion-effects/vue` 时用 `@motion-effects/vue/icons`，pnpm 项目想直接写 `@motion-effects/icons` 需要显式安装。

`vue`（≥3.5）与 `@vueuse/core` 是必需 peer。其余重型依赖都是**可选 peer，不随包安装**——只装你要用的组件需要的那几个：

| 可选 peer | 需要它的组件 / 入口 |
|---|---|
| `motion-v` | `AIPromptBox`、`FlipCard`、`RubberSegment`、`Stack`、`SwipeRow` |
| `@lucide/vue` | `AIPromptBox`、`GlassyDashboard`、`@motion-effects/vue/icons` 的 `lucide` 命名空间 |
| `@hugeicons/vue` + `@hugeicons/core-free-icons` | `AnimatedList`、`MagicBento`、`ReflectiveCard`、`Stepper`、`SwipeRow`、`icons` 的 `hugeicons` 命名空间 |
| `three` | `Lanyard`、`PaperCrumple` |
| `gsap` | `GlassyDashboard` |
| `@fontsource-variable/manrope` | `GlassyDashboard` 的视觉字体（由消费方自行引入） |

```bash
# 例：只用 SwipeRow（motion-v + Hugeicons）与 Lanyard（three）
npm install motion-v @hugeicons/vue @hugeicons/core-free-icons three
```

**两种引入方式，按需选择：**

- **按组件子路径引入（推荐，最轻）**：只拉该组件自己的依赖。零可选依赖的组件（如 `HoldButton`、`SpotlightCard`、`AnimatedIcon`）只装核心包即可构建。
- **从主入口 `@motion-effects/vue` 引入**：主入口会 eagerly 导出全部组件，因此**需要装齐上表所有可选 peer**，否则构建会因缺失 peer 报错。只想用少数组件时请走子路径。

组件不直接 import 字体 CSS，SSR 下不会因 `.css` 导入报错。样式不随 JS 自动注入，需要引入一次：

```ts
import '@motion-effects/vue/style.css'   // 全量样式，约 138 KB
// 或按组件只引入对应样式（配合子路径引入）：
import '@motion-effects/vue/components/HoldButton.css'
```

按组件子路径引入（**默认导出**，便于 tree-shaking）：

```ts
import HoldButton from '@motion-effects/vue/components/HoldButton'
import '@motion-effects/vue/components/HoldButton.css'
import { AnimatedIcon } from '@motion-effects/vue/icons'
import {
  prefersReducedMotion,
  usePrefersReducedMotion,
  useRafLoop
} from '@motion-effects/vue'
```

也可以用 `unplugin-vue-components` 自动按需引入（解析器默认按组件附带对应 CSS）：

```ts
import Components from 'unplugin-vue-components/vite'
import { MotionEffectsResolver } from '@motion-effects/vue/resolver'

// vite.config.ts → plugins: [Components({ resolvers: [MotionEffectsResolver()] })]
```

`prefersReducedMotion()` 是一次性读取，`usePrefersReducedMotion()` 会随系统偏好变化并自动取消订阅，`useRafLoop()` 统一处理 delta 截断、门控与卸载清理。

```vue
<script setup lang="ts">
import { HoldButton, SwipeRow, SpecularButton, TerminalReplay } from '@motion-effects/vue'
import type { SwipeAction } from '@motion-effects/vue'

const actions: SwipeAction[] = [
  { id: 'delete', label: 'Delete' },
  { id: 'archive', label: 'Archive', color: '#2563eb' }
]
</script>

<template>
  <HoldButton fill-color="#c8ff4d" fill-text-color="#10130a" @hold="onDelete">
    Hold to delete
  </HoldButton>

  <SwipeRow :actions="actions" @commit="onCommit">
    <div>Design review notes</div>
  </SwipeRow>

  <SpecularButton auto-animate @click="onClick">
    Get Started
  </SpecularButton>

  <TerminalReplay @complete="onComplete" />
</template>
```

`ScrollLockedVideoHero` 在挂载期间会锁住页面滚动，不要和其它内容放在同一页：

```vue
<ScrollLockedVideoHero video-src="/hero.mp4" title="THE CITY OPENS" :scrub-distance="3200" />
```

`PeakChart` 不传 `data` 时按当前周期使用内置演示数据（`PEAK_CHART_SERIES` / `MONTH_DATA`，从 `@motion-effects/vue/presets` 导出）；传 `v-model:period` 即受控，在父级换 `data` 即可让曲线 morph：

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

`LiquidNavbar` 的 `items` 里，`icon` 传 Vue 组件、`href` 有值时渲染成链接；当前项用 `v-model:active` 受控：

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { LiquidNavbar } from '@motion-effects/vue'
import { NimbusIcons } from '@motion-effects/vue/presets'
import type { LiquidNavItem } from '@motion-effects/vue'

const active = ref(0)
const items: LiquidNavItem[] = [
  { label: 'Home', href: '/', icon: NimbusIcons.home, fx: 'glow' },
  { label: 'Docs', href: '/docs', icon: NimbusIcons.globe, fx: 'spin' }
]
</script>

<template>
  <LiquidNavbar v-model:active="active" :items="items" tone="dark" sound />
</template>
```

`GlassSurface` 是容器组件：背后的画面决定折射效果，`backdrop` 传图片 / 视频 / canvas 元素（或其模板 ref）才会走 WebGL2 路径。Chromium 上默认走 SVG 滤镜折射：

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { GlassSurface } from '@motion-effects/vue'

const photo = ref<HTMLImageElement | null>(null)
</script>

<template>
  <img ref="photo" src="/sunset.jpg" alt="" />
  <GlassSurface :backdrop="photo" :width="320" :height="190" :displace="0.35" :background-opacity="0.08">
    <strong>折射玻璃面板</strong>
  </GlassSurface>
</template>
```

`Stepper` 的步骤内容用 `#step` 作用域插槽，步序可受控（`v-model:step`）也可由组件自持：

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Stepper } from '@motion-effects/vue'
import type { StepperStep } from '@motion-effects/vue'

const steps: StepperStep[] = [
  { title: '欢迎', description: '几步就能把工作区搭好' },
  { title: '选择方案', description: '挑一个适合团队的方案' },
  { title: '填写资料', description: '告诉我们你是谁' }
]
const step = ref(1)
</script>

<template>
  <Stepper v-model:step="step" :steps="steps" indicator="numbers" orientation="horizontal">
    <template #step="{ index }">
      <strong>第 {{ index + 1 }} 步</strong>
    </template>
    <template #completed><strong>全部完成</strong></template>
  </Stepper>
</template>
```

`ClickSpark` 包住任意内容即可，点击所在区域就炸出火花；通过 ref 调 `spark(x, y)` 可以在组件内任意位置手动触发：

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ClickSpark } from '@motion-effects/vue'

const spark = ref<InstanceType<typeof ClickSpark> | null>(null)
</script>

<template>
  <ClickSpark ref="spark" shape="star" spark-color="#c8ff4d" :glow="0.5" :gravity="0.35">
    <button class="my-button">点一下，看火花</button>
  </ClickSpark>
</template>
```

`GooeyNav` 用 `v-model:active-index` 受控当前项；切换时胶囊碎成液滴飞向新位置，途中互相融合，落地再聚成新的胶囊：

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
  <GooeyNav v-model:active-index="active" :items="items" color="#c8ff4d" />
</template>
```

`Dock` 的图标传 Vue 组件；面板放不下时会整体等比缩小，右键 / 长按 / 菜单键弹出玻璃质感菜单：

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
  <Dock :items="items" position="bottom" :magnification="80" @select="onSelect" />
</template>
```

`Lanyard` 需要父容器给出明确高度；卡面图任意尺寸，`holographic` 会随转动泛出镭射箔光：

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

`CircularGallery` 需要父容器给出明确高度；图片必须同源或允许 CORS，否则纹理被污染：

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

`Stack` 需要父容器留出溢出空间——扇形 / 散落排布时后面的卡片会伸出卡片区：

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

`GhostFibers` 需要父容器给出明确高度，站点 / 包内演示台用 420px：

```vue
<script setup lang="ts">
import { GhostFibers } from '@motion-effects/vue'
</script>

<template>
  <div style="width: 100%; height: 600px">
    <GhostFibers glow-color="#8b5cf6" :layers="3" :twist="1.2" :threads="72" fiber-style="dots" :depth-of-field="0.85" hover-effect="focus" />
  </div>
</template>
```

CSS 随 SFC 自动引入，不需要单独 import CSS 文件。根类名前缀分别为 `.hold-button`、`.sr-root`、`.specular-button`、`.tr-root`、`.slvh`、`.pc-root`、`.nimbus-nav`、`.glass-surface`、`.animated-list`、`.flip-card`、`.ghost-cursor`、`.gm-root`、`.rubber-segment`、`.tilted-card`、`.stepper`、`.click-spark`、`.gooey-nav`、`.dock`、`.lanyard`、`.circular-gallery`、`.stack`、`.ghost-fibers-container`、`.rmc-card`。

## 组件契约

### HoldButton

- props：`doneLabel`、`backgroundColor`、`fillColor`、`textColor`、`fillTextColor`、`size`（`sm` / `md` / `lg`）、`radius`、`fillDirection`（`right` / `up`）、`holdTime`、`releaseTime`、`pressScale`、`wave`、`waveAmplitude`、`glow`、`resetAfter`、`disabled`、`className`
- slots：默认、`icon`、`done-icon`
- emits：`hold`、`tap`

### SwipeRow

- props：`actions`（`SwipeAction[]`）、`actionColor`、`drawerColor`、`rowColor`、`textColor`、`height`、`radius`、`actionWidth`、`direction`（`left` / `right`）、`snapBounce`、`resistance`、`collapseMs`、`commitAt`、`fullSwipe`、`disabled`、`closeOnAction`、`haptic`、`label`、`className`
- `v-model:open` 受控展开状态；挂载时的初始值会同步，运行中修改 `actions` / `actionWidth` / `direction` 会自动重新归位
- slots：默认（行内容）
- emits：`update:open`、`open-change`、`action`、`commit`
- 主操作（第一个 action）和 `dismiss: true` 的操作会走提交路径；删除行数据由父级在 `commit` 中完成

### SpecularButton

- props：`size`（`sm` / `md` / `lg`）、`radius`、`tint`、`tintOpacity`、`blur`、`textColor`、`lineColor`、`baseColor`、`intensity`、`idleIntensity`、`shineSize`、`shineFade`、`thickness`、`glow`、`speed`、`followMouse`、`proximity`、`autoAnimate`、`disabled`、`type`、`className`
- slots：默认（按钮文案）
- emits：`click`
- 无 WebGL2 时自动退回 CSS 按钮；WebGL 上下文丢失时暂停渲染，浏览器恢复上下文后自动重建资源并恢复

### TerminalReplay

- props：`script`（`TerminalStep[]`，默认是 `PROJECT_SETUP_SCRIPT`，从 `@motion-effects/vue/presets` 导出）、`title`、`prompt`、`directory`、`chrome`（`window` / `minimal` / `none`）、`frame`（`solid` / `inset`）、`dots`（`mono` / `color`）、`theme`（`auto` / `light` / `dark`）、`accentColor`、`windowColor`、`textColor`、`fontFamily`、`fontSize`、`lineHeight`、`height`、`radius`、`typingSpeed`、`variance`、`lineDelay`、`startDelay`、`hold`、`loop`、`autoplay`、`cursor`、`copyable`、`interactive`
- emits：`complete`
- 通过 ref 暴露 `play()`，用于从头重播
- 挂载即开始播放；`autoplay` 只决定离开视口时是否暂停。点击或按回车 / 空格：播放中跳过当前步骤，播完后重播
- 文本里的行内标签 `[success]`、`[error]`、`[warning]`、`[info]`、`[accent]`、`[muted]`、`[dim]`、`[bold]` 渲染成带颜色的文本，闭合可以写 `[/]` 或 `[/success]`；内容按纯文本处理，不经过 `innerHTML`

### ScrollLockedVideoHero

- props：`videoSrc`、`title`、`scrollHint`、`tagline`（空字符串不渲染）、`signature`（`{ name, url }`，传 `false` 不显示）、`scrubDistance`
- 滚轮和触摸只用来在正反两个方向上推拉视频。`prefers-reduced-motion` 下不做动画，直接停在接近结尾的一帧
- **挂载期间页面无法滚动，而且不会自行解锁**（上游实现如此）。只放在独占一页的首屏，或用 iframe 承载

### PeakChart

- props：`data`、`labels`、`value`、`valueSuffix`、`decimals`、`title`、`caption`、`updatedText`、`trend`（`up` / `down` / `none`）、`periods`、`defaultPeriod`、`accent`、`width`、`loop`、`backdrop`、`formatValue`、`font`
- `v-model:period` 受控周期；非受控时用 `defaultPeriod` 起步，选择后组件自持。只发 `update:period`，不另发 `period-change`
- 不传 `data` 时按当前周期取 `PEAK_CHART_SERIES` 的内置数据；`data` 变化曲线 morph，`value` 变化数字重新滚动
- `accent` 偏离参考蓝（`#4f8ef7`）时，画布整体做色相 / 饱和度偏移；`width` 决定一切尺寸（高度 = width × 696/540）
- `loop` > 0 时按秒循环揭示；0 表示滚入视口播一次后静息呼吸。hover 期间静息窗口会暂停时钟
- 周期下拉保留 `listbox` / `option` 语义、Escape 关闭并回焦、外部按下关闭
- 无 canvas 2d 上下文时静态显示终态数字与文案，不白屏

### SplashCursor

- props：`colors`、`rainbow`、`colorSpeed`、`intensity`、`size`、`force`、`swirl`、`trail`、`momentum`、`shading`、`glow`、`quality`（`low` / `medium` / `high`）、`clickSplash`、`intro`、`contained`、`theme`（`dark` / `light`）、`zIndex`、`className`、`style`
- 零第三方依赖（纯 WebGL2 + 原生 pointer 事件）；无 WebGL2 时根元素内显示静态降级提示
- 同页最多一个实例；`contained` 时只填充父元素并只在其中响应，挂载时把父元素设为 `relative`，卸载时还原
- props 变化整体重启引擎（装饰性组件，重启代价可接受）；`webglcontextlost` 暂停渲染，浏览器恢复后自动重建 GPU 资源
- 根类名前缀 `.splash-cursor`；`prefers-reduced-motion` 下不播放入场笔触

### Shredder

- props：`items`（每行需唯一 `id`）、`width`、`height`、`inset`、`gap`、`slitHeight`、`fallHeight`、`feedSpeed`、`bite`、`autoFeed`、`stripWidth`、`curl`、`autoAnimate`、`loop`、`loopAfterDelete`、`dragTilt`、`lift`、`slitColor`、`color`、`disabled`、`className`
- 插槽：`#item`（作用域参数 `{ item, index }`），替代 React 的 `renderItem`；行内容先快照成 canvas 纹理，再切成纸带
- emits：`shred`（行通过滚轮时回传该项）、`reorder`（行落到别处后回传新顺序）
- `shred` 后需自行从 `items` 移除该项，除非开启 `loop` / `loopAfterDelete` / `autoAnimate`（这些模式要求把行一直留在列表里）
- 零第三方依赖；内联图片 / SVG 可切，跨域图片需要 CORS；父容器必须给固定宽度（组件宽度是 `min(var(--sh-w),100%)`）
- 根类名前缀 `.sh-root`；props 变化整体重建引擎；`prefers-reduced-motion` 下键盘 shred 立即完成、下落更短

### SpotlightCard

- props：`theme`（`dark` / `light`）、`spotlightColor`、`intensity`、`spotlightSize`、`softness`、`shape`（`circle` / `beam`）、`borderGlow`、`proximity`、`smoothing`、`ambient`、`flare`、`grain`、`className`
- 插槽：默认插槽放卡片内容；其余 div 属性（`class` / `style` / `id` / 事件等）自动透传到根元素
- 零第三方依赖；依赖 `color-mix` 与 `mask-composite`；`proximity` 让相邻卡片共享一团光；`theme` 只切换表面 / 边框 / 阴影与光色，正文颜色仍由内容自己决定
- 根类名前缀 `.spotlight-card`；props 变化时重建光斑设置并唤醒帧循环；`prefers-reduced-motion` 下关闭平滑 / 环境漂移、按压不 flare

### LiquidNavbar

- props：`items`（`LiquidNavItem[]`，默认 5 项：Home / Explore / Flights / Weather / Profile）、`defaultActive`、`tone`（`light` / `dark`）、`compact`、`sound`
- `v-model:active` 受控当前项；非受控时用 `defaultActive` 起步。点击条目或按左右方向键切换时触发（方向键循环，焦点跟到新项），只发 `update:active`
- `LiquidNavItem`：`label`、`href?`（有值渲染成 `<a>`，否则是 `<button type="button">`）、`icon?`（Vue 组件；放进响应式数据要 `markRaw`）、`fx?`（点击时图标的小动画：`plane` / `drop` / `spin` / `glow` / `wave` / `pop` / `none`；不传时有图标用 `pop`，没图标不播）
- `compact` 是三态：不传时 520px 以下自动收成纯图标，`true` / `false` 强制开或关
- `tone` 是水的色调：亮背景用 `light`，深色背景用 `dark`
- `sound` 打开时点击有一声合成的"叮"，不加载音频文件；浏览器要等用户手势之后才出声
- 内置图标 `NimbusIcons`（`home` / `globe` / `plane` / `drop` / `user`）和默认条目 `LIQUID_NAVBAR_ITEMS` 从 `@motion-effects/vue/presets` 导出
- 根类名前缀 `.nimbus-nav`；水体是 WebGL（1）着色器，拿不到上下文时自动退回 CSS 水滴，不用写第二套

### GlassSurface

- props：`width`（`number | string`，默认 `200`）、`height`（默认 `80`）、`borderRadius`（`20`）、`borderWidth`（`0.07`，相对短边的比例）、`brightness`（`50`）、`opacity`（`0.93`）、`blur`（`11`）、`displace`（`0`）、`backgroundOpacity`（`0`）、`saturation`（`1`）、`distortionScale`（`-180`）、`redOffset`（`0`）、`greenOffset`（`10`）、`blueOffset`（`20`）、`xChannel` / `yChannel`（`R` / `G` / `B` / `A`）、`mixBlendMode`（`difference`）、`refraction`（`true`）、`renderer`（`auto` / `webgl` / `svg`）、`backdrop`、`shape`、`className`、`style`
- 插槽：默认插槽放玻璃背后的内容
- `renderer="auto"`：Chromium 走 SVG 滤镜折射（无 GPU 也可用）；其它浏览器给了 `backdrop` 才走 WebGL2；两者都不可用时退回雾面玻璃。`renderer` 可强制其中一条路径
- `backdrop` 传同源图片 / 视频 / canvas 或其模板 ref；跨域纹理会污染画布，WebGL 路径失败后自动退回 SVG / 雾面
- `shape` 传同源轮廓图（data URL 或图片地址）：从 alpha 通道描出距离场，生成弯折贴图 + 描边 / 发光遮罩；加载完成前容器透明，失败则退回普通玻璃
- 根类名前缀 `.glass-surface`；置换贴图经 `ResizeObserver` 随容器尺寸重算；CSS 全局引入（滤镜原语由 `h()` 生成，写进模板会变成未解析组件）

### AnimatedList

- props：`items`（`AnimatedListItem[]`，默认 15 项内置文件列表）、`initialSelectedIndex`（`-1`）、`selectOnHover`（`true`）、`enableArrowNavigation`（`true`）、`loop`（`false`）、`animation`（`pop` / `slide` / `fade` / `none`）、`animateOnce`、`stagger`（`0.05`）、`showGradients`、`fadeSize`（`56`）、`displayScrollbar`、`frame`、`theme`（`dark` / `light`）、`accentColor`、`radius`、`gap`、`width`、`maxHeight`、`className`、`itemClassName`、`style`
- `AnimatedListItem`：`string` 或 `{ id?, icon?, image?, title, description?, meta? }`；`icon` 传 Vue 组件（默认项图标 `ANIMATED_LIST_ITEMS` / `ANIMATED_LIST_ICONS` 从 `@motion-effects/vue/presets` 导出）
- 插槽：`#item`（作用域参数 `{ item, index, selected }`）替代 React 的 `renderItem`；不传时用内置的 lead / title / description / meta 结构
- emits：`select`（`[item, index]`），点击条目或聚焦列表后按 Enter 触发
- 键盘：↑ / ↓ / Home / End 切换选中项并滚动到可见处，Enter 确认；`loop` 打开时首尾循环
- 选中指示条用弹簧逼近目标项的位置与高度；逐帧状态走普通对象 + 命令式写 DOM，不进响应式

### FlipCard

- props：`flipped`（`v-model:flipped`）、`defaultFlipped`（`false`）、`axis`（`x` / `y`）、`flipOnClick`、`draggable`、`dragDistance`、`tilt`、`tiltMax`（`12`）、`glare`、`glareOpacity`（`0.22`）、`hoverScale`（`1.03`）、`perspective`（`1100`）、`stiffness`（`170`）、`damping`（`20`）、`width`（`300`）、`height`（`400`）、`radius`（`22`）、`background`、`color`、`shadow`、`shadowColor`、`shadowOpacity`、`disabled`、`ariaLabel`、`className`
- 插槽：`#front`、`#back` 放两面内容
- emits：`update:flipped`（配合 `v-model`）、`flip-change`（对应 React 的 `onFlipChange`）
- 拖拽甩动会按最近 90ms 的角速度补一段惯性（系数 0.16），落点吸附到 180° 的整数倍；点击 / Enter / 空格立即翻面
- `prefers-reduced-motion` 下不做倾斜与甩动，正反面用透明度切换而不是 3D 旋转
- 根类名前缀 `.flip-card`

### GhostCursor

- props：`color`、`brightness`、`size`（`80`）、`trailLength`（`50`）、`inertia`（`0.5`）、`turbulence`（`0.5`）、`drift`、`detail`、`grainIntensity`、`bloomStrength`、`bloomRadius`、`bloomThreshold`、`edgeIntensity`、`clickPuff`、`intro`、`theme`（`dark` / `light`）、`mixBlendMode`、`fadeDelayMs`、`fadeDurationMs`、`maxDevicePixelRatio`（`2`）、`targetPixels`、`zIndex`（`10`）、`className`、`style`
- 零第三方依赖；整屏 fixed + `pointer-events:none`，同页只放一个实例；移动端建议直接不渲染
- WebGL2 + `EXT_color_buffer_float` 不可用时静默降级（不显示任何东西，不会白屏）；`sim` / `shade` / bloom 的分辨率分别按预算与 DPR 缩放，弱机把 `maxDevicePixelRatio` 降到 1–1.5、`targetPixels` 调小
- 指针离开后按 `fadeDelayMs` / `fadeDurationMs` 淡出；`clickPuff` 打开时按下喷一团墨；`intro` 在首次挂载时自动画一笔
- 根类名前缀 `.ghost-cursor`；上下文丢失后恢复会重放整个引擎（重新编译着色器与分配纹理）

### GridMotion

- props：`items`（`GridMotionItem[]`，支持字符串 / `{ src, alt }`）、`rows`（`4`）、`aspectRatio`（`1.33`）、`gap`（`16`）、`radius`（`14`）、`angle`（`-12`）、`tilt`（`0`）、`speed`（`24`）、`direction`（`alternate` / `left` / `right`）、`parallax`、`spotlight`、`dim`、`grayscale`、`fade`、`tileColor`、`textColor`、`theme`（`dark` / `light`）、`className`、`style`
- 插槽：`#tile`（作用域参数 `{ tile, index }`）可替换默认图片 / 文字渲染
- 不依赖 Tailwind：React 源码的任意值类已逐条抽成随包 CSS（`.gm-*`），全局引入即可
- 相邻行按 `direction` 反向漂移；指针位置经旋转 / 透视反投影后驱动聚光与视差；`IntersectionObserver` 离屏后停止 rAF
- 图片走 `<img>`，跨域与尺寸由调用方保证；`items` 少于可见格子时循环填充

### RubberSegment

- props：`items`（`string` 或 `{ value, label, icon }`）、`value`（`v-model`）、`defaultValue`、`trackColor`、`thumbColor`、`textColor`、`activeTextColor`、`size`（`sm` / `md` / `lg`）、`radius`（`10`）、`inset`（`3`）、`equalSlots`、`stretch`、`squash`、`speed`、`glide`、`draggable`、`disabled`、`className`、`ariaLabel`
- emits：`update:modelValue`、`change`（`[value, index]`）
- 拖拽滑块越过两端会按橡皮筋公式回拉；快速甩动按最近 100ms 速度投影落点，必要时多跳一格；静止轻点另一个格子时会先挤压再交接
- 键盘：↑ / ↓ / ← / → / Home / End 切换，焦点跟随当前项；`prefers-reduced-motion` 下直接跳位
- 根类名前缀 `.rubber-segment`；滑块用 `clipPath` MotionValue 裁切两份文本，逐帧位置不进响应式

### TiltedCard

- props：`imageSrc`、`altText`、`captionText`、`containerHeight` / `containerWidth`、`imageHeight` / `imageWidth`、`scaleOnHover`、`rotateAmplitude`、`showTooltip`、`overlayDepth`、`displayOverlayContent`、`flipped`（`v-model:flipped`）、`flipOnClick`、`radius`、`perspective`、`smoothness`、`glare`、`glareColor`、`shadow`、`parallax`、`axis`（`both` / `horizontal` / `vertical`）、`reverse`、`trackWindow`、`floating`、`gyroscope`、`intro`、`introDelay`、`className`、`style`
- 插槽：默认放正面内容、`#back` 放背面（提供背面即可翻面）、`#overlay` 放深度浮层
- emits：`flip`（`[value]`）；`click` 作为原生事件透传；有 `#back` 时自动获得 button 语义与 Enter / 空格翻面
- `TiltedCardLayer` 子组件用 `depth` 做多层视差；指针 / 陀螺仪 / 自动漂浮三种输入自动切换
- 逐帧弹簧状态是普通对象，直接写 transform / CSS 变量；离屏后停止 rAF
- 根类名前缀 `.tilted-card`

### Signature

- props：`mode`（`play` / `sign`）、`strokes`、`text`、`pen`（`fountain` / `ballpoint` / `marker`）、`thickness`、`speed`、`autoplay`、`loop`、`pause`、`frame`、`line`、`name`、`role`、`placeholder`、`aspect`（`2.4`）、`intro`、`theme`（`auto` / `light` / `dark`）、`inkColor`、`surfaceColor`、`className`、`style`
- emits：`change`（`[strokes]`）、`complete`（播放结束）
- 通过 ref 暴露 `play()` / `clear()` / `undo()` / `getStrokes()` / `toSVG()` / `toDataURL()`，对应 React 的 `SignatureHandle`
- `play` 模式把归一化笔迹逐点画出；传 `text` 时改用楷体文字配合 `clip-path` 揭示。`sign` 模式下按住指针手写，笔压影响线宽（钢笔按下变粗、抬笔变细）
- `theme="auto"` 从父元素背景色推断明暗；无 canvas 2d 上下文时只显示框架与文案

### PaperCrumple

- props：`src`、`alt`、`backSrc`、`width` / `height`（纸张尺寸）、`sceneHeight`、`imageFit`（`cover` / `contain`）、`releaseBehavior`（`restore` / `creased` / `stay`）、`crumpleAmount`、`crumpleDuration`、`releaseDuration`、`foldCount`、`foldSharpness`、`wrinkleDepth`、`creaseStrength`、`paperColor`、`roughness`、`paperTexture`、`lightIntensity`、`lightAngle`、`shadow`、`shadowOpacity`、`draggable`、`dragRotation`、`dragRadius`、`returnToOrigin`、`rotation`、`seed`、`detail`、`disabled`、`resetKey`、`className`、`style`
- emits：`state-change`（`flat` / `holding` / `crumpled` / `creased`）、`error`
- 通过 ref 暴露 `reset()` / `cancel()`；`resetKey` 变化也会重置
- 按住图片揉皱（鼠标 / 触摸 / 空格 / Enter），拖拽移动，方向键微调，Escape 复位；松手后按 `releaseBehavior` 恢复、留折痕或保持揉皱
- 图片用 `THREE.TextureLoader` 加载，必须同源或允许 CORS；WebGL 不可用时显示静态 `<img>` 降级并发出 `error`
- 根类名前缀 `.paper-crumple`

### ReflectiveCard

- props：`name` / `role` / `badge` / `status` / `statusColor` / `idLabel` / `idValue`（内置内容字段）、`theme`（`dark` / `light`）、`videoSrc`、`webcam`、`tint`、`metalness`、`roughness`、`blurStrength`、`grayscale`、`warp`、`warpScale`、`shine`、`bevel`、`glare`、`enableTilt`、`tiltStrength`、`intro`、`width`、`height`、`radius`、`className`、`style`
- 插槽：默认插槽替换整块卡面内容（不传时用内置的身份卡布局）
- emits：`webcam-error`（摄像头不可用或被拒绝时）
- WebGL2 环境反射：视频 / 摄像头的画面经 capture + 两向高斯模糊后作为环境贴图，按卡片姿态与指针做金属反射；`prefers-reduced-motion` 下关闭倾斜与入场
- 摄像头需要 HTTPS 与用户授权；失败时只发事件，卡片仍可显示视频反射或静态背景
- 根类名前缀 `.reflective-card`

### PillNav

- props：`logo`（图片地址；`#logo` 插槽可换成任意节点）、`logoAlt`、`logoHref`、`items`（`{ label, href?, icon?, ariaLabel? }`）、`activeHref`（`v-model:activeHref`）、`defaultActiveIndex`、`theme`（`dark` / `light`）、`layout`（`split` / `joined`）、`size`（`sm` / `md` / `lg`）、`surface`（`glass` / `solid` / `none`）、`itemStyle`（`pill` / `underline`）、`hoverEffect`（`fill` / `glide`）、`indicator`（`dot` / `pill`）、`highlightColor`、`highlightTextColor`、`barColor`、`textColor`、`bounce`、`stretch`、`intro`、`collapse`（`auto` / `always` / `never`）、`ariaLabel`、`className`、`style`
- emits：`item-click`（`[item, index, event]`）、`menu-toggle`（`[open]`）、`update:activeHref`
- 指示条用两组弹簧状态（前缘 / 后缘）做拉伸与回弹；悬停填充、指针眩光与圆点跟随同一帧循环
- `collapse="auto"` 按父容器可用宽度自动折叠，折叠后显示汉堡按钮与弹出菜单；Escape / 外部点击关闭菜单
- 根类名前缀 `.pill-nav`

### MagicBento

- props：`items`（`MagicBentoItem[]`，默认 6 个带内置可视化的磁贴）、`columns`（`4`）、`rowHeight`（`200`）、`gap`、`radius`、`theme`、`glowColor`、`textAutoHide`、`enableBorderGlow`、`enableSpotlight`、`spotlightRadius`、`enableStars`、`particleCount`、`enableTilt`、`enableMagnetism`、`clickEffect`、`intro`、`disableAnimations`、`className`、`style`
- `MagicBentoItem`：`id?` / `title` / `description` / `label` / `icon` / `image` / `href` / `target` / `rel` / `visual` / `content` / `colSpan` / `rowSpan`；`visual` 传内置名（`analytics` / `dashboard` / `collaboration` / `automation` / `integration` / `security`）或 Vue 组件
- 插槽：`#item`（`{ item, index }`）替换整个磁贴内容
- emits：`item-click`（`[item, index]`）
- 聚光跟随指针，边框光沿卡片边缘扩散；粒子层用 canvas 2d，倾斜与磁吸按指针位置驱动；点击触发波纹与内置可视化的重播动画
- 根类名前缀 `.magic-bento`

### GlassFolder

- props：`label` / `meta` / `tone`（`light` / `dark`）/ `art`（预设名 / 自定义配方 / `none`）/ `seed` / `image` / `files` / `action`（`add` / `more` / `none`）/ `menu` / `labelPlacement` / `open`（`v-model:open`）/ `defaultOpen` / `width`（`340`）/ `appear` / `appearDelay` / `className` / `style`
- 回调 props / emits：`onAdd` / `onFilesChange` / `onOpenChange` / `onFileSelect` 保留为 props，同时发出 `files-change` / `open-change` / `file-select`
- 封面画由 canvas 按配方 + 种子实时生成，带缓存与优先级队列；`image` 可换成自己的图片，`art="none"` 则只有磨砂背板
- 文件堆最多显示 4 个，扇形分布 + 抖动由文件名哈希决定；`add` 键新增文件并播放掉落动画，`more` 键打开菜单（第一项是开 / 关文件夹）
- Escape / 外部点击关闭菜单或文件夹；滚入视口时按需组装入场
- 根类名前缀 `.gf-root`；组件自带内联样式（落成 `GlassFolder.css` 全局引入）

### GlassIconReveal / GlassReveal21st

- `GlassIconReveal` props：`logo`（SVG 标记或图片 URL）、`look`（`light` / `dark`）、`background`、`logoColor`、`plateColor`、`iconPlate`、`keepPlate`、`originalColors`、`tileSize`、`logoScale`、`finalScale`、`logoOffset`、`loop`、`hold`、`speed`、`time`（冻结到指定秒数）、`tuning`（玻璃 / 动效微调）、`label`、`className`、`style`
- `GlassReveal21st` 是内置 21st 标记 + 预设参数的便捷封装（`MARK_21ST` 从 `@motion-effects/vue/presets` 导出），其余 props 与 `GlassIconReveal` 一致
- emits：`click`（点击时重播动画）
- WebGL2 SDF：从 logo 的 alpha 通道生成有向距离场，再按弹簧时间线做玻璃抬起、边缘色散、滑出与循环模糊；无 WebGL2 时显示带 `mask-image` 的静态 logo
- 根类名前缀 `.lgr-root`

### AIPromptBox

- props：`modelValue`（`v-model` 文本）、`mode`（`v-model:mode`，`search` / `think` / `canvas` / `null`）、`isLoading`、`placeholder`、`maxHeight`（`240`）、`disabled`、`accept`（`image/*`）、`maxFileSize`（`10MB`）、`showUpload`、`showVoice`、`showToggles`、`visualizerBars`（`32`）、`labels`（`Partial<AIPromptBoxLabels>`）
- 常量从 `@motion-effects/vue/presets` 导出：`AI_PROMPT_BOX_LABELS`（`DEFAULT_LABELS`）、`AI_PROMPT_BOX_MAX_FILE_SIZE`
- emits：`send`（`[message, files]`）、`stop`、`files-change`、`file-error`（`[reason, file]`）、`recording-start`、`recording-stop`（`[duration]`）、`mode-change`（`[mode]`）
- 通过 ref 暴露 `focus()` / `submit()` / `clear()`
- 三种模式互斥；选中后消息自动加 `[Search: …]` / `[Think: …]` / `[Canvas: …]` 前缀。Enter 发送、Shift+Enter / 输入法组字不发送
- 图片附件只保留一张（新图替换旧图），支持选择 / 粘贴 / 拖拽，按 `accept` 与 `maxFileSize` 校验，FileReader 读 data URL 供预览弹层使用
- 录音用计时器 + 可视化柱（开始录音时生成一次，不逐帧进响应式）；停录后按上游语义自动发一条 `[Voice message - N seconds]` 消息

### Stepper

- props：`steps`（`StepperStep[]`，每项 `{ title?, description?, icon?, content? }`；`icon` 传 Vue 组件）、`step`（`v-model:step` 受控）、`initialStep`（`1`）、`indicator`（`numbers` / `dots` / `bars`）、`orientation`（`horizontal` / `vertical`）、`transition`（`slide` / `fade` / `none`）、`linear`、`disableStepIndicators`、`showFooter`、`backButtonText`（`上一步`）、`nextButtonText`（`下一步`）、`completeButtonText`（`完成`）、`completedContent`、`theme`（`dark` / `light`）、`accentColor`、`frame`、`radius`（`24`）、`width`（`440`）
- 插槽：`#step`（作用域参数 `{ index, step, current, status }`）放每一步的内容，替代 React 的 `children` 与 `<Step>` 子组件；`#completed` 放走完最后一步后的内容
- emits：`update:step`（配合 `v-model:step`）、`step-change`、`final-step-completed`
- 指示器下方的滑块用弹簧曲线跟步；位置测量只看轨道尺寸，盯根节点会被内容高度变化打断动画
- 纵向布局在面板宽度 < 520px 时折叠成紧凑的横向排布（`width` 默认 440，默认宽度下看不到竖排 rail）
- 当前步的指示器是禁用的（与 React 原件一致）；`linear` 打开时只能点回走过的步骤
- 根类名前缀 `.stepper`；`prefers-reduced-motion` 下切换退化为淡入

### ClickSpark

- props：`sparkColor`（单色或颜色数组，按顺序轮换，默认 `'#fff'`）、`sparkSize`（`14`）、`sparkRadius`（`30`）、`sparkCount`（`8`）、`sparkWidth`（`2`）、`duration`（`500`）、`easing`（`linear` / `ease-in` / `ease-out` / `ease-in-out` / `spring`）、`extraScale`（`1`）、`shape`（`line` / `streak` / `dot` / `star`）、`randomness`（`0.2`）、`gravity`（`0`）、`spread`（`360`）、`direction`（`0`）、`glow`（`0`）、`ring`、`layer`（`front` / `back`）、`disabled`
- 插槽：默认插槽放被包住的内容（点击它所在区域就会爆火花）
- 通过 ref 暴露 `spark(x, y)`：在组件内坐标手动爆一次
- 零第三方依赖（纯 canvas 2d + 原生 pointer 事件）；每次点击按需建一张只覆盖爆点附近的小画布，画完即移除，最多并发 32 次爆点
- 没有 `className` prop（`class` / `style` 自动透传）；根类名前缀 `.click-spark`
- `prefers-reduced-motion` 下寿命压到 320ms 且不做位移与淡出

### GooeyNav

- props：`items`（`GooeyNavItem[]`，每项 `{ label?, href?, icon? }`；`icon` 传 Vue 组件）、`activeIndex`（`v-model:active-index` 受控）、`initialActiveIndex`（`0`）、`theme`（`dark` / `light`）、`color`、`activeTextColor`、`colors`（`string[]`，液滴配色）、`size`（`sm` / `md` / `lg`）、`frame`、`animationTime`（`600`）、`particleCount`（`15`）、`spread`（`56`）、`timeVariance`（`300`）、`gooeyness`（`0.5`）、`wobble`（`0.5`）、`hoverEffect`
- emits：`update:activeIndex`（配合 `v-model:active-index`）、`change`（`[index, item]`）
- 通过 ref 暴露 `go(index)`：手动把胶囊搬到指定项
- 纯 WebGL2 + SDF 着色器，零第三方依赖；拿不到 WebGL2 时退回 CPU 等值线 + `clip-path`，液体照样有
- 着色器与上游逐字一致：`blend()` 里 w 通道的 `mix(b.w, a.w, h)` 参数顺序不能写反（写反会让场值停在 1e5 哨兵上、液滴整个不画），`uPills[4]` / `uDrops[32]` 的 uniform 数组上限也不要改
- 画布尺寸与液滴位置用 `offset*`（布局像素）测量，不用 `getBoundingClientRect()`：页面被 CSS `zoom` 放大时后者返回放大后的值，画布会被撑大、液滴整体错位
- 根类名前缀 `.gooey-nav`；`prefers-reduced-motion` 下不做液滴飞行，直接切到新项

### Dock

- props：`items`（`DockItem[]`，每项 `{ icon?, label?, onClick?, active?, badge?, menu? }`；`{ separator: true }` 分组）、`position`（`bottom` / `top` / `left` / `right`）、`theme`（`dark` / `light`）、`baseItemSize`（`50`）、`magnification`（`70`）、`distance`（`200`）、`panelHeight`（`68`）、`gap`（`10`）、`roundness`（`0.5`）、`spring`（`{ mass: 0.1, stiffness: 150, damping: 12 }`）、`bounce`、`autoHide`、`tiles`、`showLabels`、`showIndicators`、`showBadges`、`badgeColor`（`#ff453a`）、`accentColor`（`#0a84ff`）
- 插槽：无（图标通过 `items[].icon` 传 Vue 组件）
- emits：`select`（`[index, item]`）
- 零第三方依赖（纯 DOM + CSS 变量 + WAAPI）；菜单用 `clip-path` 玻璃层 + SVG 路径画小尾巴，子菜单递归渲染
- 放大是弹簧积分出来的（每个图标一组 `size / velocity` 状态）；面板放不下时整条 dock 等比缩小到 0.4 倍
- 指针坐标按布局像素换算：页面被 CSS `zoom` 放大时 `getBoundingClientRect()` 返回放大后的值，直接用会让放大范围整体偏移
- WAAPI 不可用时（jsdom 等）菜单动画直接落终态，不抛错
- 根类名前缀 `.dock`

### Lanyard

- props：`frontImage`、`backImage`、`imageFit`（`cover` / `contain`）、`cardColor`（`#ffffff`）、`orientation`（`portrait` / `landscape`）、`finish`（`glossy` / `matte` / `holographic` / `metallic`）、`cornerRadius`（0.3）、`size`（0.6）、`anchor`（`left` / `center` / `right`）、`strapLength`（0.5）、`strapImage`、`strapColor`（`#111111`）、`strapWidth`（0.65）、`metal`（`graphite` / `silver` / `gold`）、`gravity`（1）、`damping`（0.5）、`elasticity`（0.5）、`breeze`（0.5）、`interactive`（true）、`intro`（true）
- `class` / `style` 自动透传到根元素；父容器必须有明确高度（卡片高度按 `size` 取容器比例）
- 零事件：拖拽 / 抛掷 / 点击翻面全部在组件内部完成；三个图像 prop 变化时异步加载，失败自动回退到卡色 / 正面图
- 依赖 `three`；WebGL 不可用时渲染静态卡面 / 挂绳兜底，根节点 `data-status="error"`，不会白屏
- 布料求解、几何、镭射 shader 逐字照搬 React 原件；逐帧状态是普通对象，不进响应式；卸载时释放几何 / 材质 / 纹理 / renderer，并移除 pointer / ResizeObserver / IntersectionObserver / visibilitychange 监听
- `prefers-reduced-motion` 下关闭入场与风力；`webglcontextlost` 暂停渲染，浏览器恢复上下文后继续

### CircularGallery

- props：`items`、`bend`（3）、`itemSize`（1）、`itemAspect`（0.78）、`gap`（0.26）、`borderRadius`（0.05）、`wave`（1）、`fadeEdges`（0.12）、`shadow`（0.25）、`textColor`（`#ffffff`）、`font`（`bold 30px Figtree`）、`fontUrl`、`showTitles`（true）、`scrollSpeed`（2）、`scrollEase`（0.05）、`snap`（true）、`autoScroll`（0）、`grayscale`（false）、`openOnClick`（true）、`intro`（true）、`dpr`
- 事件：`item-click`（item, index）对应上游的 `onItemClick`，`active-change`（index）对应 `onActiveChange`
- `class` / `style` 自动透传到根元素；父容器必须有明确高度（卡片高度按 `itemSize` 取容器比例）
- 零第三方依赖：纯 WebGL2 + 原生 pointer 事件；WebGL2 不可用时根节点 `data-status="error"`，不会白屏
- 着色器、布局、命中测试与拖拽 / 滚轮 / 键盘逻辑逐字照搬 React 原件；逐帧状态是普通对象，不进响应式；卸载时释放 program / buffer / 纹理 / VAO，并移除 pointer / 键盘 / ResizeObserver / IntersectionObserver / visibilitychange 监听
- `prefers-reduced-motion` 下跳过入场与波纹；图片用 `crossOrigin="anonymous"` 加载，跨域失败时显示占位色

### Stack

- props：`cards`、`layout`（`fan` / `cascade` / `deck` / `pile`）、`visible`（4）、`spread`（0.5）、`depth`（0.5）、`radius`（16）、`frame`（0）、`frameColor`（`#ffffff`）、`shadow`（true）、`tilt`（30）、`threshold`（90）、`speed`（1）、`sendToBackOnClick`、`autoplay`、`autoplayDelay`（3000）、`pauseOnHover`
- 事件：`change`（index）对应上游的 `onChange`；`class` / `style` 自动透传到根元素
- 卡片内容：`cards` 传 `{ image?, alt?, title? }` 数组，或用 `#card` 作用域插槽（`{ card, index }`）自定义
- 依赖 `motion-v`；弹簧参数与 React 原件逐字对应（place 260/24、settle 320/34、tuck 240/28、face 240/30、lean 240/28、press 420/34、fling 650/42），速度按 `speed²` 缩放刚度、按 `speed` 缩放阻尼
- 拖拽时卡片跟指针位移并侧倾；拖过 `threshold` 或快速甩动就翻到最底下，回弹用 settle 弹簧
- 键盘：焦点在根元素上时，`ArrowRight` / `ArrowDown` / `Enter` / `Space` 翻卡
- `prefers-reduced-motion` 下不做 3D 侧倾、直接落位

### AnimatedIcon

也可单独安装 `@motion-effects/icons`（只依赖 Vue，不需要特效库的可选 peer）。

- props：`name`（注册表里的 kebab-case 名，如 `heart`）、`interaction`（`hover-replay` / `hover` / `hover-loop` / `click-replay` / `click-toggle` / `loop`，留空用图标自带的那种）、`active`（受控状态，仅 `click-toggle`）、`size`（`24`）、`speed`（`1`）、`strokeColor`、`fillColor`、`loop`、`autoplay`、`ariaLabel`、`className`
- 事件：`toggle`（`click-toggle` 切换时带布尔值）、`complete`（动画播完）
- 零第三方依赖：Lottie 播放器内核 vendored 自 react-useanimations（MIT，约 8 kB gzip），不依赖 `lottie-web`
- 图标数据来自 useAnimations（MIT，代码与动画都覆盖，署名非必需），共 300 个，按需动态加载，单个约 2.7 KB
- 主题色走 CSS 变量 `--mi-stroke` / `--mi-fill`，默认继承文字颜色；`prefers-reduced-motion` 下不自动循环，切换直接跳到末态
- 组件不读 `active` 时自己管切换状态；`ariaLabel` 为空时按纯装饰图标处理（`aria-hidden`）

### GhostFibers

- props：`glowColor`（`#8b5cf6`）、`lineColor`、`secondaryColor`、`gradient`（`depth` / `along` / `across`）、`layers`（3）、`waves`（1）、`twist`（1.2）、`threads`（72）、`volume`（0.7）、`spread`（1）、`scale`（1）、`rotation`（18）、`perspective`（0.65）、`density`（1）、`thickness`（1）、`fiberStyle`（`dots` / `dashes` / `lines`）、`tips`（0）、`foldGlow`（1）、`speed`（0.5）、`flow`（0.4）、`rollSpeed`（0.15）、`depthOfField`（0.85）、`focusDepth`（0）、`particles`（0.5）、`sparkle`（0.5）、`glow`（0.8）、`brightness`（1）、`vignette`（0.3）、`grain`（0.06）、`mouseInteraction`（true）、`hoverEffect`（`focus` / `part` / `none`）、`mouseStrength`（1）、`pulseOnClick`（true）、`intro`（true）、`lightMode`（false）、`paused`（false）、`dpr`
- `class` / `style` 自动透传到根元素；零事件；父容器必须有明确高度
- 零第三方依赖：纯 WebGL2 + 原生 pointer 事件；WebGL2 不可用时根节点 `data-status="error"`，不会白屏
- 着色器、矩阵工具、bloom 链与命中检测逐字照搬 React 原件；常量 / shader / 矩阵工具在 `ghostFibersCore.ts`，引擎在 `useGhostFibers.ts`，逐帧状态是普通对象，不进响应式；卸载时释放 program / 纹理 / framebuffer / VAO，并移除 pointer / ResizeObserver / IntersectionObserver / visibilitychange 监听
- `threads` × `density` 决定实例数（默认 72×260×3 约 5.6 万个点），调高前先看帧率；弱机建议把 `dpr` 降到 1
- `prefers-reduced-motion` 下不播入场，也不跟随鼠标

### ReadingMorphCard

- props：`title`（`Cinderwake`）、`author`、`synopsis`、`stats`（`ReadingStat[]`，`restOnly` 只在暗面）、`scenes`（`ReadingScene[]`，首张为封面）、`resumeLabel`、`open`（`v-model:open` 受控）、`width`（`460px`）、`height`（`544px`）、`fontHref`（Google Fonts 地址，传 `null` 自带字体）
- `class` / `style` 自动透传到根元素；事件 `update:open`（morph 开合变化）、`resume`（点击继续阅读）；暴露 `go(d)` / `goTo(j)` 控制轮播
- 零第三方依赖：弹簧 + 双 ghost 布局测量 + 双色墨迹裁剪全在 `useReadingMorphCard.ts`，逐帧状态是普通对象不进响应式；纯函数（弹簧 / 缓动 / 几何 / 裁剪）独立导出便于单测
- 场景图默认用 Unsplash 素材（需联网）；`fontHref` 走外链，离线可传 `null`
- `prefers-reduced-motion` 下直接切换两面，不做 morph

### StoneHouseScrollHero

- 无 props；`class` / `style` 自动透传到根元素；零事件
- 零动画库依赖：滚动位置 → 镜头秒数的单调三次曲线、24fps 整帧 seek、五轨 Web Audio 混音、文字节拍、玻璃竖梃联动与住处静片舞台全在 `stoneHouseCore.ts` / `useStoneHouseScrollHero.ts`；内联 `<style>` 搬出为 `StoneHouseScrollHero.css`；纯函数独立导出便于单测
- 素材与文案沿用上游 21st.dev CDN 资源（需联网）；声音只在点击「Turn the sound on」或右上角开关后才创建 AudioContext 并拉取音频
- 帧循环统一走 `useRafLoop`，减少动态效果偏好走 `usePrefersReducedMotion`；`prefers-reduced-motion` 下显示停帧静图、四张 plain stills，不渲染声音控件

## 与 React 原件的差异

前三个组件是 1:1 直译。后三十四个在移植时处理了上游的几处问题或按 Vue 习惯调整，行为上有意不同（`SplashCursor` / `Shredder` / `SpotlightCard` / `GlassSurface` / `AnimatedList` / `FlipCard` / `GhostCursor` / `GridMotion` / `RubberSegment` / `TiltedCard` / `Signature` / `PaperCrumple` / `GhostFibers` 的引擎是 1:1 抽取，差异只在框架胶水与 DOM 归属）：

- `StoneHouseScrollHero` 去掉了 `framer-motion` 依赖：滚动进度、弹簧、入视口入场与住处舞台改由 `useRafLoop` + IntersectionObserver 驱动；内联样式搬出为独立 CSS 文件；无 `className` / `style` props（自动透传）
- `TerminalReplay` 的行内标签：上游的正则要求闭合标签带名字（`[/success]`），而它的数据全用 `[/]`，所以标签从来没有被解析过，是原样打印的。这里两种闭合都认。
- `TerminalReplay` 跳过 spinner / progress 步骤时立即结束；上游会原地空转到该步骤的时长走完。
- `TerminalReplay` 在 `script` 或回放参数变化时不会自动重播（上游在 `autoplay` 下会因此重播）。需要重播时调用 `play()`，或者修改组件的 `key`。
- `TerminalReplay` 在 hold 期间重播后，紧接着的跳过点击照常生效。上游里旧一轮遗留的计时器到点时会把新一轮的唤醒入口清掉，让那一次点击失效。
- `ScrollLockedVideoHero` 运行中修改 `scrubDistance` 会直接生效；上游会让副作用重跑，视频时长归零，从此不再跟随滚动。
- `PeakChart` 没有 `className` / `style` prop（自动透传），受控周期只走 `v-model:period`，不保留 `onPeriodChange`。
- `PeakChart` 在无 canvas 2d 上下文的环境（jsdom 等）里静态显示终态：上游的 `grainTile()` 会直接抛错，这里加了守卫；数字区域也不会停在 opacity 0。
- `GlassyDashboard` 没有 `className` prop（`class` / `style` 自动透传），周期是组件内部状态、不另发 `period-change`；视图切换通过 hash 写入地址，可由浏览器前进/后退恢复。
- `GlassyDashboard` 用 `@lucide/vue` 渲染与 React 原件相同的图标名（数据层只存名称字符串，不把组件放进响应式数据）；GSAP 时间线收进 `gsap.context`，切页前 `revert`、卸载时清理；`prefers-reduced-motion` 下直接落终态。
- `GlassyDashboard` 的 `backgroundCredit` 默认值在 `backgroundImage` 等于内置 Unsplash 图时才显示；传自定义背景图需要自己传署名，`backgroundCredit` 不再接收 `undefined` 之外的特殊占位。
- `SplashCursor` 的 `contained` 父元素定位在 composable 里完成并带卸载还原（上游在两个独立 effect 里处理）；props 变化会整体重启引擎，而上游只逐帧读取最新 settings。纯装饰组件，观感一致。
- `Shredder` 由 SFC 拥有 DOM（含 `#item` 插槽内容），引擎只操作已有节点的内联样式；上游由 JSX + `renderItem` 自己建 DOM。引擎重排时同步回 Vue 的 `v-for` 顺序，逐帧状态不进响应式。
- `Shredder` 给 canvas 2D 上下文加了空值守卫（jsdom 等无 canvas 环境不抛错），并把两个 React hook 副作用（原始 DOM 创建、flushSync 顺序提交）改写成 Vue 的 `nextTick` + 命令式 DOM 重排；观感常量与原逻辑保持一致。
- `LiquidNavbar` 没有 `className` / `style` prop（自动透传），受控当前项只走 `v-model:active`，不保留 `onChange`（下标由 `v-model` 带回，条目可按它从 `items` 里取）；`icon` 从 React 节点换成 Vue 组件。
- `LiquidNavbar` 在 WebGL 上下文丢失后，浏览器恢复上下文时会重新编译着色器并继续画水体。上游调了 `preventDefault()` 让浏览器恢复上下文，却从不重新初始化，之后永远停在 CSS 水滴上。
- `LiquidNavbar` 在 `prefers-reduced-motion` 下，指针停在导航条上时帧循环会在来弯到位后停下。上游只判断"来弯是否抬着"，指针只要还在导航条上就一直空转（画面不变，但持续占用 CPU）。
- `LiquidNavbar` 的帧时间统一取 `performance.now()`，并给 dt 加了 0 的下限。上游用 rAF 的时间戳算 dt、却用 `performance.now()` 记上一帧和延迟起点；真实浏览器里两者同源，行为不变。
- `LiquidNavbar` 卸载时关闭 AudioContext 并清掉水滴图标的延时波纹；上游两处都不清理。
- `LiquidNavbar` 的折射滤镜用渲染函数生成，不写进模板。`feTurbulence` 这类原语不在 Vue 的 SVG 标签表里，写成 `<fe-turbulence>` 会被当成未解析的组件，建出来的元素名是错的，滤镜静默失效。
- `GlassSurface` 的 `feImage` / `feDisplacementMap` 等滤镜原语同样由 `h()` 生成，节点用函数式 ref 登记给 composable；SVG 属性按 spec 写（`stdDeviation`、`xChannelSelector` 是驼峰，`color-interpolation-filters` 是连字符）。上游用 `useId()` 拼三组渐变 / 滤镜 id，Vue 版把它们收进自包含的 data URL 里，不需要给文档注入唯一 id。
- `GlassSurface` 在 `webglcontextlost` 后保留 WebGL 模式，浏览器恢复上下文时重新编译着色器、重建纹理 / buffer / VAO 并继续渲染。上游调了 `preventDefault()` 却把 `webglFailed` 永久置为 `true`，之后再也回不到 WebGL 路径。
- `GlassSurface` 把置换贴图、通道选择器等高频 DOM 更新放在普通变量 / 命令式 `setAttribute` 里，不进响应式；`backdrop` 同时接受 DOM、Vue `Ref` 与 React 风格的 `{ current }` 对象。
- `AnimatedList` 用 `#item` 作用域插槽替代 `renderItem`，事件走 `select`（不保留 `onItemSelect`），`icon` 从 React 节点换成 Vue 组件；选中项是内部状态（`initialSelectedIndex` 起步），不另发 `selected-change`。
- `AnimatedList` 的弹簧指示条把逐帧位移 / 速度放在普通对象里直接写 DOM；`CSS.supports` 探测与 `window` 键盘监听都在挂载后进行，卸载时统一移除（上游的 effect 依赖为空，运行中改 props 靠 ref 偷读最新值，这里改为响应式 props + watch）。
- `FlipCard` 的 `front` / `back` 从 React 节点换成 `#front` / `#back` 具名插槽；`flipped` 走 `v-model:flipped`，同时保留 `flip-change` 事件对应上游的 `onFlipChange`。所有派生 transform 用 `useTransform(() => …)` 函数形式，props 变化时模板字符串也会重算（上游的 `useMotionTemplate` 只认 MotionValue）。
- `GhostCursor` 的上下文恢复用 `generation` ref + `watch` 重放整个引擎（上游用 state 触发 effect 重跑，语义相同）；卸载后沿用上游的延迟释放上下文策略。`fadeDelayMs` / `fadeDurationMs` 的触屏默认值在挂载时按 `maxTouchPoints` 决定，SSR 下先按桌面取值。
- `GridMotion` 不依赖 Tailwind：React 写在 JSX 任意值类里的样式已逐条抽成 `GridMotion.css`，由 SFC 全局引入；`isValidElement` 的节点项换成 `#tile` 作用域插槽。逐帧的位移 / 聚光强度是普通数组 / Float32Array，写 DOM 时不进响应式。
- `RubberSegment` 的 `value` 用 `v-model` 受控，另发 `change` 对应上游的 `onChange`；`items` 里的 `icon` 从 React 节点换成 Vue 组件。`clipPath` 用 `useTransform(() => …)` 函数形式，半径 / 内边距变化也会重算。
- `TiltedCard` 的 `children` / `backContent` / `overlayContent` 换成默认 / `#back` / `#overlay` 插槽；提供 `#back` 才进入可翻面交互。`flipped` 用 `v-model:flipped`，`onFlip` 换成 `flip` 事件；`onClick` 按原生事件透传。运行中改 props 会重启引擎（上游靠 ref 偷读最新值）。
- `Signature` 用 `defineExpose` 暴露 React `forwardRef` 的方法；`onChange` / `onComplete` 换成 `change` / `complete` 事件。默认笔迹放在模块作用域，避免 `withDefaults` 引用 setup 局部变量导致编译失败。
- `PaperCrumple` 的布料求解与 three.js 场景逐段搬到 `paperCrumplePhysics.ts` / `usePaperCrumple.ts`（`// @ts-nocheck` 保留原始数值算法，不引入类型注解改动计算）；`onStateChange` / `onError` 换成 `state-change` / `error` 事件。运行中改场景参数会重建整个 three.js 场景（上游的 effect 依赖也是这些 props）。
- `ReflectiveCard` 的着色器 / WebGL 渲染器逐段搬到 `reflectiveCardEngine.ts`，生命周期在 `useReflectiveCard.ts`；`children` 换成默认插槽，`onWebcamError` 换成 `webcam-error` 事件。上下文恢复用 `generation` ref + `watch` 重建渲染器。
- `PillNav` 的 `linkComponent` 换成 `<a>` / `<button>`（按 `item.href` 决定），`logo` 节点换成 `#logo` 插槽；`activeHref` 用 `v-model:activeHref` 受控并另发 `item-click` / `menu-toggle`。折叠检测、入场与菜单动画按 Vue 生命周期重写，WAAPI 不可用时直接落终态。
- `MagicBento` 的六个内置可视化逐段搬成 `MagicBentoVisual.vue`（JSX → Vue 模板 + `<component :is>`）；`renderItem` 换成 `#item` 插槽，`onItemClick` 换成 `item-click`。引擎 / 常量 / WAAPI 重播集合放在 `magicBentoHelpers.ts` / `useMagicBento.ts`（`// @ts-nocheck` 保留原始数值逻辑）。
- `GlassFolder` 的 React 内联样式字符串落成 `GlassFolder.css` 全局引入；canvas 封面画生成器在 `glassFolderArt.ts`，几何常量在 `glassFolderConstants.ts`（均 `// @ts-nocheck` 保留原算法）。`open` 用 `v-model:open` 受控，同时保留原有回调 props 与对应的 Vue 事件。
- `AIPromptBox` 把 React 的 `showSearch` / `showThink` / `showCanvas` 三个布尔状态合并成一个互斥的 `mode`（`search` / `think` / `canvas` / `null`），对应用户只能选一种模式；`onSend` 换成 `send` 事件，`value` / `onValueChange` 换成 `v-model`。录音 / 附件 / 预览 / 拖拽拆成 `useAIPromptBox.ts` 的四个组合式函数，浏览器 API 只在事件或挂载后访问。
- `ClickSpark` 没有 `className` prop（`class` / `style` 自动透传），React 的 `ref.spark(x, y)` 通过 ref 暴露；帧时间统一取 `performance.now()`——上游用 rAF 回调的时间戳，在 jsdom 等两者不同源的环境里会算出负的 `elapsed`，火花永远画不出来（`PeakChart` / `SpotlightCard` 也是这个约定）。
- `GooeyNav` 用 `v-model:active-index` 受控、`change` 事件替代 `onChange`；帧时间统一取 `performance.now()`——上游用 rAF 回调的时间戳，在 jsdom 等两者不同源的环境里会算出负的 `dt`，动画不动（`PeakChart` / `SpotlightCard` 也是这个约定）。着色器与上游逐字一致，没有改动。
- `ClickSpark` 的火花画布位置同样按布局像素换算，避免页面被 CSS `zoom` 放大时画布整体错位。
- `Dock` 的 `icon` 从 React 节点换成 Vue 组件（`items[].icon`），菜单组件独立成 `DockMenu.vue`；指针坐标按布局像素换算；WAAPI 不可用时菜单动画落终态而不抛错。
- `Lanyard` 没有 `className` / `style` prop（`class` / `style` 自动透传），也没有 React 的回调 prop（组件内部完成拖拽 / 翻面）；常量 / shader / 布料求解逐字搬到 `lanyardPhysics.ts`，生命周期在 `useLanyard.ts`，逐帧状态不进响应式。WebGL 不可用时渲染静态卡面兜底（`data-status="error"`），并探测上下文避免 three 在无 GPU 环境打印创建失败；`webglcontextlost` 暂停 rAF，浏览器恢复后继续。
- `Stepper` 的 `children` + `<Step>` 子组件换成 `steps` 数组 + `#step` 作用域插槽，`Step` 的 `icon` 从 React 节点换成 Vue 组件；`onStepChange` / `onFinalStepCompleted` 换成 `step-change` / `final-step-completed` 事件，步序走 `v-model:step`。React 原件的滑块位置监听轨道尺寸（改内容高度不会打断滑动动画），Vue 实装沿用同一策略。三个按钮的默认文案已中文化（`上一步` / `下一步` / `完成`），React 原件保留上游的 `Back` / `Continue` / `Complete`；需要英文时显式传 `back-button-text` 等 props。
- `CircularGallery` 没有 `className` / `style` prop（`class` / `style` 自动透传），`onItemClick` / `onActiveChange` 换成 `item-click` / `active-change` 事件；常量 / 着色器 / 字体解析放进 `circularGalleryCore.ts`，引擎在 `useCircularGallery.ts`，逐帧状态不进响应式。字体解析改到挂载后进行（上游在 effect 里做，SSR 下不安全）；`Escape` 由组件内的隐藏按钮列表与容器 `keydown` 共同处理，与上游一致。`items` 变化时纹理按图片地址增量回收。
- `Stack` 的 `cards` 从 React 节点数组换成 `{ image, alt, title }` 数组 + `#card` 作用域插槽；`onChange` 换成 `change` 事件；常量 / 弹簧参数搬到 `stackCore.ts`，引擎在 `useStack.ts`，用 motion-v 的 `animate()` + `MotionValue` 驱动，逐帧状态不进响应式。`fan` 排布以右下角为原点旋转，容器裁剪溢出会把后面的卡片切掉（上游 `.stack` 本身没有 overflow，这里保持一致，交给使用方留出空间）。
- `GlassIconReveal` / `GlassReveal21st` 的 SDF / 着色器 / 时间曲线逐段搬到 `liquidGlassRevealEngine.ts`（`// @ts-nocheck` 保留原数值逻辑），生命周期在 `useLiquidGlassReveal.ts`；`cn()` 换成 Vue 的 class 数组，`onClick` 换成 `click` 事件。内置 21st 标记 `MARK_21ST` 从 `@motion-effects/vue/presets` 导出。
- `GhostFibers` 没有 `className` prop（`class` / `style` 自动透传），无事件；常量 / 着色器 / 矩阵工具搬到 `ghostFibersCore.ts`，引擎在 `useGhostFibers.ts`，逐帧状态不进响应式；无 WebGL2 时根节点标 `data-status="error"`，不白屏；`prefers-reduced-motion` 下不播入场、也不跟随鼠标。

## 测试

```bash
cd plugins/motion-effects
pnpm test        # Vitest
pnpm typecheck   # vue-tsc
pnpm check       # test + typecheck + 标识符审计
```

`pnpm check` 还会跑 `packages/vue/scripts/check-free-identifiers.mjs`：移植过来的引擎带
`// @ts-nocheck`（为了保住原始数值算法），代价是「引用了没定义的名字」「把 option 取值器
当值用」这类错误也被一起盖住——类型检查过、运行时才炸。审计脚本会去掉 `@ts-nocheck`
跑一遍 tsc，并用 AST 找出被当成值用的取值器。

## 已知限制

- `SpecularButton` 的恢复依赖浏览器重建 WebGL 上下文；上下文一直不恢复时只保留 CSS 兜底。
- `HoldButton` 在卸载时清理 timer / rAF / ResizeObserver。
- `ScrollLockedVideoHero` 没有 poster：视频数据加载前显示深色背景和标题。
- `TerminalReplay` 的无障碍文案、复制按钮标题和默认脚本沿用上游的写法，没有做本地化。
- `PeakChart` 运行中修改 `width` 会重建画布并重播揭示动画（上游 effect 依赖 `[width, u]` 的语义）；`fontStretch` 的实际效果随平台字体支持变化。
- 三十七个组件都做了 SSR 安全处理：浏览器 API 只在 `onMounted` 或用户事件中访问；`AnimatedIcon` 的 `matchMedia` 订阅与播放器内核都在 `typeof window` 守卫内，SSR 时只渲染空容器；`LiquidNavbar` 的 `getContext` / `matchMedia` / `AudioContext` 同样如此。`GlassyDashboard` 的 `matchMedia` / `ResizeObserver` / `history` 也在挂载后才用；`SplashCursor` 的 `getContext` / `matchMedia`、`Shredder` 的 `ResizeObserver` / canvas 上下文、`SpotlightCard` 的 `matchMedia` / `IntersectionObserver` 同样只在挂载后访问；`GlassSurface` 的 `getContext` / `Image` / `ResizeObserver` / `IntersectionObserver` / `canvas 2d` 也都在挂载后；`AnimatedList` 的 `matchMedia` / `CSS.supports` / `IntersectionObserver` / `ResizeObserver` / `window` 监听同样只在挂载后；`FlipCard` 的 `useReducedMotion` / 指针捕获同样只在挂载与事件中；`GhostCursor` 的 `getContext` / `matchMedia` / `window` 指针监听 / `IntersectionObserver` 同样只在挂载后；`GridMotion` 的 `ResizeObserver` / `IntersectionObserver` / `window` 监听同样只在挂载后；`RubberSegment` 的 `ResizeObserver` / `document.fonts` / 指针捕获同样只在挂载后；`TiltedCard` 的 `matchMedia` / `IntersectionObserver` / 陀螺仪权限同样只在挂载后；`Signature` 的 canvas 2d / `devicePixelRatio` / `IntersectionObserver` 同样只在挂载后；`PaperCrumple` 的 `WebGLRenderer` / `TextureLoader` / `matchMedia` 同样只在挂载后；`ReflectiveCard` 的 `getContext` / `getUserMedia` / `matchMedia` 同样只在挂载后；`PillNav` 的 `matchMedia` / `ResizeObserver` / `document.fonts` 同样只在挂载后；`MagicBento` 的 `matchMedia` / `ResizeObserver` / `getAnimations` / `canvas 2d` 同样只在挂载后；`GlassFolder` 的 `IntersectionObserver` / `devicePixelRatio` / `canvas 2d` 同样只在挂载后；`GlassIconReveal` / `GlassReveal21st` 的 `getContext` / `matchMedia` / `IntersectionObserver` 同样只在挂载后；`AIPromptBox` 的 `FileReader` / `ResizeObserver` / `document` paste / 录音计时器同样只在挂载后或事件中；`Stepper` 的 `ResizeObserver` / `matchMedia` / `CSS.supports` / `element.animate` 同样只在挂载后或事件中；`ClickSpark` 的 `matchMedia` / `document.createElement('canvas')` / `canvas.getContext('2d')` 同样只在挂载后或事件中；`GooeyNav` 的 `matchMedia` / `canvas.getContext('webgl2')` / `ResizeObserver` / `document.fonts.ready` 同样只在挂载后访问；`Dock` 的 `matchMedia` / `ResizeObserver` / `document.activeElement` 同样只在挂载后或事件中访问；`Lanyard` 的 WebGL 上下文探测 / `WebGLRenderer` / `Image` / canvas 2d / `matchMedia` / `ResizeObserver` / `IntersectionObserver` / `visibilitychange` 同样只在挂载后访问；`CircularGallery` 的 WebGL2 上下文 / `Image` / `FontFace` / `document.fonts` / `matchMedia` / `ResizeObserver` / `IntersectionObserver` 同样只在挂载后访问；`Stack` 的 `matchMedia` / `MotionValue` / `ResizeObserver` 与 `window` 指针监听同样只在挂载后访问；`GhostFibers` 的 WebGL2 上下文 / `matchMedia` / `ResizeObserver` / `IntersectionObserver` / `visibilitychange` 与 `window` 指针监听同样只在挂载后访问。`ReadingMorphCard` 的 `matchMedia` / `ResizeObserver` / `document.fonts` 同样只在挂载后访问；`StoneHouseScrollHero` 的 `matchMedia` / `IntersectionObserver` / `canvas 2d` 噪点瓦片 / `AudioContext` / `fetch` 同样只在挂载后或点击后访问。
- `GlassyDashboard` 的示例数据固定三个周期（7/30/90 天）与四视图；CSV 只在浏览器本地生成，不上传。背景图为 Unsplash 远程资源，离线时只有底色。
- `SplashCursor` 需要 WebGL2 与浮点纹理扩展；不支持时只显示静态降级提示。弱机建议 `quality="low"`，主题切到 `light` 时要配浅色背景。
- `Shredder` 的行快照依赖 `SVG foreignObject` + canvas，跨域图片会被污染；同页多实例时各自独立（引擎状态不共享）。
- `SpotlightCard` 依赖 `color-mix` 与 `mask-composite`；`grain` 用 `mix-blend-overlay`，在纯黑 / 纯白表面上颗粒偏弱，需要明显颗粒时把 `grain` 调到 0.2 以上。
- `LiquidNavbar` 的水体需要 WebGL（1）；拿不到上下文（含着色器编译失败）时退回 CSS 水滴，观感简化但没有功能损失。玻璃的折射（`backdrop-filter: url(#…)`）目前只有 Chromium 支持，其它浏览器只有模糊与提亮。移动端贴底放置时自己留出 `env(safe-area-inset-bottom)`。
- `GlassSurface` 的 SVG 折射依赖 Chromium 的 `backdrop-filter: url(#…)`，其它浏览器走 WebGL2（需 `backdrop`）或雾面兜底；容器背后必须有内容才看得出折射。`shape` 与 `backdrop` 的图片必须同源或带 CORS；形状描摹在挂载与尺寸变化时同步计算，很大的 `shape` 会占一些主线程时间。
- `AnimatedList` 不是虚拟列表；数据量大时在外层分页或虚拟滚动。入场动画由 `IntersectionObserver` 触发，未滚入视口时条目保持隐藏（`animation="none"` 时立即显示）。
- `FlipCard` 依赖 `color-mix` 与 `preserve-3d`；拖拽只认主键（左键）且要超过 4px（触屏 8px）阈值，`dragDistance` 不传时用卡片的宽 / 高作量程。
- `GhostCursor` 需要 WebGL2 与浮点颜色缓冲；headless / 无 GPU 环境不会显示光标（静默降级，不是白屏）。整屏 fixed，同页最多一个实例。
- `GridMotion` 需要父容器有明确高度（`height:100%`）；移动端建议降低 `rows` 与 `speed`。
- `RubberSegment` 依赖 `clip-path: inset()`；需要精确测量格子尺寸，字体加载完成后会重新测量一次。
- `TiltedCard` 的陀螺仪需要 HTTPS 与用户手势授权；`prefers-reduced-motion` 下减小倾斜幅度并跳过自动漂浮与入场动画。
- `Signature` 的 `toDataURL()` 依赖浏览器 canvas；导出 SVG 是独立实现，不依赖画布内容。`aspect` 决定画面高度（720 / aspect）。
- `PaperCrumple` 依赖 `three`；揉皱路径按尺寸 / 折数缓存，首次生成会占用一些主线程时间。移动端建议降低 `detail`。
- `ReflectiveCard` 需要 WebGL2；无 WebGL 时只有 CSS 卡面（没有金属反射）。摄像头反射依赖 HTTPS 与授权，弱机建议关掉 `webcam`。
- `PillNav` 的 `collapse="auto"` 依赖父容器宽度与 CSS 变量计算，父容器需要有明确宽度；`intro` 动画用 Web Animations API，不支持时直接显示终态。
- `MagicBento` 的粒子层需要 canvas 2d；内置可视化是静态演示，不依赖真实数据。`items` 里的 `icon` / `visual` 若为组件，放进响应式数据时要 `markRaw`。
- `GlassFolder` 的封面画生成需要 canvas 2d；无 canvas 时只显示静音背板。`files` 在首次挂载时读取一次，之后由组件自持（新增文件走 `onAdd` / `files-change`）。
- `GlassIconReveal` 需要 WebGL2；无 WebGL2 时显示静态遮罩 logo。`originalColors` 关闭时只取 logo 的形状，颜色由 `logoColor` 决定；自定义 logo 需同源或允许 CORS。
- `Lanyard` 依赖 `three` 与 WebGL；父容器必须有明确高度。图像必须同源或允许 CORS，否则纹理被污染；无 WebGL 时只有静态卡面兜底。同页 GPU 重特效建议不超过 2 个；移动端建议降低 `size` 与 `strapWidth`。