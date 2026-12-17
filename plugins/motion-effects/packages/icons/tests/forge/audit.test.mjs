import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parseSvg } from '../../scripts/forge/parse-svg.mjs'
import { buildForgeAnimation } from '../../scripts/forge/build-lottie.mjs'
import { animatedProp } from '../../scripts/forge/lottie-keyframes.mjs'
import { normalizeSvg, renderFrames } from '../../scripts/forge/audit/render.mjs'
import { analyzeFrame } from '../../scripts/forge/audit/geometry.mjs'
import { auditIcon, validateAnimation } from '../../scripts/forge/audit/audit.mjs'

const STROKE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <path id="outer" d="M4 4h16v16H4z" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`
const FILL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <path id="shape" d="M4 4h16v16H4z M8 8h8v8H8z" fill="#000" fill-rule="evenodd"/>
</svg>`

function sourceFor(svg) {
  return parseSvg(svg)
}

function build(svg, options) {
  return buildForgeAnimation(sourceFor(svg), options).animation
}

function readIcon(name) {
  const file = resolve(dirname(fileURLToPath(import.meta.url)), '../../../icons-data/data', `${name}.json`)
  return JSON.parse(readFileSync(file, 'utf8'))
}

function flattenAnimation(animation) {
  const clone = structuredClone(animation)
  const walk = (node) => {
    if (!node || typeof node !== 'object')
      return
    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }
    if (node.a === 1 && Array.isArray(node.k) && node.k.length > 0 && node.k[0] && typeof node.k[0] === 'object' && 't' in node.k[0]) {
      node.a = 0
      node.k = node.k[0].s
    }
    for (const value of Object.values(node))
      walk(value)
  }
  walk(clone)
  return clone
}

describe('audit rendering and geometry', () => {
  it('renders sampled frames without NaN and covers the last visible frame', () => {
    const animation = build(FILL_SVG, { recipe: 'pop', duration: 0.6 })
    const frames = renderFrames(animation, { samples: 12 })
    expect(frames).toHaveLength(12)
    expect(frames[0].frame).toBe(0)
    expect(frames.at(-1).frame).toBe(animation.op - 1)
    const numbers = frames.map(item => item.frame)
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b))
    for (const frame of frames) {
      expect(frame.svg).toContain('<svg')
      expect(frame.svg).not.toContain('NaN')
      expect(frame.svg).not.toContain('undefined')
    }
    expect(analyzeFrame(frames[0].svg, { size: 32 }).pathCount).toBe(0)
    const last = analyzeFrame(frames.at(-1).svg, { size: 32 })
    expect(last.pathCount).toBe(1)
    expect(last.bounds[0]).toBeCloseTo(5.333, 2)
    expect(last.bounds[2]).toBeCloseTo(26.667, 2)
    expect(last.center[0]).toBeCloseTo(16, 2)
    expect(last.size[0]).toBeCloseTo(21.333, 2)
  })

  it('measures existing heart icon frames', () => {
    const heart = readIcon('heart')
    const frames = renderFrames(heart.animation, { samples: 6 })
    expect(frames.length).toBeGreaterThan(1)
    const stats = analyzeFrame(frames.at(-1).svg, { size: 32 })
    expect(stats.pathCount).toBeGreaterThanOrEqual(1)
    expect(stats.bounds.every(Number.isFinite)).toBe(true)
    expect(stats.colors.length).toBeGreaterThanOrEqual(1)
    expect(stats.strokeWidths.length).toBeGreaterThanOrEqual(1)
    const result = auditIcon(heart.animation, { name: 'heart' })
    expect(typeof result.score).toBe('number')
    expect(Array.isArray(result.findings)).toBe(true)
    expect(typeof result.passed).toBe('boolean')
    expect(result.frames.length).toBeGreaterThan(0)
  })
})

