# @motion-effects/icons 独立图标库 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 `@motion-effects/vue` 里的 300 个微动画图标、`AnimatedIcon` 组件和 Lottie 播放器抽成独立的 `@motion-effects/icons` 包，并把图标原始数据抽成 `@motion-effects/icons-data` 构建期数据包；同时保持 `@motion-effects/vue` 的全部现有入口可用。

**Architecture:** 新增 `packages/icons-data`（纯 Lottie JSON + catalog，无依赖、无构建）作为唯一数据源；`packages/icons` 以 devDependency 读取它，构建期把 JSON 打进按需 chunks，运行时只 peer `vue`；`packages/vue` 再导出 icons。小程序侧（weiliantong）同样只以 devDependency 读取数据包，由生成器导出 SVG 帧序列上传 OSS；运行时既不安装 Vue 图标包，也不把原始数据打进主包。

**Tech Stack:** Vue 3.5、TypeScript、Vite 5 lib 模式、vue-tsc、Vitest 3 + jsdom、pnpm workspace、publint、GitHub Actions + npm trusted publishing。

**Spec:** `docs/superpowers/specs/2026-12-10-motion-effects-icons-design.md`

## Global Constraints

- 工作目录：除特别说明外，命令都在 `plugins/motion-effects` 下执行。
- 包名与版本：`@motion-effects/icons-data` 首发 `0.1.0`；`@motion-effects/icons` 首发 `0.1.0`；`@motion-effects/vue` 升到 `0.1.7`。
- `@motion-effects/icons-data` 是**构建期数据源**：无 `dependencies`、无 `peerDependencies`、无构建脚本；发布内容只有 `data/`、`catalog.json`、`README.md`、`ATTRIBUTION.md`。
- `@motion-effects/icons` 的 `peerDependencies` 只能有 `vue`（`^3.5.0`），不得有 `dependencies`；`@motion-effects/icons-data` 只能出现在 `devDependencies`，由 Vite 在构建期把 JSON 打进 `dist/chunks`。
- 任何运行时入口不得 import `@motion-effects/icons-data`。小程序侧只在 `scripts/` 里读取它，`src/` 不得 import，避免被 uni-app 打进主包。
- 图标与播放器来自 useAnimations（MIT），两个包都必须把 `ATTRIBUTION.md` 放进 `files`。
- 不改图标视觉、交互协议、`AnimatedIcon` 的 props / emits。播放器内核 `src/lottie/player.js` 一行不改，运行时告警前缀保持 `@motion-effects/vue:`。
- `dist/` 不入库。CI 用 `pnpm install --frozen-lockfile`，凡是改了依赖都必须同步提交 `pnpm-lock.yaml`。
- vue 包现有的公开导出面不增不减：`AnimatedIcon`、`loadAnimatedIcon`、`loadAnimatedIconCatalog`、类型 `AnimatedIconCatalog` / `AnimatedIconData` / `AnimatedIconMeta` / `AnimatedIconInteraction` / `LottieAnimationData`。
- 发布顺序固定为 `icons-data` → `icons` → `vue`。
- 提交信息沿用仓库风格（`feat(motion-effects): …` / `docs(motion-effects): …` / `ci(motion-effects): …`，中文描述），结尾加 `Co-Authored-By: Claude Code <noreply@anthropic.com>`。
- 不执行 `npm publish`、不推送、不打 tag；发布由用户自己安排。

## Review Focus

1. **只想要图标、没装特效库依赖的项目**：仅安装 `vue` + `@motion-effects/icons` 时，三个入口都能加载并渲染，不报缺 `three` / `gsap` / `motion-v`，也不需要安装数据包。→ Task 7 的场景 A。
2. **`dist` 里的类型声明引用了不存在的文件或数据包**（`vue-tsc` 不复制手写 `.d.ts`）。→ Task 2 的构建自检 + Task 7 的 `tsc` 消费检查。
3. **某个图标的 chunk 没打出来**，线上 `<AnimatedIcon name="x">` 直接失败。→ Task 2 的构建守卫。
4. **老用户 `import '@motion-effects/vue/style.css'` 后图标没了样式**。→ Task 4 的 `dist/style.css` 断言。
5. **发布包的 `package.json` 里残留 `workspace:^`**，任何人装不上。→ Task 6 的 tarball 校验脚本及其测试。
6. **数据包被误当成运行时依赖，或原始 JSON 混进 icons 的发布产物**。→ Task 2 的 `icons:check` + Task 7 的 tarball 断言。
7. **`src/loaders.ts` 与数据包不同步**（300 个动态 import 过期）。→ Task 2 的 `gen-loaders.mjs --check` + 根 `check`。

---

### Task 0: 建分支，提交设计稿与计划

**Files:**
- Create: 分支 `feat/motion-effects-icons`
- 已存在并已在 main 入库: `docs/superpowers/specs/2026-12-10-motion-effects-icons-design.md`、`docs/superpowers/plans/2026-12-10-motion-effects-icons.md`（初版提交 `37bedc7`）
- 当前工作区有本次修订（新增 icons-data 数据包）尚未提交

- [ ] **Step 1: 从 main 建分支**

在仓库根执行：

```bash
git checkout -b feat/motion-effects-icons
```

预期：当前分支为 `feat/motion-effects-icons`，工作区只有 `docs/` 的修订和 `.workbuddy/` 未跟踪。

- [ ] **Step 2: 提交本次计划与设计稿修订**

```bash
git add docs/superpowers
git commit -m "docs(motion-effects): 计划与设计稿改为独立 @motion-effects/icons-data 数据包" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

预期：提交只包含 `docs/superpowers` 下的两个文件。

---

### Task 1: 新建 `@motion-effects/icons-data` 纯数据包

把 300 个 Lottie JSON 与 `catalog.json` 复制成独立数据包。本任务**用 `cp` 而不是 `mv`**，`packages/vue` 暂时保留旧副本，保证 vue 包在 Task 3 之前仍然可用。

**Files:**
- Create: `packages/icons-data/package.json`、`README.md`、`ATTRIBUTION.md`
- Copy（源 → 目标）:
  - `packages/vue/src/icons/data/`（300 个 `.json`）→ `packages/icons-data/data/`
  - `packages/vue/src/icons/catalog.json` → `packages/icons-data/catalog.json`
- Modify: `pnpm-lock.yaml`（`pnpm install` 自动更新 workspace importers）

**Interfaces:**
- Produces: npm 包 `@motion-effects/icons-data`，可解析 `@motion-effects/icons-data/data/<name>.json` 与 `@motion-effects/icons-data/catalog.json`。
- `catalog.json` 的形状与现有 `packages/vue/src/icons/catalog.json` 完全一致（`categories: string[]` + `icons: AnimatedIconMeta[]`）。
- 不产生任何运行时 API，也没有入口 `index`。

- [ ] **Step 1: 复制数据与目录**

```bash
mkdir -p packages/icons-data
cp -R packages/vue/src/icons/data packages/icons-data/data
cp packages/vue/src/icons/catalog.json packages/icons-data/catalog.json
```

- [ ] **Step 2: 校验数量与 catalog 一致**

```bash
node -e "
const fs = require('node:fs')
const files = fs.readdirSync('packages/icons-data/data').filter(f => f.endsWith('.json'))
const catalog = JSON.parse(fs.readFileSync('packages/icons-data/catalog.json', 'utf8'))
const names = new Set(catalog.icons.map(i => i.name))
const missing = files.map(f => f.slice(0, -5)).filter(n => !names.has(n))
console.log('files:', files.length, 'catalog:', catalog.icons.length, 'missing:', missing.length)
if (files.length !== 300 || catalog.icons.length !== 300 || missing.length !== 0) process.exit(1)
"
```

预期：`files: 300 catalog: 300 missing: 0`，退出码 0。

- [ ] **Step 3: 写 `packages/icons-data/package.json`**

```json
{
  "name": "@motion-effects/icons-data",
  "version": "0.1.0",
  "type": "module",
  "description": "300 个 useAnimations Lottie 微动画图标原始数据（构建期数据源，不用于运行时）",
  "license": "MIT",
  "keywords": [
    "lottie",
    "animated-icons",
    "micro-interaction",
    "useanimations"
  ],
  "repository": {
    "type": "git",
    "url": "git+https://github.com/zardlove1991/zard-plugin-marketplace.git",
    "directory": "plugins/motion-effects/packages/icons-data"
  },
  "homepage": "https://zardlove1991.github.io/zard-plugin-marketplace/effects/animated-icon",
  "bugs": {
    "url": "https://github.com/zardlove1991/zard-plugin-marketplace/issues"
  },
  "exports": {
    "./data/*.json": "./data/*.json",
    "./catalog.json": "./catalog.json",
    "./package.json": "./package.json"
  },
  "files": [
    "data",
    "catalog.json",
    "README.md",
    "ATTRIBUTION.md"
  ],
  "publishConfig": {
    "access": "public",
    "registry": "https://registry.npmjs.org"
  }
}
```

注意：**不要**加 `dependencies`、`peerDependencies`、`main` 或 `scripts`。

- [ ] **Step 4: 写 `README.md` 与 `ATTRIBUTION.md`**

`packages/icons-data/README.md`：

```markdown
# @motion-effects/icons-data

