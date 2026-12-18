# Motion Recipe Forge 设计稿

日期：2026-12-17

## 1. 背景

`@motion-effects/icons` 已有 300 个 Lottie 微动画图标与一个只读播放器，但**没有持续生产新图标的路径**。此前尝试的网页图标编辑器（已删除）要求用户手工拖顶点、调关键帧，既不适合普通用户，也很难稳定产出好看的运动。

`kubai-icons` 的可借鉴之处不在它的图标资源或代码，而在生产方法：

- 图标由「少量基础件 + 修饰件 + 风格」组合生成，不逐个手绘；
- 「好看」被拆成可自动测量的规则（居中、视觉大小、描边、间距、动效跳变/急停等），用 `measure`/`check` 产出评分与问题清单；
- 动效是参数化状态（hover / auto 等），不是时间轴手调；
- 发布形态轻（核心无框架、每图标 ES module、SSR 预渲染、静态 SVG 导出）；
- 面向 Agent 的流程：规则 → 生成 → 自检 → 导出，不需要图形编辑器。

本项目吸收这些**方法**，不复制 kubai 的图标、引擎、PROMPT/SKILL 文本或站点代码（其图标/包为 MIT，站点与 skill 文本另有许可约束）。

## 2. 目标与非目标

### 目标（第一版）

1. **输入简化的图标 SVG**（`path`/`rect`/`circle`/`ellipse`/`line`/`polyline`/`polygon`，含圆角 `rect`、内联 `style`、基础 `transform`/`fill`/`stroke`），输出符合本包播放器子集的 Lottie JSON。
2. **5 个动效配方**：`draw`（描边绘制）、`pop`（弹入）、`bounce`（弹跳）、`pulse`（脉动/呼吸）、`swing`（摇摆），只暴露少量参数（时长、幅度、交错等），运动质量由配方保证。
3. **自动自检** `icons:audit`：渲染采样帧，按几何与运动规则评分，输出 `findings.md`、`report.json`、`sheet.svg` 接触表；有 error 或低于阈值时失败。
4. **生成 CLI** `icons:forge`：一条命令完成 SVG → Lottie + 元信息 → 自检 → 写出/安装到 `data/` 与 `catalog.json`。
5. 纯逻辑可测；不依赖浏览器（Node + jsdom + 现有播放器）。

### 非目标（第一版）

- 不做网页图形编辑器，不做顶点/关键帧手工编辑。
- 不做时间轴拖拽、多段编排、表达式、蒙版、预合成、滤镜、渐变、`<text>`、`<use>`。
- 不做自动「AI 画图标」；后续 Agent 技能只是包装本 CLI。
- 不支持逐帧任意缓动编辑器；缓动来自固定 token。
- **第一版一个图标只能套一个配方，所有图层一起做同一运动**；交错只是图层间固定帧延迟，不做「铃铛摆动 + 铃舌滞后」这类分部件编排。
- 自动审计只能拦截机械错误，不能替代视觉观感评审；配方默认参数必须用代表性图标调整。
- 不改变现有 300 个图标数据与播放器（`player.js` 不动）。

## 3. 架构与数据流

```
SVG 文件
  └─ parse-svg.mjs       jsdom 解析 + SVG path 转三次贝塞尔 + 样式/变换归一化
      └─ ForgeSource      { size, paths: [{ name, subpaths, style, bbox }] }
          └─ recipes/* + build-lottie.mjs
              └─ LottieAnimationData（fr=30, ip=0, op=frames, w=h=size）
                  ├─ audit/*（jsdom + 现有播放器渲染采样帧 → 测量 → 评分/报告）
                  └─ install.mjs（写出 data/<name>.json，可选更新 catalog.json）
```

代码放在 `packages/icons/scripts/forge/` 下，不进入 `@motion-effects/icons` 发布产物（`files` 只含 `dist/README/ATTRIBUTION`）；测试放在 `packages/icons/tests/forge/`，复用 `packages/icons` 已有的 `jsdom` 与 `vitest`。