describe('audit rules', () => {
  it.each(['draw', 'pop', 'bounce', 'pulse', 'swing'])('passes the generated %s recipe', (recipe) => {
    const animation = build(recipe === 'draw' ? STROKE_SVG : FILL_SVG, { recipe })
    const result = auditIcon(animation, { name: `sample-${recipe}`, recipe })
    expect(result.findings).toEqual([])
    expect(result.score).toBe(100)
    expect(result.passed).toBe(true)
    expect(result.samples).toBeGreaterThan(1)
  })

  it('flags out-of-bounds motion', () => {
    const animation = build(FILL_SVG, { recipe: 'bounce', amplitude: 20 })
    const result = auditIcon(animation, { name: 'too-high', recipe: 'bounce' })
    expect(result.findings.some(finding => finding.code === 'warn.outOfBounds')).toBe(true)
  })

  it('flags a completely still animation', () => {
    const animation = flattenAnimation(build(FILL_SVG, { recipe: 'pulse' }))
    const result = auditIcon(animation, { name: 'still' })
    expect(result.findings.some(finding => finding.code === 'warn.still')).toBe(true)
    expect(result.score).toBeLessThan(80)
    expect(result.passed).toBe(false)
  })

  it('treats pure rotation of a circle about its center as still', () => {
    const circle = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#000"/></svg>`
    const animation = build(circle, { recipe: 'swing' })
    const result = auditIcon(animation, { name: 'circle-swing', recipe: 'swing' })
    expect(result.findings.some(finding => finding.code === 'warn.still')).toBe(true)
  })

  it('flags off-center and too-small static frames', () => {
    const tiny = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h4v4H0z" fill="#000"/></svg>`
    const animation = build(tiny, { recipe: 'pulse' })
    const result = auditIcon(animation, { name: 'corner', recipe: 'pulse' })
    const codes = result.findings.map(finding => finding.code)
    expect(codes).toContain('warn.offCenter')
    expect(codes).toContain('warn.small')
  })

  it('flags inconsistent or out-of-range stroke widths', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <path d="M4 8h16" fill="none" stroke="#000" stroke-width="1"/>
      <path d="M4 16h16" fill="none" stroke="#000" stroke-width="5"/>
    </svg>`
    const result = auditIcon(build(svg, { recipe: 'pulse' }), { name: 'weights', recipe: 'pulse' })
    expect(result.findings.some(finding => finding.code === 'warn.strokeWidth')).toBe(true)
  })

  it('flags more than two visible colors', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <path d="M4 4h6v6H4z" fill="#ff0000"/>
      <path d="M9 9h6v6H9z" fill="#00ff00"/>
      <path d="M14 14h6v6h-6z" fill="#0000ff"/>
    </svg>`
    const result = auditIcon(build(svg, { recipe: 'pulse' }), { name: 'colors', recipe: 'pulse' })
    expect(result.findings.some(finding => finding.code === 'warn.palette')).toBe(true)
  })

  it('flags mid-animation jumps', () => {
    const animation = build(FILL_SVG, { recipe: 'bounce', duration: 1 })
    const layer = animation.layers[0]
    const [px, py] = layer.ks.a.k
    layer.ks.p = animatedProp([
      { t: 0, s: [px, py, 0], ease: 'easeInOut' },
      { t: 10, s: [px, py, 0], ease: 'easeInOut' },
      { t: 11, s: [px, py - 10, 0], ease: 'easeInOut' },
      { t: 29, s: [px, py, 0] },
    ], { dims: 3 })
    const result = auditIcon(animation, { name: 'jumpy', recipe: 'bounce' })
    expect(result.findings.some(finding => finding.code === 'warn.jump')).toBe(true)
  })

  it('flags an abrupt ending for return-to-rest recipes', () => {
    const animation = build(FILL_SVG, { recipe: 'bounce', duration: 1 })
    const layer = animation.layers[0]
    const [px, py] = layer.ks.a.k
    layer.ks.p = animatedProp([
      { t: 0, s: [px, py, 0], ease: 'easeIn' },
      { t: 29, s: [px + 8, py, 0] },
    ], { dims: 3 })
    const result = auditIcon(animation, { name: 'abrupt', recipe: 'bounce' })
    expect(result.findings.some(finding => finding.code === 'warn.abruptEnd')).toBe(true)
  })

  it('flags an animation that does not end at its starting rest pose', () => {
    const animation = build(FILL_SVG, { recipe: 'swing' })
    const rotation = animation.layers[0].ks.r
    rotation.k.at(-1).s = [5]
    const result = auditIcon(animation, { name: 'tilted', recipe: 'swing' })
    expect(result.findings.some(finding => finding.code === 'warn.notAtRest')).toBe(true)
  })

  it('detects a rotated end pose even when the bounding box is unchanged', () => {
    const triangle = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 4 L20 6 L10 20 Z" fill="#000"/></svg>`
    const animation = build(triangle, { recipe: 'swing' })
    animation.layers[0].ks.r.k.at(-1).s = [180]
    const result = auditIcon(animation, { name: 'flipped', recipe: 'swing' })
    expect(result.findings.some(finding => finding.code === 'warn.notAtRest')).toBe(true)
  })

  it('does not flag a subtle but visible pulse as still', () => {
    const animation = build(FILL_SVG, { recipe: 'pulse', amplitude: 2 })
    const result = auditIcon(animation, { name: 'subtle-pulse', recipe: 'pulse' })
    expect(result.findings.some(finding => finding.code === 'warn.still')).toBe(false)
  })

  it('rejects unknown recipes instead of silently skipping recipe rules', () => {
    const animation = build(FILL_SVG, { recipe: 'pulse' })
    expect(() => auditIcon(animation, { name: 'typo', recipe: 'pulsee' })).toThrow(/配方/)
  })
})

