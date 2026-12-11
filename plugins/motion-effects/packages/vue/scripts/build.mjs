#!/usr/bin/env node
/**
 * 构建可发布的 @motion-effects/vue：
 *   1. vue-tsc 出类型声明（dist/types）
 *   2. vite 以 lib 模式出 ESM 产物（dist/*.js），每个组件一个入口，共享依赖拆成 chunks
 *   3. 按实际入口生成 package.json 的 exports 映射（保持与产物一致）
 *
 * 产物布局：
 *   dist/index.js              全部组件与公共 API
 *   dist/components/<Name>.js  单组件入口，供 @motion-effects/vue/components/<Name> 引用
 *   dist/components/AnimatedIcon.js  图标组件再导出（来自 @motion-effects/icons）
 *   dist/AnimatedIcon.css      从 icons 包复制来的图标样式，保持旧子路径可用
 *   dist/icons.js              图标层（Lottie 动效图标 + 静态图标）
 *   dist/lottie.js             Lottie 播放器内核
 *   dist/style.css             组件样式（sideEffects 指向这里）
 *   dist/types/**              类型声明
 *
 * 用法：node scripts/build.mjs
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = path.join(pkgRoot, 'src')
const distDir = path.join(pkgRoot, 'dist')
const pkgFile = path.join(pkgRoot, 'package.json')
const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'))

/* ---------- 1. 入口清单 ---------- */

// 与 src/index.ts 导出的组件保持一致：每个组件一个子路径入口
const componentFiles = fs
  .readdirSync(path.join(srcDir, 'components'))
  .filter(name => name.endsWith('.vue'))
  .map(name => name.replace(/\.vue$/, ''))

const entries = {
  index: path.join(srcDir, 'index.ts'),
  engines: path.join(srcDir, 'engines.ts'),
  // AnimatedIcon 已改为 .ts 再导出，不在 .vue 通配里，显式加一个入口
  'components/AnimatedIcon': path.join(srcDir, 'components', 'AnimatedIcon.ts'),
  icons: path.join(srcDir, 'icons', 'index.ts'),
  lottie: path.join(srcDir, 'lottie', 'index.ts'),
  presets: path.join(srcDir, 'presets.ts'),
  resolver: path.join(srcDir, 'resolver.ts'),
  ...Object.fromEntries(
    componentFiles.map(name => [`components/${name}`, path.join(srcDir, 'components', `${name}.vue`)])
  )
}

/* ---------- 2. 类型声明 ---------- */

fs.rmSync(distDir, { recursive: true, force: true })
console.log('[build] 1/3 生成类型声明…')
execFileSync(
  path.join(pkgRoot, 'node_modules', '.bin', 'vue-tsc'),
  ['-p', 'tsconfig.build.json'],
  { cwd: pkgRoot, stdio: 'inherit' }
)

/* ---------- 3. 打包 ---------- */

console.log('[build] 2/3 打包 ESM…')
const { build } = await import('vite')
const vue = (await import('@vitejs/plugin-vue')).default

await build({
  root: pkgRoot,
  configFile: false,
  logLevel: 'warn',
  plugins: [vue()],
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: false,
    cssCodeSplit: true,
    sourcemap: true,
    minify: 'esbuild',
    lib: {
      entry: entries,
      formats: ['es']
    },
    rollupOptions: {
      external: [
        'vue',
        '@motion-effects/icons',
        '@motion-effects/icons/lottie',
        '@vueuse/core',
        'motion-v',
        'three',
        'gsap',
        '@lucide/vue',
        '@hugeicons/vue',
        '@hugeicons/core-free-icons',
        '@fontsource-variable/manrope'
      ],
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: assetInfo =>
          assetInfo.name && assetInfo.name.endsWith('.css') ? '[name][extname]' : 'assets/[name][extname]'
      }
    }
  }
})

/* ---------- 3.5 复制图标样式 ---------- */

// AnimatedIcon 的实现和样式都在 icons 包里，vue 包只是再导出。
// 这里把 icons 的 CSS 复制到 dist，保证 @motion-effects/vue/components/AnimatedIcon.css 这个老入口仍可用。
const iconsCss = path.join(pkgRoot, '..', 'icons', 'dist', 'AnimatedIcon.css')
if (!fs.existsSync(iconsCss)) {
  console.error('[build] ✗ 找不到 icons 构建产物 AnimatedIcon.css，请先构建 @motion-effects/icons')
  process.exit(1)
}
fs.copyFileSync(iconsCss, path.join(distDir, 'AnimatedIcon.css'))
console.log('[build] ✓ 复制 dist/AnimatedIcon.css（来自 icons 包）')

/* ---------- 4. 聚合样式入口 ---------- */

// Vite 按组件拆出 CSS，但 package.json 声明了统一的 ./style.css。
// 这里把所有组件样式拼成一个入口，用户 `import '@motion-effects/vue/style.css'` 就能拿到全量样式。
const componentCss = fs
  .readdirSync(distDir)
  .filter(name => name.endsWith('.css'))
  .sort()
fs.writeFileSync(
  path.join(distDir, 'style.css'),
  componentCss.map(name => fs.readFileSync(path.join(distDir, name), 'utf8')).join('\n')
)
if (!componentCss.length) {
  console.error('[build] ✗ 没有生成任何组件 CSS')
  process.exit(1)
}

