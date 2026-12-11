# @motion-effects/icons 独立图标库设计

- 日期：2026-12-10
- 状态：已批准（2026-12-10）；2026-12-11 修订：新增 `@motion-effects/icons-data` 构建期数据包
- 范围：`plugins/motion-effects`

---

## 1. 意图与原因

`@motion-effects/vue@0.1.6` 把 35 个特效组件和 300 个微动画图标放在同一个 npm 包里。只想用图标的项目也要安装整个包，并面对 `three` / `gsap` / `motion-v` 等可选 peer 依赖。

把图标抽成 `@motion-effects/icons` 后：

- 图标用户只安装一个仅依赖 Vue 的小包，直接使用 `<AnimatedIcon>`；
- `@motion-effects/vue` 继续提供图标组件（再导出），老用户零迁移；
- 图标数据与播放器成为单一数据源，可独立演进、独立发版。

同时，同一份 300 个 Lottie JSON 目前还以 `icon-library/source/` 的形式存在 `weiliantong-app` 仓库里，两份数据字节级相同。小程序有主包体积限制，不能把图标打进构建，现有做法是构建期把 Lottie 渲染成 SVG 帧序列上传 OSS；但生成器需要的原始数据不应在两个仓库各存一份。因此本设计新增一个**纯数据包** `@motion-effects/icons-data`，作为两个消费端共同的构建期数据源：

- PC / Web：`@motion-effects/icons` 构建期读取数据包，把 JSON 打进按需 chunks；
- 小程序：生成器构建期读取数据包，导出 SVG 帧上传 OSS，运行时只按需下载帧。

数据包只在构建期被读取，**不是任何一端的运行时依赖**。

## 2. 目标 / 非目标 / 反目标

### 目标

1. 新增 `packages/icons-data`，npm 名 `@motion-effects/icons-data`，公开、MIT、无依赖、无构建。
2. 新增 `packages/icons`，npm 名 `@motion-effects/icons`，公开、MIT。
3. 迁入 300 个 Lottie 图标、catalog、动态加载器、`AnimatedIcon`、`useAnimatedIcon`、播放器内核；原始 JSON 与 catalog 放在数据包。
4. 只声明 `vue` 一个 peer，无运行时依赖；图标按需加载，单图标约 2.7KB。数据包只作为 `devDependencies`。
5. `@motion-effects/vue` 依赖新包；`@motion-effects/vue/icons`、`@motion-effects/vue/lottie` 保持可用。
6. 两个新包具备 README、类型声明、测试或校验、publint（icons）、CI、独立发布流程；数据包通过 tarball 与生成器一致性校验。
7. 文档站更新，图标页与安装说明以新包为主。

### 非目标

- React / 原生适配或 core + adapter 多包结构。
- 下载站点或 SVG/GIF 素材包；本期只发 npm 包。
- 图标视觉、交互协议、组件 props/emits 的任何改动。
- 搬走 lucide / hugeicons 静态图标层（仍由 `@motion-effects/vue` 内部使用）。
- 小程序运行时组件、OSS 上传流程本身；本设计只保证数据包能被小程序生成器以 devDependency 读取。

### 反目标

- 用户装 `@motion-effects/icons` 后仍必须装 `@motion-effects/vue` 才能渲染。
- 新包引入 `three` / `gsap` / `motion-v` / `@vueuse/core` 等额外依赖。
- 数据包进入任何运行时 bundle，或被应用源码直接 import。
- 破坏 `@motion-effects/vue/icons` 的现有用法。

## 3. 约束