describe('schema validation and render errors', () => {
  it('accepts generated and existing heart animations', () => {
    expect(validateAnimation(build(FILL_SVG, { recipe: 'pop' })).ok).toBe(true)
    expect(validateAnimation(readIcon('heart').animation).ok).toBe(true)
    expect(validateAnimation(readIcon('menu').animation).ok).toBe(true)
    expect(validateAnimation(readIcon('loading').animation).ok).toBe(true)
  })

  it('reports error.schema for missing layers and non-monotonic keyframes', () => {
    const missing = build(FILL_SVG, { recipe: 'pulse' })
    delete missing.layers
    const missingResult = auditIcon(missing, { name: 'missing' })
    expect(missingResult.findings.some(finding => finding.code === 'error.schema')).toBe(true)
    expect(missingResult.passed).toBe(false)

    const broken = build(FILL_SVG, { recipe: 'pulse' })
    broken.layers[0].ks.s.k[1].t = broken.layers[0].ks.s.k[0].t
    const brokenResult = auditIcon(broken, { name: 'broken' })
    expect(brokenResult.findings.some(finding => finding.code === 'error.schema')).toBe(true)
    expect(brokenResult.passed).toBe(false)
  })

  it('reports error.schema for non-finite values', () => {
    const animation = build(FILL_SVG, { recipe: 'pulse' })
    animation.layers[0].ks.s.k[0].s[0] = Number.NaN
    const result = auditIcon(animation, { name: 'nan' })
    expect(result.findings.some(finding => finding.code === 'error.schema')).toBe(true)
    expect(result.passed).toBe(false)

    const staticOpacity = build(FILL_SVG, { recipe: 'pulse' })
    staticOpacity.layers[0].ks.o = { a: 0, k: Number.POSITIVE_INFINITY }
    expect(validateAnimation(staticOpacity).ok).toBe(false)
    const staticResult = auditIcon(staticOpacity, { name: 'static-infinity' })
    expect(staticResult.findings).toHaveLength(1)
    expect(staticResult.findings[0].code).toBe('error.schema')

    const badColor = build(FILL_SVG, { recipe: 'pulse' })
    const fill = badColor.layers[0].shapes[0].it.find(item => item.ty === 'fl')
    fill.c.k = [Number.POSITIVE_INFINITY, 0, 0, 1]
    expect(validateAnimation(badColor).ok).toBe(false)
  })

  it('reports error.schema for empty keyframe arrays', () => {
    const animation = build(FILL_SVG, { recipe: 'pulse' })
    animation.layers[0].ks.s = { a: 1, k: [] }
    const result = auditIcon(animation, { name: 'empty-keys' })
    expect(result.findings[0].code).toBe('error.schema')
    expect(result.passed).toBe(false)
  })

  it('reports error.schema for malformed shape geometry', () => {
    const animation = build(FILL_SVG, { recipe: 'pulse' })
    const shape = animation.layers[0].shapes[0].it.find(item => item.ty === 'sh')
    shape.ks.k.v = 'broken'
    const result = auditIcon(animation, { name: 'bad-shape' })
    expect(result.findings.some(finding => finding.code === 'error.schema')).toBe(true)
    expect(result.passed).toBe(false)
  })

  it('normalizes multiple ids to distinct aliases without collapsing references', () => {
    const svg = '<svg><defs><clipPath id="abc__1"/><mask id="def__2"/></defs><g clip-path="url(#abc__1)" mask="url(#def__2)"><path d="M0 0h1"/></g></svg>'
    const normalized = normalizeSvg(svg)
    expect(normalized).toContain('id="__id1"')
    expect(normalized).toContain('id="__id2"')
    expect(normalized).toContain('clip-path="url(#__id1)"')
    expect(normalized).toContain('mask="url(#__id2)"')
    expect(normalized).not.toContain('abc__1')
    expect(normalized).not.toContain('def__2')
  })
})