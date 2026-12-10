# @motion-effects/icons 独立图标库 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 `@motion-effects/vue` 里的 300 个微动画图标、`AnimatedIcon` 组件和 Lottie 播放器抽成独立的 `@motion-effects/icons` 包，同时保持 `@motion-effects/vue` 的全部现有入口可用。

**Architecture:** 新增 `packages/icons`（仅 peer `vue`），先复制图标相关源码过去，再让 vue 包通过 `workspace:^` 依赖它并删除旧副本。vue 包对外的 `AnimatedIcon`、`/icons`、`/lottie`、`/components/AnimatedIcon*`、`style.css` 全部改成从新包再导出或在构建时补齐。两个包各自构建、各自发布，顺序固定为先 icons 后 vue。

**Tech Stack:** Vue 3.5、TypeScript、Vite 5 lib 模式、vue-tsc、Vitest 3 + jsdom、pnpm workspace、publint、GitHub Actions + npm trusted publishing。

**Spec:** `docs/superpowers/specs/2026-12-10-motion-effects-icons-design.md`

## Global Constraints

- 工作目录：除特别说明外，命令都在 `plugins/motion-effects` 下执行。
- 新包名 `@motion-effects/icons`，首发版本 `0.1.0`；`@motion-effects/vue` 升到 `0.1.7`，依赖写成 `"@motion-effects/icons": "workspace:^"`。
- icons 包的 `peerDependencies` 只能有 `vue`（`^3.5.0`），不得有 `dependencies`，不得引入 `three` / `gsap` / `motion-v` / `@vueuse/core`。
- 不改图标视觉、交互协议、`AnimatedIcon` 的 props / emits。播放器内核 `src/lottie/player.js` 一行不改，运行时告警前缀保持 `@motion-effects/vue:`。
- 图标与播放器来自 useAnimations（MIT），`ATTRIBUTION.md` 必须在 icons 包的 `files` 里。
- `dist/` 不入库。CI 用 `pnpm install --frozen-lockfile`，所以凡是改了依赖都必须同步提交 `pnpm-lock.yaml`。
- vue 包现有的公开导出面不增不减：`AnimatedIcon`、`loadAnimatedIcon`、`loadAnimatedIconCatalog`、类型 `AnimatedIconCatalog` / `AnimatedIconData` / `AnimatedIconMeta` / `AnimatedIconInteraction` / `LottieAnimationData`。
- 提交信息沿用仓库风格（`feat(motion-effects): …` / `docs(motion-effects): …` / `ci(motion-effects): …`，中文描述），结尾加 `Co-Authored-By: Claude Code <noreply@anthropic.com>`。
- 不执行 `npm publish`、不推送、不打 tag；发布由用户自己安排。

## Review Focus

1. **只想要图标、没装特效库依赖的项目**：仅安装 `vue` + `@motion-effects/icons` 时，三个入口都能加载并渲染，不报缺 `three` / `gsap` / `motion-v`。→ Task 6 的干净环境验收。
2. **`dist` 里的类型声明引用了不存在的文件**（`vue-tsc` 不复制手写 `.d.ts`）。→ Task 1 的构建自检 + Task 6 的 `tsc` 消费检查。
3. **某个图标的 chunk 没打出来**，线上 `<AnimatedIcon name="x">` 直接失败。→ Task 1 的构建守卫。
4. **老用户 `import '@motion-effects/vue/style.css'` 后图标没了样式**。→ Task 3 的 `dist/style.css` 断言。
5. **发布包的 `package.json` 里残留 `workspace:^`**，任何人装不上。→ Task 5 的 tarball 校验脚本及其测试。

---

### Task 0: 建分支，提交设计稿与计划

**Files:**
- Create: 分支 `feat/motion-effects-icons`
- 已存在（未入库）: `docs/superpowers/specs/2026-12-10-motion-effects-icons-design.md`、`docs/superpowers/plans/2026-12-10-motion-effects-icons.md`

- [ ] **Step 1: 从 main 建分支**

在仓库根执行：

```bash
git checkout -b feat/motion-effects-icons
```

预期：当前分支为 `feat/motion-effects-icons`，工作区只有 `docs/` 未跟踪。

- [ ] **Step 2: 提交**

