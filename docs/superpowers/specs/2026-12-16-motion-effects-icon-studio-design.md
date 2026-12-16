# Motion Effects 本地图标编辑器（Icon Studio）设计

- 日期：2026-12-16
- 状态：已批准（2026-12-16）
- 范围：`plugins/motion-effects/docs`

---

## 1. 意图与原因

用户是 motion-effects 插件作者，需要一个「类似 icones、但能编辑帧」的**本地可视化图标编辑器**。当前背景：

- 之前讨论「设计动画图标去哪做 / 怎么加入库」时，外部在线工具（LottieFiles 的 SVG to Lottie / Lottielab 等）使用体验差，且产物能否被本包的精简播放器正确渲染从未实测。
- antfu 的 icones 只做图标的检索/导出（本地模糊搜索 + 打包字体），不提供创作与帧编辑能力；它解决的是「找图标」，不是「做图标」。
- 本包的播放器（vendored 自 react-useanimations）只支持纯形状图层的 Lottie，且表达式仅认 `loopOut()`/`wiggle()`。外部工具生成的 Lottie 很容易踩到不支持的特性。

在仓库内自做一个编辑器，产物天然满足本包的渲染规格，最可控；也省去在多个外部工具间搬运数据的痛苦。

## 2. 目标 / 非目标 / 反目标

### 目标

1. 在文档站新增 `/studio/` 页面，可从现有 300 个图标中选一个进入编辑。
2. 三类编辑能力：① 拖动路径顶点改形状；② 调整关键帧时序；③ 改描边/填充色。
3. 浏览器内即时预览：编辑后重建播放器，停在当前帧看结果。
4. 导出符合 `data/<name>.json` 格式的 Lottie JSON（下载 / 复制），并给出明确的入库步骤。
5. 纯逻辑（矩阵、collector、颜色换算、序列化）抽到 `.mjs`，用 `node:test` 覆盖，含 round-trip 断言。
6. 视觉沿用文档站现有的 `.me-*`、`--me-lime`、`.studio` 体系，不另起一套。

### 非目标

- 空白画布新建图标。
- 完整 Lottie 树编辑（增删图层、改 shape 类型、改表达式曲线）。
- 浏览器直接写仓库文件。
- 撤销/重做栈。

### 反目标

- 做成一个通用 Lottie 编辑器——本编辑器服务于「改本包现有图标」这一具体任务，刻意收窄范围以保轻量、可控。
- 改动 vendored 播放器（`packages/icons/src/lottie/player.js`）——保持与上游可 diff。

## 3. 关键技术依据（已核实代码）

- 播放器是**单向**的：Lottie JSON → SVG，没有反向生成器。`loadAnimation` 把活的 `<svg>` 插进容器，`goToAndStop(frame)` 后可读 `renderer.svg`。
- **关键帧在构造时被 `.map()` 复制**（`player.js:379`/`414`）：改 `t`/颜色后必须重建 player 才生效；静态路径的 `v` 数组是共享引用。统一走「改数据 → 重建 player」单一通路。
- DOM 是**倒序 append**（`player.js:834`/`1008`）：数据层 `i` 对应可渲染子节点的倒序位；`gr` 同理。据此定位 layer/group 的 `<g>` 并读其 `transform`。
- 颜色靠 `injectStyles` 注入的 `[data-motion-icon]` + CSS 变量覆盖（`player.js:1219`）。**编辑器舞台不能带 `data-motion-icon`、不调 `injectStyles`**，否则 JSON 里的颜色改了看不到——这是刻意偏离 `AnimatedIcon` 主题色的行为。
- 全库几何都是贝塞尔路径 `sh`（`{i,o,v,c}`），无 `el/rc/sr`；顶点大多静态（974 个 `sh` 中仅 49 个带顶点关键帧），动画主要来自 `tm` 与 layer 的 `p/r/s/o` 关键帧。
- 入库链路：`data/<name>.json` + `catalog.json` 加条目 → `pnpm icons:gen`（双向校验 + 生成 loaders）→ `pnpm icons:index`（重建画图索引）→ `pnpm build`。

## 4. 架构与数据流

### 路由

`docs/studio/index.md`，frontmatter `sidebar:false / aside:false / outline:false / editLink:false`（与 `icons/index.md` 一致），模板挂全局组件 `<IconStudioPage />`。在 `theme/index.ts` 注册并新增 `studio.css` 导入；`SiteHeader.vue` 加「编辑器」入口。

