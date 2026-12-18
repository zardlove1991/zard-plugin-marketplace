import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'
import { ensureNodeDocument } from '../../packages/icons/scripts/forge/audit/node-document.mjs'
import { parseSvg } from '../../packages/icons/scripts/forge/parse-svg.mjs'
import { buildForgeAnimation } from '../../packages/icons/scripts/forge/build-lottie.mjs'
import { buildIconData, forgeCommand, forgeFromSvg, parseSvgText } from '../.vitepress/theme/utils/forgeBrowser.mjs'

// Node 测试里模拟浏览器的两个全局能力（VitePress 真实页面里由浏览器提供）
ensureNodeDocument()
globalThis.DOMParser ??= new JSDOM('').window.DOMParser

const docsRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)))

const SPARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2 L14.6 9.4 L22 12 L14.6 14.6 L12 22 L9.4 14.6 L2 12 L9.4 9.4 Z" fill="#000"/></svg>`
const STROKE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M5 12.5 L9.5 17 L19 6.5" fill="none" stroke="#000" stroke-width="2.5" stroke-linecap="round"/></svg>`
const FULL_BLEED = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="4" fill="#000"/></svg>`

test('parseSvgText：浏览器 DOMParser 的解析结果与 Node 的 parseSvg 一致', () => {
  assert.deepEqual(parseSvgText(SPARK), parseSvg(SPARK))
  assert.deepEqual(parseSvgText(STROKE, { size: 24, inset: 10 }), parseSvg(STROKE, { size: 24, inset: 10 }))
})

test('parseSvgText：输入有问题时给出可读的错误', () => {
  assert.throws(() => parseSvgText(''), /SVG/)
  assert.throws(() => parseSvgText('<svg><text>hi</text></svg>'), /text/)
  assert.throws(() => parseSvgText('<svg><path d="M0 0h1"'), /解析失败|格式/)
  assert.throws(() => parseSvgText('<svg><rect width="4" height="4"/></svg>', { inset: 60 }), /inset/)
})

test('forgeFromSvg：生成动画并跑同一套审计，结果与 Node 侧一致', () => {
  const result = forgeFromSvg(SPARK, { recipe: 'pop', name: 'spark' })
  assert.equal(result.recipeMeta.id, 'pop')
  assert.equal(result.audit.passed, true)
  assert.equal(result.audit.score, 100)
  assert.deepEqual(result.audit.findings, [])
  const expected = buildForgeAnimation(parseSvg(SPARK), { recipe: 'pop' }).animation
  assert.deepEqual(result.animation, expected)
})

test('forgeFromSvg：透传时长、幅度、交错、安全区与交互', () => {
  const result = forgeFromSvg(STROKE, { recipe: 'swing', duration: 0.4, amplitude: 5, stagger: 0, interaction: 'hover' })
  assert.equal(result.recipeMeta.durationFrames, 12)
  assert.equal(result.animation.layers[0].ks.r.k[1].s[0], 5)
  assert.equal(result.audit.interaction, 'hover')

  // 满幅图形不预留安全区会被拦下；给了 inset 就能正常生成并通过审计
  assert.throws(() => forgeFromSvg(FULL_BLEED, { recipe: 'pulse' }), /inset/)
  const reserved = forgeFromSvg(FULL_BLEED, { recipe: 'pulse', inset: 20 })
  assert.equal(reserved.audit.passed, true)
})

test('forgeFromSvg：幅度收敛时保留请求值与实际值', () => {
  // 星形顶部只留 2.67：bounce 默认幅度 3 会被收敛
  const result = forgeFromSvg(SPARK, { recipe: 'bounce' })
  assert.equal(result.recipeMeta.clamped, true)
  assert.equal(result.recipeMeta.requestedAmplitude, 3)
  assert.ok(Math.abs(result.recipeMeta.amplitude - 8 / 3) < 0.01)
})

test('forgeFromSvg：渐变填充近似为纯色并把提示带回页面', () => {
  const gradient = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><defs><linearGradient id="g"><stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient></defs><path d="M4 4h16v16H4z" fill="url(#g)"/></svg>`
  const result = forgeFromSvg(gradient, { recipe: 'pop' })
  const fill = result.animation.layers[0].shapes[0].it.find(item => item.ty === 'fl')
  assert.equal(fill.c.k[0], 1)
  assert.equal(fill.c.k[2], 0)
  assert.match(result.warnings.join('\n'), /渐变.*#g/)
  // 近似色不是纯黑，审计给出主题色提示，但整体仍可通过
  assert.ok(result.audit.findings.some(finding => finding.code === 'warn.theme'))
  assert.equal(result.audit.passed, true)
})

test('buildIconData：产出图标库数据结构，校验名称与交互方式', () => {
  const { animation } = forgeFromSvg(SPARK, { recipe: 'pop' })
  assert.deepEqual(buildIconData({ name: 'my-spark', animation }), {
    name: 'my-spark',
    title: 'My Spark',
    category: 'Other',
    interaction: 'hover-replay',
    keywords: ['my-spark'],
    animation
  })
  assert.throws(() => buildIconData({ name: 'My Spark', animation }), /kebab-case/)
  assert.throws(() => buildIconData({ name: 'ok', animation, interaction: 'click-play' }), /interaction/)
})