- Vue 3.5+，`<script setup lang="ts">`，TypeScript strict。
- pnpm workspace 已有 `packages/*` 通配，无需新增 workspace 配置。
- 构建沿用现有方案：`vue-tsc` 出类型 + Vite lib ESM + 子路径入口；`dist/` 不入库。
- 测试沿用 Vitest + jsdom + `@vue/test-utils`。
- 图标与播放器来自 useAnimations（MIT）。两个包都必须发布 `ATTRIBUTION.md`。
- 发布沿用 npm trusted publishing；新增两个独立 tag：`motion-effects-icons-data-v*`、`motion-effects-icons-v*`；现有 `motion-effects-v*` 只发 vue。发布顺序固定为 data → icons → vue。
- `@motion-effects/icons-data`：不得有 `dependencies` / `peerDependencies` / 构建脚本；发布内容只有 `data/`、`catalog.json`、`README.md`、`ATTRIBUTION.md`；`exports` 暴露 `./data/*.json`、`./catalog.json`、`./package.json`。
- `@motion-effects/icons`：`peerDependencies` 只能有 `vue`，不得有 `dependencies`；`@motion-effects/icons-data` 只能出现在 `devDependencies`，由 Vite 在构建期把 JSON 打进 `dist/chunks`。

## 4. 已选方案与取舍

- **A（选定）完整 Vue 图标库 + 独立数据包**：数据包只存原始 JSON 与 catalog；`@motion-effects/icons` 构建期把数据打进 chunks。
  - 优点：图标用户一条安装命令即可用；不改组件 API；单一数据源；PC 端继续按需加载；小程序生成器也能从同一个 npm 包取数据，两个仓库不再各存一份。
  - 代价：多一个包和一条发布工作流，发布顺序变成三段。
- B core + Vue 适配器：扩展性好，但要维护三个包的版本联动，当前无需求。
- C 只抽数据：Vue 图标用户仍需装大包，达不到「单独可下载」的目的。
- **不让 `@motion-effects/icons` 兼作数据源**：它发布的是 `dist/chunks` + Vue 组件，小程序生成器需要的是原始 Lottie JSON；为了拿数据去装一个 peer 了 Vue 的组件包没有必要，而且原始 JSON 再进 tarball 会让发布体积接近翻倍。

## 5. 新包目录与公开接口

```
packages/icons-data/
├── package.json
├── README.md
├── ATTRIBUTION.md
├── catalog.json                # 300 个图标的元信息
└── data/                       # 300 个 Lottie JSON
```

```
packages/icons/
├── package.json
├── README.md
├── ATTRIBUTION.md              # 播放器与图标数据来源说明（从 src/lottie 升到包根）
├── tsconfig.json
├── tsconfig.build.json
├── vite.config.ts
├── scripts/
│   ├── build.mjs
│   └── gen-loaders.mjs         # 从数据包生成 src/loaders.ts
├── src/
│   ├── index.ts                # 主入口
│   ├── loaders.ts              # 生成物，入库，不要手改
│   ├── registry.ts             # loadAnimatedIcon / loadAnimatedIconCatalog / 类型
│   ├── components/
│   │   ├── AnimatedIcon.vue
│   │   └── AnimatedIcon.css
│   ├── composables/
│   │   ├── useAnimatedIcon.ts
│   │   └── usePrefersReducedMotion.ts   # 内部副本，不对外导出
│   └── lottie/
│       ├── index.ts
│       ├── player.js
│       └── player.d.ts
└── tests/
    ├── animated-icon.spec.ts
    ├── animated-icon-interaction.spec.ts
    └── setup.ts
```

`packages/icons` 不再包含 `src/data/` 和 `src/catalog.json`。

### 5.1 package.json 关键字段

`@motion-effects/icons-data`：

```jsonc
{
  "name": "@motion-effects/icons-data",
  "version": "0.1.0",
  "type": "module",
  "description": "300 个 useAnimations Lottie 微动画图标原始数据（构建期数据源，不用于运行时）",
  "license": "MIT",
  "exports": {
    "./data/*.json": "./data/*.json",
    "./catalog.json": "./catalog.json",
    "./package.json": "./package.json"
  },
  "files": ["data", "catalog.json", "README.md", "ATTRIBUTION.md"]
}
```

`@motion-effects/icons` 在 5.2 节迁出文件的基础上：