### 关键模块

| 模块 | 职责 |
| --- | --- |
| `scripts/forge/svg-path.mjs` | 解析 SVG `d`（M/m L/l H/h V/v C/c S/s Q/q T/t A/a Z/z），全部转为三次贝塞尔子路径；`rect/circle/ellipse/line/polyline/polygon` 也转为子路径 |
| `scripts/forge/parse-svg.mjs` | 读取 SVG 文本（jsdom），提取绘制元素，处理 `viewBox` 等比缩放居中、基础 `transform`、继承的 `fill/stroke/stroke-width/linecap/linejoin/opacity/fill-rule` |
| `scripts/forge/build-lottie.mjs` | 把归一化路径 + 配方组装成 `LottieAnimationData`：每路径一层，层锚点/定位在路径 bbox 中心，组内含 `sh`/可选 `tm`/`fl`/`st`/`tr` |
| `scripts/forge/lottie-keyframes.mjs` | 缓动 token 与关键帧/属性构造器（静态属性与动画属性统一格式，保证 `t` 单调、值有限、格式与现有数据一致） |
| `scripts/forge/recipes/*.mjs` | 动效配方：接收层与时间参数，写入层变换或 `tm` 轨道；导出默认参数与审计预期 |
| `scripts/forge/audit/render.mjs` | 用 jsdom + `packages/icons/src/lottie/player.js` 以固定帧数采样渲染 |
| `scripts/forge/audit/geometry.mjs` | 从每帧 SVG 提取可见 path 的路径采样点、累计矩阵、包围盒、描边宽度、颜色 |
| `scripts/forge/audit/audit.mjs` | 规则、评分、finding 列表；`auditIcon(animation, { recipe })` |
| `scripts/forge/audit/report.mjs` | `findings.md`、`report.json`、`sheet.svg` |
| `scripts/forge/install.mjs` | 校验名字并写 `data/<name>.json` 与 `catalog.json`（保持现有 minified 格式与字段） |
| `scripts/forge.mjs` / `scripts/audit-icons.mjs` | CLI 入口；package.json 增加 `icons:forge` / `icons:audit` |

## 4. 输入与归一化

### 4.1 支持范围

- 文本输入：`<svg>` 含 `viewBox`（或 `width/height`）；目标画布默认 32×32，可用 `--size 24|32`。
- 图形：`path`、`rect`（支持 `rx/ry` 圆角）、`circle`、`ellipse`、`line`、`polyline`、`polygon`；忽略 `defs`/`title`/`desc`；遇到 `text`、`image`、`use`、`symbol`、`mask`、`clipPath`、`filter`、`stroke-dasharray` 时抛错并说明不支持，不静默忽略。
- 变换：支持元素及祖先 `<g>` 的 `translate`、`scale`、`rotate`、`matrix`、`skewX/skewY`，烘焙进路径坐标。
- 样式来源：元素及祖先的呈现属性（`fill`、`stroke` 等）和**内联 `style="..."` 属性**；不支持 `<style>` 标签或 `class` 选择器（遇到带 `class` 或 `<style>` 时抛错提示先内联）。`opacity` 按父级 opacity 相乘近似处理（不模拟 SVG 组合透明度的分组合成）。
- 样式继承：`fill`（默认黑，`none`/`transparent` 表示无）、`stroke`（默认无）、`stroke-width`（默认 1）、`stroke-linecap`（butt/round/square）、`stroke-linejoin`（miter/round/bevel）、`opacity`、`fill-opacity`、`stroke-opacity`、`fill-rule`（nonzero/evenodd）。
- 颜色支持 `#rgb/#rrggbb/#rrggbbaa`、`rgb()/rgba()`、`black`/`white`/`currentColor`/`inherit`；其它命名色抛错。
- 渐变 / pattern 填充：图标只支持纯色，`linearGradient`/`radialGradient` 取第一个可用色标（支持 `href`/`xlink:href` 继承与 `stop-opacity`），`pattern` 取内容里第一个纯色，近似为纯色并把说明记入 `ForgeSource.warnings`；传入 `paintServerFallback: 'black'`（CLI 的 `--themeable`、在线生成面板的勾选项）时改把渐变/图案当纯黑 `#000` 处理以便跟随主题色。传入 `forceColor`（CLI 的 `--color`、在线生成面板的「图标颜色」）时所有可见填充/描边统一换成该颜色（`fill="none"` 保持无填充），渐变的提示也改为「已统一为 #xxx」。`url(#id)` 找不到定义或渐变没有可用色标时抛错。
- 坐标归一化：按 `viewBox` 等比缩放到 `size×size` 并居中，描边宽度同步缩放。
- 一个 SVG 元素对应一个 `ForgePath`；一个 `d` 内多个子路径保留在同一元素/图层里（同一个 `sh` 组内多个 `sh` 项）；`fl.r` 只跟随源图的 `fill-rule`（`evenodd` → 2，否则 1）。**不要**因为「多个闭合填充子路径」就强行用 evenodd：nonzero 源图里同向嵌套的子路径本来没有洞，强行 evenodd 会挖出不存在的洞。
- 入场安全区：`--inset <百分比>` 让图形缩小并居中、四周留白，给运动留空间（满幅图形必须有留白才能动）。

