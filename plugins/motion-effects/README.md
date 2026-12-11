# motion-effects

25 个高保真交互动效的接入技能。**Vue 3 优先**，同时保留 React 原件与可直接运行的 HTML 演示。

## 包含什么

| 目录 | 内容 |
|---|---|
| `skills/motion-effects/SKILL.md` | 技能入口：选型 → 移植 → 验收的工作流与硬规则 |
| `skills/motion-effects/references/catalog.md` | 35 个特效的场景、依赖、Vue 难度、关键 API、移植要点 |
| `skills/motion-effects/references/vue-porting.md` | React → Vue 3 映射、SFC 骨架、WebGL / three 生命周期、常见坑 |
| `skills/motion-effects/references/production-checklist.md` | 性能、无障碍、SSR、降级、隐私、交付验收清单 |
| `skills/motion-effects/assets/gallery.html` | 可运行的 gallery：筛选 / 搜索 / iframe 预览 / API 速查 |
| `skills/motion-effects/assets/demos/` | 35 个独立 HTML 演示（vanilla，无构建） |
| `skills/motion-effects/assets/react/` | React 源码（JSX/TSX + CSS）与 `SETUP.md` |
| `docs/` | VitePress 预览站：特效详情、搜索、分类、源码链接；CI 部署到 GitHub Pages |
| `packages/vue/` | Vue 3 实装：`HoldButton` / `SwipeRow` / `SpecularButton` / `TerminalReplay` / `ScrollLockedVideoHero` / `PeakChart` / `GlassyDashboard` / `SplashCursor` + Vitest |

## 特效清单

导航与页面：`PillNav`、`liquid-glass-navbar`、`scroll-locked-video-hero`

卡片与容器：`FlipCard`、`TiltedCard`、`ReflectiveCard`、`GlassSurface`、`glass-folder-cards`、`MagicBento`、`GlassyDashboard`

操作与反馈：`HoldButton`、`SpecularButton`、`SwipeRow`、`RubberSegment`

列表与内容：`AnimatedList`、`signature`、`terminal-replay`

氛围与装饰：`GhostCursor`、`SplashCursor`、`liquid-glass-logo-reveal`、`PaperCrumple`、`GridMotion`

## 在线预览（VitePress + GitHub Pages）

线上地址：<https://zardlove1991.github.io/zard-plugin-marketplace/>

站点在 `docs/`，本地：

```bash
cd plugins/motion-effects/docs
pnpm install
pnpm dev          # 构建前自动同步 demos/source 到 public/
```

- 首页 → 特效总览 → 每个特效的独立预览页（宽预览、自适应/1024/768/375、重载、打开演示）
- 每页含 Vue 移植难度、依赖、关键 API、源码/演示链接与注意事项
- CI：`.github/workflows/deploy-motion-effects-docs.yml`，push `main` 自动构建并部署到 GitHub Pages

> 首次部署需在仓库 **Settings → Pages → Source** 选择 **GitHub Actions**。仓库改名或自定义域名时设置仓库变量 `DOCS_BASE`。
> 部署细节见 `docs/guide/deploy.md`。

## Vue 3 组件（0.1）

已有 8 个完成移植并有 Vitest 覆盖：

- `HoldButton`：长按确认
- `SwipeRow`：滑动操作行
- `SpecularButton`：WebGL 高光按钮
- `TerminalReplay`：终端会话逐字回放
- `ScrollLockedVideoHero`：滚动锁定视频 Hero
- `PeakChart`：canvas 手绘辉光数据卡片
- `GlassyDashboard`：玻璃质感数据看板（四视图 / 图表揭示 / CSV 导出）
- `SplashCursor`：WebGL2 流体墨迹光标（跟手拖尾 / 点击飞溅 / 彩虹渐变）

```ts
import { HoldButton, SpecularButton, SwipeRow, TerminalReplay } from '@motion-effects/vue'
```

图标已拆成独立包 `@motion-effects/icons`（只依赖 Vue，可单独安装），见 `packages/icons/README.md`。

组件是 workspace 源码包（未发布 npm），文档站对应详情页有「Vue 3 实装」live 预览。`ScrollLockedVideoHero` 在挂载期间会锁定页面滚动且不会自行解锁，所以它的预览放在 iframe 里；详情见 `packages/vue/README.md`。契约与限制见 `packages/vue/README.md`，测试：

```bash
cd plugins/motion-effects
pnpm test
pnpm typecheck
pnpm check
```

## 打开单页 gallery

```bash
cd plugins/motion-effects/skills/motion-effects/assets
npx serve .          # 或 python -m http.server
# 浏览器打开 http://localhost:3000/gallery.html
```

> 单页 gallery 仍保留，作为不依赖 VitePress 的备选；线上站点已包含它的入口（导航 Gallery）。
> 直接双击 `gallery.html`（`file://`）部分浏览器的 iframe 会被拦截；页面顶部会提示。

## 安装

本仓库自身是 marketplace，已登记本插件：

```text
/plugin marketplace add <本仓库路径或 Git URL>
/plugin install motion-effects@zard-plugin-marketplace
```

安装后，提到"特效 / 玻璃拟态 / 滑动操作 / 3D 卡片 / 滚动视频 / WebGL 光标"等需求时会自动触发 `motion-effects` 技能。

## 使用方式

在 Claude Code 里触发技能后，它会：

1. 按场景从 catalog 选 1–2 个特效；
2. Vue 3 项目按 `vue-porting.md` 移植，React 项目直接复制源码；
3. 强制走 `production-checklist.md` 验收，并如实标注未实测项。

## 来源

组件整理自 21st.dev 等上游实现，React 源码与 HTML 演示均已 vendored 到本插件内。上游组件的许可与署名要求请按目标项目实际情况确认；源码头部注释保留。

## 版本

- `0.1.0`：首版。目录 + 选型指南 + 可运行 gallery；Vue 3 移植手册与验收清单。逐组件 Vue 成品移植按需后续补充。