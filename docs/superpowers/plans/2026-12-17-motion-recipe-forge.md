# Motion Recipe Forge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 `packages/icons/scripts/forge/` 内实现「SVG → 参数化 Lottie 动效图标」生成器与自动自检，第一版支持 5 个配方（draw/pop/bounce/pulse/swing）与 `icons:forge` / `icons:audit` 两个 CLI，不修改现有图标与播放器。

**Architecture:** 纯函数分三层：`svg-path`/`parse-svg` 把 SVG 归一化为 `ForgeSource`；`recipes + build-lottie` 输出本包播放器子集的 `LottieAnimationData`；`audit` 用 jsdom + 现有播放器采样渲染、测量包围盒/描边/运动并评分出报告。CLI 负责参数、写出与可选安装到 icons-data。

**Tech Stack:** Node ESM、jsdom（已有 devDependency）、现有 `packages/icons/src/lottie/player.js`、vitest（已有）。

**Spec:** `docs/superpowers/specs/2026-12-17-motion-recipe-forge-design.md`

## Global Constraints

- 工作目录：`plugins/motion-effects`。
- 不改 `packages/icons/src/lottie/player.js`，不改现有 300 个图标数据与 `catalog.json` 既有条目。
- 新增代码只放 `packages/icons/scripts/forge/`、两个入口脚本 `packages/icons/scripts/forge.mjs` / `audit-icons.mjs`、测试 `packages/icons/tests/forge/` 与 `packages/icons/tests/fixtures/forge/`；`@motion-effects/icons` 的 `src/index.ts`、`loaders.ts` 与发布 `files` 不变。
- 输出 Lottie 必须能被现有 `loadAnimation` 渲染：只用 `ty:4` 层与 `gr/sh/tm/st/fl/tr` 形状、`ks` 的 `o/r/p/a/s`；`fr=30`、`ip=0`、`op=frames`、`w=h=size`。
- 颜色分量用精确 `hex / 255`，不取整；默认黑色 `[0,0,0,1]`；`fl.r` 在 evenodd 时用 2，否则 1。
- 动画属性关键帧：`a:1, k:[{ t, s, i?, o? }, ...]`，最后一项只带 `t/s`；时间单调递增且落在 `[0, op]`；**每个非末尾关键帧自己同时带 `o` 与 `i`**（两者 `{x:number[],y:number[]}`，长度等于值分量数），因为播放器 `vectorAt` 用当前帧的 `key.o` / `key.i` 计算到下一帧缓动；不要把 `i` 按标准 Lottie 拆到下一帧。
- 图层数组顺序与 SVG 文档顺序相反（`layers[0]` 最上层）；播放器 `fl.r === 2` 支持 evenodd；`draw` 多子路径由播放器按各 `sh` 分别 trim，即同时按比例绘制。
- 第一版一个图标只套一个配方、所有图层一起运动，交错只是固定帧延迟；不实现分部件编排。
- data 与 catalog JSON 均为**单行 minified**；`icons` 包只有 `icons:gen` / `icons:check`，`icons:index` 属于 `motion-effects-docs` 包；仓库没有现成 `validate` 函数，由审计的 `error.schema` 做结构校验。
- 审计不使用浏览器、不新增依赖；用 jsdom 渲染现有播放器采样帧；输出 `findings.md` / `report.json` / `sheet.svg`。
- 所有 CLI 默认在 audit 有 error 或低于 `--min-score`（默认 80）时非零退出，且不写出/安装。
- 提交信息风格：`feat(motion-effects): …`，中文；`dist/` 不入库。
- 遵循测试先行：每个 Task 先写失败测试，再实现，再跑绿。

## File Structure