```jsonc
{
  "name": "@motion-effects/icons",
  "version": "0.1.0",
  "type": "module",
  "description": "300 个 Lottie 微动画图标（Vue 3），按需加载，仅依赖 Vue",
  "license": "MIT",
  "exports": {
    ".": { "types": "./dist/types/index.d.ts", "import": "./dist/index.js" },
    "./lottie": { "types": "./dist/types/lottie/index.d.ts", "import": "./dist/lottie.js" },
    "./components/AnimatedIcon": {
      "types": "./dist/types/components/AnimatedIcon.vue.d.ts",
      "import": "./dist/components/AnimatedIcon.js"
    },
    "./components/AnimatedIcon.css": "./dist/AnimatedIcon.css",
    "./style.css": "./dist/style.css",
    "./package.json": "./package.json"
  },
  "files": ["dist", "README.md", "ATTRIBUTION.md"],
  "sideEffects": ["**/*.css"],
  "peerDependencies": { "vue": "^3.5.0" },
  "devDependencies": {
    "@motion-effects/icons-data": "workspace:^"
  }
}
```

- 主入口导出：`AnimatedIcon`、`useAnimatedIcon`（可选，便于自定义渲染）、`loadAnimatedIcon`、`loadAnimatedIconCatalog`、相关类型、`AnimatedIconInteraction` / `LottieAnimationData`。
- 不新增 `./catalog` JSON 入口：`loadAnimatedIconCatalog()` 已覆盖选择器场景。
- 数据包没有入口 `index`，也不提供任何运行时 API。

### 5.2 迁出文件与路径调整

从 `packages/vue` 迁移：

- `src/icons/data/*` → `packages/icons-data/data/*`
- `src/icons/catalog.json` → `packages/icons-data/catalog.json`
- `src/icons/loaders.ts` → **不再复制**，由 `packages/icons/scripts/gen-loaders.mjs` 从数据包生成，动态 import 指向 `@motion-effects/icons-data/data/<name>.json`
- `src/icons/registry.ts` → `packages/icons/src/registry.ts`（播放器类型从 `./lottie/player`；catalog 从 `@motion-effects/icons-data/catalog.json` 动态 import）
- `src/lottie/*` → `src/lottie/*`
- `src/components/AnimatedIcon.vue` + `.css` → `src/components/`
- `src/composables/useAnimatedIcon.ts` → `src/composables/`
- `tests/animated-icon.spec.ts`、`animated-icon-interaction.spec.ts` → `tests/`（导入从 `../src/icons/registry` 改为 `../src/registry`）
- `tests/setup.ts` 复制一份（图标测试只需要 matchMedia / RAF 桩）
- `src/lottie/ATTRIBUTION.md` → `packages/icons/ATTRIBUTION.md`；图标数据归属单独写进 `packages/icons-data/ATTRIBUTION.md`

**共享原语的取舍**：`usePrefersReducedMotion` 是 46 行的小 composable，被 `@motion-effects/vue` 的多个特效组件使用。本设计在 icons 包内放一份内部副本（不对外导出），vue 包原文件不动。理由：避免让「图标包」变成所有特效组件的底层工具包；当前只有两个包，双份维护成本可控。若未来出现第三个包，再抽公共原语。

## 6. `@motion-effects/vue` 的改动

### 6.1 依赖与入口

- `package.json` 增加依赖：`"@motion-effects/icons": "workspace:^"`（发布时由 pnpm 改写为 `^0.1.0`）。vue 不直接依赖数据包。
- `src/index.ts`：
  - `AnimatedIcon` 改为从 `@motion-effects/icons` 引入并再导出，仍参与插件注册；
  - `loadAnimatedIcon` / `loadAnimatedIconCatalog` 与 `AnimatedIcon*` / `LottieAnimationData` 类型改为从新包再导出。
- `src/icons/index.ts`：动效图标部分从 `@motion-effects/icons` 再导出；`staticRegistry` / `lucide` / `hugeicons` 留在 vue 包。
- `src/lottie/index.ts`：改为 `export * from '@motion-effects/icons/lottie'` 的薄再导出，保留 `./lottie` 子路径。
- 删除已迁出的源文件（第 5.2 节清单）。

