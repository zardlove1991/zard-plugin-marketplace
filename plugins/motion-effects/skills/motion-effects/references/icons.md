# 图标库与配方生成（`@motion-effects/icons`）

> 路径相对 `plugins/motion-effects/`。图标包可以单独安装，不需要 `@motion-effects/vue`。

## 快速判断

- **要在项目里用微动画图标**：装 `@motion-effects/icons` + `AnimatedIcon`，不要复制图标数据或播放器源码；不要引入 lottie-web。
- **要换图标颜色**：先用 `AnimatedIcon` 的 `strokeColor` / `fillColor` 或 CSS `color`；图标必须是纯黑填充或普通描边才会跟随主题色。
- **要新增 / 修改图标**：用 `icons:forge` CLI 从 SVG 生成并审计，或先在文档站 `/icons/forge` 的「在线生成」里现场试配方；不要手改 `icons-data` 里的 Lottie 结构，也不要手改 `src/loaders.ts`。
- **要看某个图标长什么样**：文档站 `/icons/`（图标库页，含画图搜索）与 `/icons/forge`（5 个配方的示例矩阵与在线生成）。

## 包与接入

安装（Vue ≥ 3.5）：

```bash
pnpm add @motion-effects/icons
```

```vue
<script setup lang="ts">
import { AnimatedIcon } from '@motion-effects/icons'
import '@motion-effects/icons/style.css'
</script>

<template>
  <AnimatedIcon name="heart" :size="32" aria-label="点赞" />
</template>
```

导出入口：

- `@motion-effects/icons`：`AnimatedIcon`、`useAnimatedIcon`、`loadAnimatedIcon`、`loadAnimatedIconCatalog` 与类型。
- `@motion-effects/icons/lottie`：vendored 播放器内核 `loadAnimation` / `injectStyles` / `replay` / `toggle` / `hoverStart` / `hoverEnd` / `isHover` / `QUERY` / `hasMatchMedia` / `subscribe`。
- `@motion-effects/icons/components/AnimatedIcon`、`./components/AnimatedIcon.css`、`./style.css`。

`AnimatedIcon` 主要 props：`name`（kebab-case）、`interaction`（留空用图标自带）、`active`（`click-toggle` 受控态）、`size`（默认 24）、`speed`、`strokeColor`、`fillColor`、`loop`、`autoplay`、`ariaLabel`；事件 `toggle(active)`、`complete()`。

交互方式：`loop`、`click-toggle`、`click-replay`、`hover`、`hover-loop`、`hover-replay`。`loop` 自动播放；其余交互在触发前显示第 0 帧，所以**非 loop 图标的第 0 帧必须可见**。「减少动态效果」下自动交互禁用，点击切换直接到目标帧。

按需加载：

```ts
import { loadAnimatedIconCatalog, loadAnimatedIcon } from '@motion-effects/icons'

const { categories, icons } = await loadAnimatedIconCatalog() // 301 个图标的元信息
const data = await loadAnimatedIcon('logo') // { name, title, category, interaction, keywords, animation }
```

直接使用播放器内核（不需要 `AnimatedIcon` 包裹时）：

```ts
import { injectStyles, loadAnimation } from '@motion-effects/icons/lottie'
import data from './my-icon.json' // 图标库格式，动画在 data.animation

injectStyles(container) // 注入主题色 CSS，需要容器带 data-motion-icon
loadAnimation({ container, animationData: data.animation, loop: true, autoplay: true })
```

## 数据与目录

- 共 **301 个**图标：300 个来自 useAnimations（MIT）+ `logo`（由 forge 生成并安装）。
- 数据真源：`packages/icons-data/catalog.json`（分类 + 元信息）与 `packages/icons-data/data/<name>.json`（`{ name, title, category, interaction, keywords, animation }`，单行 minified）。
- 分类（新增图标时 `--category` 必须是其一）：`Action / Alerts / Charts / Commerce / Communication / Content / Design & layout / Development / Devices / Form / Loading / Maps & location / Media / Navigation / Notifications / Other / Shapes & math / Social media / Text editing / Weather`。
- `packages/icons/src/loaders.ts` 是 `icons:gen` 生成的按需加载表，不要手改；`@motion-effects/icons-data` 只在构建期使用，不会是运行时依赖。
- 播放器 `packages/icons/src/lottie/player.js` 是 vendored 的 react-useanimations v3.1.1 内核（MIT），不要为了单个图标改它。

## 主题色规则

`AnimatedIcon` 的 CSS 只改三种路径：

- 描边 `stroke` 以 `rgb` 开头且不是纯白 → `var(--mi-stroke, currentColor)`
- 填充 `fill="rgb(0,0,0)"` → `var(--mi-fill, var(--mi-stroke, currentColor))`
- 纯白描边/填充 → `var(--mi-knockout, Canvas)`

