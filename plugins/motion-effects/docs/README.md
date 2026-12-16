# motion-effects docs

25 个特效的 VitePress 预览站，自动部署到 GitHub Pages。

## 本地

```bash
cd plugins/motion-effects
pnpm install
pnpm dev
```

`dev` / `build` 会先运行 `scripts/sync-assets.mjs`，把技能里的 demos 与 React 源码复制到 `public/`，并校验文件完整性；
接着运行 `scripts/build-sketch-index.mjs` 生成画图搜索的索引（见下）。

## 图标页的画图搜索

`/icons/` 工具栏最右边的「画图搜索」：在画板上画几笔，按形状找出像的图标。引擎是 [`sketch-svg-match`](https://github.com/antfu/sketch-svg-match)（antfu，MIT，零依赖），和 icones 用的是同一个。

```bash
pnpm icons:index            # 只重建索引：public/sketch-index.bin
```

- **索引怎么来**：`scripts/svg-frames.mjs` 用 `@motion-effects/icons` 里的 Lottie 播放器，在 Node 里把每个图标渲染成首帧、末帧、中间帧三张 SVG（不需要浏览器，和页面上看到的逐帧一致）；`scripts/build-sketch-index.mjs` 再把每张 SVG 提成形状特征，序列化成 `public/sketch-index.bin`。300 个图标约 400 条、70 KB，几百毫秒。
- **哪些帧进索引**：首末两帧长得不一样的图标两帧各一条（末帧的 id 带 `#end`），所以开关类的图标画「关」和「开」都找得到。空白的帧不建（`checkmark` 首帧还没画出勾、`loading` 首末两帧都是空的）；首末两帧都空白的退而用中间帧。
- **什么时候重建**：图标数据变了就要重建，`dev` / `build` 会自动跑。产物不进 git；`vitepress preview` 之前要先 `build` 过一次。
- **前端**：`theme/utils/sketchSearch.mjs` 是纯逻辑（笔画 → 候选），`theme/composables/useSketchSearch.ts` 管加载和响应式状态，`theme/components/icons/Sketch*.vue` 是画板、面板和结果卡片。引擎和索引都等到第一次点开才下载。
- **测试**：`tests/*.test.mjs` 用 Node 自带的 `node:test`，根目录 `pnpm test` 会一起跑。除了索引的完整性（每个图标都有条目、id 不重复、体积不涨），还有一组**准确率回归**：照着每一帧描一遍（带手抖），看能不能把原图标找回来。阈值写在该测试里，2026-12-16 的实测是首帧第 1 名 86%、前 5 名 98%，末帧第 1 名 80%、前 5 名 96%。图标变多、取帧方式变了、匹配库升级了，命中率的涨跌都会在这里报出来；如果只是图标变多导致的轻微下降，把阈值调低即可。

## 总览卡片用的预览视频

首页和总览页的卡片里播放的是**预录的循环视频**（和 React Bits / Vue Bits 的做法一致），不在网格里同时跑几十个 WebGL：

```bash
pnpm previews              # 录全部
pnpm previews hold-button  # 只录指定的 id
```

- 用无头 Chrome 打开每个 vanilla 演示，按 `scripts/preview-choreo.mjs` 的编排走一遍指针，再用 ffmpeg 做成无缝循环。
- 产物在 `public/previews/<id>.{webm,mp4,webp}`，清单写到 `.vitepress/data/previews.mjs`；这些文件要提交，线上构建不重新录。
- 需要：系统 Chrome（或 `CHROME_PATH`）、PATH 里的 ffmpeg、`pnpm exec playwright-core install ffmpeg`（一次性）。
- 录完看 `.vitepress/cache/preview-sheet.jpg`（封面总览图）检查取景。

## 构建与预览

```bash
pnpm build
pnpm preview
pnpm test                   # docs 自己的测试（画图搜索）：node --test tests/*.test.mjs
pnpm typecheck
```

## 部署

工作流：`.github/workflows/deploy-motion-effects-docs.yml`

- push 到 `main`（`docs/` 或特效 assets 有改动）或手动触发
- GitHub Pages 首次使用需在 **Settings → Pages → Source** 选择 **GitHub Actions**
- 线上：<https://zardlove1991.github.io/zard-plugin-marketplace/>

`DOCS_BASE` 默认 `/zard-plugin-marketplace/`；仓库改名或自定义域名时，修改工作流默认值或在仓库变量里设置 `DOCS_BASE`。

## 目录

```
docs/
├── .vitepress/
│   ├── config.mts            # 站点配置 / base
│   ├── data/
│   │   ├── effects.mjs       # 25 个特效的共享数据
│   │   ├── icons.mjs         # 图标库页的静态数据：包名、交互方式、安装命令、首页演示的图标
│   │   ├── nav.mjs           # 仓库地址、指南菜单、分类图标
│   │   ├── previews.mjs      # 预览视频清单（脚本生成）
│   │   └── props/<id>.mjs    # 各组件的 props 清单（驱动 Customize / Props 表 / 用法代码）
│   └── theme/
│       ├── Layout.vue        # 应用壳：顶栏 + 侧栏 + 内容区
│       ├── components/       # 首页、总览、卡片、壳，effect/ 详情页部件，icons/ 图标库页
│       ├── demos/            # 详情页里内联渲染的预览台（<Name>Stage.vue）
│       ├── composables/      # 链接、筛选状态、参数值、用法代码生成、复制、画图搜索
│       ├── utils/            # sketchSearch：画图搜索的纯逻辑（构建脚本、测试、前端共用）
│       └── styles/           # tokens / base / shell / browse / landing / effect / icons
├── effects/
│   ├── index.md              # 特效总览（BrowsePage）
│   └── [id].md + paths.mjs   # 动态特效详情页（EffectPage）
├── icons/
│   └── index.md              # 图标库（IconsPage）：`@motion-effects/icons` 的安装步骤与 300 个图标浏览，独立于特效
├── guide/                    # 接入、部署、维护文档
├── live/                     # 需要独占文档的实时预览页（iframe 承载）
├── public/                   # logo 与 previews/（预录视频）；sketch-index.bin 由脚本生成，不进 git
├── scripts/                  # sync-assets / record-previews / preview-choreo / build-sketch-index / svg-frames
└── tests/                    # 画图搜索的测试（node:test）：纯逻辑 + 索引完整性 + 准确率回归
```