### 4.2 数据结构

```js
// ForgeSource
{
  size: 32,
  paths: [{
    name: 'path-0',
    subpaths: [{ closed: true, vertices: [{ v: [x, y], i: [dx, dy], o: [dx, dy] }] }],
    style: {
      fill: [r, g, b, a] | null,
      stroke: [r, g, b, a] | null,
      strokeWidth: 2,
      lineCap: 'round' | 'butt' | 'square',
      lineJoin: 'round' | 'miter' | 'bevel',
      fillRule: 'nonzero' | 'evenodd',
      opacity: 1
    },
    bbox: [minX, minY, maxX, maxY] // 画布坐标，含描边半宽
  }]
}
```

## 5. Lottie 输出约定

- 顶层：`{ fr: 30, ip: 0, op: durationFrames, w: size, h: size, layers }`。
- 每路径一层 `ty: 4`，`ind` 从 1 起；**图层顺序与 SVG 文档顺序相反**（现有播放器把 `layers` 倒序 append 到 DOM，`layers[0]` 在最上层）。
- 层锚点 `a = p = [cx, cy, 0]`（`cx/cy` 为路径 bbox 中心）；形状坐标保持画布坐标。缩放/旋转/位移围绕该锚点。
- 形状组 `it` 顺序：`sh*` →（可选）`tm` → `fl`/`st` → `tr`。
- 颜色 `c = { a: 0, k: [r, g, b, a] }`，0–1 精确分量（`hex/255`，不取整）；默认黑色 `[0,0,0,1]`，这样 `AnimatedIcon` 的 CSS 主题色仍可覆盖（与现有 300 图标一致）。
- 描边：`w = strokeWidth`、`lc`（1/2/3）、`lj`（1/2/3）、`o = 100`；填充 `r = fillRule === 'evenodd' ? 2 : 1`。
- 层 `ks`：`o` 标量、`r` 标量、`p`/`a` 向量、`s` 向量；静态属性 `{ a: 0, k }`，动画属性 `{ a: 1, k: [{ t, s, i?, o? }, ...] }`。
- **关键帧缓动格式以本仓库现有数据/播放器为准**：播放器 `vectorAt` 用「当前关键帧」的 `key.o` 和 `key.i` 计算到下一帧的区间（`ease(key.o, key.i, i)`），因此每个非末尾关键帧自己同时带 `i` 与 `o`（两者均为 `{ x: number[], y: number[] }`，数组长度等于值分量数）；最后一个关键帧只带 `t` 与 `s`。不要按标准 Lottie 把 `i` 拆到下一帧。
- 已确认播放器按 `layers` 倒序 append 到 DOM：`layers[0]` 绘制在最上层，因此 `layers` 数组顺序与 SVG 文档顺序相反。
- 已确认播放器 `fl.r === 2` 输出 `fill-rule="evenodd"`。
- 组内多个 `sh` 子路径在被 `tm` 裁剪时按各自几何分别计算，因此 `draw` 的多子路径是同时按比例绘制，不是沿总长度顺序绘制。