```
packages/icons/scripts/forge/
  svg-path.mjs          # SVG d 解析 → 三次贝塞尔子路径
  parse-svg.mjs         # SVG 文本 → ForgeSource（样式/变换/viewBox/形状）
  lottie-keyframes.mjs  # 缓动 token、关键帧与属性构造
  build-lottie.mjs      # ForgeSource + recipe → LottieAnimationData
  recipes/
    index.mjs           # 注册表 + 通用参数解析/交错
    draw.mjs pop.mjs bounce.mjs pulse.mjs swing.mjs
  audit/
    render.mjs          # jsdom + player 采样帧
    geometry.mjs        # 帧 SVG → 路径采样、mats、bbox、描边/颜色
    audit.mjs           # 规则、评分、findings
    report.mjs          # findings.md / report.json / sheet.svg
  install.mjs           # 写入 data + catalog
packages/icons/scripts/forge.mjs
packages/icons/scripts/audit-icons.mjs
packages/icons/tests/fixtures/forge/spark.svg
packages/icons/tests/fixtures/forge/fill-only.svg
packages/icons/tests/forge/*.test.mjs
```

---

### Task 1: SVG 路径解析与几何转换

**Files:**
- Create: `packages/icons/scripts/forge/svg-path.mjs`
- Test: `packages/icons/tests/forge/svg-path.test.mjs`

- [ ] **Step 1: 写失败测试**

测试约定：`parseSvgPath(d)` 返回 `[{ closed, vertices: [{ v:[x,y], i:[dx,dy], o:[dx,dy] }] }]`，`v` 是顶点绝对坐标，`i/o` 是相对 `v` 的入/出控制点偏移；直线控制点偏移为 `[0,0]`；`pathToCubic(point)` 可把单点转成无控制点子路径。覆盖：
- `M0,0 L10,0 L10,10 Z` → 1 个 closed 子路径，3 个顶点，直线 `i/o` 为 `[0,0]`
- `M0,0 C0,5 5,10 10,10` → 第二个顶点 `v=[10,10], i=[-5,0]`
- `M0,0 Q5,10 10,0` → 转成三次：`o=[10/3, 20/3]`、`i=[10-10/3, 20/3]`
- `M0,0 S5,5 10,0` 平滑接续、`M0,0 T10,0` 平滑二次
- `M0,0 H10 V10 h-10 z` 相对命令与闭合
- 圆弧：`M0,10 A10,10 0 0 1 20,10` 半圆产生 2 个 cubic 段且终点 `[20,10]`；`A` 大弧/扫描方向
- 多子路径 `M0,0 L1,0 M2,0 L3,0` → 2 个子路径
- 非法输入如 `M0,0 X` 抛错

- [ ] **Step 2: 跑失败测试**

Run: `cd plugins/motion-effects && pnpm --filter @motion-effects/icons test -- tests/forge/svg-path.test.mjs`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 `svg-path.mjs`**

实现：
- tokenizer 支持逗号/空白/负号/科学计数与 `M/m L/l H/h V/v C/c S/s Q/q T/t A/a Z/z`；
- 全部输出三次贝塞尔：`L/H/V` 直线；`Q/T` 二次转三次（控制点 `C1 = P0 + 2/3(Q-P0)`，`C2 = P1 + 2/3(Q-P1)`）；`S` 反射上一 `C/S` 控制点；`A` 按 SVG 端点参数化转中心参数化（`rx/ry/x-axis-rotation/large-arc/sweep/x/y`），每段最多 90°，用 `k = 4/3 * tan(Δθ/4)` 生成 cubic；
- 闭合 `Z` 时若末点与首点过近合并该顶点（避免重复顶点），否则置 `closed: true` 且不额外添加顶点（首尾由 `closed` 表达）；
- 提供 `shapeToPath(element)` 辅助：`rect/circle/ellipse/line/polyline/polygon` → 子路径数组（圆/椭圆使用 `k=0.5522847498` 的四段 cubic）。

- [ ] **Step 4: 跑测试确认绿**

