# @motion-effects/icons

301 个 Lottie 微动画图标与 `AnimatedIcon` 组件，**只依赖 Vue**，图标按需加载（一个图标一个 chunk），不需要安装特效库或任何动画运行时。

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

const catalog = await loadAnimatedIconCatalog() // 分类 + 301 个图标元信息
const icon = await loadAnimatedIcon('heart')     // 元信息 + Lottie 动画数据
```

`loadAnimatedIconCatalog()` 返回 `{ categories: string[], icons: AnimatedIconMeta[] }`，适合做图标选择器；`loadAnimatedIcon(name)` 返回 `AnimatedIconData`（含 `animation`）。未知图标会抛错。

## 从 SVG 生成动效图标

仓库内提供了配方生成 + 自动审计脚本（Node 脚本，不进入运行时包）。在 `plugins/motion-effects` 目录下执行：

```bash
# 1) 生成一个图标并自动审计（默认输出到 check-out/<name>/）
node packages/icons/scripts/forge.mjs packages/icons/tests/fixtures/forge/line-check.svg \
  --name check --title Check --category "Shapes & math" --recipe draw \
  --out check-out/check.json

# 2) 单独审计已有图标或生成结果
node packages/icons/scripts/audit-icons.mjs --name heart --out check-out/heart
node packages/icons/scripts/audit-icons.mjs --file check-out/check.json --recipe draw --out check-out/check

# 3) 审计通过后写入 icons-data（data/<name>.json 与 catalog.json，均为单行 JSON）
node packages/icons/scripts/forge.mjs packages/icons/tests/fixtures/forge/line-check.svg \
  --name check --title Check --category "Shapes & math" --recipe draw --install
# 更新产物与索引
pnpm --filter @motion-effects/icons icons:gen
pnpm --filter @motion-effects/icons icons:check
pnpm --filter motion-effects-docs icons:index
```

也可以使用包脚本：`pnpm --filter @motion-effects/icons icons:forge -- <参数>` 与 `pnpm --filter @motion-effects/icons icons:audit -- <参数>`（仍从 `plugins/motion-effects` 执行，但脚本工作目录是 `packages/icons`，相对路径请按该目录书写，例如输入 SVG 写 `tests/fixtures/forge/line-check.svg`）。

不带 `--out` / `--install` 时，图标 JSON 写到 stdout，进度与提示走 stderr，可以直接重定向或管道。默认报告目录 `check-out/` 已加进 `.gitignore`。

也可以不动本地环境，在文档站 `/icons/forge` 的「在线生成」里直接粘贴或上传 SVG：浏览器本地完成解析、生成、审计与播放，可下载**动画 SVG**（独立 SMIL 动画）、**Lottie JSON**（纯 `animation`，给 lottie-web 等标准播放器）、**图标 JSON**（图标库格式），或复制带参数的 CLI 命令。示例矩阵与默认图标（`logo`）由 `docs/scripts/build-forge-preview.mjs` 在构建前生成，不写入 `icons-data`。

### 配方

| 配方 | 默认时长 | 幅度 | 说明 |
|---|---|---|---|
| `draw` | 0.6s | — | 描边按 trim path 绘制；仅支持纯描边 SVG（所有路径 `fill="none"` 且有 `stroke`），多子路径同时绘制 |
| `pop` | 0.47s | 12% | 淡入 + 缩放过冲回弹，回到 100%；各图层从自己的中心弹入 |
| `bounce` | 0.6s | 3px | 整个图标向上弹跳并回落，末段缓停回到原位 |
| `pulse` | 0.67s | 8% | 整个图标以中心为轴呼吸缩放，回到 100% |
| `swing` | 0.67s | 12° | 整个图标以中心为轴左右摇摆，回到 0° |

- **首帧可见**：`AnimatedIcon` 在触发前停在第 0 帧，所以所有配方的第 0 帧都是完整图标。`draw` / `pop` 是入场动效：第 0 帧保持完整姿态，下一帧隐藏后入场（总时长多 1 帧）。
- **锚点与交错**：`bounce` / `pulse` / `swing` 是刚性运动，所有图层共用整个图标外接框的中心做锚点、默认同时动（`--stagger` 默认 0），多部件图标不会错位。`draw` / `pop` 各图层按文档顺序交错入场（`--stagger` 默认 1 帧）。
- **幅度按留白收敛**：超出画布的运动会被播放器裁掉，所以生成时自动把幅度收到图形周围留白能容纳的范围，并在 stderr 提示（如 `bounce 幅度 3 → 1.33`）。收敛后不足请求幅度的 1/4 时直接报错，提示给 SVG 留边或用 `--inset`。

通用参数：`--duration`（秒）、`--amplitude`、`--stagger`（多图层帧延迟）、`--size`（24/32，默认 32）、`--inset`（四周预留安全区的百分比，默认 0，范围 `[0, 40)`；满幅图形必须留，否则任何运动都会出界）、`--themeable`（渐变/图案填充转纯黑，跟随主题色）、`--color`（统一替换填充/描边颜色，如 `--color "#03bbfa"`；不传保持原色）、`--interaction`（默认 `hover-replay`）、`--samples`、`--report-dir`、`--keep-frames`、`--force`、`--no-audit`（仅调试，与 `--install` 同用时必须加 `--force`）。未知选项会直接报错，不会带着默认值继续。

### 输入 SVG 支持范围与限制

- 支持：`path` / `rect`（含圆角 `rx`/`ry`）/ `circle` / `ellipse` / `line` / `polyline` / `polygon`，表现属性与内联 `style`、继承、`transform`（含用户单位的 `transform-origin`）、`opacity`、`fill-rule`、`stroke-linecap` / `stroke-linejoin` / `stroke-miterlimit`、`paint-order`、`currentColor`（取 `color` 属性）、`preserveAspectRatio`（`meet` / `slice` 与对齐）；viewBox 按比例适配并居中到目标画布。
- 渐变 / pattern 填充：图标只支持纯色，默认取渐变第一个可用色标（支持 `href` 继承与 `stop-opacity`）或图案里第一个纯色近似成纯色，并给出提示；加 `--themeable` 则直接改成纯黑 `#000`，跟随 `AnimatedIcon` 主题色。`url(#id)` 找不到定义或渐变没有可用色标时（非 `--themeable`）仍会报错。
- 不支持（会报错）：`class` / `<style>` / CSS 选择器、`stroke-dasharray`、clipPath/mask、`<use>`、`<text>`、滤镜等；内联 `style` 里的 `transform`、关键字或百分比形式的 `transform-origin`、`preserveAspectRatio="none"`、未知颜色也都会报错，不会被静默忽略。没有描边的 `<line>` 在 SVG 里本来就不显示，不会生成图层。
- 一个图标只应用一个配方，不能逐层指定不同动画。
- 主题色：`AnimatedIcon` 只把纯黑填充（`#000`）和描边换成主题色。填充用了别的颜色（如 `#333`）时审计会给出 `warn.theme` 提示。需要固定图标颜色时用 `--color` 统一替换填充/描边颜色（`--color "#03bbfa"`）；`--color` 留空保持 SVG 原色。
- `draw` 不支持带填充的路径；需要描边时请先把 SVG 转为纯描边，填充图标改用 `pop` / `bounce` / `pulse` / `swing`。
- 同一路径内的多个子路径在 `draw` 中会同时绘制（播放器按 `sh` 整体裁剪），不会按子路径依次绘制。