### 5.1 缓动 token 与关键帧

- `easeOut`：`cubic-bezier(0.22, 1, 0.36, 1)`
- `easeInOut`：`cubic-bezier(0.65, 0, 0.35, 1)`
- `easeIn`：`cubic-bezier(0.55, 0, 1, 0.45)`
- Lottie 格式：关键帧 `k[j]` 的 `o` 表示离开该帧的曲线控制点、`i` 表示进入下一帧的曲线控制点；标量属性控制点数组长度 1，向量属性长度等于分量数。构造器负责按分量展开、合并相同值、去重时间并保证时间单调递增。

## 6. 五个动效配方

`duration` 统一为秒，转换为帧数 `F = max(2, round(seconds * 30))`，`op = F`；`--amplitude` 含义随配方（见下表）。多图层时按文档顺序（底层先）施加 `stagger` 帧延迟，总 `op = lead + F + (layers - 1) * stagger`，其中入场配方（`draw` / `pop`）的 `lead = 1`（第 0 帧保持完整姿态），其余为 0。`stagger` 默认值随配方：入场配方 1 帧，刚性配方 0。

**锚点**：`bounce` / `pulse` / `swing` 是刚性运动，所有图层共用整个图标外接框的中心（`ks.a = ks.p = [iconCx, iconCy, 0]`），多部件图标不会错位；`pop` / `draw` 各图层仍用自己的 bbox 中心。

**幅度收敛**：超出画布的运动会被播放器裁掉，生成时按图形周围的留白把幅度收到能容纳的最大值（`bounce` 看上方留白，`pulse` / `pop` 看缩放余量，`swing` 二分求最大角度），并在 stderr 提示。收敛后不足请求幅度 25% 时直接报错，提示给 SVG 留边或用 `--inset`。`amplitude` 必须是非负数。

| 配方 | 默认时长 | 默认幅度 | 适用 | 轨道 | 语义 |
| --- | --- | --- | --- | --- | --- |
| `draw` | 0.6s (18f) | — | 仅有描边（`fill === null` 且 `stroke` 存在）；否则报错并提示改用 `pop` | 组内 `tm`：`s` 恒为 0，`e` 0 → 100（easeOut） | 描边从头画到尾；结束时完整可见 |
| `pop` | 0.47s (14f) | 12（超调百分比） | 任意 | 层 `s`：[40→100+amp→100]（easeOut / easeInOut）；层 `o`：0→100（前 35% 时长，easeOut） | 弹入：从小且透明放大、略超调后回正 |
| `bounce` | 0.6s (18f) | 3（向上位移，画布单位） | 任意 | 层 `p`：`pivot.y + [0 → -amp → 0 → -amp*0.3 → 0]`，配合 easeOut/easeIn，末段缓出 | 轻跳两下回位 |
| `pulse` | 0.67s (20f) | 8（放大百分比） | 任意 | 层 `s`：100→100+amp→100（easeInOut） | 一次呼吸强调 |
| `swing` | 0.67s (20f) | 12（角度） | 任意 | 层 `r`：`[0 → +amp → -amp*0.7 → +amp*0.35 → 0]`（easeInOut） | 钟摆式衰减回正 |