```bash
git add docs/superpowers
git commit -m "docs(motion-effects): 新增 @motion-effects/icons 设计稿与实现计划" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 1: 新建 `@motion-effects/icons` 包

复制图标相关源码到 `packages/icons`，让新包自己的测试、类型检查和构建全部通过。本任务**不动** `packages/vue`，vue 包保持可用。

**Files:**
- Create: `packages/icons/package.json`、`tsconfig.json`、`tsconfig.build.json`、`vite.config.ts`、`scripts/build.mjs`、`README.md`、`ATTRIBUTION.md`、`src/index.ts`
- Copy（源 → 目标）:
  - `packages/vue/src/icons/data/` → `packages/icons/src/data/`
  - `packages/vue/src/icons/catalog.json` → `packages/icons/src/catalog.json`
  - `packages/vue/src/icons/loaders.ts` → `packages/icons/src/loaders.ts`
  - `packages/vue/src/icons/registry.ts` → `packages/icons/src/registry.ts`
  - `packages/vue/src/lottie/`（`index.ts`、`player.js`、`player.d.ts`）→ `packages/icons/src/lottie/`
  - `packages/vue/src/components/AnimatedIcon.vue`、`AnimatedIcon.css` → `packages/icons/src/components/`
  - `packages/vue/src/composables/useAnimatedIcon.ts`、`usePrefersReducedMotion.ts` → `packages/icons/src/composables/`
  - `packages/vue/tests/animated-icon.spec.ts`、`animated-icon-interaction.spec.ts`、`setup.ts` → `packages/icons/tests/`
  - `packages/vue/src/lottie/ATTRIBUTION.md` → `packages/icons/ATTRIBUTION.md`
- Modify: `eslint.config.mjs`、`.gitignore`

**Interfaces:**
- Produces（主入口 `@motion-effects/icons`）: `AnimatedIcon`（具名导出）、`useAnimatedIcon(options: UseAnimatedIconOptions)`、类型 `UseAnimatedIconOptions`、`loadAnimatedIcon(name: string): Promise<AnimatedIconData>`、`loadAnimatedIconCatalog(): Promise<AnimatedIconCatalog>`、类型 `AnimatedIconCatalog` / `AnimatedIconData` / `AnimatedIconMeta` / `AnimatedIconInteraction` / `LottieAnimationData`。
- Produces（`@motion-effects/icons/lottie`）: `export * from './player'`，与现在 `@motion-effects/vue/lottie` 的导出一致。
- Produces（`@motion-effects/icons/components/AnimatedIcon`）: 默认导出 `AnimatedIcon`。

- [ ] **Step 1: 复制源码与测试**

用 `cp`（不是 `git mv`）按上面 Files 的清单复制，然后改这些文件里的相对导入：

| 文件 | 改前 | 改后 |
|---|---|---|
| `src/registry.ts` | `from '../lottie/player'` | `from './lottie/player'` |
| `src/composables/useAnimatedIcon.ts` | `from '../lottie/player'` | `from './lottie/player'` |
| `src/composables/useAnimatedIcon.ts` | `from '../icons/registry'` | `from './registry'` |
| `src/components/AnimatedIcon.vue` | `from '../composables/useAnimatedIcon'` | `from './composables/useAnimatedIcon'` |
| `tests/animated-icon.spec.ts` | `from '../src/icons/registry'` | `from '../src/registry'` |

`src/loaders.ts` 里的 `./data/*.json` 与 `./registry` 不用改。文件头注释里提到旧路径的地方（如 `packages/vue/src/icons/lottie/*.json`）同步改成新路径。

- [ ] **Step 2: 写 `src/index.ts`**

导出：`AnimatedIcon`（`export { default as AnimatedIcon } from './components/AnimatedIcon.vue'`）、`useAnimatedIcon` 及其类型、`export * from './registry'`，以及从 `./lottie/player` 只再导出类型 `AnimatedIconInteraction`、`LottieAnimationData`。`usePrefersReducedMotion` 不导出。

- [ ] **Step 3: 写包配置**

`package.json`：

- `name` `@motion-effects/icons`，`version` `0.1.0`，`type` `module`，`license` `MIT`。
- `exports`：`.`、`./lottie`、`./components/AnimatedIcon`、`./components/AnimatedIcon.css` → `./dist/AnimatedIcon.css`、`./style.css`、`./package.json`（前三个的 `types` / `import` 路径与设计稿 5.1 一致）。
- `files`: `["dist", "README.md", "ATTRIBUTION.md"]`；`sideEffects`: `["**/*.css"]`；`peerDependencies`: `{ "vue": "^3.5.0" }`；`publishConfig` 同 vue 包。
- `repository` / `homepage` / `bugs` 同 vue 包，`repository.directory` 改为 `plugins/motion-effects/packages/icons`。
- `scripts`: `build`、`test`、`test:watch`、`typecheck`、`lint:pkg`，命令与 vue 包同名脚本一致。
- `devDependencies`: `@vitejs/plugin-vue`、`@vue/test-utils`、`jsdom`、`publint`、`typescript`、`vite`、`vitest`、`vue`、`vue-tsc`，版本范围照抄 vue 包的 `package.json`。

