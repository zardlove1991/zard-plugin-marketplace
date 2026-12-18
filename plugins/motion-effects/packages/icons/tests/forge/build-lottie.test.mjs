import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'
import { loadAnimation } from '../../src/lottie/player.js'
import { parseSvg } from '../../scripts/forge/parse-svg.mjs'
import {
  EASINGS,
  animatedProp,
  shiftFrames,
  staticProp,
} from '../../scripts/forge/lottie-keyframes.mjs'
import { buildForgeAnimation } from '../../scripts/forge/build-lottie.mjs'
import { analyzeFrame } from '../../scripts/forge/audit/geometry.mjs'
import { auditIcon } from '../../scripts/forge/audit/audit.mjs'
import { listRecipes } from '../../scripts/forge/recipes/index.mjs'

const STROKE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <path id="outer" d="M4 4h16v16H4z" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`
const FILL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <path id="shape" d="M4 4h16v16H4z M8 8h8v8H8z" fill="#000" fill-rule="evenodd"/>
</svg>`
const TWO_PATH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <path id="back" d="M2 2h6v6H2z" fill="#000"/>
  <path id="front" d="M14 14h8v8h-8z" fill="#000"/>
</svg>`
// 锁体 + 锁梁两层：各部件必须一起运动，否则锁梁会在锁体上滑动
const LOCK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2">
  <rect x="5" y="11" width="14" height="10" rx="2"/>
  <path d="M8 11V7a4 4 0 0 1 8 0v4"/>
</svg>`
// Lucide trash-2：上下只留 1（含描边），默认 bounce 幅度 3 会把提手顶出画布
const TRASH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M3 6h18"/>
  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
</svg>`
// 满幅图形：画布里没有任何留白
const FULL_BLEED_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" fill="#000"/></svg>`

function walkProps(node, visit, path = '') {
  if (!node || typeof node !== 'object')
    return
  if (Array.isArray(node)) {
    node.forEach((item, index) => walkProps(item, visit, `${path}[${index}]`))
    return
  }
  if (node.a === 1 && Array.isArray(node.k))
    visit(node, path)
  for (const [key, value] of Object.entries(node)) {
    if (key === 'k' && Array.isArray(value) && value[0] && typeof value[0] === 'object' && 't' in value[0])
      continue
    walkProps(value, visit, path ? `${path}.${key}` : key)
  }
}

function renderFrame(animation, frame) {
  if (!globalThis.document)
    globalThis.document = new JSDOM('<!doctype html><html><body></body></html>').window.document
  const container = globalThis.document.createElement('div')
  const player = loadAnimation({ container, animationData: animation, autoplay: false })
  try {
    player.goToAndStop(frame)
    return player.renderer.svg.outerHTML
  }
  finally {
    player.destroy()
  }
}

function matrixOf(svg) {
  const match = /matrix\(([^)]+)\)/.exec(svg)
  if (!match)
    return null
  return match[1].split(',').map(Number)
}

/** 一帧里各图层（文档顺序：底→顶）的 matrix */
function layerMatrices(svg) {
  const document = new JSDOM(svg, { contentType: 'image/svg+xml' }).window.document
  const wrap = [...document.documentElement.children].find(element => element.localName === 'g')
  return [...wrap.children]
    .filter(element => element.getAttribute('display') !== 'none')
    .map(group => group.getAttribute('transform').match(/matrix\(([^)]+)\)/)[1].split(',').map(Number))
}

function applyMatrix(matrix, point) {
  return [
    matrix[0] * point[0] + matrix[2] * point[1] + matrix[4],
    matrix[1] * point[0] + matrix[3] * point[1] + matrix[5],
  ]
}

/** 图层里第一个动画关键帧的时间 */
function firstKeyTime(layer) {
  let earliest
  walkProps(layer, (prop) => {
    earliest = Math.min(earliest ?? Number.POSITIVE_INFINITY, prop.k[0].t)
  })
  return earliest
}