### 6.2 兼容性矩阵（必须保持）

| 入口 | 处理方式 |
|---|---|
| `@motion-effects/vue` 的 `AnimatedIcon` 导出 | 从新包再导出 |
| `@motion-effects/vue/icons` | 再导出新包的 `AnimatedIcon` / registry，静态图标保留 |
| `@motion-effects/vue/lottie` | 薄再导出新包 `./lottie` |
| `@motion-effects/vue/components/AnimatedIcon` | 新增 `src/components/AnimatedIcon.ts` 再导出，build 入口显式登记；package.json 增加显式 export，types 指向 `./dist/types/components/AnimatedIcon.d.ts`（`.ts` 再导出生成的是 `.d.ts`，不是 `.vue.d.ts`） |
| `@motion-effects/vue/components/AnimatedIcon.css` | build 时从 `../icons/dist/AnimatedIcon.css` 复制到 `dist/AnimatedIcon.css` |
| `@motion-effects/vue/style.css` | 上述复制使原有 CSS 聚合循环自动包含图标样式 |
| 主入口插件 `MotionEffectsPlugin` | 不变，`AnimatedIcon` 仍注册 |
| `MotionEffectsResolver` | 不变，仍解析到 `@motion-effects/vue/components/AnimatedIcon` 并附带 `.css`；由上面的显式 export 撑住 |

**pnpm 用户的引用方式**：pnpm 默认不允许引用「依赖的依赖」。只装了 `@motion-effects/vue` 的项目应从 `@motion-effects/vue` 或 `@motion-effects/vue/icons` 引入图标；想直接写 `@motion-effects/icons`，就把它显式加进依赖。这条写进两个包的 README 与文档指南。

### 6.3 构建与类型解析顺序

- 根脚本 `build:lib` 先构建 icons，再构建 vue；数据包没有构建步骤，只需 `pnpm install` 建好 workspace 链。
- vue 的构建脚本需要读取 `../icons/dist/AnimatedIcon.css`、并依赖 `../icons/dist/types`。
- `@motion-effects/vue/tsconfig.json` 增加 `paths`，让本地 `typecheck` 直接解析 icons 源码：
  - `"@motion-effects/icons": ["../icons/src/index.ts"]`
  - `"@motion-effects/icons/lottie": ["../icons/src/lottie/index.ts"]`
  - `"@motion-effects/icons/components/AnimatedIcon": ["../icons/src/components/AnimatedIcon.vue"]`
- `tsconfig.build.json` 覆盖 `paths: {}`，声明产物只认 icons 已构建的 `dist/types`（避免 `rootDir` 越界）。
- `packages/vue/vite.config.ts` 增加 `resolve.alias`，让 `pnpm check` 在 icons 尚未构建时也能跑 vue 测试（与 docs 现有做法一致）：把 `@motion-effects/icons/lottie`、`/components/AnimatedIcon`、裸 `@motion-effects/icons` 依次指向 icons 源码，子路径别名必须排在裸包名前面。
- 数据包不需要额外 alias：`packages/icons` 已声明它为 devDependency，pnpm 会在 `packages/icons/node_modules` 建链。从 icons 源码解析 `@motion-effects/icons-data` 时，会命中这条链。
- `vite` 构建把 `@motion-effects/icons` 及子路径列入 external（或按前缀匹配），但**不能**把 `@motion-effects/icons-data` 列入 external，否则 JSON 不会被打进 chunks。
- `eslint.config.mjs` 的 ignores 路径从 `packages/vue/src/icons/data/**`、`packages/vue/src/lottie/player.js` 改为 `packages/icons/src/lottie/player.js`（数据包只有 JSON，不需要 lint 忽略）。

## 7. 构建、测试与校验

### 7.1 icons 包构建（`scripts/build.mjs`）