- 配方元数据同时声明审计预期：`restFrame: 'last'`、`endsVisible: true`、`restAtEnd: true`（用于审计决定检查哪一帧、是否检查急停）、`enters`（入场配方，首帧多 1 帧保持）、`rigid`（刚性运动，共用图标锚点）、`defaultStagger`；`draw` 额外声明 `requiresStroke: true`。五个配方的 `startsAtRest` 都是 true：`draw` / `pop` 的第 0 帧用保持关键帧（`h: 1`）停在完整姿态。
- 关键帧时间均为帧单位，按比例落在 `[delay, delay + F - 1]`。播放器只在 `ip <= frame < op` 显示图层，最后一帧可见帧为 `op - 1`，因此配方的最后关键帧统一落在 `delay + (F - 1)`，保证可见末帧即静止姿态（`draw` 为完成姿态）。

## 7. 自检（`icons:audit`）

### 7.1 采样与几何测量

- 用 jsdom + 现有 `loadAnimation`，在 `frame = round(i / (samples - 1) * (totalFrames - 1))` 取 `samples` 帧（默认 24，至少 12）。
- 每帧解析播放器输出的 SVG：
  - 可见 path：非 `display:none`、`opacity>0`、路径非空、描边/填充至少一个可见；
  - 采样 `d` 的三次贝塞尔/线段得到画布点，累积祖先 `matrix(...)` 得到包围盒；
  - 收集画布单位描边宽度（`stroke-width × 矩阵缩放`）与生效颜色。
- 输出每帧 `{ bounds, center, size, pathCount, strokeWidths, colors, geometrySignature, motionDelta }`：
  - `geometrySignature`：**画布空间**可见几何的 32×32 占用栅格 + 生效样式串（描边宽度、颜色/透明度），不含 clip id、不含未烘焙的 `transform` 字符串；对旋转/平移/整体矩阵变化不敏感，用于判断是否真的“看起来有变化”。
  - `motionDelta`：相对上一帧的运动量，取画布空间路径采样点的最大位移（按 path 顺序与弧长采样点对齐后取最大欧氏距离，覆盖 `draw` 的路径变化与纯旋转/缩放）；`jump` / `abruptEnd` 基于它，而非只看包围盒中心。
- `still` 判定所有帧 `geometrySignature` 相同且包围盒各边差异不超过 0.05 单位（避免圆形三次贝塞尔近似在旋转时的微小抖动误判，同时能捕获亚像素级缩放）。

### 7.2 规则与权重

满分 100，`score = max(0, 100 - Σ权重)`；`error.*` 任一出现即失败；同时默认 `--min-score 80`。

| code | 级别/权重 | 条件 |
| --- | --- | --- |
| `error.schema` | error/40 | 动画结构校验失败：缺字段、层类型、关键帧时间非单调、数值非有限、`op <= ip` 等；不限制关键帧时间范围（现有图标数据用越出 `[0, op]` 的关键帧做层内偏移，播放器会夹取） |
| `error.render` | error/40 | 播放器渲染抛错或输出出现 `NaN`/`undefined` |
| `error.empty` | error/40 | 所有采样帧都没有可见路径；非 loop 图标末帧为空也算（`loop` 图标的首末帧是循环接缝，允许为空） |
| `error.blankStart` | error/40 | 非 loop 图标的第 0 帧没有任何可见路径：`AnimatedIcon` 触发前停在第 0 帧，等于图标不显示 |
| `warn.outOfBounds` | warn/25（审计已有图标时 10） | 任一帧包围盒超出画布 `[0,size]` 超过 0.05 单位。出界 = 被播放器裁掉；forge 产物已按留白收敛，单条不过线。已有图标常把画布当视口，只作参考 |
| `warn.offCenter` | warn/8 | 最后一帧内容中心偏离画布中心超过 `size * 8%` |
| `warn.small` | warn/12 | 最后一帧内容最大边 < `size * 0.45` |
| `warn.large` | warn/10 | 最后一帧内容最大边 > `size * 0.92` |
| `warn.strokeWidth` | warn/5 | 画布单位描边宽度去重后超过 2 种（容差 0.1），或超出 `[1, 4]` |
| `warn.palette` | warn/4 | 生效颜色超过 2 种（不计透明） |
| `warn.theme` | warn/4 | 填充色不是纯黑/纯白：`AnimatedIcon` 只替换纯黑填充，这种填充不会跟随主题色 |
| `warn.heavy` | warn/25 | 图标数据超过 20KB（现有图标单个约 2.7KB）：路径太复杂，按需加载的 chunk 会大一个数量级 |
| `warn.still` | warn/25 | 所有采样帧的画布空间 `geometrySignature` 相同（完全看不出运动，包括圆形绕中心自转） |
| `warn.jump` | warn/15 | 某一步 `motionDelta` 大于前后相邻步的 4 倍，且绝对量超过 `2 * size / 32` 单位。相邻任一步的可见 path 数发生变化时该步不参与比较（采样点对不上） |
| `warn.abruptEnd` | warn/8 | 配方声明 `restAtEnd` 时，最后一步 `motionDelta` > 峰值步的 25% |
| `warn.notAtRest` | warn/8 | 配方声明 `restAtEnd` 时，最后一帧与第一帧的静止姿态不一致（针对从静止开始的 `bounce`/`pulse`/`swing`） |