Run: 同上
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add plugins/motion-effects/packages/icons/scripts/forge/svg-path.mjs plugins/motion-effects/packages/icons/tests/forge/svg-path.test.mjs
git commit -m "feat(motion-effects): 新增 SVG 路径转 Lottie 几何工具"
```

---

### Task 2: SVG 解析与归一化

**Files:**
- Create: `packages/icons/scripts/forge/parse-svg.mjs`
- Test: `packages/icons/tests/forge/parse-svg.test.mjs`

- [ ] **Step 1: 写失败测试**

`parseSvg(svgText, { size = 32 })` 返回 `ForgeSource`（见 spec §4.2）。测试：
- `<svg viewBox="0 0 24 24"><path d="M2 2H22V22H2Z" fill="none" stroke="currentColor" stroke-width="2"/></svg>` → 路径缩放到 32×32，`style.fill === null`、`stroke = [0,0,0,1]`、`strokeWidth ≈ 2.6667`、未写 linecap 时 `lineCap='butt'`；显式 `stroke-linecap="round"` 才为 `round`
- 省略 `fill` 且无 stroke → 默认黑色填充 `[0,0,0,1]`；`fill="none"` 或 `fill="transparent"` → null
- `fill="#ff0000"`、`stroke="rgb(0, 128, 255)"`、`rgba(0,0,0,0.5)` → 正确 0–1 分量（精确除法）
- **内联 `style="fill:none;stroke:#000;stroke-width:2"`** 生效，且元素自身 presentation attribute 与 style 的优先级按 SVG（style 优先）
- `rect`（含 `rx/ry` 圆角）、`circle`、`ellipse`、`line`、`polyline`、`polygon` 生成子路径且 bbox 合理
- `viewBox="0 0 24 24"` 等比缩放居中：非方形 `viewBox="0 0 48 24"` 居中
- `<g fill="none" stroke="#000" stroke-width="2" transform="translate(2 3)"><path .../></g>` 继承与变换烘焙
- `fill-rule="evenodd"` → `fillRule === 'evenodd'`
- `<text>`、`<style>`/带 `class` 元素、`<use>`、`<mask>`、`stroke-dasharray`、`fill="url(#g)"`、未知颜色抛错
- 多元素保持文档顺序

- [ ] **Step 2: 跑失败测试**

Run: `pnpm --filter @motion-effects/icons test -- tests/forge/parse-svg.test.mjs`
Expected: FAIL

- [ ] **Step 3: 实现 `parse-svg.mjs`**

用 `JSDOM` 解析（`new JSDOM(svgText, { contentType: 'image/svg+xml' })`，解析错误处理）；深度遍历 `svg` 子元素，维护继承样式（presentation attrs + 内联 `style`，style 优先）与祖先变换（`translate/scale/rotate/matrix/skewX/skewY` 组合成 2D 矩阵），把矩阵烘焙到子路径顶点与控制点（描边宽度按矩阵平均缩放）；圆形/椭圆/圆角矩形转三次贝塞尔；按 `viewBox`（缺省取 `width/height`，再缺省 24）计算等比缩放 + 居中偏移到 `size`；过滤 invisible/display none/opacity 0；对 `style` 标签、`class`、不支持的标签/属性（`stroke-dasharray`、渐变 url 等）抛可读错误；为每个路径计算含描边半宽的 bbox；输出 `ForgeSource`。

- [ ] **Step 4: 跑测试确认绿**

Run: `pnpm --filter @motion-effects/icons test -- tests/forge/parse-svg.test.mjs`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add plugins/motion-effects/packages/icons/scripts/forge/parse-svg.mjs plugins/motion-effects/packages/icons/tests/forge/parse-svg.test.mjs
git commit -m "feat(motion-effects): 新增 SVG 归一化解析"
```

---

### Task 3: 关键帧构造、5 个配方与 Lottie 组装

**Files:**
- Create: `packages/icons/scripts/forge/lottie-keyframes.mjs`
- Create: `packages/icons/scripts/forge/build-lottie.mjs`
- Create: `packages/icons/scripts/forge/recipes/{index,draw,pop,bounce,pulse,swing}.mjs`
- Test: `packages/icons/tests/forge/build-lottie.test.mjs`