复用 vue 构建脚本的步骤：`vue-tsc` 声明 + Vite lib ESM + CSS 聚合 + dist 入口注入 CSS side-effect import（源码消费时 `<style>` 自动注入，dist 消费不会，所以 `index.js` 与 `components/AnimatedIcon.js` 末尾要补 CSS import，和 vue 包现有做法一致）+ exports 校验。

**vue 包构建脚本的配套改动**：

- `componentFiles` 是按 `src/components/*.vue` 扫出来的，`AnimatedIcon.ts` 再导出要显式加入入口清单，自检里对它的类型文件改查 `dist/types/components/AnimatedIcon.d.ts`。
- exports 校验表增加显式的 `./components/AnimatedIcon`（types 指向 `.d.ts`），其余组件仍走 `./components/*` 通配。
- 构建时从 `../icons/dist/AnimatedIcon.css` 复制到 `dist/AnimatedIcon.css`；文件不存在则构建失败（提示先构建 icons）。

入口：`index`、`lottie`、`components/AnimatedIcon`。

产物布局：

```
dist/index.js
dist/lottie.js
dist/components/AnimatedIcon.js
dist/style.css              # 聚合 AnimatedIcon.css
dist/*.css
dist/chunks/*               # 300 个图标数据 chunk + 共享 chunk
dist/types/**
```

额外校验（必须）：

- 构建后确认 `dist/chunks/` 里 300 个图标数据都已产出，且数量与 `@motion-effects/icons-data/catalog.json` 的 `icons.length` 一致；不一致则构建失败。构建脚本用 `createRequire(import.meta.url).resolve('@motion-effects/icons-data/catalog.json')` 读 catalog。
- 构建后扫描 `dist/**/*.js`，不得出现字符串 `@motion-effects/icons-data`。Vite lib 模式必须把数据包的 JSON 与 catalog 解析成本地 chunk，而不是保留裸包名；消费者不会安装数据包，裸包名在运行时解析不到。
- `vue-tsc` 不会复制手写的 `.d.ts`。构建脚本必须把 `src/lottie/player.d.ts` 复制到 `dist/types/lottie/player.d.ts`，否则 `dist/types/lottie/index.d.ts` 与 `dist/types/registry.d.ts` 会引用一个不存在的模块。vue 包的 `./lottie` 类型改为从新包解析，因此该修复落在 icons 包即可。
- 公共类型声明不得 import `@motion-effects/icons-data`。`registry.ts` 的类型定义保持本地；数据包只提供 JSON 值，避免仅装 icons 的用户因为缺少数据包而无法通过 `tsc`。

### 7.2 测试

- icons 包：`vitest run`，包含原 `animated-icon.spec.ts` 与 `animated-icon-interaction.spec.ts`；配置镜像 vue（jsdom、globals、setup、15s timeout）。
- vue 包：保留其余测试，新增一个小的兼容测试，确认 `../src/icons/index` 与 `../src/lottie/index` 的再导出可用（不重复测试图标行为）。
- `packages/vue/tests/props-schema.spec.ts` 会 glob `../src/components/*.vue` 并校验 31 个 docs schema。`AnimatedIcon.vue` 移走后，该测试要特殊处理：从 `@motion-effects/icons` 引入 `AnimatedIcon`（测试别名解析到源码）并继续校验 `docs/.vitepress/data/props/animated-icon.mjs`，不能删除这条覆盖。
- 根 `package.json` 脚本改为双包：
  - `test`: icons 先、vue 后
  - `typecheck`: icons 先、vue 后
  - `build:lib`: icons 先、vue 后
  - `check`: lint（两个包的 `src` / `tests`）+ `pnpm --filter @motion-effects/icons icons:check` + test + typecheck + vue 的 `lint:identifiers` / `lint:raf` / `lint:icons`
  - vue 的新增兼容测试同时覆盖 `MotionEffectsResolver` 对 `AnimatedIcon` 的解析结果（`from` 与 `sideEffects` 不变）
  - `check:pkg`: 先 `build:lib` 之后运行两包 `publint --strict`