`tsconfig.json` / `tsconfig.build.json` / `vite.config.ts`：照抄 vue 包的三个文件，去掉 vue 包专有的内容（`vite.config.ts` 的 test 配置保持 jsdom、globals、`setupFiles: ['./tests/setup.ts']`、`restoreMocks: true`、`testTimeout: 15000`）。

`README.md` 分这几节：简介（300 个 Lottie 微动画图标、仅依赖 Vue、按需加载）、安装、快速上手、按子路径引入、Props 与事件（照 `docs/.vitepress/data/props/animated-icon.mjs`）、交互方式说明、`loadAnimatedIconCatalog` 用法、归属与许可。

`ATTRIBUTION.md`：在复制来的内容上改两处——图标数据路径改为 `packages/icons/src/data/*.json`；差异表后补一句「播放器内核未改动，运行时告警前缀仍是 `@motion-effects/vue:`」。

- [ ] **Step 4: 运行新包的测试，确认因缺配置而失败**

```bash
pnpm install
pnpm --filter @motion-effects/icons test
```

预期：FAIL（找不到 vitest 配置或依赖未链接）。`pnpm install` 应更新 `pnpm-lock.yaml`，加入新 workspace 包。

- [ ] **Step 5: 写 `scripts/build.mjs`**

照 `packages/vue/scripts/build.mjs` 的结构，入口只有三个：`index` → `src/index.ts`、`lottie` → `src/lottie/index.ts`、`components/AnimatedIcon` → `src/components/AnimatedIcon.vue`。保留这些步骤：`vue-tsc` 出类型 → Vite lib ESM（`target: es2022`、`cssCodeSplit: true`、`sourcemap: true`、external 只有 `vue`、产物命名规则与 vue 包一致）→ 聚合 `dist/style.css` → 给 `dist/index.js` 和 `dist/components/AnimatedIcon.js` 末尾注入 CSS side-effect import → exports 校验 → 自检。

在 vue 包脚本的基础上**新增**两段：

- 复制 `src/lottie/player.d.ts` 到 `dist/types/lottie/player.d.ts`。
- `verifyIconChunks(distDir, catalog)`：读 `src/catalog.json`，对 `catalog.icons` 里每个 `name`，要求 `dist/chunks/` 下存在文件名以 `` `${name}-` `` 开头的 `.js`；缺任何一个就打印缺失的名字并 `process.exit(1)`；全部命中时打印图标 chunk 数量。自检还要求 `dist/types/lottie/player.d.ts` 存在。

（如果 Vite 实际给图标 chunk 的命名不是 `<name>-<hash>.js`，以真实产物为准调整匹配方式，但必须精确到「每个图标名都有对应 chunk」。）

- [ ] **Step 6: 跑通新包的测试与类型检查**

```bash
pnpm --filter @motion-effects/icons test
pnpm --filter @motion-effects/icons typecheck
```

预期：两份 spec 全部 PASS（含「收录 300 个图标，名字唯一」）；typecheck 无错误。

- [ ] **Step 7: 跑通新包的构建与 publint**

```bash
pnpm --filter @motion-effects/icons build
pnpm --filter @motion-effects/icons lint:pkg
```

预期：构建日志显示 300 个图标 chunk 校验通过；`dist/` 下有 `index.js`、`lottie.js`、`components/AnimatedIcon.js`、`AnimatedIcon.css`、`style.css`、`types/lottie/player.d.ts`；publint 无报错。

- [ ] **Step 8: 更新 lint 忽略与 `.gitignore`**

`eslint.config.mjs` 的 `ignores` 里加一项 `packages/icons/src/lottie/player.js`（指向 vue 旧路径的两项先留着，Task 2 删除）。`.gitignore` 末尾加 `packages/icons/dist/`。

- [ ] **Step 9: 确认 vue 包没被影响，提交**

```bash
pnpm --filter @motion-effects/vue test
```

预期：PASS。然后：