- [ ] **Step 1: 写失败测试**

- 关键帧构造：`staticProp(value)` → `{a:0,k:value}`；`animatedProp(frames)` 首末与中间结构正确（**每个非末尾关键帧同时含 `o` 与 `i`**，末项无）；标量控制点长度 1、向量按分量长度；重复时间抛错。用现有播放器 `vectorAt` 的实际语义验证缓动生效（非首尾线性）。
- 每个配方对 fixture（描边路径与填充路径）生成：
  - `fr===30`, `ip===0`, `w===h===32`, `op>=2`, `layers.length===paths.length`
  - 所有层 `ty===4`、`ind` 唯一；`layers` 顺序与 `paths` 相反
  - 所有动画属性关键帧 `t` 单调、最后一个 `t <= op`、所有数值有限
  - `op === F + (layers - 1) * stagger`（默认 stagger=1）
  - 用现有 `loadAnimation` 在 jsdom 渲染到 `totalFrames - 1` 不抛错，SVG 含 `<path>`
- 配方行为断言：
  - `draw` 仅描边 SVG 成功，组内有 `tm` 且 `e` 末关键帧 `s=[100]`；纯填充 SVG 抛错
  - `pop` 末帧 `s` 为 `[100,100]`/含 100，`o` 末帧 100；`pulse` 末帧 scale 100；`swing` 末帧 `r` 为 0；`bounce` 末帧 `p.y === pivot.y`
  - `--amplitude` 修改影响对应配方峰值（pop scale > 100，swing 旋转峰值 = amplitude，bounce 位移峰值 = amplitude）
- 颜色/样式：黑色默认；stroke 映射 `w/lc/lj`；fill `r` 在 evenodd 为 2；多子路径生成多个 `sh` 项

- [ ] **Step 2: 跑失败测试**

Run: `pnpm --filter @motion-effects/icons test -- tests/forge/build-lottie.test.mjs`
Expected: FAIL

- [ ] **Step 3: 实现 `lottie-keyframes.mjs`**

提供：
- `EASINGS = { easeOut: [0.22, 1, 0.36, 1], easeInOut: [0.65, 0, 0.35, 1], easeIn: [0.55, 0, 1, 0.45] }`
- `keyframes(points, { dims })`：`points = [{ t, s, ease }]`，`s` 为数字或数组；`ease` 应用到该关键帧到下一帧的区间，转成 `o:{x,y}` 与下一帧 `i:{x,y}`（按分量展开）；自动取整 t 到 3 位、保证严格递增；末帧无 `i/o`。
- `prop(value)` / `propKeyframes(points, dims)` 返回 Lottie 属性对象（静态/动画）。
- `shiftFrames(points, offset)` 帮助交错。

- [ ] **Step 4: 实现配方与 `build-lottie.mjs`**

- 配方接口：`{ id, title, defaultDuration, defaultAmplitude, restFrame: 'last', restAtEnd, requiresStroke?, build(ctx) }`，`ctx = { layer, layerIndex, layerCount, delay, durationFrames, amount, pivot, source }`。
- 各配方按 spec §6 的轨道与默认参数写层 `ks.o/s/p/r` 或组内 `tm`；`draw` 在 `build-lottie` 前校验所有路径 `style.fill === null && style.stroke`，否则抛可读错误。
- `buildForgeAnimation(source, { recipe, duration, amplitude, stagger })`：
  - 调 `getRecipe(recipe)`；
  - 为每个 `ForgePath` 生成 layer（锚点/定位为 bbox 中心；`o/r/p/a/s` 初始静态）；组装 `sh`/`tm`/`fl`/`st`/`tr`；
  - 图层数组按 `paths` 倒序；配方按文档顺序（`paths` 顺序）计算 delay；
  - 返回 `{ animation, recipeMeta: { id, durationFrames, stagger, layers } }`（或附加 `meta` 由 CLI 使用）。