- 审计接收图标自带的 `interaction`：`loop` 图标自动播放，首末帧允许为空，也不检查静止姿态类规则（`offCenter` / `small` / `large` / `strokeWidth` / `palette` / `theme`）；其它交互下首帧必须可见。forge 始终传入；`icons:audit` 从数据文件读取，可用 `--interaction` 覆盖。
- 未传 `recipe` 审计已有图标时，跳过配方相关规则（`still` 仍检查，`restFrame` 取最后一帧），`warn.outOfBounds` 按参考权重 10 计。
- 图层上的 `clipPath` / `mask` 按外接框近似参与测量：被裁掉的部分不算可见、不算出界；根节点的画布裁剪不参与（出界检测靠的就是画布外的部分）。
- `motionDelta` 取同一路径采样点的双向最近距离（不依赖采样点顺序，描边窗口沿路径滑动时不会被当成位移）。
- 只警告不自动改数据；CLI 默认在 audit 失败时拒绝 `--install`。

### 7.3 报告产物

输出目录（默认 `check-out/<name>/`，可用 `--out`）：
- `findings.md`：图标名、配方、分数、采样数、按权重排序的 finding 表（code、级别、说明、出现帧）。
- `report.json`：`{ name, recipe, score, passed, samples, findings: [{ code, severity, weight, message, frame? }] }`。
- `sheet.svg`：把采样帧以网格嵌入一张 SVG（去掉重复 `defs`/`clip-path`），可直接浏览器查看。
- 可选 `frames/frame-NN.svg`（`--keep-frames`）便于排查。

## 8. CLI

### 8.1 生成

```bash
pnpm --filter @motion-effects/icons icons:forge -- <input.svg> \
  --name spark --title Spark --category "Shapes & math" \
  --recipe pop --duration 0.47 --amplitude 12 \
  --interaction hover-replay --keywords spark,star \
  --out out/spark.json
```