- `publint` 必须在构建之后运行：它校验 `exports` 指向的 `dist` 文件，`pnpm check` 阶段这些文件还不存在。CI 与发布工作流的顺序统一为 `check` → `build:lib` → `check:pkg`。
- `lint:identifiers` / `lint:raf` 不套用到 icons：前者针对 vue 的 `@ts-nocheck` 引擎审计，后者允许的例外是 `src/lottie/**`，在 icons 包里同样成立但不构成额外价值。
- `icons:check` 运行 `gen-loaders.mjs --check`，校验 `src/loaders.ts` 与数据包的 300 个文件、catalog 名称完全一致；它同时负责 catalog 与 data 的一致性检查，过期或缺失直接失败。

### 7.3 数据包校验

- 数据包没有构建和测试脚本；一致性由 `gen-loaders.mjs` 在 icons 包的 `icons:check` 阶段覆盖。
- 发布前后用 tarball 检查：`data/` 下 300 个 JSON、`catalog.json`、`README.md`、`ATTRIBUTION.md`，没有 `tests/` / `src/`，`package.json` 里没有任何依赖字段。

## 8. 文档与 README

- 新增 `packages/icons-data/README.md`：说明它是构建期数据源、谁在用、不要被应用源码 import、许可。
- 新增 `packages/icons/README.md`：介绍 300 个图标、安装、`<AnimatedIcon>` 用法、props / 事件、交互方式、按需加载、`loadAnimatedIconCatalog`、样式、归属与许可；注明数据来自 `@motion-effects/icons-data`，但运行时不会安装它。
- `docs/package.json` 增加 `"@motion-effects/icons": "workspace:*"` 与 `"@motion-effects/icons-data": "workspace:*"`。数据包不是运行时需要，但文档站的 Vite 依赖预构建在根目录解析 JSON 时需要它可见。
- `docs/.vitepress/theme/demos/AnimatedIconStage.vue` 改为从 `@motion-effects/icons` 引入组件与 catalog。
- `docs/.vitepress/config.mts` 的 Vite alias 同步调整（文档站用源码直接构建，不走 dist）：
  - 新增 `@motion-effects/icons`、`@motion-effects/icons/lottie`、`@motion-effects/icons/components/AnimatedIcon` → `packages/icons/src` 对应源码；
  - 现有 `@motion-effects/vue/lottie` 的别名仍指向 vue 的薄再导出文件，该文件保留即可；
  - 现有 `@motion-effects/vue/components/<Name>` → `<Name>.vue` 的别名对 `AnimatedIcon` 不再成立（它变成了 `.ts` 再导出），要在通配别名之前加一条显式的 `@motion-effects/vue/components/AnimatedIcon` → `AnimatedIcon.ts`。
- `packages/vue/README.md`（随 vue 包发布）增加一段：图标可单独安装 `@motion-effects/icons`，以及上面的 pnpm 引用说明。
- 插件根 `README.md` 与 `skills/motion-effects/SKILL.md` 的图标行补充独立包的安装方式。
- `.gitignore` 增加 `packages/icons/dist/`；数据包没有 dist，不需要新增忽略。
- 图标详情页的生成内容也要改：`CodeTab.vue` 的安装命令 / 样式导入 / 源码链接，`useUsage.ts` 的用法片段，当前都硬编码为 `@motion-effects/vue` 与 `packages/vue/src/components/...`。在 `docs/.vitepress/data/props/animated-icon.mjs` 增加可选覆盖字段（例如 `packageName`、`importPath`、`sourcePath`、`styleImport`），`CodeTab` / `useUsage` 优先读覆盖、否则回落到现有默认值。`animated-icon` 填成 `@motion-effects/icons`、`packages/icons/src/components/AnimatedIcon.vue`、`@motion-effects/icons/style.css`。
- `docs/guide/vue-components.md`：
  - 子路径引入示例改为「图标单独安装」：`npm i @motion-effects/icons` + `import { AnimatedIcon } from '@motion-effects/icons'`；
  - 保留一行说明 `@motion-effects/vue/icons` 仍然可用。