describe('lottie keyframe helpers', () => {
  it('builds static properties', () => {
    expect(staticProp(5)).toEqual({ a: 0, k: 5 })
    expect(staticProp([100, 100])).toEqual({ a: 0, k: [100, 100] })
  })

  it('builds animated scalar keyframes with both o and i on every non-last keyframe', () => {
    const prop = animatedProp([
      { t: 0, s: 0, ease: 'easeOut' },
      { t: 10, s: 100 },
    ], { dims: 1 })
    expect(prop.a).toBe(1)
    expect(prop.k).toEqual([
      {
        t: 0,
        s: [0],
        o: { x: [EASINGS.easeOut[0]], y: [EASINGS.easeOut[1]] },
        i: { x: [EASINGS.easeOut[2]], y: [EASINGS.easeOut[3]] },
      },
      { t: 10, s: [100] },
    ])
  })

  it('expands vector easing control points to the value dimensions', () => {
    const prop = animatedProp([
      { t: 0, s: [0, 0], ease: 'easeInOut' },
      { t: 5, s: [100, 200] },
    ])
    expect(prop.k[0].o).toEqual({ x: [0.65, 0.65], y: [0, 0] })
    expect(prop.k[0].i).toEqual({ x: [0.35, 0.35], y: [1, 1] })
    expect(prop.k[1]).toEqual({ t: 5, s: [100, 200] })
  })

  it('accepts numbers or arrays for s and defaults dims from the first value', () => {
    const prop = animatedProp([
      { t: 0, s: 1 },
      { t: 2, s: 2 },
    ])
    expect(prop.k[0].s).toEqual([1])
    expect(prop.k[0].o.x).toHaveLength(1)
  })

  it('rejects duplicate or non-monotonic times, bad easings and short input', () => {
    expect(() => animatedProp([{ t: 0, s: 0 }, { t: 0, s: 1 }])).toThrow()
    expect(() => animatedProp([{ t: 5, s: 0 }, { t: 2, s: 1 }])).toThrow()
    expect(() => animatedProp([{ t: 0, s: 0, ease: 'nope' }, { t: 2, s: 1 }])).toThrow()
    expect(() => animatedProp([{ t: 0, s: 0 }])).toThrow()
  })

  it('shifts keyframe times', () => {
    const shifted = shiftFrames([{ t: 0, s: [0] }, { t: 4, s: [1] }], 3)
    expect(shifted.map(point => point.t)).toEqual([3, 7])
  })
})

describe('recipe registry', () => {
  it('exposes exactly the five first-party recipes', () => {
    expect(listRecipes().map(recipe => recipe.id).sort()).toEqual(['bounce', 'draw', 'pop', 'pulse', 'swing'])
  })
})