### 组件树

```
IconStudioPage.vue            页面壳
└─ IconStudio.vue             唯一状态持有者（对标 IconBrowser.vue）
   ├─ StudioPicker.vue        选图标（复用 catalog.ts 的 ICONS/findIcon）
   ├─ StudioStage.vue         预览容器 + 覆盖层 SVG（顶点手柄）
   ├─ StudioTimeline.vue      当前帧拖动 + 关键帧拖动
   ├─ StudioInspector.vue     路径/顶点/颜色列表
   └─ StudioExport.vue        导出 + 入库步骤
```

`IconStudio` 持有 `working`（`structuredClone(loadAnimatedIcon(name))` 的工作副本，唯一真源）、`frame`、`mode`、`target{layerIdx,groupIdx,shapeIdx,vertexIdx}`、`editRevision`、`dirty`。

### 数据流

```
选名字 → loadAnimatedIcon → structuredClone → working
      → rebuildPlayer(): destroy → loadAnimation({animationData: working.animation})
      → player.goToAndStop(frame) → 读 DOM 里 layer/group 的 <g transform>
      → 纯矩阵算出顶点在 32×32 画布的位置 → 覆盖层画手柄
编辑顶点/时序/颜色 → 直接改 working → editRevision++
      → watch(editRevision) → rebuildPlayer → goToAndStop(frame) → 重算手柄
拖时间轴 → 只 watch(frame) → goToAndStop，不重建
导出 → {...meta, animation: working.animation} → JSON.stringify（minified）
```

SSR 安全：`useStudioPlayer` 只在 `onMounted` 里 `await import('@motion-effects/icons/lottie')`；`loadAnimatedIcon` 本身异步动态 import，SSR 阶段只渲染占位。

## 5. 坐标系方案

用一层 `<svg viewBox="0 0 32 32">` 覆盖在预览容器上画手柄，手柄位置来自**读取播放器已写好的 `<g transform>`**（复用它算好的关键帧/缓动），不重复实现缓动、也不把 path 反查回数据。矩阵统一 6 元素 `[a,b,c,d,e,f]`，`x'=a·x+c·y+e`（与 `player.js:60`、`svg-frames.mjs:53` 一致）。

1. `locateTargets(svg, animation)`：实测 DOM 为 `svg > defs + g[root]`，root 的直属 `<g>` 即各图层（倒序对应 `layers`），图层 `<g>` 内是 `g[group.tr] > path`。据此定位图层与其中的静态 `sh`；遇 mask/parent/预合成标记为不可编辑。
2. `matrixForPath(path)`：沿 path 元素的祖先 `<g>` 链，从根到 path 把各自 `getAttribute('transform')` 的 `matrix(...)` 依次累乘（纯函数，思路同 `svg-frames.mjs:101 collectPaths`）。**path 的 `d` 用的是 sh 原始顶点坐标，没有烘进矩阵**——所以顶点→画布全靠这条祖先链矩阵（2026-12-16 用 jsdom 渲染 `heart.json` 验证）。
3. 正向画手柄：`canvasPt = apply(M, v[i])`。反向改顶点：`local = apply(invert(M), canvasPt)`，写回 `sh.ks.k.v[i]`，保留 2 位小数。
4. 命中在覆盖层 `<circle>` 手柄上，指针采集范式复制 `SketchPad.vue:75-99`（`setPointerCapture` + `getCoalescedEvents` + 左键过滤）。
5. 只对 `ty:4` 普通图层开放；3 个预合成图标（download / chevron-right / twitter）可预览不可编辑。

## 6. 三项编辑能力

- **顶点**：改静态 `sh.ks.k.v[i]`（覆盖 925/974）；动画路径（49 个）禁用拖动并提示；拖动中 rAF 节流重建。
- **时序**：`collectKeyframes(animation)` 扁平化所有 `{a:1,k:[...]}`（layer 的 o/r/p/s/a、sh.ks、tm 的 s/e/o、st/fl 的 c/o/w），JSON 路径式 id 定位；拖动 marker 改 `k[idx].t`，约束 `ceil(ip)≤t≤floor(op)` 且严格介于相邻帧之间；只改 `t`，不增删、不改缓动。
- **颜色**：`collectStyles(animation)` 收集所有 `st/fl` 的 `c.k`；`<input type="color">` + alpha 滑块，hex ↔ `[r,g,b,a]` 纯函数换算；舞台不套 CSS 变量，看到的就是 JSON 原色。
- 导出前 `validateExport`：`w/h=32`、`fr=30`、仅 `ty:4`、shape 仅 `gr/sh/tm/st/fl/tr/mm`、表达式仅 `loopOut()/wiggle()`；只警告不阻断。