- [ ] **Step 5: 跑测试确认绿**

Run: `pnpm --filter @motion-effects/icons test -- tests/forge/build-lottie.test.mjs`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add plugins/motion-effects/packages/icons/scripts/forge/lottie-keyframes.mjs \
        plugins/motion-effects/packages/icons/scripts/forge/build-lottie.mjs \
        plugins/motion-effects/packages/icons/scripts/forge/recipes \
        plugins/motion-effects/packages/icons/tests/forge/build-lottie.test.mjs
git commit -m "feat(motion-effects): 新增动效配方与 Lottie 组装"
```

---

### Task 4: 审计渲染、几何测量与规则评分

**Files:**
- Create: `packages/icons/scripts/forge/audit/render.mjs`
- Create: `packages/icons/scripts/forge/audit/geometry.mjs`
- Create: `packages/icons/scripts/forge/audit/audit.mjs`
- Test: `packages/icons/tests/forge/audit.test.mjs`

- [ ] **Step 1: 写失败测试**

- `renderFrames(animation, { samples: 12 })` 返回 `samples` 个 `{ frame, svg, stats }`，无 NaN/undefined；`samples>=2`。
- `geometry`：对 `heart`/`check` 帧能测到有限 bbox、中心、描边宽度、颜色；隐藏/空路径不计数。
- `auditIcon(animation, { recipe: 'pop', name: 'x', ... })` 对 5 个配方示例均 `passed === true`、`score >= 80`、无 `error` finding。
- 负例：
  - 超大幅度 bounce（amplitude 20）→ 含 `warn.outOfBounds`
  - 无动画静态 Lottie（所有层静态）→ 含 `warn.still`、`passed` 取决于阈值/错误? `still` 是 warn，按默认 min-score 80 会因 25 分导致不足 80 → `passed === false`（测试按 `score < 80` 断言）
  - 注入 `NaN` 或非单调 keyframe → 含 error（`error.render` 或 `error.keyframes`）且 `passed === false`
  - `heart` 已有图标无 recipe 审计：正常产出 score/findings，不抛错
  - 尺寸/中心偏移：手工构造只占角落的小路径 → `warn.offCenter`/`warn.small`
  - `warn.strokeWidth`：合成不同线宽路径触发
  - `warn.jump`：手工构造跳变 keyframe 触发
  - `warn.abruptEnd`：配方声明 restAtEnd 但末段大位移触发

- [ ] **Step 2: 跑失败测试**

Run: `pnpm --filter @motion-effects/icons test -- tests/forge/audit.test.mjs`
Expected: FAIL

- [ ] **Step 3: 实现 `render.mjs` 与 `geometry.mjs`**

- `render.mjs`：一次 JSDOM + 全局 document，每帧用 `loadAnimation({ container, animationData, autoplay:false })`，`goToAndStop(frame)` 读取 `renderer.svg.outerHTML`，`destroy`；normalize clip id；返回 frame/SVG/dom 文本。对同一 animation 可逐帧重挂或一个 player 多次 `goToAndStop`（使用同一 player 逐帧切换更接近真实且快，注意采样后 destroy）。
- `geometry.mjs`：解析帧 SVG DOM（jsdom）：遍历 `svg > g`，累积 `matrix(...)` 变换与透明度；对每个可见 `path` 解析 `d`（M/L/C/Z，播放器只输出这些），采样曲线成点并应用矩阵，计算包围盒；读取 `stroke`/`fill`/`stroke-width`/`stroke-opacity`/`fill-opacity`，累计画布单位线宽（乘矩阵缩放）与生效颜色；输出 `{ bounds, center, size, pathCount, strokeWidths, colors, signature }`。`signature` 可用去 clip id、矩阵归一化后的 svg 字符串（保留数值）。

- [ ] **Step 4: 实现 `audit.mjs`**

按 spec §7.2 实现全部规则与权重，`FINDINGS` 常量集中定义；`auditIcon(animation, opts)` 返回 `{ name, recipe, score, passed, samples, findings, frames }`；`passed = !findings.some(f => f.severity === 'error') && score >= minScore`。
- 先做 `validateAnimation(animation)` 结构校验（顶层 `fr/ip/op/w/h/layers`、层 `ty`、关键帧时间单调且在 `[0, op]`、数值有限），失败产出 `error.schema`。
- 每帧计算**画布空间**可见几何采样点：模拟/累加 SVG 中的 layer/group transform；签名 `geometrySignature` 基于规范化几何+样式（不含 clip id、不含未烘焙 transform 字符串）；圆形绕中心纯自转几何不变 → 必须被判定为 `still`。
- `motionDelta` = max(按 path 顺序/弧长对齐的画布采样点最大位移，变换矩阵增量换算的等效位移)。`still` 用几何签名；`jump`/`abruptEnd` 用 `motionDelta`，覆盖纯旋转/缩放。`warn.notAtRest` 对从静止开始且回到静止的配方比较首末帧画布几何中心/尺寸容差 2% 或 0.5 单位。
- 现有 300 图标基线审计：至少抽样核对 `palette`/`strokeWidth` 阈值不会大批误报；如合理多色/多线宽图标被扣到门槛以下，调整规则为仅对生成源单色/单线宽时生效或降低权重，并在测试中锁定。

- [ ] **Step 5: 跑测试确认绿**

Run: `pnpm --filter @motion-effects/icons test -- tests/forge/audit.test.mjs`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add plugins/motion-effects/packages/icons/scripts/forge/audit \
        plugins/motion-effects/packages/icons/tests/forge/audit.test.mjs
git commit -m "feat(motion-effects): 新增图标动效自动审计"
```

