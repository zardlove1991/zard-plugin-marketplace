import { readdirSync, readFileSync } from 'node:fs'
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
    // pop 第 0 帧保持完整姿态（未触发时可见），第 1 帧才隐藏并开始入场
    const everyFrame = renderFrames(animation, { samples: 24 })
    expect(everyFrame).toHaveLength(animation.op)
    expect(analyzeFrame(everyFrame[0].svg, { size: 32 }).pathCount).toBe(1)
    expect(analyzeFrame(everyFrame[1].svg, { size: 32 }).pathCount).toBe(0)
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
    // 生成时幅度已按留白收敛，这里人为把整条位移轨道抬高 20
    const animation = build(FILL_SVG, { recipe: 'bounce' })
    for (const key of animation.layers[0].ks.p.k)
      key.s[1] -= 20
    const result = auditIcon(animation, { name: 'too-high', recipe: 'bounce' })
    expect(result.findings.some(finding => finding.code === 'warn.outOfBounds')).toBe(true)
  })

  it('fails motion that leaves the canvas, even by a fraction of a unit', () => {
    // 播放器会裁掉画布外的部分，出界是肉眼可见的缺陷，单条就不过线
    const animation = build(FILL_SVG, { recipe: 'pulse' })
    // 外接框 5.33..26.67、中心 16：放大到 152.8% 时右边到 32.3，只超出 0.3
    animation.layers[0].ks.s.k[1].s = [152.8, 152.8]
    const result = auditIcon(animation, { name: 'clipped', recipe: 'pulse' })
    expect(result.findings.map(finding => finding.code)).toContain('warn.outOfBounds')
    expect(result.passed).toBe(false)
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
    const tiny = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M1 1h4v4H1z" fill="#000"/></svg>`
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

  it('warns when a fill will not follow the theme color', () => {
    // AnimatedIcon 只把纯黑填充换成主题色；#333 之类的填充不会跟着变
    const grey = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 4h16v16H4z" fill="#333"/></svg>`
    const result = auditIcon(build(grey, { recipe: 'pulse' }), { name: 'grey', recipe: 'pulse' })
    expect(result.findings.map(finding => finding.code)).toContain('warn.theme')
    expect(result.passed).toBe(true)
    for (const svg of [FILL_SVG, STROKE_SVG]) {
      const themed = auditIcon(build(svg, { recipe: 'pulse' }), { name: 'themed', recipe: 'pulse' })
      expect(themed.findings.map(finding => finding.code)).not.toContain('warn.theme')
    }
  })

  it('scales absolute thresholds with the canvas size', () => {
    // --size 24 时描边按画布等比变细：[1, 4] 的范围也要跟着缩
    const thin = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 12h16M12 4v16" fill="none" stroke="#000" stroke-width="0.8" stroke-linecap="round"/></svg>`
    const codes = size => auditIcon(
      buildForgeAnimation(parseSvg(thin, { size }), { recipe: 'pulse' }).animation,
      { name: `thin-${size}`, recipe: 'pulse' },
    ).findings.map(finding => finding.code)
    expect(codes(32)).not.toContain('warn.strokeWidth')
    expect(codes(24)).not.toContain('warn.strokeWidth')
  })

  it('fails an icon that is far heavier than the shipped ones', () => {
    // 现有图标单个约 2.7KB；路径很复杂时按需加载的 chunk 会大出一个数量级
    const dots = Array.from({ length: 400 }, (_, i) => `M${(i % 20) + 2} ${Math.floor(i / 20) + 2}h1v1h-1z`).join(' ')
    const heavy = build(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${dots}" fill="#000" fill-rule="evenodd"/></svg>`, { recipe: 'pulse' })
    expect(JSON.stringify(heavy).length).toBeGreaterThan(20 * 1024)
    const result = auditIcon(heavy, { name: 'heavy', recipe: 'pulse' })
    expect(result.findings.map(finding => finding.code)).toContain('warn.heavy')
    expect(result.passed).toBe(false)
    expect(auditIcon(build(FILL_SVG, { recipe: 'pulse' }), { name: 'light', recipe: 'pulse' }).findings).toEqual([])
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

  it('flags an invisible first frame for icons that do not loop', () => {
    // AnimatedIcon 在触发前停在第 0 帧；非 loop 图标第 0 帧为空 = 图标不显示
    const animation = build(FILL_SVG, { recipe: 'bounce' })
    animation.layers[0].ks.o = animatedProp([
      { t: 0, s: 0, ease: 'easeOut' },
      { t: 5, s: 100 },
    ], { dims: 1 })
    const codes = interaction => auditIcon(animation, { name: 'blank', recipe: 'bounce', interaction }).findings.map(finding => finding.code)
    expect(codes('hover-replay')).toContain('error.blankStart')
    expect(codes('hover')).toContain('error.blankStart')
    expect(codes('click-toggle')).toContain('error.blankStart')
    // loop 图标自动播放，首帧是循环接缝，允许为空
    expect(codes('loop')).not.toContain('error.blankStart')
    expect(auditIcon(animation, { name: 'blank', recipe: 'bounce', interaction: 'hover' }).passed).toBe(false)
  })

  it('accepts loop icons whose last frame is a blank seam frame', () => {
    const loading = readIcon('loading')
    const loop = auditIcon(loading.animation, { name: 'loading', interaction: loading.interaction })
    expect(loop.findings.map(finding => finding.code)).not.toContain('error.empty')
    expect(loop.interaction).toBe('loop')
    // 不知道交互方式时无法判断是不是接缝，末帧为空仍按错误处理
    const unknown = auditIcon(loading.animation, { name: 'loading' })
    expect(unknown.findings.map(finding => finding.code)).toContain('error.empty')
  })

  it('still fails loop icons that never show anything', () => {
    const animation = build(FILL_SVG, { recipe: 'bounce' })
    animation.layers[0].ks.o = { a: 0, k: 0 }
    const result = auditIcon(animation, { name: 'invisible', recipe: 'bounce', interaction: 'loop' })
    expect(result.findings.map(finding => finding.code)).toContain('error.empty')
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

describe('geometry with clips', () => {
  // 一块 y 24..52 的矩形：下半部分在 32×32 画布之外
  const shape = ' M4,24 C4,24 28,24 28,24 C28,24 28,52 28,52 C28,52 4,52 4,52 C4,52 4,24 4,24z'
  const frame = (reference, cut = 'M0,0 L32,0 L32,32 L0,32z', layerTransform = 'matrix(1,0,0,1,0,0)') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><clipPath id="canvas"><rect width="32" height="32" x="0" y="0"/></clipPath>${reference ? `<${reference.tag} id="cut"><path d="${cut}"/></${reference.tag}>` : ''}</defs><g clip-path="url(#canvas)"><g display="inline" transform="${layerTransform}" opacity="1"${reference ? ` ${reference.attr}="url(#cut)"` : ''}><path d="${shape}" fill="rgb(0,0,0)" fill-opacity="1"/></g></g></svg>`

  it('leaves geometry outside the canvas visible to the out-of-bounds rule', () => {
    // 画布裁剪是有意为之的边界：出界检测要靠画布外的部分，所以不按根节点裁剪求交
    expect(analyzeFrame(frame(null), { size: 32 }).bounds).toEqual([4, 24, 28, 52])
  })

  it('intersects layer clip paths and masks with the measured bounds', () => {
    // 上游图标用图层裁剪/遮罩让图形从画布外滑入：被裁掉的部分看不见，不该算出界
    for (const reference of [{ tag: 'clipPath', attr: 'clip-path' }, { tag: 'mask', attr: 'mask' }]) {
      const stats = analyzeFrame(frame(reference), { size: 32 })
      expect(stats.bounds, reference.tag).toEqual([4, 24, 28, 32])
      expect(stats.center, reference.tag).toEqual([16, 28])
    }
    // 图层自身带变换时，裁剪区域跟着变换走：图形 y 12..40，裁剪区 y -12..20
    const moved = analyzeFrame(frame({ tag: 'clipPath', attr: 'clip-path' }, undefined, 'matrix(1,0,0,1,0,-12)'), { size: 32 })
    expect(moved.bounds).toEqual([4, 12, 28, 20])
  })

  it('treats a fully clipped path as invisible', () => {
    const stats = analyzeFrame(frame({ tag: 'clipPath', attr: 'clip-path' }, 'M0,0 L32,0 L32,10 L0,10z'), { size: 32 })
    expect(stats.pathCount).toBe(0)
    expect(stats.bounds).toBeNull()
  })
})

describe('existing icon baseline', () => {
  const dataDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../../icons-data/data')

  it('does not mistake a changing set of paths for a jump', () => {
    // 底层在第 10 帧消失：剩下的 path 序号对不上，按序号比会算出错位
    const two = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2h6v6H2z" fill="#000"/><path d="M14 14h8v8h-8z" fill="#000"/></svg>`
    const animation = build(two, { recipe: 'bounce', duration: 1 })
    animation.layers.find(layer => layer.nm === 'path-0').ks.o = animatedProp([
      { t: 0, s: 100 },
      { t: 9, s: 100 },
      { t: 10, s: 0 },
    ], { dims: 1 })
    const vanishing = auditIcon(animation, { name: 'vanishing', recipe: 'bounce' })
    expect(vanishing.findings.map(finding => finding.code)).not.toContain('warn.jump')

    // 上游 download / filter：可见 path 数在相邻两步里变化，中间那步没有可比的邻居
    for (const name of ['download', 'filter']) {
      const icon = readIcon(name)
      const result = auditIcon(icon.animation, { name, interaction: icon.interaction })
      expect(result.findings.map(finding => finding.code), name).not.toContain('warn.jump')
    }
  })

  it('keeps flagging a real dash across the canvas', () => {
    // 上游 send：纸飞机两帧内从画布外冲进来，位移远大于前后帧
    const send = readIcon('send')
    const result = auditIcon(send.animation, { name: 'send', interaction: send.interaction })
    expect(result.findings.map(finding => finding.code)).toContain('warn.jump')
  })

  it('scores out-of-bounds motion at full weight only for forged icons', () => {
    // 已有图标常把画布当视口；forge 产物的出界则说明幅度收敛没起作用
    const icon = readIcon('arrow-left')
    const existing = auditIcon(icon.animation, { name: icon.name, interaction: icon.interaction })
    expect(existing.findings.find(finding => finding.code === 'warn.outOfBounds').weight).toBe(10)
    const forged = auditIcon(build(FILL_SVG, { recipe: 'pulse' }), { name: 'forged', recipe: 'pulse' })
    expect(forged.findings).toEqual([])
  })

  it('audits every shipped icon without errors and with an acceptable pass rate', () => {
    const catalog = JSON.parse(readFileSync(resolve(dataDir, '../catalog.json'), 'utf8'))
    const interactions = new Map(catalog.icons.map(icon => [icon.name, icon.interaction]))
    const errored = []
    const failed = []
    for (const file of readdirSync(dataDir).filter(name => name.endsWith('.json'))) {
      const data = JSON.parse(readFileSync(resolve(dataDir, file), 'utf8'))
      const result = auditIcon(data.animation, { name: data.name, interaction: interactions.get(data.name), samples: 12 })
      const codes = result.findings.map(finding => finding.code)
      if (codes.some(code => code.startsWith('error.')))
        errored.push(`${data.name}: ${codes.join(', ')}`)
      if (!result.passed)
        failed.push(`${data.name}: ${codes.join(', ')}`)
    }
    expect(errored, errored.join('\n')).toEqual([])
    // 已有图标按上游自己的规则做：箭头从画布外冲进来、画布当视口都有，通用规则会留下少量告警。
    // 这里锁定当前通过率（292/300），避免后续改规则时回退
    expect(failed.length, failed.join('\n')).toBeLessThanOrEqual(8)
  }, 30000)
})