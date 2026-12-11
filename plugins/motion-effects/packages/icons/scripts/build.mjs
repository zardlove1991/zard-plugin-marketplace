#!/usr/bin/env node
/**
 * 构建可发布的 @motion-effects/icons：
 *   1. vue-tsc 出类型声明（dist/types）
 *   2. vite 以 lib 模式出 ESM 产物（dist/*.js），三个入口，图标各自一个 chunk
 *   3. 聚合样式入口、复制手写类型、注入 CSS side-effect import、校验产物
 *
 * 产物布局：
 *   dist/index.js                      主入口（组件 + composable + 加载器）
 *   dist/lottie.js                     Lottie 播放器内核
 *   dist/components/AnimatedIcon.js    单组件入口
 *   dist/chunks/<name>-<hash>.js       300 个图标各自的按需 chunk
 *   dist/AnimatedIcon.css              组件样式
 *   dist/style.css                     聚合样式
 *   dist/types/**                      类型声明（含手写的 lottie/player.d.ts）
 *
 * 用法：node scripts/build.mjs
 */
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = path.join(pkgRoot, 'src')
const distDir = path.join(pkgRoot, 'dist')
const pkgFile = path.join(pkgRoot, 'package.json')

/* ---------- 1. 入口清单 ---------- */

const entries = {
  index: path.join(srcDir, 'index.ts'),
  lottie: path.join(srcDir, 'lottie', 'index.ts'),
  'components/AnimatedIcon': path.join(srcDir, 'components', 'AnimatedIcon.vue')
}

/* ---------- 2. 类型声明 ---------- */

fs.rmSync(distDir, { recursive: true, force: true })
console.log('[build] 1/3 生成类型声明…')
execFileSync(
  path.join(pkgRoot, 'node_modules', '.bin', 'vue-tsc'),
  ['-p', 'tsconfig.build.json'],
  { cwd: pkgRoot, stdio: 'inherit' }
)

// 手写类型不会被 vue-tsc 复制；播放器内核的 index.d.ts 要引用它
const playerDecl = path.join(distDir, 'types', 'lottie', 'player.d.ts')
fs.mkdirSync(path.dirname(playerDecl), { recursive: true })
fs.copyFileSync(path.join(srcDir, 'lottie', 'player.d.ts'), playerDecl)
console.log('[build] ✓ 复制 dist/types/lottie/player.d.ts')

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
      // 只能 external vue：把数据包 external 掉会让裸包名残留在运行时产物中
      external: ['vue'],
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: assetInfo =>
          assetInfo.name && assetInfo.name.endsWith('.css') ? '[name][extname]' : 'assets/[name][extname]'
      }
    }
  }
})

/* ---------- 4. 聚合样式入口 ---------- */

const componentCss = fs
  .readdirSync(distDir)
  .filter(name => name.endsWith('.css') && name !== 'style.css')
  .sort()
if (!componentCss.length) {
  console.error('[build] ✗ 没有生成任何组件 CSS')
  process.exit(1)
}
fs.writeFileSync(
  path.join(distDir, 'style.css'),
  componentCss.map(name => fs.readFileSync(path.join(distDir, name), 'utf8')).join('\n')
)

/* ---------- 4.5 产物自动注入 CSS ---------- */

let injected = 0
for (const entry of [
  path.join(distDir, 'index.js'),
  path.join(distDir, 'components', 'AnimatedIcon.js')
]) {
  if (!fs.existsSync(entry)) continue
  const rel = path.relative(path.dirname(entry), path.join(distDir, 'AnimatedIcon.css'))
  fs.appendFileSync(entry, `\nimport "./${rel.split(path.sep).join('/')}";\n`)
  injected++
}
console.log(`[build] ✓ dist 入口注入 ${injected} 条 CSS side-effect import`)

/* ---------- 5. exports 校验 ---------- */

const exportsMap = {
  '.': {
    types: './dist/types/index.d.ts',
    import: './dist/index.js'
  },
  './lottie': {
    types: './dist/types/lottie/index.d.ts',
    import: './dist/lottie.js'
  },
  './components/AnimatedIcon': {
    types: './dist/types/components/AnimatedIcon.vue.d.ts',
    import: './dist/components/AnimatedIcon.js'
  },
  './components/AnimatedIcon.css': './dist/AnimatedIcon.css',
  './style.css': './dist/style.css',
  './package.json': './package.json'
}

const expectedSideEffects = ['**/*.css']
const expectedFiles = ['dist', 'README.md', 'ATTRIBUTION.md']

const currentPkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'))
const mismatch =
  JSON.stringify(currentPkg.exports) !== JSON.stringify(exportsMap) ||
  JSON.stringify(currentPkg.sideEffects) !== JSON.stringify(expectedSideEffects) ||
  JSON.stringify(currentPkg.files) !== JSON.stringify(expectedFiles)
if (mismatch) {
  console.error('[build] ✗ package.json 的 exports/sideEffects/files 与构建产物不一致')
  process.exit(1)
}

/* ---------- 6. 自检 ---------- */

const required = [
  'dist/index.js',
  'dist/lottie.js',
  'dist/components/AnimatedIcon.js',
  'dist/AnimatedIcon.css',
  'dist/style.css',
  'dist/types/index.d.ts',
  'dist/types/lottie/index.d.ts',
  'dist/types/lottie/player.d.ts',
  'dist/types/components/AnimatedIcon.vue.d.ts'
]
const missing = required.filter(file => !fs.existsSync(path.join(pkgRoot, file)))
if (missing.length) {
  console.error('[build] ✗ 缺少产物：\n  ' + missing.join('\n  '))
  process.exit(1)
}

// 每个图标都必须有自己的 chunk，线上 <AnimatedIcon name="x"> 才不会失败
const catalog = JSON.parse(
  fs.readFileSync(require.resolve('@motion-effects/icons-data/catalog.json'), 'utf8')
)
const chunkDir = path.join(distDir, 'chunks')
const chunks = fs.existsSync(chunkDir)
  ? fs.readdirSync(chunkDir).filter(name => name.endsWith('.js'))
  : []
const missingChunks = catalog.icons
  .map(icon => icon.name)
  .filter(name => !chunks.some(chunk => chunk.startsWith(`${name}-`)))
if (missingChunks.length) {
  console.error(`[build] ✗ 缺少 ${missingChunks.length} 个图标 chunk：${missingChunks.join(', ')}`)
  process.exit(1)
}
console.log(`[build] ✓ ${chunks.length} 个图标 chunk 校验通过`)

// 硬闸：dist 里不能出现数据包的裸包名，否则只装 icons 的消费者解析不到
const jsFiles = []
const walk = dir => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (entry.name.endsWith('.js')) jsFiles.push(full)
  }
}
walk(distDir)
const leaking = jsFiles.filter(file => fs.readFileSync(file, 'utf8').includes('@motion-effects/icons-data'))
if (leaking.length) {
  console.error(`[build] ✗ dist 仍引用 @motion-effects/icons-data：\n  ${leaking.join('\n  ')}`)
  process.exit(1)
}
console.log('[build] ✓ dist 中没有 @motion-effects/icons-data 裸包名')

const total = dir =>
  fs.readdirSync(dir, { withFileTypes: true }).reduce((sum, item) => {
    const full = path.join(dir, item.name)
    return sum + (item.isDirectory() ? total(full) : fs.statSync(full).size)
  }, 0)

console.log(`[build] ✓ index + lottie + AnimatedIcon，产物 ${(total(distDir) / 1024).toFixed(0)} kB`)