---

### Task 5: 报告产物、安装与 CLI

**Files:**
- Create: `packages/icons/scripts/forge/audit/report.mjs`
- Create: `packages/icons/scripts/forge/install.mjs`
- Create: `packages/icons/scripts/forge.mjs`
- Create: `packages/icons/scripts/audit-icons.mjs`
- Create: `packages/icons/tests/fixtures/forge/spark.svg`
- Create: `packages/icons/tests/fixtures/forge/fill-only.svg`
- Test: `packages/icons/tests/forge/cli.test.mjs`
- Modify: `packages/icons/package.json`（scripts 增加 `icons:forge` / `icons:audit`）

- [ ] **Step 1: 写失败测试**

- `writeReport(result, frames, outDir, { keepFrames })` 写出 `findings.md`、`report.json`、`sheet.svg`；`report.json` 可 parse 且字段完整；`sheet.svg` 含 `<svg` 与采样帧；`--keep-frames` 时写 `frames/frame-00.svg`。
- `installIcon(dataJson, { dataDir, catalogPath, force })`：向临时 dataDir 写 `<name>.json`，向 temp catalog 追加 meta；重名且无 force 抛错；force 覆盖 data 但不重复追加 catalog 条目；catalog 保持 minified JSON。
- CLI 冒烟（用 `child_process.execFileSync` 调 `node scripts/forge.mjs` 与 `node scripts/audit-icons.mjs`，参数用临时目录）：
  - `spark.svg --name spark --recipe pop --out tmp/spark.json` 成功退出且产物含 `animation.layers`、`name: 'spark'`
  - `--recipe draw --svg fill-only.svg ...` 失败退出（stderr 说明仅支持描边）
  - 产出审计目录包含 `findings.md`/`report.json`/`sheet.svg`
  - `icons:audit -- --file tmp/spark.json --out tmp/audit-spark` 成功退出 0；把 `--min-score 101` 时退出 1
  - `icons:forge ... --install` 在临时 `dataDir`/catalog（通过隐藏测试参数 `--data-dir` / `--catalog` 指向临时路径）写入并更新 catalog，重名失败