300 个 useAnimations Lottie 微动画图标的原始数据，**构建期数据源**。

- `data/<name>.json`：单个图标的元信息 + Lottie `animation`
- `catalog.json`：分类、标题、交互方式、关键词

## 谁在用

- `@motion-effects/icons`：构建期读取，把 JSON 打进按需 chunks，供 Vue / Web 端运行时使用。
- 小程序生成器：构建期读取，导出 SVG 帧序列上传 OSS；运行时只按需下载帧，不打包原始数据。

## 不要这样用

不要在应用源码里 `import '@motion-effects/icons-data'`。小程序等有主包体积限制的端必须只把它放进 `devDependencies`，由脚本读取后产出静态资源。

## 许可

图标数据来自 useAnimations（MIT）。见 [ATTRIBUTION.md](./ATTRIBUTION.md)。
```

`packages/icons-data/ATTRIBUTION.md`：

```markdown
# 图标数据归属说明

`data/*.json` 共 300 个 Lottie 动画文件，来自 useAnimations。

- 项目：react-useanimations v3.1.1
- 地址：https://github.com/useAnimations/react-useanimations · https://useanimations.com
- 版权：Copyright (c) 2018-2026 useAnimations
- 许可：MIT（代码与动画数据都覆盖，署名非必需）

## 与上游的差异

- 上游以 camelCase 模块名导出 React 组件；这里按图标的 kebab-case `name` 一文件一个 JSON。
- 文件内容保留上游的 `name` / `title` / `category` / `interaction` / `keywords` / `animation` 字段，动画数据未改。
- 目录元信息汇总在 `catalog.json`。
```

- [ ] **Step 5: 安装 workspace 并确认 lockfile 收录**

```bash
pnpm install
```

预期：`pnpm-lock.yaml` 的 importers 里新增 `packages/icons-data`，数据包本身没有依赖项。

- [ ] **Step 6: 提交**

```bash
git add packages/icons-data pnpm-lock.yaml
git commit -m "feat(motion-effects): 新增 @motion-effects/icons-data 纯数据包" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 2: 新建 `@motion-effects/icons` 包

复制图标相关源码到 `packages/icons`，数据与 catalog 从 `@motion-effects/icons-data` 读取，`loaders.ts` 由脚本生成。本任务**不动** `packages/vue`，vue 包保持可用。

**Files:**
- Create: `packages/icons/package.json`、`tsconfig.json`、`tsconfig.build.json`、`vite.config.ts`、`scripts/build.mjs`、`scripts/gen-loaders.mjs`、`README.md`、`ATTRIBUTION.md`、`src/index.ts`
- Copy（源 → 目标）:
  - `packages/vue/src/icons/registry.ts` → `packages/icons/src/registry.ts`
  - `packages/vue/src/lottie/`（`index.ts`、`player.js`、`player.d.ts`）→ `packages/icons/src/lottie/`
  - `packages/vue/src/components/AnimatedIcon.vue`、`AnimatedIcon.css` → `packages/icons/src/components/`
  - `packages/vue/src/composables/useAnimatedIcon.ts`、`usePrefersReducedMotion.ts` → `packages/icons/src/composables/`
  - `packages/vue/tests/animated-icon.spec.ts`、`animated-icon-interaction.spec.ts`、`setup.ts` → `packages/icons/tests/`
  - `packages/vue/src/lottie/ATTRIBUTION.md` → `packages/icons/ATTRIBUTION.md`
- Generate: `packages/icons/src/loaders.ts`（由 `scripts/gen-loaders.mjs` 产出，入库）
- Modify: `eslint.config.mjs`、`.gitignore`、`pnpm-lock.yaml`

**Interfaces:**
- Produces（主入口 `@motion-effects/icons`）: `AnimatedIcon`（具名导出）、`useAnimatedIcon(options: UseAnimatedIconOptions)`、类型 `UseAnimatedIconOptions`、`loadAnimatedIcon(name: string): Promise<AnimatedIconData>`、`loadAnimatedIconCatalog(): Promise<AnimatedIconCatalog>`、类型 `AnimatedIconCatalog` / `AnimatedIconData` / `AnimatedIconMeta` / `AnimatedIconInteraction` / `LottieAnimationData`。
- Produces（`@motion-effects/icons/lottie`）: `export * from './player'`，与现在 `@motion-effects/vue/lottie` 的导出一致。
- Produces（`@motion-effects/icons/components/AnimatedIcon`）: 默认导出 `AnimatedIcon`。
- Consumes（仅构建期）: `@motion-effects/icons-data/data/*.json` 与 `@motion-effects/icons-data/catalog.json`。

- [ ] **Step 1: 复制源码与测试**

用 `cp`（不是 `git mv`）按上面 Files 的清单复制，然后改这些文件里的相对导入：

| 文件 | 改前 | 改后 |
|---|---|---|
| `src/registry.ts` | `from '../lottie/player'` | `from './lottie/player'` |
| `src/composables/useAnimatedIcon.ts` | `from '../lottie/player'` | `from './lottie/player'` |
| `src/composables/useAnimatedIcon.ts` | `from '../icons/registry'` | `from './registry'` |
| `src/components/AnimatedIcon.vue` | `from '../composables/useAnimatedIcon'` | `from './composables/useAnimatedIcon'` |
| `tests/animated-icon.spec.ts` | `from '../src/icons/registry'` | `from '../src/registry'` |

文件头注释里提到旧路径的地方（如 `packages/vue/src/icons/lottie/*.json`）同步改成新路径。**不要复制** `data/`、`catalog.json`、`loaders.ts`。

- [ ] **Step 2: 把 `registry.ts` 的 catalog 引用改成数据包**

`src/registry.ts` 里的 `loadAnimatedIconCatalog` 改成：