```bash
git add packages/icons pnpm-lock.yaml eslint.config.mjs .gitignore
git commit -m "feat(motion-effects): 新增 @motion-effects/icons 独立图标包" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 2: `@motion-effects/vue` 改为依赖新包（源码层）

**Files:**
- Modify: `packages/vue/package.json`（加依赖）、`packages/vue/tsconfig.json`、`packages/vue/tsconfig.build.json`、`packages/vue/vite.config.ts`、`packages/vue/src/index.ts`、`packages/vue/src/icons/index.ts`、`packages/vue/src/lottie/index.ts`、`packages/vue/tests/props-schema.spec.ts`、`eslint.config.mjs`、`docs/package.json`、`docs/.vitepress/config.mts`、`pnpm-lock.yaml`
- Create: `packages/vue/src/components/AnimatedIcon.ts`、`packages/vue/tests/icons-reexport.spec.ts`
- Delete: `packages/vue/src/icons/data/`、`catalog.json`、`loaders.ts`、`registry.ts`、`packages/vue/src/lottie/player.js`、`player.d.ts`、`ATTRIBUTION.md`、`packages/vue/src/components/AnimatedIcon.vue`、`AnimatedIcon.css`、`packages/vue/src/composables/useAnimatedIcon.ts`、`packages/vue/tests/animated-icon.spec.ts`、`animated-icon-interaction.spec.ts`

**Interfaces:**
- Consumes: Task 1 的 `@motion-effects/icons` 主入口与 `/lottie` 入口。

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

（`fileURLToPath` 来自 `node:url`；该文件是 ESM，没有 `__dirname`。）然后 `pnpm install` 更新 lockfile。

- [ ] **Step 2b: 让文档站跟上（否则从本任务起到文档站改造之前，文档站构建会断）**

vue 的源码现在引用裸包名 `@motion-effects/icons`，而文档站是直接用源码构建的。`docs/package.json` 的 `dependencies` 加 `"@motion-effects/icons": "workspace:*"`；`docs/.vitepress/config.mts` 的 `vite.resolve.alias` 数组开头加三条，分别把 `@motion-effects/icons`、`@motion-effects/icons/lottie`、`@motion-effects/icons/components/AnimatedIcon` 指向 `packages/icons/src` 下的 `index.ts`、`lottie/index.ts`、`components/AnimatedIcon.vue`（写法照抄该文件里现有的 vue 别名）。然后 `pnpm install`。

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

预期：lint、vue 的全部测试、typecheck、`lint:identifiers`、`lint:raf`、`lint:icons` 全部通过（根脚本此时还没包含 icons，Task 3 才改）。再跑 `pnpm build`，预期文档站构建成功；如果报 `@motion-effects/icons` 解析不到，先删掉 `docs/.vitepress/cache` 再试（VitePress 会缓存依赖预构建结果）。

- [ ] **Step 8: 提交**

```bash
git add -A packages/vue pnpm-lock.yaml eslint.config.mjs docs/package.json docs/.vitepress/config.mts
git commit -m "refactor(motion-effects): @motion-effects/vue 改为依赖 @motion-effects/icons" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

提交前用 `git status --short` 确认没有把 `dist/` 加进去。

---

### Task 3: vue 构建脚本与根脚本支持双包

**Files:**
- Modify: `packages/vue/scripts/build.mjs`、`packages/vue/package.json`（`exports`）、根 `package.json`（scripts）、`.github/workflows/motion-effects-ci.yml`