- `--recipe <draw|pop|bounce|pulse|swing>` 必填；`--name` 必填且 kebab-case；`--title`/`--category`/`--interaction`/`--keywords` 有默认值（标题由 name 派生、分类 `Other`、交互 `hover-replay`、关键词含 name）。
- `--size` 默认 32；`--inset <百分比>` 四周预留安全区（默认 0，范围 `[0, 40)`）；`--themeable` 把渐变/图案填充改成纯黑，跟随主题色；`--color <颜色>` 统一替换填充/描边颜色（`#rrggbb` / `rgb()` / `black` / `white`），不传保持原色；`--stagger` 默认随配方（入场配方 1 帧，刚性配方 0）；`--no-audit` 跳过自检（仅调试，与 `--install` 同用时必须加 `--force`）；`--min-score` 默认 80。
- 未知选项直接报错（拼错的选项不会被静默忽略）；`--title` / `--category` / `--interaction` 在写出前就校验，不只在 `--install` 时校验。进度与提示走 stderr，stdout 只在既没有 `--out` 也没有 `--install` 时输出图标 JSON。
- 默认流程：解析 SVG → 构建 Lottie → 审计（失败则非零退出，不写文件）→ 写 `--out` JSON。
- `--install`：额外写入 `packages/icons-data/data/<name>.json`，向 `catalog.json` 追加 `{name,title,category,interaction,keywords}`；data 与 catalog 均保持现有**单行 minified JSON**格式。目标已存在且未传 `--force` 时报错。打印/提示后续命令：`pnpm --filter @motion-effects/icons icons:gen`、`pnpm --filter @motion-effects/icons icons:check`，文档站索引为 `pnpm --filter motion-effects-docs icons:index`（该脚本属于 docs 包，不是 icons 包）。
- 输出 JSON 结构：`{ name, title, category, interaction, keywords, animation }`；由审计的 `error.schema` 结构校验兜底（仓库目前没有独立 `validate` 函数，不假设它存在）。
- `--install` 后建议执行 `icons:gen` / `icons:check` 验证 catalog 与 `data/` 一致。

### 8.2 审计

```bash
pnpm --filter @motion-effects/icons icons:audit -- --file out/spark.json --out check-out/spark
# 或按已安装图标名
pnpm --filter @motion-effects/icons icons:audit -- --name heart --out check-out/heart
```

- `--file` 或 `--name` 二选一；`--samples` 默认 24；`--min-score` 默认 80；`--recipe` 可显式指定配方用于额外规则；无 recipe 时按通用规则审计。图标自带的 `interaction` 从数据文件读取，`--interaction` 可覆盖。
- 退出码：通过 0，未通过 1。

## 9. 测试与验收

`packages/icons/tests/forge/`（vitest，Node 环境）：
1. `svg-path`：M/L/H/V/C/S/Q/T/Z/A 转三次贝塞尔结果、圆弧半圆/象限弧、多子路径、非法命令报错。
2. `parse-svg`：`rect`（含 `rx/ry`）/`circle`/`line`/`polygon`、`viewBox` 等比缩放居中、fill/stroke 继承与 `none`/`transparent`、内联 `style`、hex/rgb 颜色、evenodd、transform 烘焙；`<text>`/渐变/`stroke-dasharray`/`class` 抛错。
3. `build-lottie` + 5 配方：输出结构字段完整、`fr=30/w=h/op` 正确、关键帧时间单调在 `[0,op]`、层锚点正确；用现有播放器在 jsdom 渲染无异常；`draw` 对纯填充 SVG 报错；`pop/pulse/swing` 在末帧回到 100% 缩放/0°。
4. `audit`：5 个配方的示例图标全部通过（`score >= 80`、无 error）；构造超大幅度的 bounce 触发 `outOfBounds`；无动画静态 Lottie 触发 `still`；坏关键帧/坏结构触发 `error.schema`/`error.render`；已有图标 `heart` 可审计且产出报告文件；基线审计现有图标校准 palette/strokeWidth 等阈值。
5. `install`：临时目录写入 data/catalog（保持 minified）、重名拒绝、`--force` 覆盖；输出 JSON 通过 `error.schema` 校验。
6. CLI 冒烟：用 fixture SVG 跑 `icons:forge` 生成文件并跑 `icons:audit`，检查退出码与产物。
7. 视觉验收：至少 10 个代表性 SVG（线框/填充/多路径/内联 style/圆角矩形），覆盖 5 个配方生成并查看接触表；用真实浏览器打开 `sheet.svg` 检查运动帧观感并调整配方默认值；确认无明显跳帧/出界/急停。测试通过不等于观感通过。