test('forgeFromSvg：color 统一替换填充与描边颜色', () => {
  const fill = forgeFromSvg(SPARK, { recipe: 'pop', color: '#03bbfa' })
    .animation.layers[0].shapes[0].it.find(item => item.ty === 'fl')
  assert.ok(Math.abs(fill.c.k[0] - 3 / 255) < 1e-6)
  assert.ok(Math.abs(fill.c.k[1] - 187 / 255) < 1e-6)
  assert.ok(Math.abs(fill.c.k[2] - 250 / 255) < 1e-6)
  const stroke = forgeFromSvg(STROKE, { recipe: 'pop', color: '#03bbfa' })
    .animation.layers[0].shapes[0].it.find(item => item.ty === 'st')
  assert.ok(Math.abs(stroke.c.k[0] - 3 / 255) < 1e-6)
  // 不传 color 时保持 SVG 原色（黑色）
  const plain = forgeFromSvg(SPARK, { recipe: 'pop' }).animation.layers[0].shapes[0].it.find(item => item.ty === 'fl')
  assert.deepEqual(plain.c.k, [0, 0, 0, 1])
})

test('forgeFromSvg：themeable 把渐变转成纯黑并跟随主题色', () => {
  const gradient = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><defs><linearGradient id="g"><stop offset="0" stop-color="#03bbfa"/><stop offset="1" stop-color="#0055ff"/></linearGradient></defs><path d="M4 4h16v16H4z" fill="url(#g)"/></svg>`
  const result = forgeFromSvg(gradient, { recipe: 'pop', themeable: true })
  const fill = result.animation.layers[0].shapes[0].it.find(item => item.ty === 'fl')
  assert.deepEqual(fill.c.k, [0, 0, 0, 1])
  assert.match(result.warnings.join('\n'), /纯黑/)
  assert.equal(result.audit.findings.some(finding => finding.code === 'warn.theme'), false)
  assert.equal(result.audit.score, 100)
})

test('forgeCommand：给出可直接粘贴到仓库的命令', () => {
  const full = forgeCommand({
    name: 'my-icon',
    recipe: 'pop',
    interaction: 'hover',
    duration: '0.5',
    amplitude: '10',
    stagger: '2',
    inset: '12.5',
    themeable: true,
    color: '#03bbfa'
  })
  assert.match(full, /node packages\/icons\/scripts\/forge\.mjs <输入\.svg>/)
  assert.match(full, /--name my-icon/)
  assert.match(full, /--recipe pop/)
  assert.match(full, /--interaction hover/)
  assert.match(full, /--duration 0\.5/)
  assert.match(full, /--amplitude 10/)
  assert.match(full, /--stagger 2/)
  assert.match(full, /--inset 12\.5/)
  assert.match(full, /--themeable/)
  assert.match(full, /--color #03bbfa/)
  assert.match(full, /--out check-out\/my-icon\.json/)

  // 没填的参数不出现；inset 为 0 时也不带
  const minimal = forgeCommand({ name: 'my-icon', recipe: 'draw', inset: '0' })
  assert.doesNotMatch(minimal, /--duration|--amplitude|--stagger|--inset|--themeable|--color/)
  assert.match(minimal, /--recipe draw/)
})

test('预览播放器在 animation 变化时重建，不会停留在上一份动画', () => {
  const player = fs.readFileSync(
    path.join(docsRoot, '.vitepress/theme/components/icons/ForgePreviewPlayer.vue'),
    'utf8'
  )
  assert.match(player, /watch\(\(\) => props\.animation/)
})

test('预览页有上传面板，面板支持选文件、在线生成、下载与复制命令', () => {
  const page = fs.readFileSync(
    path.join(docsRoot, '.vitepress/theme/components/icons/ForgePreviewPage.vue'),
    'utf8'
  )
  assert.match(page, /<ForgeUploadPanel/)
  const panel = fs.readFileSync(
    path.join(docsRoot, '.vitepress/theme/components/icons/ForgeUploadPanel.vue'),
    'utf8'
  )
  assert.match(panel, /type="file"/)
  assert.match(panel, /forgeFromSvg/)
  assert.match(panel, /buildIconData/)
  assert.match(panel, /forgeCommand/)
  assert.match(panel, /warnings/)
  assert.match(panel, /themeable/)
  assert.match(panel, /download/)
  // 图标库格式（含 animation 包装）之外，还要能单独导出纯 Lottie JSON 给本地播放器
  assert.match(panel, /下载 Lottie JSON/)
  assert.match(panel, /\.lottie\.json/)
  // 以及可直接在浏览器打开的 SMIL 动画 SVG
  assert.match(panel, /下载动画 SVG/)
  assert.match(panel, /animationToAnimatedSvg/)
  // 左侧可配置图标颜色
  assert.match(panel, /colorMode/)
  assert.match(panel, /customColor/)
})