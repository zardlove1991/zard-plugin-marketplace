import assert from 'node:assert/strict'
import { test } from 'node:test'
import { JSDOM } from 'jsdom'
import { parseSvg } from '../../packages/icons/scripts/forge/parse-svg.mjs'
import { buildForgeAnimation } from '../../packages/icons/scripts/forge/build-lottie.mjs'
import { animationToAnimatedSvg } from '../.vitepress/theme/utils/forgeSvg.mjs'

const FILL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 4h16v16H4z M8 8h8v8H8z" fill="#000" fill-rule="evenodd"/></svg>`
const STROKE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M5 12.5 L9.5 17 L19 6.5" fill="none" stroke="#000" stroke-width="2.5" stroke-linecap="round"/></svg>`
const TWO_PATH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2h6v6H2z" fill="#000"/><path d="M14 14h8v8h-8z" fill="#000"/></svg>`

function parse(svg) {
  const dom = new JSDOM(svg, { contentType: 'image/svg+xml' })
  const doc = dom.window.document
  assert.equal(doc.querySelector('parsererror'), null, '导出的 SVG 必须是合法 XML')
  return doc
}

function timesOf(element) {
  return element.getAttribute('keyTimes').split(';').map(Number)
}

function splinesOf(element) {
  return element.getAttribute('keySplines').split(';')
}

test('导出的动画 SVG 是独立的 SVG 文档，只有 SVG 与 SMIL 元素', () => {
  const { animation } = buildForgeAnimation(parseSvg(FILL_SVG), { recipe: 'pulse' })
  const svg = animationToAnimatedSvg(animation)
  const doc = parse(svg)
  assert.equal(doc.documentElement.localName, 'svg')
  assert.equal(doc.documentElement.getAttribute('viewBox'), '0 0 32 32')
  assert.ok(doc.querySelector('path'))
  assert.ok(doc.querySelector('animateTransform'))
  assert.doesNotMatch(svg, /<script/i)
  // 纯黑填充用 currentColor：内联到页面里时能跟着文字颜色走
  assert.equal(doc.querySelector('path').getAttribute('fill'), 'currentColor')
  assert.equal(doc.querySelector('path').getAttribute('fill-rule'), 'evenodd')
})

test('pulse：缩放转成 animateTransform scale，带缓动与完整结束时间', () => {
  const { animation } = buildForgeAnimation(parseSvg(FILL_SVG), { recipe: 'pulse' })
  const doc = parse(animationToAnimatedSvg(animation))
  const scale = [...doc.querySelectorAll('animateTransform')].find(item => item.getAttribute('type') === 'scale')
  assert.ok(scale)
  const values = scale.getAttribute('values').split(';').map(value => value.split(' ').map(Number))
  assert.ok(values.length >= 3)
  assert.ok(Math.max(...values.map(value => value[0])) > 1)
  const keyTimes = timesOf(scale)
  assert.equal(keyTimes[0], 0)
  assert.equal(keyTimes.at(-1), 1)
  assert.ok(keyTimes.every((time, index) => index === 0 || time > keyTimes[index - 1]), 'keyTimes 必须严格递增')
  assert.equal(scale.getAttribute('calcMode'), 'spline')
  assert.equal(splinesOf(scale).length, keyTimes.length - 1)
  assert.ok(Math.abs(Number.parseFloat(scale.getAttribute('dur')) - animation.op / animation.fr) < 0.001)
  assert.equal(scale.getAttribute('repeatCount'), 'indefinite')
})

test('swing 用 rotate，bounce 用 translate', () => {
  const swing = parse(animationToAnimatedSvg(buildForgeAnimation(parseSvg(FILL_SVG), { recipe: 'swing' }).animation))
  const rotate = [...swing.querySelectorAll('animateTransform')].find(item => item.getAttribute('type') === 'rotate')
  assert.ok(rotate)
  const angles = rotate.getAttribute('values').split(';').map(Number)
  assert.ok(angles.some(angle => angle > 0) && angles.some(angle => angle < 0))
  assert.equal(angles.at(-1), 0)

  const bounce = parse(animationToAnimatedSvg(buildForgeAnimation(parseSvg(FILL_SVG), { recipe: 'bounce' }).animation))
  const translate = [...bounce.querySelectorAll('animateTransform')].find(item => item.getAttribute('type') === 'translate')
  assert.ok(translate)
  const points = translate.getAttribute('values').split(';').map(value => value.split(' ').map(Number))
  assert.ok(points.some(([, y]) => y < points[0][1]), '应有向上位移')
  assert.deepEqual(points.at(-1), points[0], '末帧回到原位')
})

