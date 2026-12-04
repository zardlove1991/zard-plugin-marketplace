#!/usr/bin/env node
/**
 * 守卫：组件与引擎里不许再手写 requestAnimationFrame / cancelAnimationFrame。
 *
 * 帧循环统一走共享原语（useRafLoop / createRafLoop）：卸载自动停、切后台回来的 delta 截断、
 * 回调里 stop() 防重入都在那里处理过。各自手写的话，这些保证每个文件都要重新做对一遍，
 * 漏一处就是「组件卸载后还在后台空转」，而且类型检查和 jsdom 测试都发现不了。
 *
 * 例外：
 *   - src/composables/rafLoop.ts   原语自己
 *   - src/lottie/**                Lottie 播放器内核，独立移植的第三方代码
 *
 * 用法：node scripts/check-bare-raf.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const pkgRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const srcDir = path.join(pkgRoot, 'src')
const ALLOWED = [/^composables[\\/]rafLoop\.ts$/, /^lottie[\\/]/]

const CALL = /\b(?:requestAnimationFrame|cancelAnimationFrame)\s*\(/g

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else if (/\.(?:ts|vue|js|mjs)$/.test(entry.name)) out.push(full)
  }
  return out
}

const hits = []
for (const file of walk(srcDir)) {
  const rel = path.relative(srcDir, file)
  if (ALLOWED.some(pattern => pattern.test(rel))) continue
  const lines = fs.readFileSync(file, 'utf8').split('\n')
  lines.forEach((line, index) => {
    CALL.lastIndex = 0
    if (CALL.test(line)) hits.push(`${rel}:${index + 1}  ${line.trim().slice(0, 100)}`)
  })
}

if (hits.length) {
  console.error(`\n[bare-raf] ✗ 发现 ${hits.length} 处手写的动画帧调用，请改用 useRafLoop（组件内）或 createRafLoop（组件外）：\n`)
  for (const hit of hits) console.error(`  ${hit}`)
  console.error('')
  process.exit(1)
}

console.log('[bare-raf] ✓ 组件与引擎里没有手写的 requestAnimationFrame / cancelAnimationFrame')