```ts
/** 加载全量目录（只有元信息）：给图标选择器用，按需加载 */
export async function loadAnimatedIconCatalog(): Promise<AnimatedIconCatalog> {
  const mod = (await import('@motion-effects/icons-data/catalog.json')) as { default: AnimatedIconCatalog }
  return mod.default
}
```

其余类型定义与 `loadAnimatedIcon` 不动。

- [ ] **Step 3: 写 `scripts/gen-loaders.mjs`**

```js
#!/usr/bin/env node
/**
 * 从 @motion-effects/icons-data 生成 src/loaders.ts。
 * 数据包是唯一真源；loaders.ts 是生成物，不要手改。
 * 用法：node scripts/gen-loaders.mjs [--check]
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CHECK = process.argv.includes('--check')

let dataRoot
try {
  dataRoot = dirname(require.resolve('@motion-effects/icons-data/package.json'))
}
catch {
  console.error('[gen-loaders] 找不到 @motion-effects/icons-data，请先 pnpm install')
  process.exit(1)
}

const catalog = JSON.parse(readFileSync(resolve(dataRoot, 'catalog.json'), 'utf8'))
const names = catalog.icons.map(icon => icon.name).sort()
const dataNames = readdirSync(resolve(dataRoot, 'data'))
  .filter(file => file.endsWith('.json'))
  .map(file => file.slice(0, -'.json'.length))
  .sort()

const missing = names.filter(name => !dataNames.includes(name))
const extra = dataNames.filter(name => !names.includes(name))
if (missing.length || extra.length) {
  console.error('[gen-loaders] catalog.json 与 data/ 不一致')
  if (missing.length) console.error(`  缺少数据文件: ${missing.join(', ')}`)
  if (extra.length) console.error(`  未被 catalog 收录: ${extra.join(', ')}`)
  process.exit(1)
}

const output = [
  '/**',
  ' * 图标加载器：每个图标一个动态 import，一个图标一个 chunk。',
  ' * 本文件由 scripts/gen-loaders.mjs 生成，数据来自 @motion-effects/icons-data，请勿手改。',
  ' */',
  'import type { AnimatedIconData } from \'./registry\'',
  '',
  'type IconModule = { default: AnimatedIconData }',
  '',
  'const ICON_LOADERS: Record<string, () => Promise<unknown>> = {',
  ...names.map(name => `  '${name}': () => import('@motion-effects/icons-data/data/${name}.json'),`),
  '}',
  '',
  '/** 按名字取图标模块；图标不存在时抛错 */',
  'export async function loadIconModule(name: string): Promise<AnimatedIconData> {',
  '  const loader = ICON_LOADERS[name]',
  '  if (!loader) throw new Error(`[motion-effects] 未知图标: ${name}`)',
  '  const mod = (await loader()) as IconModule',
  '  return mod.default',
  '}',
  '',
].join('\n')

const target = resolve(PKG_ROOT, 'src/loaders.ts')
if (CHECK) {
  const current = existsSync(target) ? readFileSync(target, 'utf8') : ''
  if (current !== output) {
    console.error('[gen-loaders] src/loaders.ts 已过期，请运行 pnpm icons:gen 后提交')
    process.exit(1)
  }
  console.log(`[gen-loaders] 检查通过：${names.length} 个图标`)
}
else {
  writeFileSync(target, output)
  console.log(`[gen-loaders] 已写入 ${target}：${names.length} 个图标`)
}
```

- [ ] **Step 4: 写 `src/index.ts`**

导出：`AnimatedIcon`（`export { default as AnimatedIcon } from './components/AnimatedIcon.vue'`）、`useAnimatedIcon` 及其类型、`export * from './registry'`，以及从 `./lottie/player` 只再导出类型 `AnimatedIconInteraction`、`LottieAnimationData`。`usePrefersReducedMotion` 不导出。

- [ ] **Step 5: 写包配置**

`package.json`：

- `name` `@motion-effects/icons`，`version` `0.1.0`，`type` `module`，`license` `MIT`。
- `exports`：`.`、`./lottie`、`./components/AnimatedIcon`、`./components/AnimatedIcon.css` → `./dist/AnimatedIcon.css`、`./style.css`、`./package.json`。
- `files`: `["dist", "README.md", "ATTRIBUTION.md"]`；`sideEffects`: `["**/*.css"]`；`peerDependencies`: `{ "vue": "^3.5.0" }`；`publishConfig` 同 vue 包。
- `repository` / `homepage` / `bugs` 同 vue 包，`repository.directory` 改为 `plugins/motion-effects/packages/icons`。
- `dependencies` 必须为空。`devDependencies` 增加 `"@motion-effects/icons-data": "workspace:^"`，其余 `@vitejs/plugin-vue`、`@vue/test-utils`、`jsdom`、`publint`、`typescript`、`vite`、`vitest`、`vue`、`vue-tsc` 版本范围照抄 vue 包的 `package.json`。
- `scripts`: 只保留 `build`（`node scripts/build.mjs`）、`test`（`vitest run`）、`test:watch`（`vitest`）、`typecheck`（`vue-tsc --noEmit`）、`lint:pkg`（`publint --strict`），另加 `"icons:gen": "node scripts/gen-loaders.mjs"`、`"icons:check": "node scripts/gen-loaders.mjs --check"`。不要照抄 vue 包的 `lint:identifiers` / `lint:raf` / `lint:icons`。

`tsconfig.json` / `tsconfig.build.json` / `vite.config.ts`：照抄 vue 包的三个文件，去掉 vue 包专有的内容（`vite.config.ts` 的 test 配置保持 jsdom、globals、`setupFiles: ['./tests/setup.ts']`、`restoreMocks: true`、`testTimeout: 15000`）。

`README.md` 分这几节：简介（300 个 Lottie 微动画图标、仅依赖 Vue、按需加载）、安装、快速上手、按子路径引入、Props 与事件（照 `docs/.vitepress/data/props/animated-icon.mjs`）、交互方式说明、`loadAnimatedIconCatalog` 用法、归属与许可。归属段注明数据来自 `@motion-effects/icons-data`。

`ATTRIBUTION.md`：在复制来的内容上改三处——图标数据路径改为 `packages/icons-data/data/*.json`；差异表后补一句「播放器内核未改动，运行时告警前缀仍是 `@motion-effects/vue:`」；末尾补一句「构建期数据源为 `@motion-effects/icons-data`，运行时不会安装该包」。

- [ ] **Step 6: 安装依赖并生成 `loaders.ts`**

```bash
pnpm install
pnpm --filter @motion-effects/icons icons:gen
```

预期：`pnpm install` 为 icons 包链上 `packages/icons-data`；`icons:gen` 打印 `已写入 …：300 个图标`；抽查 `packages/icons/src/loaders.ts` 里出现 `import('@motion-effects/icons-data/data/heart.json')`。

- [ ] **Step 7: 写 `scripts/build.mjs`**

照 `packages/vue/scripts/build.mjs` 的结构，入口只有三个：`index` → `src/index.ts`、`lottie` → `src/lottie/index.ts`、`components/AnimatedIcon` → `src/components/AnimatedIcon.vue`。保留这些步骤：`vue-tsc` 出类型 → Vite lib ESM（`target: es2022`、`cssCodeSplit: true`、`sourcemap: true`、external 只有 `vue`、产物命名规则与 vue 包一致）→ 聚合 `dist/style.css` → 给 `dist/index.js` 和 `dist/components/AnimatedIcon.js` 末尾注入 CSS side-effect import → exports 校验 → 自检。

在 vue 包脚本的基础上**新增**两段：