**Interfaces:**
- Produces（根脚本，供 Task 4 的文档构建和 Task 5 的发布工作流使用）: `pnpm build:lib`（先 icons 后 vue）、`pnpm check:pkg`（两包 `publint --strict`）。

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
"check:pkg": "pnpm --filter @motion-effects/icons lint:pkg && pnpm --filter @motion-effects/vue lint:pkg"
```

`check` 保持不含 publint。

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

### Task 4: 文档站与 README

图标页、指南和各处 README 改为以 `@motion-effects/icons` 为主。文档站的依赖与别名已在 Task 2 配好。

**Files:**
- Modify: `docs/.vitepress/theme/demos/AnimatedIconStage.vue`、`docs/.vitepress/data/props/animated-icon.mjs`、`docs/.vitepress/theme/components/effect/CodeTab.vue`、`docs/.vitepress/theme/composables/useUsage.ts`、`docs/.vitepress/data/effects.mjs`、`docs/guide/vue-components.md`、`packages/vue/README.md`、`README.md`、`skills/motion-effects/SKILL.md`、`skills/motion-effects/references/catalog.md`

**Interfaces:**
- Consumes: Task 1 的 `@motion-effects/icons`。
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

### Task 5: 版本与发布工作流

**Files:**
- Create: `packages/vue/scripts/check-packed-deps.mjs`、`packages/vue/tests/check-packed-deps.spec.ts`、`.github/workflows/publish-motion-effects-icons.yml`
- Modify: `.github/workflows/publish-motion-effects.yml`、`packages/vue/package.json`（`version`）

**Interfaces:**
- Produces: `node packages/vue/scripts/check-packed-deps.mjs <tarball>`——校验通过时退出码 0；发现 `workspace:` 协议、icons 包带有 `vue` 以外的 peer 或任何 `dependencies` 时，打印原因并以 1 退出。脚本同时导出 `checkManifest(manifest: object, packageName: string): string[]`（返回问题列表，空数组表示通过），供测试直接调用。

- [ ] **Step 1: 写失败的测试 `tests/check-packed-deps.spec.ts`**

用例：

- `workspace:` 协议被拒绝：`checkManifest({ name: '@motion-effects/vue', dependencies: { '@motion-effects/icons': 'workspace:^' } }, '@motion-effects/vue')` 返回的列表包含提到 `workspace:` 的一项。
- 已改写的版本范围通过：同样的 manifest，值换成 `'^0.1.0'`，返回 `[]`。
- icons 包只允许 `vue` 一个 peer、不允许 `dependencies`：`checkManifest({ name: '@motion-effects/icons', peerDependencies: { vue: '^3.5.0' } }, '@motion-effects/icons')` 返回 `[]`；换成 `peerDependencies: { vue: '^3.5.0', three: '>=0.160.0' }` 或加 `dependencies: {}` 以外的任何依赖时返回非空列表。

- [ ] **Step 2: 确认测试失败**

```bash
pnpm --filter @motion-effects/vue test -- tests/check-packed-deps.spec.ts
```

预期：FAIL，找不到 `scripts/check-packed-deps.mjs`。

- [ ] **Step 3: 实现 `scripts/check-packed-deps.mjs`**

- `checkManifest` 按测试里的三条规则返回问题列表；只有包名是 `@motion-effects/icons` 时才套用第三条。
- 作为命令行运行时（判断方式：`import.meta.url` 等于 `pathToFileURL(process.argv[1]).href`）：参数是一个 `.tgz` 路径；用 `tar -xOf <tgz> package/package.json` 取出 manifest，交给 `checkManifest`，打印全部问题后按结果退出。
- 头部注释说明用途：`pnpm pack` 负责把 `workspace:^` 改写成真实版本，这里是发布前的最后一道闸。

- [ ] **Step 4: 把 vue 版本升到 `0.1.7`，测试通过并实跑校验**

先把 `packages/vue/package.json` 的 `version` 改为 `0.1.7`，然后：

```bash
pnpm --filter @motion-effects/vue test -- tests/check-packed-deps.spec.ts
pnpm build:lib
pnpm --filter @motion-effects/icons pack --pack-destination ../../.pack-check
pnpm --filter @motion-effects/vue pack --pack-destination ../../.pack-check
node packages/vue/scripts/check-packed-deps.mjs ../../.pack-check/motion-effects-icons-0.1.0.tgz
node packages/vue/scripts/check-packed-deps.mjs ../../.pack-check/motion-effects-vue-0.1.7.tgz
```

预期：测试 PASS；两条校验都无输出、退出码 0。校验完删掉 `.pack-check` 目录，并确认它没进 git（需要的话加进 `.gitignore`）。

- [ ] **Step 5: 新增 `.github/workflows/publish-motion-effects-icons.yml`**

以现有 `publish-motion-effects.yml` 为模板，改动：

- 触发 tag：`motion-effects-icons-v*`；`concurrency.group: publish-motion-effects-icons`。
- 版本校验读 `packages/icons/package.json`。
- 步骤顺序：install（`--frozen-lockfile`）→ `pnpm check` → `pnpm build:lib` → `pnpm check:pkg` → 读版本、npm 上已存在则跳过 → 装 `npm@11.15.0` → `pnpm --filter @motion-effects/icons pack --pack-destination .` → `node packages/vue/scripts/check-packed-deps.mjs ./motion-effects-icons-<版本>.tgz`（用 `$` 读上一步的输出拼文件名）→ `npm publish ./motion-effects-icons-<版本>.tgz --registry=https://registry.npmjs.org --access public`。

- [ ] **Step 6: 改 `publish-motion-effects.yml`**