- `docs/.vitepress/data/effects.mjs` 中 `animated-icon` 的依赖描述改为 `@motion-effects/icons`。
- `plugins/motion-effects/skills/motion-effects/references/catalog.md` 的图标行补充「独立包 `@motion-effects/icons`」说明。

## 9. 版本与发布

### 9.1 首发（三个包都是新包或新版本）

新包在 npm 上尚不存在，无法提前配置 trusted publisher。首发按已确认的方式走**本地手动发布**：

1. 用户在有 npm 登录态的机器上，于 `packages/icons-data` 执行 `pnpm pack` + `npm publish --access public`，创建 `@motion-effects/icons-data@0.1.0`。
2. 在 npmjs.com 的包设置里为它配置 trusted publisher。
3. 发布 `@motion-effects/icons@0.1.0`，配置 trusted publisher。
4. 之后 `@motion-effects/vue@0.1.7` 由现有 tag 工作流发布。

发布顺序固定：icons-data → icons → vue。

### 9.2 workspace 协议与发布命令

现有 vue 发布工作流用的是 `npm publish`，它**不会**改写 `workspace:^`，打出的 tarball 会带着无法解析的协议字符串。因此三个发布工作流统一改为：

```
pnpm --filter <pkg> pack
npm publish ./<pkg>-<version>.tgz --access public --registry=https://registry.npmjs.org
```

`pnpm pack` 会把 `workspace:^` 改写成真实的 `^0.1.0`；`npm publish <tarball>` 继续支持 npm 11 的 trusted publishing / OIDC。发布前增加一步 tarball 校验：解包后若 `package.json` 里仍出现 `workspace:`，直接失败。

### 9.3 版本与 tag

- 数据包首发 `0.1.0`；icons 首发 `0.1.0`；`@motion-effects/vue` 升至 `0.1.7`。
- `@motion-effects/vue` 依赖 `"@motion-effects/icons": "workspace:^"`（打包时改写为 `^0.1.0`）；icons 的 `@motion-effects/icons-data` 只在 `devDependencies`，打包时同样改写为 `^0.1.0`，消费者不会安装它。
- 独立发布 tag：`motion-effects-icons-data-v*`、`motion-effects-icons-v*`；现有 `motion-effects-v*` 只发 vue。
- 新增 `.github/workflows/publish-motion-effects-icons-data.yml`：校验 tag 与 `packages/icons-data/package.json` 版本一致 → install → `pnpm check` → 若 npm 上已存在同版本则跳过 → pack + tarball 校验 + publish。数据包没有构建步骤。
- 新增 `.github/workflows/publish-motion-effects-icons.yml`：同样的校验与 install，然后 `pnpm check` → `pnpm build:lib` → `pnpm check:pkg` → pack + tarball 校验 + publish。
- 现有 `publish-motion-effects.yml` 同步改成 `pnpm pack` + `npm publish <tarball>`，并把 `check:pkg` 放到构建之后。
- CI 工作流不需要新增触发条件，`pnpm check` / `pnpm build:lib` / `pnpm check:pkg` 覆盖 icons 与 vue 即可；数据包由 `icons:check` 与 tarball 校验覆盖。

## 10. 风险与处理