- `package.json` 含两个脚本。

- [ ] **Step 2: 跑失败测试**

Run: `pnpm --filter @motion-effects/icons test -- tests/forge/cli.test.mjs`
Expected: FAIL

- [ ] **Step 3: 实现 `report.mjs`、`install.mjs`、两个 CLI**

- `forge.mjs` 解析参数（手写简单 argv 解析，支持 `--k v`、布尔 `--install/--force/--no-audit/--keep-frames`），名称/分类/interaction 校验；调用 parse → build → audit → 写 out/install；任何失败打印可读错误到 stderr 并 `process.exit(1)`。`--data-dir`/`--catalog` 默认指向 `packages/icons-data`（测试用覆盖）。
- `audit-icons.mjs` 解析 `--file`/`--name`/`--out`/`--samples`/`--min-score`/`--recipe`；`--name` 读取 `packages/icons-data/data/<name>.json`；输出报告，按 passed 设置退出码。
- `install.mjs`：校验 kebab-case、检查名称冲突、写 data 与 catalog 均为**单行 minified**（`JSON.stringify(data)` / `JSON.stringify(catalog)`）；catalog 中按 name 更新/追加；`--install` 打印正确后续命令（`pnpm --filter @motion-effects/icons icons:gen`、`icons:check`，docs 索引 `pnpm --filter motion-effects-docs icons:index`）。
- `report.mjs`：`sheet.svg` 网格最大 6 列，每格内嵌去掉 `defs`/`clip-path` 的帧内部标记。

- [ ] **Step 4: 跑测试确认绿**

Run: `pnpm --filter @motion-effects/icons test -- tests/forge/cli.test.mjs`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add plugins/motion-effects/packages/icons/scripts/forge \
        plugins/motion-effects/packages/icons/scripts/forge.mjs \
        plugins/motion-effects/packages/icons/scripts/audit-icons.mjs \
        plugins/motion-effects/packages/icons/tests/forge \
        plugins/motion-effects/packages/icons/tests/fixtures/forge \
        plugins/motion-effects/packages/icons/package.json
git commit -m "feat(motion-effects): 图标配方生成与审计 CLI"
```

---

### Task 6: 端到端验证与文档

**Files:**
- Modify: `packages/icons/README.md`（或 `docs/README.md` 视现有内容，增加配方生成/审计用法一节）
- Test: 全量

- [ ] **Step 1: 用真实 fixture 端到端跑一遍**

```bash
cd plugins/motion-effects
node packages/icons/scripts/forge.mjs packages/icons/tests/fixtures/forge/spark.svg \
  --name spark-demo --title "Spark Demo" --category "Shapes & math" \
  --recipe bounce --out /tmp/spark-demo.json