## 7. 关键文件

**必须新建**：`docs/studio/index.md`；`theme/components/studio/` 下 6 个组件（Page/Studio/Picker/Stage/Timeline/Inspector/Export）；`theme/composables/useStudioPlayer.ts`；`theme/utils/lottieStudio.mjs`（+ `.d.mts`）；`theme/styles/studio.css`；`docs/tests/lottieStudio.test.mjs`。

**必须修改**：`theme/index.ts`（注册 + CSS 导入）、`theme/components/SiteHeader.vue`（导航入口）。

**可选增强（不在第一版）**：`IconsPage.vue`/`IconDetail.vue` 加「编辑此图标」跳转（`?name=`）、`SiteSidebar` 入口、`docs/scripts/apply-studio-export.mjs`（下载 JSON 自动写回 data+catalog）、撤销/重做栈、动画路径顶点编辑。

**明确不改**：`packages/icons/src/lottie/player.js`（vendored）。

## 8. 可复用

- `loadAnimatedIcon`（`packages/icons/src/registry.ts`）— 编辑器数据源
- `loadAnimation`/`renderer.svg`/`goToAndStop`/`destroy`（player.js）— 只读 svg，不调 `injectStyles`
- `ICONS`/`findIcon`/`CATEGORY_LABELS`（`theme/components/icons/catalog.ts`）— 选择器
- `useCopy`（`composables/useCopy.ts`）— 复制 JSON / catalog 条目 / 命令
- `useHref`、`withBase` — 导航与静态资源
- `SketchPad.vue:75-99` 指针采集范式；`svg-frames.mjs` 的 `parseMatrix`/`pathToPolylines`/`visiblePaths`（测试用，Node-only 勿整文件引入浏览器）
- `base.css` 的 `.me-*`、tokens 的 `--me-lime*`、landing.css 的 `.studio/.tok-*`

## 9. 导出与入库

导出 `JSON.stringify({name,title,category,interaction,keywords,animation})`（minified，与 `data/<name>.json` 一致）。三种出口：Blob 下载 `<name>.json`、复制 JSON、复制 catalog 五字段条目 + 入库命令清单。改名字时校验 kebab-case 且不与 `ICONS` 重名。

UI 给出人工衔接步骤（浏览器不写仓库，是有意设计）：① 放进 `packages/icons-data/data/<name>.json` ② `catalog.json` 加 5 字段条目（提供可复制片段）③ `pnpm icons:gen` ④ `pnpm icons:index` ⑤ `pnpm build`/`pnpm check`。

## 10. 测试

`docs/tests/lottieStudio.test.mjs`（node:test）：① 矩阵乘/逆/应用 `apply(invert(M),apply(M,p))≈p`；② `collectKeyframes` 真实 `check.json` + `t` 的 clamp；③ 颜色换算往返误差 < 0.01；④ `d`→顶点解析取回原始 `v`；⑤ **round-trip（核心）**：改 `v[i]` → 重建 player → `goToAndStop` → `renderer.svg.outerHTML` → `visiblePaths` 得 matrix+d → 解析 v → 双向断言；⑥ DOM 定位器倒序映射与不可编辑标记。

## 11. 有意偏离 / 第一版不做

1. 不做空白新建、完整 Lottie 树/表达式编辑；`x` 原样保留。
2. 顶点只支持静态 `sh`（925/974）；动画路径（49）禁用拖动；时序只改现有 `t`。
3. 只编辑 `ty:4` 普通图层；预合成/mask/parent/3D 图层只预览。
4. 颜色预览是 JSON 原色，非 `AnimatedIcon` 的 CSS 主题色（为让颜色编辑可见而刻意偏离）。
5. 浏览器不写仓库，入库是下载+复制的半自动衔接。
6. 无撤销/重做栈，只有「重置到原图标」。
7. `tm` 修剪可能隐藏顶点，覆盖层仍画全部原始 `v`，不做 trim 感知。
8. 顶点移出 32×32 不自动收敛，导出校验只警告。
9. 所有数据改动走 `editRevision → rebuild` 单一通路。
