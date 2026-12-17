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
    expect(animation.op).toBe(F)
    expect(recipeMeta.id).toBe(recipe)
    expect(recipeMeta.durationFrames).toBe(F)
    expect(recipeMeta.startsWithAtRest).toBeUndefined()
    expect(recipeMeta.startsAtRest).toBe(['bounce', 'pulse', 'swing'].includes(recipe))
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
    expect(trim.e.k[0].s).toEqual([0])
    expect(trim.o).toEqual({ a: 0, k: 0 })
  })

  it('builds pop scale and opacity tracks', () => {
    const { animation } = buildForgeAnimation(parseSvg(FILL_SVG), { recipe: 'pop', amplitude: 20 })
    const ks = animation.layers[0].ks
    expect(ks.s.k[0].s).toEqual([40, 40])
    expect(ks.s.k[1].s).toEqual([120, 120])
    expect(ks.s.k.at(-1)).toEqual({ t: 13, s: [100, 100] })
    expect(ks.o.k[0].s).toEqual([0])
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
    expect(animation.op).toBe(14 + 2)
    const backLayer = animation.layers.find(layer => layer.nm === 'back')
    const frontLayer = animation.layers.find(layer => layer.nm === 'front')
    expect(backLayer.ks.s.k[0].t).toBe(0)
    expect(frontLayer.ks.s.k[0].t).toBe(2)
    expect(frontLayer.ks.s.k.at(-1).t).toBe(15)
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
    const midPop = matrixOf(renderFrame(pop, 11))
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
  })
})