- 复制 `src/lottie/player.d.ts` 到 `dist/types/lottie/player.d.ts`。
- `verifyIconChunks(distDir, catalog)`：读 `@motion-effects/icons-data/catalog.json`（用 `createRequire(import.meta.url).resolve(...)`），对 `catalog.icons` 里每个 `name`，要求 `dist/chunks/` 下存在文件名以 `` `${name}-` `` 开头的 `.js`；缺任何一个就打印缺失的名字并 `process.exit(1)`；全部命中时打印图标 chunk 数量。自检还要求 `dist/types/lottie/player.d.ts` 存在。
- `verifyNoDataSpecifier(distDir)`：递归读 `dist/` 下所有 `.js`，只要出现字符串 `@motion-effects/icons-data` 就让构建失败并打印文件名。这是防止数据包被 external 或在动态 import 里保留裸包名的硬闸——消费者只装 `@motion-effects/icons`，裸包名在运行时解析不到。

注意：`external` 只能写 `vue`，**不要**把 `@motion-effects/icons-data` 列进去，否则 JSON 不会被打包。如果 Vite 对数据包的 `exports` 通配解析失败，在 icons 的 `vite.config.ts` 里加一条仅构建期使用的 `resolve.alias`，把 `@motion-effects/icons-data` 指到 `../icons-data`，并确认 JSON 仍被打进 chunks、没有被 external。如果 Vite 实际给图标 chunk 的命名不是 `<name>-<hash>.js`，以真实产物为准调整匹配方式，但必须精确到「每个图标名都有对应 chunk」。

- [ ] **Step 8: 跑通新包的检查、测试与构建**

```bash
pnpm --filter @motion-effects/icons icons:check
pnpm --filter @motion-effects/icons test
pnpm --filter @motion-effects/icons typecheck
pnpm --filter @motion-effects/icons build
pnpm --filter @motion-effects/icons lint:pkg
```

预期：`icons:check` 通过；两份 spec 全部 PASS（含「收录 300 个图标，名字唯一」）；typecheck 无错误；构建日志显示 300 个图标 chunk 校验通过、`dist/` 里没有 `@motion-effects/icons-data` 裸包名；`dist/` 下有 `index.js`、`lottie.js`、`components/AnimatedIcon.js`、`AnimatedIcon.css`、`style.css`、`types/lottie/player.d.ts`；publint 无报错。再手动确认一次：

```bash
grep -rl "@motion-effects/icons-data" packages/icons/dist/ && echo "FAIL: dist 仍引用数据包" || echo "OK"
```

- [ ] **Step 9: 更新 lint 忽略与 `.gitignore`**

`eslint.config.mjs` 的 `ignores` 里加一项 `packages/icons/src/lottie/player.js`（指向 vue 旧路径的两项先留着，Task 3 删除）。`plugins/motion-effects/.gitignore` 末尾加 `packages/icons/dist/`（数据包没有 dist，不需要忽略）。

- [ ] **Step 10: 确认 vue 包没被影响，提交**

```bash
pnpm --filter @motion-effects/vue test
```

预期：PASS。然后：

```bash
git add packages/icons pnpm-lock.yaml eslint.config.mjs .gitignore
git commit -m "feat(motion-effects): 新增 @motion-effects/icons 独立图标包" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 3: `@motion-effects/vue` 改为依赖新包（源码层）

**Files:**
- Modify: `packages/vue/package.json`（加依赖）、`packages/vue/tsconfig.json`、`packages/vue/tsconfig.build.json`、`packages/vue/vite.config.ts`、`packages/vue/src/index.ts`、`packages/vue/src/icons/index.ts`、`packages/vue/src/lottie/index.ts`、`packages/vue/tests/props-schema.spec.ts`、`eslint.config.mjs`、`docs/package.json`、`docs/.vitepress/config.mts`、`pnpm-lock.yaml`
- Create: `packages/vue/src/components/AnimatedIcon.ts`、`packages/vue/tests/icons-reexport.spec.ts`
- Delete: `packages/vue/src/icons/data/`、`catalog.json`、`loaders.ts`、`registry.ts`、`packages/vue/src/lottie/player.js`、`player.d.ts`、`ATTRIBUTION.md`、`packages/vue/src/components/AnimatedIcon.vue`、`AnimatedIcon.css`、`packages/vue/src/composables/useAnimatedIcon.ts`、`packages/vue/tests/animated-icon.spec.ts`、`animated-icon-interaction.spec.ts`

**Interfaces:**
- Consumes: Task 2 的 `@motion-effects/icons` 主入口与 `/lottie` 入口。

- [ ] **Step 1: 写失败的兼容测试 `tests/icons-reexport.spec.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { MotionEffectsResolver } from '../src/resolver'