也就是说只做纯黑填充 / 普通描边的单色图标能跟随主题色；带固定颜色（如 `#333`）的填充不会跟着变，审计会给 `warn.theme`。需要固定颜色时用 forge 的 `--color` 把填充/描边统一成目标色。

## 用 SVG 生成并安装图标（forge）

在 `plugins/motion-effects` 下运行（脚本不进 npm 发布产物）：

```bash
# 试生成：写出图标 JSON，并在 check-out/<name>/ 产出审计报告与接触表
node packages/icons/scripts/forge.mjs /path/to/icon.svg \
  --name my-icon --title "My Icon" --category "Other" \
  --recipe pop --interaction hover-replay \
  --out check-out/my-icon.json

# 审计通过后直接写入 icons-data（data/<name>.json + catalog.json）
node packages/icons/scripts/forge.mjs /path/to/icon.svg \
  --name my-icon --title "My Icon" --category "Other" \
  --recipe pop --interaction hover-replay --install

# 安装之后必须更新生成物并校验
pnpm --filter @motion-effects/icons icons:gen
pnpm --filter @motion-effects/icons icons:check
pnpm --filter motion-effects-docs icons:index
pnpm --filter @motion-effects/icons test
```

也可以 `pnpm --filter @motion-effects/icons icons:forge -- <参数>`（脚本 cwd 是 `packages/icons`，相对路径要按该目录写）。`--install` 在重名时要 `--force`；`--no-audit` 与 `--install` 同用必须加 `--force`；审计有 `error.*` 或低于 `--min-score`（默认 80）时退出码非零且不写出/安装。

常用参数：`--recipe draw|pop|bounce|pulse|swing`（必填）、`--name`（kebab-case，必填）、`--title` / `--category` / `--interaction`（默认 `hover-replay`）/ `--keywords`、`--duration <秒>`、`--amplitude`（非负）、`--stagger <帧>`、`--size 24|32`、`--inset <0..40>`、`--themeable`、`--color "#03bbfa"`、`--out`、`--install`、`--force`、`--samples`、`--min-score`、`--report-dir`、`--keep-frames`。未知选项会报错；不带 `--out`/`--install` 时 stdout 只输出图标 JSON，提示走 stderr。

### 配方与运动规则

| 配方 | 默认 | 幅度 | 说明 |
| --- | --- | --- | --- |
| `draw` | 0.6s | — | 描边按 trim path 画出；仅纯描边 SVG（`fill="none"` 且有 `stroke`），多子路径同时按比例画 |
| `pop` | 0.47s | 12% | 淡入 + 缩放过冲回弹；各层从自己的中心弹入，按文档顺序交错（默认 1 帧） |
| `bounce` | 0.6s | 3px | 整个图标向上轻跳两下，缓停回位 |
| `pulse` | 0.67s | 8% | 整个图标以中心为轴呼吸放大一次 |
| `swing` | 0.67s | 12° | 整个图标以中心为轴左右摇摆，衰减回正 |

- `draw` / `pop` 是入场配方：第 0 帧保持完整姿态（总时长多 1 帧），下一帧隐藏后入场。
- `bounce` / `pulse` / `swing` 是刚性运动：所有图层共用整个图标外接框中心，默认不交错（`--stagger` 默认 0）。
- 幅度超出画布留白会被播放器裁掉：生成时自动收敛到留白能容纳的范围（stderr 会提示，例如 `swing 幅度 12 → 6.87`；不足请求幅度 1/4 直接报错，提示留边或用 `--inset`）。
- 一个图标只能套一个配方；所有图层做同一种运动；不能逐层指定不同动画。

### 输入 SVG 限制

- 支持 `path` / `rect`（含圆角）/ `circle` / `ellipse` / `line` / `polyline` / `polygon`；表现属性与内联 `style`、继承、`transform`（含用户单位 `transform-origin`）、`opacity`、`fill-rule`、`stroke-linecap` / `stroke-linejoin` / `stroke-miterlimit`、`paint-order`、`currentColor`、`preserveAspectRatio`（`meet` / `slice`）。
- 渐变 / pattern：图标只支持纯色。默认取渐变第一个可用色标（支持 `href` 继承、`stop-opacity`）或图案第一个纯色近似，并产生 warning；`--themeable` 改纯黑跟随主题色；`--color` 统一替换所有可见填充/描边颜色（`fill="none"` 保持无填充）；`url(#id)` 找不到定义仍报错。
- 报错不支持：`class` / `<style>` / CSS 选择器、`stroke-dasharray`、clipPath / mask / filter、`<use>`、`<text>`、`<image>`、嵌套 `<svg>`、内联 `style` 里的 `transform`、关键字/百分比 `transform-origin`、`preserveAspectRatio="none"`、未知颜色。没有描边的 `<line>` 不生成图层。
- 主题色审计：非纯黑填充或非白描边会触发 `warn.theme`（只提示，不致命）。