test('pop：同时有透明度动画与缩放动画，首帧保持完整姿态', () => {
  const { animation } = buildForgeAnimation(parseSvg(FILL_SVG), { recipe: 'pop' })
  const doc = parse(animationToAnimatedSvg(animation))
  const opacity = [...doc.querySelectorAll('animate')].find(item => item.getAttribute('attributeName') === 'opacity')
  assert.ok(opacity)
  const opacities = opacity.getAttribute('values').split(';').map(Number)
  assert.equal(opacities[0], 1)
  assert.ok(opacities.every((value, index) => index === 0 || Number.isFinite(value)))
  const keyTimes = timesOf(opacity)
  assert.ok(keyTimes.every((time, index) => index === 0 || time > keyTimes[index - 1]))
  assert.equal(splinesOf(opacity).length, keyTimes.length - 1)

  const scale = [...doc.querySelectorAll('animateTransform')].find(item => item.getAttribute('type') === 'scale')
  const scaleTimes = timesOf(scale)
  assert.ok(scaleTimes.every((time, index) => index === 0 || time > scaleTimes[index - 1]))
  assert.equal(splinesOf(scale).length, scaleTimes.length - 1)
})

test('draw：描边用 stroke-dashoffset 动画绘制，结束时完整可见', () => {
  const { animation } = buildForgeAnimation(parseSvg(STROKE_SVG), { recipe: 'draw' })
  const doc = parse(animationToAnimatedSvg(animation))
  const path = doc.querySelector('path')
  assert.equal(path.getAttribute('pathLength'), '1')
  assert.ok(path.getAttribute('stroke-dasharray'))
  assert.equal(path.getAttribute('stroke-linecap'), 'round')
  const animate = [...path.querySelectorAll('animate')].find(item => item.getAttribute('attributeName') === 'stroke-dashoffset')
  assert.ok(animate)
  const values = animate.getAttribute('values').split(';').map(Number)
  // 第 0 帧完整（offset 0），入场起点隐藏（offset 1），末帧完整可见（offset 0）
  assert.equal(values[0], 0)
  assert.ok(values.some(value => value === 1))
  assert.equal(values.at(-1), 0)
})

test('多图层：按 Lottie 图层顺序绘制，layers[0] 最后画（在最上面）', () => {
  const { animation } = buildForgeAnimation(parseSvg(TWO_PATH_SVG), { recipe: 'pop', stagger: 0 })
  const doc = parse(animationToAnimatedSvg(animation))
  const svg = doc.documentElement
  const paths = [...svg.querySelectorAll('path')]
  // 两条路径：底层 back（x 约 5.33）先出现，顶层 front（x 约 21.33）后出现
  const firstX = Number(paths[0].getAttribute('d').match(/M([\d.]+)/)[1])
  const lastX = Number(paths.at(-1).getAttribute('d').match(/M([\d.]+)/)[1])
  assert.ok(firstX < 10, `第一个画的是 back，实际 ${firstX}`)
  assert.ok(lastX > 15, `最后一个画的是 front，实际 ${lastX}`)
})

test('非纯黑颜色保留 rgb，描边宽度 / 线帽按画布单位输出', () => {
  const colored = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 4h16v16H4z" fill="#03bbfa"/></svg>`
  const doc = parse(animationToAnimatedSvg(buildForgeAnimation(parseSvg(colored), { recipe: 'pulse' }).animation))
  assert.equal(doc.querySelector('path').getAttribute('fill'), 'rgb(3,187,250)')
  const stroke = parse(animationToAnimatedSvg(buildForgeAnimation(parseSvg(STROKE_SVG), { recipe: 'pulse' }).animation))
  const attrs = stroke.querySelector('path')
  assert.equal(attrs.getAttribute('stroke'), 'currentColor')
  assert.equal(attrs.getAttribute('fill'), 'none')
  assert.ok(Number(attrs.getAttribute('stroke-width')) > 2.5)
})