| 风险 | 处理 |
|---|---|
| 本地 typecheck / vue 测试在 icons 未构建时失败 | vue `tsconfig.json` 的 `paths` 指向 icons 源码；`vite.config.ts` 的测试别名指向源码；`tsconfig.build.json` 清空 `paths` 并要求先构建 icons |
| 图标动态 import 的 chunk 丢失 | 构建后校验 chunk 数量与数据包 catalog 一致 |
| 手写 `.d.ts` 未进入产物 | 构建脚本复制 `src/lottie/player.d.ts` 到 `dist/types/lottie/`，并检查所有声明文件的相对引用都能解析 |
| 公共 `.d.ts` 引用数据包，导致只装 icons 的用户类型检查失败 | 类型定义留在 icons 本地；数据包只供 JSON 值；Task 7 场景 A 的 `tsc --noEmit` 兜底 |
| `src/loaders.ts` 与数据包不同步 | `gen-loaders.mjs --check` 进入根 `check`，过期直接失败 |
| 数据包被误当运行时依赖 / 被打进小程序主包 | 数据包只出现在 `devDependencies`；小程序侧只允许 `scripts/` 读取，验收时 `grep src/` 必须无引用 |
| 原始 JSON 混进 icons 发布产物，体积翻倍 | icons 只发布 `dist`；tarball 校验明确拒绝 `package/data/` |
| `npm publish` 把 `workspace:` 原样带进 tarball | 发布改用 `pnpm pack` + `npm publish <tarball>`；发布前解包校验，发现 `workspace:` 立即失败 |
| publint 在未构建时失败 | `check:pkg` 从 `check` 拆出，统一放在 `build:lib` 之后 |
| CSS 兼容性断裂 | 构建时复制 `AnimatedIcon.css` 进 vue `dist/`，沿用原有 `style.css` 聚合 |
| 用户同时装两个包的图标副本 | vue 依赖范围 `^0.1.0`，pnpm/npm 正常去重；图标包无状态，重复副本仅多加载数据，不产生行为冲突 |
| MIT 归属丢失 | 两个包的 `ATTRIBUTION.md` 都列入 `files`，README 增加归属段；`npm pack` 人工核对 |
| 发布顺序错误导致 vue 装不上依赖 | 发布文档注明「先 data、再 icons、最后 vue」；工作流按包独立校验版本 |
| 文档页仍显示旧安装命令与死链 | `CodeTab` / `useUsage` 支持按 schema 覆盖包名、导入路径、源码路径与样式入口 |

## 11. 验收标准

1. `pnpm check` 双包全绿（含 icons 的 `icons:check`、vue 的 props-schema 测试覆盖 `AnimatedIcon`）。
2. `pnpm build:lib` 依次产出 icons / vue 的 `dist`；两包 `publint --strict` 通过。
3. 干净 Vue 3 项目仅安装 `vue` + `@motion-effects/icons`，`<AnimatedIcon name="heart" />` 可渲染并交互，无需 `three` / `gsap` / `motion-v`，也无需安装 `@motion-effects/icons-data`。
4. `@motion-effects/vue/icons`、`@motion-effects/vue/lottie`、`@motion-effects/vue/components/AnimatedIcon`、`@motion-effects/vue/components/AnimatedIcon.css`、`@motion-effects/vue/style.css` 全部仍可用。
5. 文档站构建通过；图标页 demo、安装命令、用法片段、源码链接都指向 `@motion-effects/icons`。
6. `@motion-effects/icons` 的 tarball 含 300 个图标 chunk、`dist/types/lottie/player.d.ts` 在内的完整类型声明、README、ATTRIBUTION；不含原始 `data/*.json`、源码缓存或测试文件。
7. `@motion-effects/icons-data` 的 tarball 含 300 个 JSON、`catalog.json`、README、ATTRIBUTION；不含 tests/src；`package.json` 里没有依赖字段。
8. 三个发布工作流产出的 tarball 的 `package.json` 里没有 `workspace:` 协议字符串。
9. 首发顺序：`@motion-effects/icons-data@0.1.0` 手动发布并配置 trusted publisher，再发 `@motion-effects/icons@0.1.0`，最后发 `@motion-effects/vue@0.1.7`。

## 12. 留给实现者的决定

- `scripts/build.mjs` 的具体实现方式（照搬 vue 脚本还是抽公共构建脚本）。
- `gen-loaders.mjs` 的文件位置与 `--check` 的输出格式。
- 发布工作流里 check / build / check:pkg / pack / publish 的步骤细分。
- 数据包 tarball 校验脚本与 icons 的 chunk 数量校验脚本的具体放置位置（icons 包 `scripts/` 下）。
- `useAnimatedIcon` 是否从主入口公开（本设计倾向于公开，便于自定义渲染；实现时可再评估）。