### 审计（`icons:audit`）

```bash
node packages/icons/scripts/audit-icons.mjs --name heart --out check-out/heart
node packages/icons/scripts/audit-icons.mjs --file check-out/check.json --recipe draw --out check-out/check
```

报告目录 `check-out/<name>/` 包含 `findings.md`、`report.json`、`sheet.svg`（接触表，可用浏览器打开）；`--keep-frames` 额外写 `frames/frame-NN.svg`。

规则：`error.schema` / `error.render` / `error.empty` / `error.blankStart`（结构、渲染、全空、非 loop 图标首帧不可见）；`warn.outOfBounds`（forge 产物单条即不过线）、`offCenter`、`small`、`large`、`strokeWidth`、`palette`、`theme`、`heavy`（>20KB）、`still`、`jump`、`abruptEnd`、`notAtRest`。`--interaction` 默认读图标自带的交互方式：`loop` 图标允许首末帧为空循环接缝，也不检查静止姿态。审计通过门槛是 0 个 error 且得分 ≥ `--min-score`（默认 80）。审计不判断审美，交付前仍要看接触表/真实播放。

## 文档站 `/icons/forge`（预览与在线生成）

- **示例矩阵**：7 个代表 SVG × 5 个配方，行首第一个是 `logo`；悬停/聚焦/点击播放。数据由 `docs/scripts/build-forge-preview.mjs` 在 `dev` / `build` 前生成到 `docs/.vitepress/data/forge-preview.json`（示例源 `docs/.vitepress/data/forge-logo.svg`），**不写入 `icons-data`**。
- **在线生成**（纯浏览器，本地完成，不上传服务器）：粘贴或拖入 `.svg`，选配方与参数（时长、幅度、交错、安全区、画布尺寸、图标名、交互方式、图标颜色），用 `@motion-effects/icons/lottie` 播放并跑同一套审计（`forgeBrowser.mjs`）。
- **导出**：
  - 动画 SVG：独立 SMIL 动画（`<animateTransform>` / `<animate>`），纯黑用 `currentColor`，可浏览器直接打开或内联进 HTML（`forgeSvg.mjs`）；
  - Lottie JSON（`<name>.lottie.json`）：只含 `animation`，可给 lottie-web / LottieFiles 等标准播放器；
  - 图标 JSON（`<name>.json`）：图标库格式（`name/title/category/interaction/keywords/animation`），放进 `icons-data` 用；
  - 复制 CLI 命令：带 `--install` 等参数，回仓库执行。
- 浏览器跑 forge 的原因：解析核心在 `packages/icons/scripts/forge/parse-svg-core.mjs`（浏览器用 `DOMParser`，Node 入口 `parse-svg.mjs` 用 jsdom），审计渲染的 jsdom 初始化挪到了 `audit/node-document.mjs`（Node CLI / node:test 里调 `ensureNodeDocument()`）。

## 常见问题

| 现象 | 原因 / 处理 |
| --- | --- |
| 图标在页面上不显示（未触发时空白） | 非 loop 图标第 0 帧不可见：`forge` 生成的入场配方已内置 1 帧保持；自写动画要保证第 0 帧可见（审计 `error.blankStart`） |
| 图标在页面里不变色 | 填充不是纯黑（`#000`）或描边是纯白/固定色；用 `--color "#000000"` 重新生成，或改成纯黑/描边 |
| 生成报「画布留白不足」 | SVG 满幅/贴边，运动会被裁；给 SVG 留边，或加 `--inset 12.5` 预留安全区 |
| 渐变填充报提示 / 颜色不对 | 图标只支持纯色；加 `--themeable` 转纯黑跟随主题色，或用 `--color` 指定固定色 |
| 上传自己的 SVG 报不支持某元素 | 先内联样式（去掉 `class` / `<style>`）、去掉 clipPath/mask/filter/`<text>`/`<use>`，或把复杂效果展开成 path |
| 标准 Lottie 播放器播不了下载的 JSON | 下的是图标库格式（外层包了 `name/title/...`）；给 lottie-web 等播放器要用下载的 `.lottie.json`（只有 `animation`） |
| 改完 icons-data 后图标页/类型不同步 | 跑 `pnpm --filter @motion-effects/icons icons:gen` 与 `icons:check`；文档站索引跑 `pnpm --filter motion-effects-docs icons:index` 或重新 build |
| 图标名被拒绝 / 同名安装失败 | 名称要 kebab-case（小写字母、数字、连字符）；覆盖已有图标加 `--force` |

相关文件：`packages/icons/README.md`（完整参数与规则）、`docs/superpowers/specs/2026-12-17-motion-recipe-forge-design.md`（设计稿与修订记录）、`docs/icons/forge.md`（预览页入口）。