describe('buildForgeAnimation', () => {
  it.each(['draw', 'pop', 'bounce', 'pulse', 'swing'])('builds and renders the %s recipe', (recipe) => {
    const source = parseSvg(recipe === 'draw' ? STROKE_SVG : FILL_SVG)
    const { animation, recipeMeta } = buildForgeAnimation(source, { recipe })
    const F = Math.round((recipe === 'pop' ? 0.47 : recipe === 'pulse' || recipe === 'swing' ? 0.67 : 0.6) * 30)
    expect(animation.fr).toBe(30)
    expect(animation.ip).toBe(0)
    expect(animation.w).toBe(32)
    expect(animation.h).toBe(32)
    // 入场配方（draw/pop）多占 1 帧：首帧保持完整姿态，未触发时图标也可见
    const enters = recipe === 'draw' || recipe === 'pop'
    expect(animation.op).toBe(F + (enters ? 1 : 0))
    expect(recipeMeta.id).toBe(recipe)
    expect(recipeMeta.durationFrames).toBe(F)
    expect(recipeMeta.startsWithAtRest).toBeUndefined()
    expect(recipeMeta.startsAtRest).toBe(true)
    expect(animation.layers).toHaveLength(1)
    expect(animation.layers[0].ty).toBe(4)
    expect(animation.layers[0].ind).toBe(1)
    let keyframeCount = 0
    walkProps(animation, (prop) => {
      keyframeCount += 1
      const frames = prop.k.map(key => key.t)
      expect(frames).toEqual([...frames].sort((a, b) => a - b))
      expect(new Set(frames).size).toBe(frames.length)
      for (const frame of frames) {
        expect(frame).toBeGreaterThanOrEqual(0)
        expect(frame).toBeLessThanOrEqual(animation.op)
      }
      for (const key of prop.k) {
        expect(key.s.every(Number.isFinite)).toBe(true)
      }
      for (const key of prop.k.slice(0, -1)) {
        // 保持关键帧（入场配方的首帧）到下一帧之前不插值，没有缓动控制点
        if (key.h === 1)
          continue
        expect(key.o).toBeDefined()
        expect(key.i).toBeDefined()
      }
      expect(prop.k.at(-1).o).toBeUndefined()
      expect(prop.k.at(-1).i).toBeUndefined()
    })
    expect(keyframeCount).toBeGreaterThan(0)
    const lastFrame = Math.max(0, Math.round(animation.op) - 1)
    const svg = renderFrame(animation, lastFrame)
    expect(svg).toContain('<path')
    expect(svg).not.toContain('NaN')
  })

  it('holds the finished pose for the first frame of entrance recipes', () => {
    for (const recipe of ['draw', 'pop']) {
      const { animation } = buildForgeAnimation(parseSvg(recipe === 'draw' ? STROKE_SVG : FILL_SVG), { recipe })
      const visiblePaths = frame => analyzeFrame(renderFrame(animation, frame)).pathCount
      expect(visiblePaths(0), `${recipe} 第 0 帧`).toBe(1)
      expect(visiblePaths(1), `${recipe} 第 1 帧`).toBe(0)
      expect(visiblePaths(animation.op - 1), `${recipe} 末帧`).toBe(1)
    }
  })

  it('rejects draw for filled or mixed paint icons', () => {
    expect(() => buildForgeAnimation(parseSvg(FILL_SVG), { recipe: 'draw' })).toThrow(/描边/)
    const mixed = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 4h16v16H4z" fill="#000" stroke="#000"/></svg>`
    expect(() => buildForgeAnimation(parseSvg(mixed), { recipe: 'draw' })).toThrow(/描边/)
  })

  it('adds an animated trim path for draw', () => {
    const { animation } = buildForgeAnimation(parseSvg(STROKE_SVG), { recipe: 'draw' })
    const items = animation.layers[0].shapes[0].it
    const trim = items.find(item => item.ty === 'tm')
    expect(trim).toBeDefined()
    expect(items.indexOf(trim)).toBeGreaterThan(items.findIndex(item => item.ty === 'sh'))
    expect(items.indexOf(trim)).toBeLessThan(items.findIndex(item => item.ty === 'st'))
    expect(trim.e.a).toBe(1)
    expect(trim.e.k.at(-1).s).toEqual([100])
    expect(trim.e.k[0]).toEqual({ t: 0, s: [100], h: 1 })
    expect(trim.e.k[1].s).toEqual([0])
    expect(trim.o).toEqual({ a: 0, k: 0 })
  })

  it('builds pop scale and opacity tracks', () => {
    const { animation } = buildForgeAnimation(parseSvg(FILL_SVG), { recipe: 'pop', amplitude: 20 })
    const ks = animation.layers[0].ks
    expect(ks.s.k[0]).toEqual({ t: 0, s: [100, 100], h: 1 })
    expect(ks.s.k[1].s).toEqual([40, 40])
    expect(ks.s.k[2].s).toEqual([120, 120])
    expect(ks.s.k.at(-1)).toEqual({ t: 14, s: [100, 100] })
    expect(ks.o.k[0]).toEqual({ t: 0, s: [100], h: 1 })
    expect(ks.o.k[1].s).toEqual([0])
    expect(ks.o.k.at(-1).s).toEqual([100])
    expect(ks.o.k.at(-1).t).toBeLessThan(14)
  })

  it('builds pulse, swing and bounce tracks around the pivot', () => {
    const source = parseSvg(FILL_SVG)
    const pulse = buildForgeAnimation(source, { recipe: 'pulse', amplitude: 6 }).animation.layers[0].ks
    expect(pulse.s.k.map(key => key.s)).toEqual([[100, 100], [106, 106], [100, 100]])

    const swing = buildForgeAnimation(source, { recipe: 'swing', amplitude: 10 }).animation.layers[0].ks
    expect(swing.r.k.map(key => key.s[0])).toEqual([0, 10, -7, 3.5, 0])
    expect(swing.r.k.at(-1).s).toEqual([0])

    const bounce = buildForgeAnimation(source, { recipe: 'bounce', amplitude: 4 }).animation.layers[0]
    const pivotY = bounce.ks.a.k[1]
    expect(bounce.ks.p.k[0].s[1]).toBeCloseTo(pivotY, 6)
    expect(bounce.ks.p.k[1].s[1]).toBeCloseTo(pivotY - 4, 6)
    expect(bounce.ks.p.k.at(-1).s[1]).toBeCloseTo(pivotY, 6)
    expect(bounce.ks.p.k.at(-1).s[0]).toBeCloseTo(bounce.ks.a.k[0], 6)
  })

  it('reverses layer order and staggers delays in document order', () => {
    const source = parseSvg(TWO_PATH_SVG)
    const { animation } = buildForgeAnimation(source, { recipe: 'pop', stagger: 2 })
    expect(animation.layers.map(layer => layer.nm)).toEqual(['front', 'back'])
    expect(animation.layers[0].ind).toBe(2)
    expect(animation.layers[1].ind).toBe(1)
    // 1 帧保持 + 14 帧入场 + (2 层 - 1) × 2 帧交错
    expect(animation.op).toBe(14 + 1 + 2)
    const backLayer = animation.layers.find(layer => layer.nm === 'back')
    const frontLayer = animation.layers.find(layer => layer.nm === 'front')
    // 两层的首帧保持关键帧都在第 0 帧：整张图标一起可见
    expect(backLayer.ks.s.k[0].t).toBe(0)
    expect(frontLayer.ks.s.k[0].t).toBe(0)
    // 入场起点按文档顺序交错
    expect(backLayer.ks.s.k[1].t).toBe(1)
    expect(frontLayer.ks.s.k[1].t).toBe(3)
    expect(frontLayer.ks.s.k.at(-1).t).toBe(16)
  })

  it('anchors rigid recipes at the center of the whole icon', () => {
    for (const recipe of ['swing', 'pulse']) {
      const { animation, recipeMeta } = buildForgeAnimation(parseSvg(LOCK_SVG), { recipe })
      // 两层共用一个锚点
      expect(new Set(animation.layers.map(layer => layer.ks.a.k.join(','))).size, recipe).toBe(1)
      // 锁体含描边 4..20 × 10..22，锁梁 7..17 × 2..12 → 整个图标 4..20 × 2..22，中心 (12, 12) → 画布 (16, 16)
      expect(animation.layers[0].ks.a.k[0]).toBeCloseTo(16, 6)
      expect(animation.layers[0].ks.a.k[1]).toBeCloseTo(16, 6)
      expect(animation.layers[0].ks.p.k[0]).toBeCloseTo(16, 6)
      expect(recipeMeta.pivot).toBe('icon')
    }
    // 入场配方仍是各层自己的中心（部件依次弹入）
    const pop = buildForgeAnimation(parseSvg(LOCK_SVG), { recipe: 'pop' })
    expect(pop.recipeMeta.pivot).toBe('layer')
    expect(new Set(pop.animation.layers.map(layer => layer.ks.a.k.join(','))).size).toBe(2)
  })

  it('keeps the parts of a multi-layer icon together while it swings or pulses', () => {
    const scale = 32 / 24
    for (const recipe of ['swing', 'pulse']) {
      const { animation } = buildForgeAnimation(parseSvg(LOCK_SVG), { recipe, amplitude: recipe === 'swing' ? 12 : 20 })
      for (const frame of [2, 3, 4, 5, 6, 8, 9]) {
        const [body, shackle] = layerMatrices(renderFrame(animation, frame))
        // 刚性运动：两层的变换完全相同
        expect(shackle, `${recipe} frame ${frame}`).toEqual(body)
        // 锁梁左脚到锁体顶边左端的距离 ÷ 当前缩放倍数保持不变
        //（各层绕自己中心转/缩放时，这个间距会变约 2 个单位）
        const leg = applyMatrix(shackle, [8 * scale, 11 * scale])
        const corner = applyMatrix(body, [7 * scale, 11 * scale])
        const zoom = Math.hypot(shackle[0], shackle[1])
        // 播放器把矩阵保留 4 位小数，这里放宽到 4 位
        expect(Math.hypot(leg[0] - corner[0], leg[1] - corner[1]) / zoom, `${recipe} frame ${frame}`).toBeCloseTo(1 * scale, 4)
      }
    }
  })

  it('staggers entrance recipes by one frame and keeps rigid recipes in sync by default', () => {
    const source = parseSvg(TWO_PATH_SVG)
    const pop = buildForgeAnimation(source, { recipe: 'pop' })
    expect(pop.recipeMeta.stagger).toBe(1)
    expect(pop.animation.op).toBe(14 + 1 + 1)
    for (const recipe of ['bounce', 'pulse', 'swing']) {
      const { animation, recipeMeta } = buildForgeAnimation(source, { recipe })
      expect(recipeMeta.stagger, recipe).toBe(0)
      // 所有图层的第一个关键帧都在第 0 帧，时长里没有交错
      expect(animation.layers.map(layer => firstKeyTime(layer)), recipe).toEqual([0, 0])
      expect(animation.op, recipe).toBe(recipeMeta.durationFrames)
    }
  })

  describe('amplitude headroom', () => {
    it('clamps the amplitude to the free space around the icon', () => {
      const { recipeMeta } = buildForgeAnimation(parseSvg(TRASH_SVG), { recipe: 'bounce' })
      // 顶部留白 1.33 个画布单位
      expect(recipeMeta.requestedAmplitude).toBe(3)
      expect(recipeMeta.amplitude).toBeCloseTo(1.33, 2)
      expect(recipeMeta.clamped).toBe(true)
    })

    it('leaves the amplitude alone when the icon has enough room', () => {
      const { recipeMeta } = buildForgeAnimation(parseSvg(TRASH_SVG), { recipe: 'bounce', amplitude: 1 })
      expect(recipeMeta.amplitude).toBe(1)
      expect(recipeMeta.requestedAmplitude).toBe(1)
      expect(recipeMeta.clamped).toBe(false)
    })

    it('keeps every frame of clamped recipes inside the canvas', () => {
      // 左右留白够，pulse 不需要收敛；bounce（上方）、pop（下方过冲）、swing（四角）要收敛
      const expectedClamped = { bounce: true, pop: true, swing: true, pulse: false }
      for (const recipe of ['bounce', 'pulse', 'pop', 'swing']) {
        const { animation, recipeMeta } = buildForgeAnimation(parseSvg(TRASH_SVG), { recipe })
        expect(recipeMeta.clamped, recipe).toBe(expectedClamped[recipe])
        const result = auditIcon(animation, { name: recipe, recipe, samples: 60 })
        expect(result.findings.map(finding => finding.code), recipe).not.toContain('warn.outOfBounds')
      }
    })

    it('clamps swing by the rotation that keeps the corners inside the canvas', () => {
      // 1px 留白的正方形：中心到角的距离大于到边的距离，12° 会把角转出画布
      const square = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="1" y="1" width="22" height="22" fill="#000"/></svg>`
      const { animation, recipeMeta } = buildForgeAnimation(parseSvg(square), { recipe: 'swing' })
      expect(recipeMeta.requestedAmplitude).toBe(12)
      expect(recipeMeta.clamped).toBe(true)
      expect(recipeMeta.amplitude).toBeGreaterThan(0)
      expect(recipeMeta.amplitude).toBeLessThan(12)
      // 峰值关键帧用的是收敛后的角度（swing 首帧是静止的 0°）
      expect(animation.layers[0].ks.r.k[1].s[0]).toBeCloseTo(recipeMeta.amplitude, 6)
      const result = auditIcon(animation, { name: 'square-swing', recipe: 'swing', samples: 60 })
      expect(result.findings.map(finding => finding.code)).not.toContain('warn.outOfBounds')
    })

    it('refuses a full-bleed icon until a safe area is reserved', () => {
      for (const recipe of ['bounce', 'pulse', 'pop', 'swing']) {
        expect(() => buildForgeAnimation(parseSvg(FULL_BLEED_SVG), { recipe }), recipe).toThrow(/--inset/)
      }
      // 预留 12.5% 安全区后留白足够，幅度不再收敛
      const reserved = buildForgeAnimation(parseSvg(FULL_BLEED_SVG, { inset: 12.5 }), { recipe: 'pulse' })
      expect(reserved.recipeMeta.amplitude).toBe(8)
      expect(reserved.recipeMeta.clamped).toBe(false)
    })
  })

  it('maps fill/stroke styles, evenodd and multi-subpath shapes', () => {
    const source = parseSvg(FILL_SVG)
    const group = buildForgeAnimation(source, { recipe: 'pulse' }).animation.layers[0].shapes[0]
    expect(group.it.filter(item => item.ty === 'sh')).toHaveLength(2)
    const fill = group.it.find(item => item.ty === 'fl')
    expect(fill.r).toBe(2)
    expect(fill.c).toEqual({ a: 0, k: [0, 0, 0, 1] })
    expect(group.it.find(item => item.ty === 'st')).toBeUndefined()

    const strokeGroup = buildForgeAnimation(parseSvg(STROKE_SVG), { recipe: 'pulse' }).animation.layers[0].shapes[0]
    const stroke = strokeGroup.it.find(item => item.ty === 'st')
    expect(stroke.lc).toBe(2)
    expect(stroke.lj).toBe(2)
    expect(stroke.w.k).toBeCloseTo(2 * (32 / 24), 6)
    expect(stroke.o).toEqual({ a: 0, k: 100 })
    expect(strokeGroup.it.at(-1).ty).toBe('tr')
  })

  it('maps stroke-miterlimit and paint-order into the style items', () => {
    const sharp = buildForgeAnimation(parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 20L12 4L20 20" fill="none" stroke="#000" stroke-width="4" stroke-linejoin="miter" stroke-miterlimit="2"/></svg>`), { recipe: 'bounce' }).animation
    expect(sharp.layers[0].shapes[0].it.find(item => item.ty === 'st').ml).toBe(2)
    // SVG 的默认 miterlimit 是 4
    const rounded = buildForgeAnimation(parseSvg(STROKE_SVG), { recipe: 'bounce' }).animation
    expect(rounded.layers[0].shapes[0].it.find(item => item.ty === 'st').ml).toBe(4)

    // paint-order="stroke"：描边画在填充下面
    const outlined = buildForgeAnimation(parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 4h16v16H4z" fill="#ff0000" stroke="#0000ff" stroke-width="2" paint-order="stroke"/></svg>`), { recipe: 'bounce' }).animation
    expect(outlined.layers[0].shapes[0].it.map(item => item.ty)).toEqual(['sh', 'fl', 'st', 'tr'])
    const svgFrame = renderFrame(outlined, outlined.op - 1)
    expect(svgFrame.indexOf('fill="rgb(255,0,0)"')).toBeGreaterThan(svgFrame.indexOf('stroke="rgb(0,0,255)"'))
  })

  it('rounds output geometry to 3 decimals so the icon stays small', () => {
    const animation = buildForgeAnimation(parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" fill="#000"/></svg>`), { recipe: 'bounce' }).animation
    const vertices = animation.layers[0].shapes[0].it[0].ks.k
    expect(vertices.v[0]).toEqual([5.333, 5.333])
    // 误差远小于播放器输出的 2 位小数，画面不变
    expect(Math.abs(vertices.v[0][0] - 16 / 3)).toBeLessThan(0.001)
  })

  it('carries source alpha into style opacity', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 4h16v16H4z" fill="#000" fill-opacity="0.5"/></svg>`
    const group = buildForgeAnimation(parseSvg(svg), { recipe: 'pulse' }).animation.layers[0].shapes[0]
    const fill = group.it.find(item => item.ty === 'fl')
    expect(fill.o.k).toBeCloseTo(50, 6)
    expect(fill.c.k).toEqual([0, 0, 0, 1])
  })

  it('paints stroke above fill for shapes with both fill and stroke', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <path d="M4 4h16v16H4z" fill="#ff0000" stroke="#0000ff" stroke-width="2"/>
    </svg>`
    const animation = buildForgeAnimation(parseSvg(svg), { recipe: 'pulse' }).animation
    const group = animation.layers[0].shapes[0]
    expect(group.it.map(item => item.ty)).toEqual(['sh', 'st', 'fl', 'tr'])
    const svgFrame = renderFrame(animation, animation.op - 1)
    const fillIndex = svgFrame.indexOf('fill="rgb(255,0,0)"')
    const strokeIndex = svgFrame.indexOf('stroke="rgb(0,0,255)"')
    expect(fillIndex).toBeGreaterThan(-1)
    expect(strokeIndex).toBeGreaterThan(-1)
    expect(strokeIndex).toBeGreaterThan(fillIndex)
  })

  it('animates real rendered transforms through the existing player', () => {
    const source = parseSvg(FILL_SVG)
    const pop = buildForgeAnimation(source, { recipe: 'pop', duration: 0.6, amplitude: 20 }).animation
    const midPop = matrixOf(renderFrame(pop, 9))
    expect(midPop).not.toBeNull()
    expect(midPop[0]).toBeGreaterThan(1)
    const endPop = matrixOf(renderFrame(pop, pop.op - 1))
    expect(endPop[0]).toBeCloseTo(1, 5)

    const swing = buildForgeAnimation(source, { recipe: 'swing', duration: 0.6 }).animation
    const midSwing = matrixOf(renderFrame(swing, 5))
    expect(midSwing).not.toBeNull()
    expect(Math.abs(midSwing[1]) + Math.abs(midSwing[2])).toBeGreaterThan(0.01)

    const bounce = buildForgeAnimation(source, { recipe: 'bounce', duration: 0.6, amplitude: 4 }).animation
    const midBounce = matrixOf(renderFrame(bounce, 7))
    expect(midBounce).not.toBeNull()
    expect(midBounce[5]).toBeLessThan(-0.1)
  })

  it('validates recipe, duration and stagger inputs', () => {
    const source = parseSvg(FILL_SVG)
    expect(() => buildForgeAnimation(source, { recipe: 'nope' })).toThrow()
    expect(() => buildForgeAnimation(source, { recipe: 'pop', duration: -1 })).toThrow()
    expect(() => buildForgeAnimation(source, { recipe: 'pop', stagger: -1 })).toThrow()
    expect(() => buildForgeAnimation(source, { recipe: 'pop', amplitude: Number.NaN })).toThrow()
    // 负幅度会让图层镜像翻转，且审计看不出来
    expect(() => buildForgeAnimation(source, { recipe: 'pop', amplitude: -150 })).toThrow(/amplitude/)
    expect(() => buildForgeAnimation(source, { recipe: 'swing', amplitude: -12 })).toThrow(/amplitude/)
  })
})