node packages/icons/scripts/audit-icons.mjs -- --file /tmp/spark-demo.json --out /tmp/audit-spark-demo
```

Expected: 退出码 0；报告目录含三个文件；`findings.md` 分数 ≥ 80。

- [ ] **Step 2: 用现有图标 `heart` 审计并抽样校准现有图标**

Run: `node packages/icons/scripts/audit-icons.mjs -- --name heart --out /tmp/audit-heart`
Expected: 正常产出报告（不要求完美分数，但不得抛错）。再写一个临时脚本/命令抽样审计若干现有图标（线框、填充、多色），记录 `palette`/`strokeWidth` 是否误报并调整。

- [ ] **Step 3: 10 个代表性 SVG 的配方矩阵与视觉验收**

在 `packages/icons/tests/fixtures/forge/` 准备至少 5 个代表性 SVG（线框、填充、多路径、内联 style、圆角矩形），至少组合生成 10 个图标（覆盖 5 个配方）；对每个生成结果跑 audit 并产出接触表；用 Playwright/浏览器打开每个 `sheet.svg`（或合成一个查看页）实际检查帧序列，重点看：有无出界、跳帧、急停、全图层一起动是否可接受、默认时长/幅度是否顺眼；按观感调整配方默认参数并重新跑测试。把检查结论（通过/调整项）写入提交说明或 `packages/icons/README.md`。

- [ ] **Step 4: 全量测试与类型检查**

Run: `cd plugins/motion-effects && pnpm --filter @motion-effects/icons test && pnpm --filter @motion-effects/icons typecheck`
Expected: PASS；根 `pnpm check` 的既有 `packages/vue` 问题如仍存在需在结果中注明（另确认本功能新增测试全部执行、无 eslint 错误）。

- [ ] **Step 5: 文档与提交**

在 `plugins/motion-effects/docs/README.md` 或 `packages/icons/README.md` 增加「从 SVG 生成动效图标」小节：两个命令示例、5 个配方、输入 SVG 支持范围与限制（一个配方/全图层、多子路径 draw 同时绘制）、审计产物与通过门槛、`--install` 后续命令（`pnpm --filter @motion-effects/icons icons:gen` / `icons:check`，docs 索引 `pnpm --filter motion-effects-docs icons:index`）。提交：

```bash
git add plugins/motion-effects/packages/icons/README.md plugins/motion-effects/docs/README.md
git commit -m "docs(motion-effects): 图标配方生成与审计用法"
```

---

## Self-Review

- 配方生成 + 自检是核心；测试覆盖解析、构建、播放器渲染、审计正反例与 CLI。
- 不引入运行时新依赖；复用 jsdom、vitest、现有播放器；视觉验收可用现有浏览器工具人工/截图检查。
- 生成图标遵守现有数据格式与播放器子集；不改 vendored 播放器。
- 非目标明确：无 GUI 编辑器、无任意关键帧编辑、无 SVG 滤镜/渐变/text/use；一图标一配方、全图层统一运动；`draw` 多子路径同时绘制。
- 审计指标基于画布空间几何签名与运动增量，覆盖纯旋转/缩放；结构校验 `error.schema` 取代不存在的 `validate`。
- data/catalog 保持单行 minified；命令与脚本归属已核对（`icons:gen`/`icons:check` 属 icons 包，`icons:index` 属 docs 包）。
- 后续 Agent 技能可直接围绕 `icons:forge` + `icons:audit` 包装。

---

## 后续待做（Task 7，暂未实现）

### Task 7: 线上配方预览页（VitePress + GitHub Pages）

**状态：** 待做，本次不实现；已确认需要线上可访问页面，不接受只给本地 `sheet.svg` 或 dev server。

**目标：** 在文档站提供配方效果预览页（建议路径 `/icons/forge`），让用户不安装图标、不污染 `icons-data` 也能在线看到 5 个配方的真实播放效果与帧序列。

**要求：**
- 必须走现有 VitePress 文档站 + `.github/workflows/deploy-motion-effects-docs.yml` 的 GitHub Actions → GitHub Pages 部署；交付时给出线上 URL 与预览路径。
- 内容至少包括：
  - 5 个配方（`draw` / `pop` / `bounce` / `pulse` / `swing`）与代表 SVG 的示例矩阵；
  - 可在浏览器实际播放的 Lottie 预览（复用 `@motion-effects/icons` 的播放器/`AnimatedIcon`）或可切换的接触表（`sheet.svg` / 帧序列）；
  - 每个配方的默认时长、幅度、适用 SVG 类型（填充/纯描边）与限制说明（一图标一配方、全图层统一运动、`draw` 需纯描边且多子路径同时绘制）。
- 示例数据与产物应作为文档站静态示例/脚本生成，不写入正式 `icons-data`；不修改 vendored 播放器。
- 在 `docs/` 下补充入口（导航/图标库页链接）与测试；构建命令 `pnpm build` 及根检查需通过。
- 验收：合入 `main` 触发 Pages 部署后，线上可打开预览页并逐配方查看播放效果；记录线上 URL 与验收结论。