describe('图标入口再导出', () => {
  it('主入口、/icons 与新包导出的是同一个 AnimatedIcon', async () => {
    const root = await import('../src/index')
    const icons = await import('../src/icons/index')
    const pkg = await import('@motion-effects/icons')
    expect(root.AnimatedIcon).toBe(icons.AnimatedIcon)
    expect(root.AnimatedIcon).toBe(pkg.AnimatedIcon)
    expect(typeof root.loadAnimatedIcon).toBe('function')
    expect(root.loadAnimatedIcon).toBe(pkg.loadAnimatedIcon)
    expect(root.loadAnimatedIconCatalog).toBe(pkg.loadAnimatedIconCatalog)
    expect(icons.loadAnimatedIcon).toBe(pkg.loadAnimatedIcon)
  })

  it('/lottie 再导出播放器内核', async () => {
    const vue = await import('../src/lottie/index')
    const pkg = await import('@motion-effects/icons/lottie')
    expect(Object.keys(vue).sort()).toEqual(Object.keys(pkg).sort())
  })

  it('resolver 仍把 AnimatedIcon 解析到 vue 的子路径并带样式', () => {
    expect(MotionEffectsResolver().resolve('AnimatedIcon')).toEqual({
      name: 'default',
      from: '@motion-effects/vue/components/AnimatedIcon',
      sideEffects: '@motion-effects/vue/components/AnimatedIcon.css'
    })
  })
})
```

- [ ] **Step 2: 加依赖与解析配置**

- `packages/vue/package.json` 的 `dependencies` 加 `"@motion-effects/icons": "workspace:^"`。
- `packages/vue/tsconfig.json` 的 `compilerOptions` 加：

```json
"paths": {
  "@motion-effects/icons": ["../icons/src/index.ts"],
  "@motion-effects/icons/lottie": ["../icons/src/lottie/index.ts"]
}
```

- `packages/vue/tsconfig.build.json` 的 `compilerOptions` 加 `"paths": {}`。
- `packages/vue/vite.config.ts` 加 `resolve.alias`（数组形式，子路径在前）：

```ts
alias: [
  { find: /^@motion-effects\/icons$/, replacement: fileURLToPath(new URL('../icons/src/index.ts', import.meta.url)) },
  { find: /^@motion-effects\/icons\/lottie$/, replacement: fileURLToPath(new URL('../icons/src/lottie/index.ts', import.meta.url)) }
]
```

（`fileURLToPath` 来自 `node:url`；该文件是 ESM，没有 `__dirname`。）数据包不需要额外 alias：`packages/icons` 已声明它为 devDependency，pnpm 会在 `packages/icons/node_modules` 里建链，Vite 从 icons 源码解析即可。然后 `pnpm install` 更新 lockfile。

- [ ] **Step 2b: 让文档站跟上（否则从本任务起到文档站改造之前，文档站构建会断）**

vue 的源码现在引用裸包名 `@motion-effects/icons`，而文档站是直接用源码构建的。`docs/package.json` 的 `dependencies` 加两项：`"@motion-effects/icons": "workspace:*"`、`"@motion-effects/icons-data": "workspace:*"`（第二项不是运行时需要，而是让 Vite 依赖预构建与 pnpm 解析在文档站根目录也能定位到 JSON）。

`docs/.vitepress/config.mts` 的 `vite.resolve.alias` 数组开头加四条（子路径必须排在裸包名前面）：

```ts
{ find: /^@motion-effects\/icons$/, replacement: `${ICONS_SRC}/index.ts` },
{ find: /^@motion-effects\/icons\/lottie$/, replacement: `${ICONS_SRC}/lottie/index.ts` },
{ find: /^@motion-effects\/icons\/components\/AnimatedIcon$/, replacement: `${ICONS_SRC}/components/AnimatedIcon.vue` },
{ find: /^@motion-effects\/vue\/components\/AnimatedIcon$/, replacement: `${VUE_SRC}/components/AnimatedIcon.ts` }
```

`ICONS_SRC` 照该文件现有 `VUE_SRC` 的写法定义为 `packages/icons/src` 的绝对路径。第四条是必须的：现有的 `@motion-effects/vue/components/([\w.-]+)` 通配别名会把 `AnimatedIcon` 拼成 `AnimatedIcon.vue`，而 Task 3 之后它变成了 `.ts` 再导出。然后 `pnpm install`。

- [ ] **Step 3: 确认新测试失败**

```bash
pnpm --filter @motion-effects/vue test -- tests/icons-reexport.spec.ts
```

预期：第 1 个用例 FAIL（vue 的 `AnimatedIcon` 是自己那份副本，与新包不是同一个对象），第 2、3 个用例 PASS。

- [ ] **Step 4: 改写 vue 的三个入口文件**

- `src/index.ts`：删掉 `import AnimatedIcon from './components/AnimatedIcon.vue'`，改为 `import { AnimatedIcon } from '@motion-effects/icons'`；把 `export { loadAnimatedIcon, loadAnimatedIconCatalog } from './icons/registry'` 及其类型、`AnimatedIconInteraction` / `LottieAnimationData` 的类型导出，都改为从 `@motion-effects/icons` 再导出。其余内容不动。
- `src/icons/index.ts`：删掉 `from '../components/AnimatedIcon.vue'` 和 `export * from './registry'` 两行，换成 `export { AnimatedIcon } from '@motion-effects/icons'`，以及只含 `loadAnimatedIcon`、`loadAnimatedIconCatalog`、`AnimatedIconCatalog`、`AnimatedIconData`、`AnimatedIconMeta` 的再导出（不要对整个包 `export *`，否则会把 `useAnimatedIcon` 等新 API 悄悄带进 vue 的 `/icons`）。`staticRegistry`、`lucide`、`hugeicons` 三行保持原样，并更新文件头注释。
- `src/lottie/index.ts`：只保留头注释和 `export * from '@motion-effects/icons/lottie'`。

- [ ] **Step 5: 新建 `src/components/AnimatedIcon.ts`，删除旧文件**

`src/components/AnimatedIcon.ts`：

```ts
export { AnimatedIcon as default } from '@motion-effects/icons'
```

然后按 Files 里的 Delete 清单删除旧文件，并把 `eslint.config.mjs` 里指向 `packages/vue/src/icons/data/**`、`packages/vue/src/lottie/player.js` 的两项删掉。

- [ ] **Step 6: 修正 `tests/props-schema.spec.ts`**

把 `const modules = import.meta.glob('../src/components/*.vue')` 改成按键取加载函数的写法：`AnimatedIcon` 用 `() => import('@motion-effects/icons').then(mod => ({ default: mod.AnimatedIcon }))`，其余组件仍走 `import.meta.glob`。第一个用例的断言从「`modules` 有某个路径」改成「该 schema 的组件有加载函数」，消息不变；`it.each` 里的取法随之调整。断言数量 31 和其余比较逻辑不变。

- [ ] **Step 7: 全量检查通过**

```bash
pnpm check
```

预期：lint、vue 的全部测试、typecheck、`lint:identifiers`、`lint:raf`、`lint:icons` 全部通过（根脚本此时还没包含 icons，Task 4 才改）。icons 包的 `icons:check` 已在 Task 2 单独验过，本步不重复。再跑 `pnpm build`，预期文档站构建成功；如果报 `@motion-effects/icons` 解析不到，先删掉 `docs/.vitepress/cache` 再试（VitePress 会缓存依赖预构建结果）。

- [ ] **Step 8: 提交**

```bash
git add -A packages/vue pnpm-lock.yaml eslint.config.mjs docs/package.json docs/.vitepress/config.mts
git commit -m "refactor(motion-effects): @motion-effects/vue 改为依赖 @motion-effects/icons" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

提交前用 `git status --short` 确认没有把 `dist/` 加进去。

---

### Task 4: vue 构建脚本与根脚本支持双包

**Files:**
- Modify: `packages/vue/scripts/build.mjs`、`packages/vue/package.json`（`exports`）、根 `package.json`（scripts）、`.github/workflows/motion-effects-ci.yml`

**Interfaces:**
- Produces（根脚本，供 Task 5 的文档构建和 Task 6 的发布工作流使用）: `pnpm build:lib`（先 icons 后 vue）、`pnpm check:pkg`（两包 `publint --strict`）、`pnpm check` 里新增的 `icons:check`。

- [ ] **Step 1: 先让构建暴露问题**

```bash
pnpm --filter @motion-effects/icons build && node packages/vue/scripts/build.mjs
```

预期：失败或产物不全——`dist/components/AnimatedIcon.js` 不存在，`dist/` 里没有 `AnimatedIcon.css`，exports 校验不通过。

- [ ] **Step 2: 改 `packages/vue/scripts/build.mjs`**

- 入口清单：在通配出的组件入口之外，显式加 `components/AnimatedIcon` → `src/components/AnimatedIcon.ts`。
- Vite 构建完成后、聚合 `style.css` 之前：把 `../icons/dist/AnimatedIcon.css` 复制到 `dist/AnimatedIcon.css`；源文件不存在就报错退出，提示先构建 icons。
- `rollupOptions.external` 加 `'@motion-effects/icons'` 和 `'@motion-effects/icons/lottie'`。
- exports 校验表加显式的一项：

```js
'./components/AnimatedIcon': {
  types: './dist/types/components/AnimatedIcon.d.ts',
  import: './dist/components/AnimatedIcon.js'
}
```

- 自检：对 `AnimatedIcon` 检查 `dist/types/components/AnimatedIcon.d.ts`，其余组件仍检查 `.vue.d.ts`。
- 更新脚本头部的产物布局注释。

- [ ] **Step 3: 同步 `packages/vue/package.json` 的 `exports`**

加上 Step 2 那一项显式 export，位置放在 `./components/*.css` 之前。然后重跑 `node packages/vue/scripts/build.mjs`，预期 exports 校验通过。

- [ ] **Step 4: 改根 `package.json` 的 scripts**

```json
"test": "pnpm --filter @motion-effects/icons test && pnpm --filter @motion-effects/vue test",
"typecheck": "pnpm --filter @motion-effects/icons typecheck && pnpm --filter @motion-effects/vue typecheck",
"build:lib": "pnpm --filter @motion-effects/icons build && pnpm --filter @motion-effects/vue build",
"lint": "eslint packages/icons/src packages/icons/tests packages/vue/src packages/vue/tests",
"lint:fix": "eslint --fix packages/icons/src packages/icons/tests packages/vue/src packages/vue/tests",
"check:pkg": "pnpm --filter @motion-effects/icons lint:pkg && pnpm --filter @motion-effects/vue lint:pkg",
"check": "pnpm lint && pnpm --filter @motion-effects/icons icons:check && pnpm test && pnpm typecheck && pnpm --filter @motion-effects/vue lint:identifiers && pnpm --filter @motion-effects/vue lint:raf && pnpm --filter @motion-effects/vue lint:icons"
```

`check:pkg` 不包含数据包：数据包没有可执行代码，内容由 Task 7 的 tarball 校验兜底。`build:lib` 不包含数据包：它没有构建步骤。

- [ ] **Step 5: 验证双包构建**

```bash
pnpm build:lib && pnpm check:pkg
```

再确认样式兼容：

```bash
grep -c "mi-icon" packages/vue/dist/style.css packages/vue/dist/AnimatedIcon.css
ls packages/vue/dist/components/AnimatedIcon.js packages/vue/dist/types/components/AnimatedIcon.d.ts
```

预期：两包 publint 无报错；两个 CSS 文件里都能数到 `mi-icon`；两个 AnimatedIcon 产物都存在；`packages/vue/dist/index.js` 末尾有 `import "./AnimatedIcon.css";`。

- [ ] **Step 6: 改 CI 工作流**

`motion-effects-ci.yml` 在 `Build publishable library` 之后加一步：

```yaml
      - name: Check package metadata (publint)
        run: pnpm check:pkg
```

- [ ] **Step 7: 提交**

在仓库根执行：

```bash
git add plugins/motion-effects/packages/vue/scripts/build.mjs plugins/motion-effects/packages/vue/package.json plugins/motion-effects/package.json .github/workflows/motion-effects-ci.yml
git commit -m "build(motion-effects): 双包构建并保留 AnimatedIcon 的子路径与样式入口" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 5: 文档站与 README

图标页、指南和各处 README 改为以 `@motion-effects/icons` 为主。文档站的依赖与别名已在 Task 3 配好。

**Files:**
- Modify: `docs/.vitepress/theme/demos/AnimatedIconStage.vue`、`docs/.vitepress/data/props/animated-icon.mjs`、`docs/.vitepress/theme/components/effect/CodeTab.vue`、`docs/.vitepress/theme/composables/useUsage.ts`、`docs/.vitepress/data/effects.mjs`、`docs/guide/vue-components.md`、`packages/vue/README.md`、`README.md`、`skills/motion-effects/SKILL.md`、`skills/motion-effects/references/catalog.md`

**Interfaces:**
- Consumes: Task 2 的 `@motion-effects/icons`。
- Produces（schema 覆盖字段，三个生成处共用）: `package`（npm 包名）、`sourcePath`（相对 `plugins/motion-effects` 的源码路径）、`styleImport`（样式导入语句里的说明路径）。不填时回落到 `@motion-effects/vue`、`packages/vue/src/components/<组件名>.vue`、`@motion-effects/vue/style.css`。

- [ ] **Step 1: 让图标页显示新包（先看现状）**

```bash
grep -n "@motion-effects/vue" docs/.vitepress/theme/demos/AnimatedIconStage.vue
```

预期：第 3 行从 `@motion-effects/vue` 引入——这是要改掉的现状。

- [ ] **Step 2: 改 schema 与三处生成逻辑**

`docs/.vitepress/data/props/animated-icon.mjs` 的默认导出里加：

```js
  // 已拆成独立包：安装命令、用法片段、源码链接按这三项覆盖，其余组件回落到 @motion-effects/vue
  package: '@motion-effects/icons',
  sourcePath: 'packages/icons/src/components/AnimatedIcon.vue',
  styleImport: '@motion-effects/icons/style.css',
```

并把 `deps` 改成 `['@motion-effects/icons']`。

- `useUsage.ts`：import 语句里的包名改为 `schema.package ?? '@motion-effects/vue'`；`UsageOptions` 的 `schema` 类型加可选的 `package?: string`。
- `CodeTab.vue`：安装命令的包名、说明文字里的包名与样式导入、源码链接地址，分别改读 `props.schema.package`、`styleImport`、`sourcePath`，缺省值如 Interfaces 所列。源码链接的 `meta` 文字用 `sourcePath` 的文件名。
- `AnimatedIconStage.vue`：改为 `import { AnimatedIcon, loadAnimatedIconCatalog, type AnimatedIconMeta } from '@motion-effects/icons'`。

注意 `CodeTab.vue` 现有的 `PKG_NAME` 过滤会把 `@motion-effects/icons` 当成「复制源码时要自装的依赖」再打印一行 `pnpm add`，而它已经是安装命令本身——改完后安装区不应出现重复的一行。

- [ ] **Step 3: 改文字内容**

- `docs/guide/vue-components.md`：子路径引入示例里，`AnimatedIcon` 那行改成从 `@motion-effects/icons` 引入，并在示例上方加一句「图标可单独安装：`npm i @motion-effects/icons`；只装了 `@motion-effects/vue` 时用 `@motion-effects/vue/icons`，pnpm 项目想直接写 `@motion-effects/icons` 需要显式安装」。
- `docs/.vitepress/data/effects.mjs` 的 `animated-icon` 条目：`deps` 同步为 `['@motion-effects/icons']`。
- `packages/vue/README.md`：在安装一节加上同一句 pnpm 引用说明；`AnimatedIcon` 小节开头加「也可单独安装 `@motion-effects/icons`」。
- 插件根 `README.md`、`skills/motion-effects/SKILL.md` 第 28 行的包清单、`skills/motion-effects/references/catalog.md` 第 70 行的图标行：各补一句图标有独立包 `@motion-effects/icons`。

- [ ] **Step 4: 构建文档站并核对图标页**

```bash
pnpm build
grep -o "@motion-effects/[a-z/.-]*" docs/.vitepress/dist/effects/animated-icon.html | sort | uniq -c
```

预期：构建成功；图标页里出现 `@motion-effects/icons`、`@motion-effects/icons/components/AnimatedIcon`、`@motion-effects/icons/style.css`，不再出现 `@motion-effects/vue/components/AnimatedIcon` 或 `packages/vue/src/components/AnimatedIcon.vue`。再抽一个别的组件页（如 `effects/hold-button.html`）确认仍显示 `@motion-effects/vue`。

- [ ] **Step 5: 提交**

```bash
git add -A docs/.vitepress/theme docs/.vitepress/data docs/guide packages/vue/README.md README.md skills
git commit -m "docs(motion-effects): 图标文档与 README 指向 @motion-effects/icons" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 6: 版本与发布工作流

**Files:**
- Create: `packages/vue/scripts/check-packed-deps.mjs`、`packages/vue/tests/check-packed-deps.spec.ts`、`.github/workflows/publish-motion-effects-icons-data.yml`、`.github/workflows/publish-motion-effects-icons.yml`
- Modify: `.github/workflows/publish-motion-effects.yml`、`packages/vue/package.json`（`version`）

**Interfaces:**
- Produces: `node packages/vue/scripts/check-packed-deps.mjs <tarball>`——校验通过时退出码 0；发现 `workspace:` 协议、icons 包带有 `vue` 以外的 peer 或任何 `dependencies`、icons-data 包带有任何依赖字段时，打印原因并以 1 退出。脚本同时导出 `checkManifest(manifest: object, packageName: string): string[]`（返回问题列表，空数组表示通过），供测试直接调用。

- [ ] **Step 1: 写失败的测试 `tests/check-packed-deps.spec.ts`**

用例：

- `workspace:` 协议被拒绝：`checkManifest({ name: '@motion-effects/icons', devDependencies: { '@motion-effects/icons-data': 'workspace:^' } }, '@motion-effects/icons')` 返回的列表包含提到 `workspace:` 的一项。
- 已改写的版本范围通过：同样的 manifest，值换成 `'^0.1.0'`，返回 `[]`。
- icons 包只允许 `vue` 一个 peer、不允许 `dependencies`：`checkManifest({ name: '@motion-effects/icons', peerDependencies: { vue: '^3.5.0' } }, '@motion-effects/icons')` 返回 `[]`；换成 `peerDependencies: { vue: '^3.5.0', three: '>=0.160.0' }` 或加任何 `dependencies` 时返回非空列表。
- icons-data 包不允许任何依赖字段：`checkManifest({ name: '@motion-effects/icons-data' }, '@motion-effects/icons-data')` 返回 `[]`；加上 `dependencies`、`peerDependencies` 或 `optionalDependencies` 任意一项时返回非空列表。
- 非图标包的 devDependency 是被允许的（发布时会被 `pnpm pack` 改写成真实版本）：`checkManifest({ name: '@motion-effects/icons', devDependencies: { '@motion-effects/icons-data': '^0.1.0' }, peerDependencies: { vue: '^3.5.0' } }, '@motion-effects/icons')` 返回 `[]`。

- [ ] **Step 2: 确认测试失败**

```bash
pnpm --filter @motion-effects/vue test -- tests/check-packed-deps.spec.ts
```

预期：FAIL，找不到 `scripts/check-packed-deps.mjs`。

- [ ] **Step 3: 实现 `scripts/check-packed-deps.mjs`**

- `checkManifest` 按测试里的规则返回问题列表；只有包名是 `@motion-effects/icons` 时才套用「peer 只有 vue、不得有 dependencies」；只有包名是 `@motion-effects/icons-data` 时才套用「不得有任何 dependencies / peerDependencies / optionalDependencies」。
- `workspace:` 检查覆盖全部依赖字段（`dependencies`、`devDependencies`、`peerDependencies`、`optionalDependencies`）。
- 作为命令行运行时（判断方式：`import.meta.url` 等于 `pathToFileURL(process.argv[1]).href`）：参数是一个 `.tgz` 路径；用 `tar -xOf <tgz> package/package.json` 取出 manifest，交给 `checkManifest`，打印全部问题后按结果退出。
- 头部注释说明用途：`pnpm pack` 负责把 `workspace:^` 改写成真实版本，这里是发布前的最后一道闸。

- [ ] **Step 4: 把 vue 版本升到 `0.1.7`，测试通过并实跑校验**

先把 `packages/vue/package.json` 的 `version` 改为 `0.1.7`，然后在 `plugins/motion-effects` 下执行（用绝对路径，避免 `--pack-destination` 相对哪一层产生歧义）：

```bash
pnpm --filter @motion-effects/vue test -- tests/check-packed-deps.spec.ts
pnpm build:lib
PACK_DIR="$PWD/.pack-check"
pnpm --filter @motion-effects/icons-data pack --pack-destination "$PACK_DIR"
pnpm --filter @motion-effects/icons pack --pack-destination "$PACK_DIR"
pnpm --filter @motion-effects/vue pack --pack-destination "$PACK_DIR"
node packages/vue/scripts/check-packed-deps.mjs "$PACK_DIR/motion-effects-icons-data-0.1.0.tgz"
node packages/vue/scripts/check-packed-deps.mjs "$PACK_DIR/motion-effects-icons-0.1.0.tgz"
node packages/vue/scripts/check-packed-deps.mjs "$PACK_DIR/motion-effects-vue-0.1.7.tgz"
```

如果 `pnpm pack` 报 `ERR_PNPM_PACK_DESTINATION` 或产物落在别的目录，`ls "$PACK_DIR"` 核对实际文件名后再跑校验。预期：测试 PASS；三条校验都无输出、退出码 0。校验完删掉 `.pack-check` 目录，并把 `.pack-check/` 加进 `.gitignore`（Task 4 或本步都可以，确认没进 git）。

- [ ] **Step 5: 新增 `.github/workflows/publish-motion-effects-icons-data.yml`**

以现有 `publish-motion-effects.yml` 为模板，改动：

- 触发 tag：`motion-effects-icons-data-v*`；`concurrency.group: publish-motion-effects-icons-data`。
- 版本校验读 `packages/icons-data/package.json`。
- 步骤顺序：install（`--frozen-lockfile`）→ `pnpm check` → 读版本、npm 上已存在则跳过 → 装 `npm@11.15.0` → `pnpm --filter @motion-effects/icons-data pack --pack-destination .` → `node packages/vue/scripts/check-packed-deps.mjs ./motion-effects-icons-data-<版本>.tgz` → `npm publish ./motion-effects-icons-data-<版本>.tgz --registry=https://registry.npmjs.org --access public`。
- 数据包没有构建步骤，不要加 `pnpm build:lib`。

- [ ] **Step 6: 新增 `.github/workflows/publish-motion-effects-icons.yml`**

以现有 `publish-motion-effects.yml` 为模板，改动：

- 触发 tag：`motion-effects-icons-v*`；`concurrency.group: publish-motion-effects-icons`。
- 版本校验读 `packages/icons/package.json`。
- 步骤顺序：install（`--frozen-lockfile`）→ `pnpm check` → `pnpm build:lib` → `pnpm check:pkg` → 读版本、npm 上已存在则跳过 → 装 `npm@11.15.0` → `pnpm --filter @motion-effects/icons pack --pack-destination .` → `node packages/vue/scripts/check-packed-deps.mjs ./motion-effects-icons-<版本>.tgz` → `npm publish ./motion-effects-icons-<版本>.tgz --registry=https://registry.npmjs.org --access public`。

- [ ] **Step 7: 改 `publish-motion-effects.yml`**

- 在 `Build publishable library` 之后加 `pnpm check:pkg`。
- 把 `working-directory: plugins/motion-effects/packages/vue` 下的 `npm publish` 换成：在 `plugins/motion-effects` 下 `pnpm --filter @motion-effects/vue pack --pack-destination .` → `node packages/vue/scripts/check-packed-deps.mjs ./motion-effects-vue-<版本>.tgz` → `npm publish ./motion-effects-vue-<版本>.tgz --registry=https://registry.npmjs.org --access public`。

**待核实**：`npm publish <tarball>` 是否支持 npm 11 的 trusted publishing（OIDC），本次写计划时无法联网确认。现有的 vue 发布流程证明过的是不带 tarball 的 `npm publish`。工作流改完后，第一次打 tag 发布时要盯着这一步；如果因 OIDC 失败，退路是发布前在工作区把 `package.json` 里的 `workspace:^` 改写成真实版本，再用原来的 `npm publish`。

- [ ] **Step 8: 提交**

在仓库根执行：

```bash
git add .github/workflows plugins/motion-effects/packages/vue/scripts plugins/motion-effects/packages/vue/tests/check-packed-deps.spec.ts plugins/motion-effects/packages/vue/package.json plugins/motion-effects/.gitignore
git commit -m "ci(motion-effects): 新增 icons-data / icons 发布流程并校验打包依赖" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 7: 干净环境验收

用三个包的 tarball 在仓库外的临时目录里模拟真实用户，验证设计稿的验收标准。本任务不产生需要提交的文件。

**Files:** 无（临时目录在仓库外）

- [ ] **Step 1: 打包**

```bash
pnpm build:lib && pnpm check:pkg
pnpm --filter @motion-effects/icons-data pack --pack-destination <临时目录>
pnpm --filter @motion-effects/icons pack --pack-destination <临时目录>
pnpm --filter @motion-effects/vue pack --pack-destination <临时目录>
```

预期：临时目录里有 `motion-effects-icons-data-0.1.0.tgz`、`motion-effects-icons-0.1.0.tgz` 和 `motion-effects-vue-0.1.7.tgz`。

- [ ] **Step 2: 检查数据包 tarball 内容**

```bash
tar -tzf motion-effects-icons-data-0.1.0.tgz | grep -c "package/data/"
tar -tzf motion-effects-icons-data-0.1.0.tgz | grep -E "catalog.json|ATTRIBUTION|README|tests/|src/"
```

预期：`package/data/` 下有 300 个 JSON；列出的只有 `catalog.json`、`README.md`、`ATTRIBUTION.md`，没有任何 `tests/` 或 `src/`，也没有 `package.json` 以外的依赖声明。

- [ ] **Step 3: 检查 icons 的 tarball 内容**

```bash
tar -tzf motion-effects-icons-0.1.0.tgz | grep -c "dist/chunks/"
tar -tzf motion-effects-icons-0.1.0.tgz | grep -E "player.d.ts|README|ATTRIBUTION|tests/|src/|package/data/"
```

预期：chunk 数不少于 300；列出的只有 `player.d.ts`、`README.md`、`ATTRIBUTION.md`；没有 `tests/`、`src/`，也没有原始 `data/*.json`。再确认产物里没有对数据包的裸引用：

```bash
mkdir -p icons-unpack && tar -xzf motion-effects-icons-0.1.0.tgz -C icons-unpack
grep -rl "@motion-effects/icons-data" icons-unpack/package/dist/ && echo "FAIL" || echo "OK"
```

- [ ] **Step 4: 场景 A——只用图标的项目（不装数据包）**

在临时目录下新建 `a/`，`pnpm init` 后只安装 `vue` 和 icons 的 tarball（不装 vue 特效包，也不装 `@motion-effects/icons-data`、`three` / `gsap` / `motion-v` / `@vueuse/core`）。写 `consumer.ts`：

```ts
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { AnimatedIcon, loadAnimatedIcon } from '@motion-effects/icons'
import Icon from '@motion-effects/icons/components/AnimatedIcon'
import type { AnimatedIconMeta, LottieAnimationData } from '@motion-effects/icons'

const metas: AnimatedIconMeta[] = []
const data: LottieAnimationData | null = null
export async function render() {
  const icon = await loadAnimatedIcon('heart')
  const html = await renderToString(createSSRApp({ render: () => h(AnimatedIcon, { name: 'heart', size: 24 }) }))
  return { html, icon, metas, data, same: AnimatedIcon === Icon }
}
```

`"moduleResolution": "Bundler"` 下跑 `tsc --noEmit`，预期无错误；再用 Node 执行 `render()`，预期 `same` 为 `true`、`html` 里有 `class="mi-icon"` 和 `data-motion-icon`、`icon.name` 为 `heart`，且没有缺依赖的报错。这一步同时证明：数据包没有出现在运行时依赖里，`dist` 的类型声明也没有引用它。

- [ ] **Step 5: 场景 B——只装了 `@motion-effects/vue` 的项目**

新建 `b/`，只安装 `vue` 和 vue 的 tarball。写一个脚本，分别 `import()` `@motion-effects/vue/icons` 和 `@motion-effects/vue/components/AnimatedIcon`，把各自的 `AnimatedIcon` 用来 SSR 渲染一次。预期：不报缺失 `three` / `gsap` / `motion-v`，两个入口都渲染出 `data-motion-icon`。

- [ ] **Step 6: 场景 C——小程序侧只拿数据包**

新建 `c/`，`pnpm init` 后只安装数据包的 tarball：

```bash
pnpm add -D <临时目录>/motion-effects-icons-data-0.1.0.tgz
```

写一个模拟生成器的脚本 `locate.mjs`：

```js
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const dataRoot = dirname(require.resolve('@motion-effects/icons-data/package.json'))
const dataNames = fs.readdirSync(join(dataRoot, 'data')).filter(file => file.endsWith('.json'))
const catalog = JSON.parse(fs.readFileSync(join(dataRoot, 'catalog.json'), 'utf8'))
console.log('dataRoot:', dataRoot)
console.log('data files:', dataNames.length, 'catalog:', catalog.icons.length)
if (dataNames.length !== 300 || catalog.icons.length !== 300) process.exit(1)
```

跑 `node locate.mjs`，预期打印 300 / 300，退出码 0。再确认 `c/` 里没有 `src/` 或应用代码 import 这个包——这里只验证「生成器能定位到原始数据」，不验证运行时打包。

- [ ] **Step 7: 核对老入口的样式文件还在**

```bash
tar -xOf motion-effects-vue-0.1.7.tgz package/dist/style.css | grep -c "mi-icon"
tar -tzf motion-effects-vue-0.1.7.tgz | grep "AnimatedIcon"
```

预期：`style.css` 能数到 `mi-icon`；产物列表里有 `dist/AnimatedIcon.css`、`dist/components/AnimatedIcon.js`、`dist/types/components/AnimatedIcon.d.ts`。

- [ ] **Step 8: 汇报**

把以下结果如实写给用户：各步骤通过或失败、Task 6 的「待核实」项、以及首发要做的事——按顺序在本地发布三个包：先在 `packages/icons-data` 执行 `pnpm pack` + `npm publish --access public` 发布 `0.1.0`；再发布 `@motion-effects/icons@0.1.0`；在 npmjs.com 分别配置 trusted publisher；最后打 `motion-effects-v0.1.7` tag 发布 vue。发布顺序不能颠倒。

---

### 附录：weiliantong 小程序侧迁移（不在本仓库提交）

数据包发布后，在 `weiliantong-app` 里做以下改动：

- [ ] **Step 1: 装数据包**

```bash
pnpm add -D @motion-effects/icons-data
```

如果 npm 上还没有首发版本，本地联调先临时用 `pnpm add -D ../../zard-plugin-marketplace/plugins/motion-effects/packages/icons-data`，验证完再换回 npm 版本。

- [ ] **Step 2: 改生成器的数据源**

`scripts/generate-motion-icons.mjs` 里把：

```js
const SOURCE_DIR = resolve(APP_ROOT, 'icon-library/source')
```

改成：

```js
const ICONS_DATA_ROOT = dirname(require.resolve('@motion-effects/icons-data/package.json'))
const SOURCE_DIR = resolve(ICONS_DATA_ROOT, 'data')
```

`createRequire`、`dirname`、`resolve` 在该文件里已经导入，不需要新增 import。

- [ ] **Step 3: 重跑生成器并确认产物不变**

```bash
pnpm icons:motion:gen
```

预期：图标数仍是 300，manifest、frames、`icon-names.ts`、`icon-meta.ts`、`rest-frames.ts` 与迁移前一致（数据内容相同），只需要重新上传 OSS。

- [ ] **Step 4: 确认数据包没有进入小程序源码**

```bash
grep -rl "@motion-effects/icons-data" src/ || true
```

预期：无输出。数据包只应出现在 `scripts/` 和 `package.json` 的 `devDependencies`。

- [ ] **Step 5: 删除本地数据目录并提交**

```bash
rm -rf icon-library
git add -A
git commit -m "refactor(icon-library): 图标源改为 devDependency @motion-effects/icons-data" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```