- 在 `Build publishable library` 之后加 `pnpm check:pkg`。
- 把 `working-directory: plugins/motion-effects/packages/vue` 下的 `npm publish` 换成：在 `plugins/motion-effects` 下 `pnpm --filter @motion-effects/vue pack --pack-destination .` → `node packages/vue/scripts/check-packed-deps.mjs ./motion-effects-vue-<版本>.tgz` → `npm publish ./motion-effects-vue-<版本>.tgz --registry=https://registry.npmjs.org --access public`。

**待核实**：`npm publish <tarball>` 是否支持 npm 11 的 trusted publishing（OIDC），本次写计划时无法联网确认。现有的 vue 发布流程证明过的是不带 tarball 的 `npm publish`。工作流改完后，第一次打 tag 发布时要盯着这一步；如果因 OIDC 失败，退路是发布前在工作区把 `package.json` 里的 `workspace:^` 改写成 `^<icons 版本>`，再用原来的 `npm publish`。

- [ ] **Step 7: 提交**

在仓库根执行：

```bash
git add .github/workflows plugins/motion-effects/packages/vue/scripts plugins/motion-effects/packages/vue/tests/check-packed-deps.spec.ts plugins/motion-effects/packages/vue/package.json
git commit -m "ci(motion-effects): 新增 @motion-effects/icons 发布流程并校验打包依赖" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 6: 干净环境验收

用两个包的 tarball 在仓库外的临时目录里模拟真实用户，验证设计稿的验收标准 2–4、6。本任务不产生需要提交的文件。

**Files:** 无（临时目录在仓库外）

- [ ] **Step 1: 打包**

```bash
pnpm build:lib && pnpm check:pkg
pnpm --filter @motion-effects/icons pack --pack-destination <临时目录>
pnpm --filter @motion-effects/vue pack --pack-destination <临时目录>
```

预期：临时目录里有 `motion-effects-icons-0.1.0.tgz` 和 `motion-effects-vue-0.1.7.tgz`。

- [ ] **Step 2: 检查 icons 的 tarball 内容**

```bash
tar -tzf motion-effects-icons-0.1.0.tgz | grep -c "dist/chunks/"
tar -tzf motion-effects-icons-0.1.0.tgz | grep -E "player.d.ts|README|ATTRIBUTION|tests/|src/"
```

预期：chunk 数不少于 300；列出的只有 `player.d.ts`、`README.md`、`ATTRIBUTION.md`，没有任何 `tests/` 或 `src/` 文件。

- [ ] **Step 3: 场景 A——只用图标的项目**

在临时目录下新建 `a/`，`pnpm init` 后只安装 `vue` 和 icons 的 tarball（不装 vue 特效包，也不装 `three` / `gsap` / `motion-v` / `@vueuse/core`）。写 `consumer.ts`：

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

`"moduleResolution": "Bundler"` 下跑 `tsc --noEmit`，预期无错误；再用 Node 执行 `render()`，预期 `same` 为 `true`、`html` 里有 `class="mi-icon"` 和 `data-motion-icon`、`icon.name` 为 `heart`，且没有缺依赖的报错。

- [ ] **Step 4: 场景 B——只装了 `@motion-effects/vue` 的项目**

新建 `b/`，只安装 `vue` 和 vue 的 tarball。写一个脚本，分别 `import()` `@motion-effects/vue/icons` 和 `@motion-effects/vue/components/AnimatedIcon`，把各自的 `AnimatedIcon` 用来 SSR 渲染一次。预期：不报缺失 `three` / `gsap` / `motion-v`，两个入口都渲染出 `data-motion-icon`。

- [ ] **Step 5: 核对老入口的样式文件还在**

```bash
tar -xOf motion-effects-vue-0.1.7.tgz package/dist/style.css | grep -c "mi-icon"
tar -tzf motion-effects-vue-0.1.7.tgz | grep "AnimatedIcon"
```

预期：`style.css` 能数到 `mi-icon`；产物列表里有 `dist/AnimatedIcon.css`、`dist/components/AnimatedIcon.js`、`dist/types/components/AnimatedIcon.d.ts`。

- [ ] **Step 6: 汇报**

把以下结果如实写给用户：各步骤通过或失败、Task 5 的「待核实」项、以及首发要做的事——先在本地 `packages/icons` 执行 `pnpm build` 和 `npm publish --access public` 发布 `0.1.0`，在 npmjs.com 配置 trusted publisher，再打 `motion-effects-v0.1.7` tag 发布 vue。