### 审计产物与门槛

- 报告目录包含 `findings.md`、`report.json`、`sheet.svg`（接触表）；`--keep-frames` 额外输出 `frames/frame-NN.svg`。
- 规则覆盖：`error.schema` / `error.render` / `error.empty` / `error.blankStart`（结构、渲染、全空、首帧不可见），`warn.outOfBounds`、`offCenter`、`small`、`large`、`strokeWidth`、`palette`、`theme`、`heavy`、`still`、`jump`、`abruptEnd`、`notAtRest`（基于画布空间几何签名与路径采样位移，纯旋转/缩放也能识别）。
- 审计知道图标怎么用（`interaction`）：`loop` 图标自动播放，首末帧允许是空的循环接缝，也不检查静止姿态；其它交互下图标停在第 0 帧等触发，首帧为空等于图标不显示，直接判 `error.blankStart`。`icons:audit` 默认读图标自带的交互方式，可用 `--interaction` 覆盖。
- 出界等于被播放器裁掉，是看得见的缺陷：带配方审计（forge 产物）时单条就不过线；收敛后连 0.3 个单位的溢出也会报。
- 默认 `min-score` 为 80；存在 `error.*` 或得分低于门槛即不通过，`forge` 不会写出或安装图标。
- `--install` 会拒绝已存在的图标名，确需覆盖时加 `--force`（原地更新 data 与 catalog 对应条目）。装进新图标后记得跑一遍包测试，并把各处写着的图标数量（当前 301 个）更新成实际数量。
- 审计只检查结构与运动质量，不判断审美。首帧保持、整体锚点、幅度收敛这几项改动由测试覆盖，但还没有在真实浏览器里重新做过观感验收；正式用之前请按设计稿 §9.7 用接触表过一遍。

## 归属与许可

图标数据与播放器内核来自 useAnimations（MIT）。见 [ATTRIBUTION.md](./ATTRIBUTION.md)。构建期数据源为 `@motion-effects/icons-data`，运行时不会安装该包。