/* ---------- 4.5 dist 消费自动注入 CSS ---------- */

// Vite lib-mode + cssCodeSplit 把 CSS 拆成独立 .css 文件，JS 产物默认不引它们：
// 源码消费（Vite 编译 .vue）时 <style src> 自动注入，但 dist 消费（exports 指向 dist/*.js）
// 会丢全部样式。这里给每个入口补一行 side-effect CSS import，让两种消费行为一致。
// 追加在文件末尾（ESM import 会提升），不改动既有行号，保住 sourcemap 偏移。
const cssByName = new Map(componentCss.map(name => [name.replace(/\.css$/, ''), name]))
let injected = 0
// 全量入口：barrel 消费 = 整库，注入全部组件 CSS
const indexFile = path.join(distDir, 'index.js')
if (fs.existsSync(indexFile)) {
  const lines = componentCss.map(name => `import "./${name}";`).join('\n')
  fs.appendFileSync(indexFile, `\n${lines}\n`)
  injected += componentCss.length
}
// 单组件入口：只注入自己的 CSS（按需引入不拖全量样式）
for (const [name, css] of cssByName) {
  const entry = path.join(distDir, 'components', `${name}.js`)
  if (!fs.existsSync(entry)) continue
  fs.appendFileSync(entry, `\nimport "../${css}";\n`)
  injected++
}
console.log(`[build] ✓ dist 入口注入 ${injected} 条 CSS side-effect import`)

/* ---------- 5. exports 校验（仅 --sync-pkg 时写回 package.json） ---------- */

const syncPkg = process.argv.includes('--sync-pkg')
console.log(syncPkg ? '[build] 3/3 同步 package.json 的 exports…' : '[build] 3/3 校验 package.json 的 exports…')

const exportsMap = {
  '.': {
    types: './dist/types/index.d.ts',
    import: './dist/index.js'
  },
  './icons': {
    types: './dist/types/icons/index.d.ts',
    import: './dist/icons.js'
  },
  './lottie': {
    types: './dist/types/lottie/index.d.ts',
    import: './dist/lottie.js'
  },
  './presets': {
    types: './dist/types/presets.d.ts',
    import: './dist/presets.js'
  },
  './resolver': {
    types: './dist/types/resolver.d.ts',
    import: './dist/resolver.js'
  },
  './engines': {
    types: './dist/types/engines.d.ts',
    import: './dist/engines.js'
  },
  './components/AnimatedIcon': {
    types: './dist/types/components/AnimatedIcon.d.ts',
    import: './dist/components/AnimatedIcon.js'
  },
  './components/*.css': './dist/*.css',
  './components/*': {
    types: './dist/types/components/*.vue.d.ts',
    import: './dist/components/*.js'
  },
  './style.css': './dist/style.css',
  './package.json': './package.json'
}

const expectedSideEffects = ['**/*.css']
const expectedFiles = ['dist', 'README.md']

const currentPkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'))
const exportsMismatch =
  JSON.stringify(currentPkg.exports) !== JSON.stringify(exportsMap) ||
  JSON.stringify(currentPkg.sideEffects) !== JSON.stringify(expectedSideEffects) ||
  JSON.stringify(currentPkg.files) !== JSON.stringify(expectedFiles)

if (exportsMismatch) {
  if (syncPkg) {
    const next = {
      ...currentPkg,
      exports: exportsMap,
      sideEffects: expectedSideEffects,
      files: expectedFiles
    }
    fs.writeFileSync(pkgFile, `${JSON.stringify(next, null, 2)}\n`)
  } else {
    console.error('[build] ✗ package.json 的 exports/sideEffects/files 与构建产物不一致，请运行 `node scripts/build.mjs --sync-pkg` 同步')
    process.exit(1)
  }
}

/* ---------- 6. 自检 ---------- */

const missing = []
for (const file of [
  'dist/index.js',
  'dist/icons.js',
  'dist/lottie.js',
  'dist/presets.js',
  'dist/resolver.js',
  'dist/components/AnimatedIcon.js',
  'dist/AnimatedIcon.css',
  'dist/style.css',
  'dist/types/index.d.ts',
  'dist/types/components/AnimatedIcon.d.ts',
  'dist/types/presets.d.ts',
  'dist/types/resolver.d.ts'
]) {
  if (!fs.existsSync(path.join(pkgRoot, file))) missing.push(file)
}
for (const name of componentFiles) {
  if (!fs.existsSync(path.join(pkgRoot, `dist/components/${name}.js`))) {
    missing.push(`dist/components/${name}.js`)
  }
  const decl = name === 'AnimatedIcon'
    ? `dist/types/components/${name}.d.ts`
    : `dist/types/components/${name}.vue.d.ts`
  if (!fs.existsSync(path.join(pkgRoot, decl))) missing.push(decl)
}
if (missing.length) {
  console.error('[build] ✗ 缺少产物：\n  ' + missing.join('\n  '))
  process.exit(1)
}

const total = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).reduce((sum, item) => {
    const full = path.join(dir, item.name)
    return sum + (item.isDirectory() ? total(full) : fs.statSync(full).size)
  }, 0)

console.log(
  `[build] ✓ ${componentFiles.length} 个组件入口 + icons + lottie，产物 ${(total(distDir) / 1024).toFixed(0)} kB`
)