验收命令：`pnpm --filter @motion-effects/icons test`、`pnpm --filter @motion-effects/icons typecheck`、根 `pnpm check`（既有 `packages/vue` 测试问题不影响本功能验收时应单独注明）。

## 10. 后续演进（不在第一版）

- 用 Agent 技能包装 CLI：描述图标 → 产出 SVG + 配方 → forge → audit → 报告。
- 增加更多配方：slide、flip、wiggle、shimmer（描边高亮）、draw-pulse 组合。
- 组合修饰层（badge/slash/dot）与主题调色板（参考 kubai 的 layered 生成思路）。
- 导出静态 SVG 首/末帧到文档站或搜索索引。
- 浏览器预览页只做只读画廊（按 recipe/story 过滤），不做编辑器。

## 11. 修订记录（2026-12-18）

实现完成后做了一轮评审，按评审结论改了下面这些；上文各节已同步。

**产出质量（设计稿原先没覆盖）**

1. **`pop` / `draw` 首帧可见**。原先第 0 帧是隐藏的，而 `AnimatedIcon` 触发前停在第 0 帧，图标在第一次悬停前不显示（`hover` 交互移开还会消失，减少动态效果的用户永远看不到）。现在入场配方用保持关键帧（`h: 1`）在第 0 帧停住完整姿态，下一帧隐藏后入场，总时长多 1 帧；`startsAtRest` 全部为 true。
2. **刚性配方共用图标锚点**。原先每层绕自己的 bbox 中心变换，多部件图标会错位（挂锁摆动 12° 时锁梁相对锁体横移约 2 个画布单位）。现在 `bounce` / `pulse` / `swing` 共用整个图标外接框的中心，默认 `stagger = 0`。
3. **幅度按留白收敛**。原先出界只扣 10 分，被裁切也能过（`trash-2` 默认 `bounce` 超 1.67 仍 90 分）。现在生成时把幅度收到留白能容纳的最大值，不足请求幅度 25% 时报错；新增 `--inset` 给满幅图形预留安全区。审计侧出界容差从 0.5 收到 0.05，forge 产物出界单条不过线。

**审计**

4. 新增 `error.blankStart`、`warn.theme`、`warn.heavy`；审计接收 `interaction`，loop 图标的首末帧接缝不再判错。
5. 测量时把图层上的 `clipPath` / `mask` 按外接框近似计入；`motionDelta` 改为双向最近距离；相邻步 path 数变化时不参与跳变比较。现有 300 个图标的基线从 277/300 通过、4 个 `error.empty` 变为 292/300 通过、0 个 error，并用测试锁定。
6. 描边范围、跳变阈值等绝对阈值按画布大小等比缩放（`--size 24`）。

**CLI 与解析**

7. 未知选项报错；`amplitude` 必须非负（`pop --amplitude -150` 会让图标镜像且审计看不出来）；`--title` / `--category` / `--interaction` 写出前就校验；`--no-audit` 与 `--install` 同用时必须加 `--force`。
8. 不再静默改写输入：支持用户单位的 `transform-origin`、`paint-order`、`stroke-miterlimit`、`preserveAspectRatio` 的 `meet` / `slice`、`currentColor` 取 `color`；内联 `style` 里的 `transform`、关键字/百分比 `transform-origin`、`preserveAspectRatio="none"` 报错；没有描边的 `<line>` 不生成图层。
9. 产物坐标保留 3 位小数（体积约减半）；`tests/animated-icon.spec.ts` 不再写死 300 个图标；`check-out/` 进了 `.gitignore`；stdout 只输出图标 JSON。
10. 渐变 / pattern 填充不再直接报错：取第一个可用色标或图案里的第一个纯色近似为纯色，通过 `ForgeSource.warnings` 提示，在线生成面板会显示这条提示。

**还没做**：这几项改动的观感验收（设计稿 §9.7 要求的 10 个代表性 SVG × 接触表）需要在真实浏览器里重做一遍，目前只有测试覆盖。