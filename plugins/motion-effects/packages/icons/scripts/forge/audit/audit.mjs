import { getRecipe } from '../recipes/index.mjs'
import { analyzeFrame } from './geometry.mjs'
import { renderFrames } from './render.mjs'

export const FINDINGS = {
  'error.schema': { severity: 'error', weight: 40 },
  'error.render': { severity: 'error', weight: 40 },
  'error.empty': { severity: 'error', weight: 40 },
  'warn.outOfBounds': { severity: 'warn', weight: 10 },
  'warn.offCenter': { severity: 'warn', weight: 8 },
  'warn.small': { severity: 'warn', weight: 12 },
  'warn.large': { severity: 'warn', weight: 10 },
  'warn.strokeWidth': { severity: 'warn', weight: 5 },
  'warn.palette': { severity: 'warn', weight: 4 },
  'warn.still': { severity: 'warn', weight: 25 },
  'warn.jump': { severity: 'warn', weight: 15 },
  'warn.abruptEnd': { severity: 'warn', weight: 8 },
  'warn.notAtRest': { severity: 'warn', weight: 8 },
}

function isFiniteValue(value) {
  if (typeof value === 'number')
    return Number.isFinite(value)
  if (Array.isArray(value))
    return value.every(isFiniteValue)
  if (value && typeof value === 'object') {
    return Object.values(value).every((entry) => {
      if (typeof entry === 'number' || Array.isArray(entry) || (entry && typeof entry === 'object'))
        return isFiniteValue(entry)
      return true
    })
  }
  return true
}

function validateShapeItems(animation, layers) {
  for (const layer of layers) {
    if (!Array.isArray(layer.shapes))
      continue
    for (const group of layer.shapes) {
      const items = group.it ?? []
      for (const item of items) {
        if (item.ty !== 'sh')
          continue
        const k = item.ks?.k
        if (Array.isArray(k)) {
          if (k.length === 0)
            return 'sh 路径关键帧为空'
          continue
        }
        if (!k || !Array.isArray(k.v) || !Array.isArray(k.i) || !Array.isArray(k.o))
          return 'sh 路径缺少 v/i/o 顶点数组'
        if (k.v.length !== k.i.length || k.v.length !== k.o.length)
          return 'sh 路径的 v/i/o 顶点数量不一致'
        if (!isFiniteValue(k.v) || !isFiniteValue(k.i) || !isFiniteValue(k.o))
          return 'sh 路径包含非有限数值'
      }
    }
  }
  return null
}

function findNonFinite(node, path = 'animation') {
  if (typeof node === 'number')
    return Number.isFinite(node) ? null : path
  if (Array.isArray(node)) {
    for (let index = 0; index < node.length; index += 1) {
      const found = findNonFinite(node[index], `${path}[${index}]`)
      if (found)
        return found
    }
    return null
  }
  if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      const found = findNonFinite(value, `${path}.${key}`)
      if (found)
        return found
    }
  }
  return null
}

function validateKeyframeProps(animation) {
  let error = null
  const visit = (node) => {
    if (error || !node || typeof node !== 'object')
      return
    if (Array.isArray(node)) {
      node.forEach(visit)
      return
    }
    if (node.a === 1 && Array.isArray(node.k)) {
      if (node.k.length === 0) {
        error = '动画属性关键帧为空'
        return
      }
      const first = node.k[0]
      if (first && typeof first === 'object' && 't' in first) {
        let previous = Number.NEGATIVE_INFINITY
        for (const [index, key] of node.k.entries()) {
          if (!key || typeof key !== 'object' || !Number.isFinite(key.t)) {
            error = `关键帧 ${index} 缺少有效的 t`
            return
          }
          if (key.t <= previous) {
            error = `关键帧时间必须严格递增（第 ${index} 帧 t=${key.t}）`
            return
          }
          // 现有图标数据会用越出 [0, op] 的关键帧时间做层内偏移（播放器会夹取），
          // 因此只要求单调递增且有限，不限制范围。
          if (!isFiniteValue(key.s ?? key.e)) {
            error = `关键帧 ${index} 的值包含非有限数值`
            return
          }
          previous = key.t
        }
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'k' && Array.isArray(value) && value[0] && typeof value[0] === 'object' && 't' in value[0])
        continue
      visit(value)
    }
  }
  visit(animation)
  return error
}

export function validateAnimation(animation) {
  if (!animation || typeof animation !== 'object' || Array.isArray(animation))
    return { ok: false, message: '动画数据必须是对象' }
  if (!Number.isFinite(animation.fr) || animation.fr <= 0)
    return { ok: false, message: 'fr 必须是正数' }
  if (!Number.isFinite(animation.ip) || !Number.isFinite(animation.op) || animation.op <= animation.ip)
    return { ok: false, message: 'ip/op 范围无效' }
  if (!Number.isFinite(animation.w) || animation.w <= 0 || !Number.isFinite(animation.h) || animation.h <= 0)
    return { ok: false, message: 'w/h 必须是正数' }
  if (!Array.isArray(animation.layers) || animation.layers.length === 0)
    return { ok: false, message: 'layers 必须是非空数组' }
  for (const [index, layer] of animation.layers.entries()) {
    if (!layer || typeof layer !== 'object')
      return { ok: false, message: `第 ${index} 层不是对象` }
    if (!Number.isFinite(layer.ty))
      return { ok: false, message: `第 ${index} 层缺少有效的 ty` }
  }
  const shapeError = validateShapeItems(animation, animation.layers)
  if (shapeError)
    return { ok: false, message: shapeError }
  const nonFinite = findNonFinite(animation)
  if (nonFinite)
    return { ok: false, message: `包含非有限数值：${nonFinite}` }
  const keyframeError = validateKeyframeProps(animation)
  if (keyframeError)
    return { ok: false, message: keyframeError }
  return { ok: true }
}

function resolveRecipe(recipe) {
  if (!recipe)
    return null
  if (typeof recipe === 'string') {
    const found = getRecipe(recipe)
    return {
      id: found.id,
      title: found.title,
      restAtEnd: found.restAtEnd,
      startsAtRest: found.startsAtRest,
      restFrame: found.restFrame,
    }
  }
  if (typeof recipe === 'object')
    return { id: recipe.id ?? 'custom', ...recipe }
  return null
}

function maxPathDelta(previous, current) {
  if (!previous || !current)
    return 0
  const setsA = previous.pathSamples ?? []
  const setsB = current.pathSamples ?? []
  if (setsA.length === 0 || setsB.length === 0)
    return 0
  let max = 0
  const pairs = Math.min(setsA.length, setsB.length)
  for (let p = 0; p < pairs; p += 1) {
    const a = setsA[p]
    const b = setsB[p]
    const count = Math.min(a.length, b.length)
    for (let i = 0; i < count; i += 1)
      max = Math.max(max, Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]))
  }
  return max
}

function distinctWithinTolerance(values, tolerance = 0.1) {
  const sorted = [...values].sort((a, b) => a - b)
  let count = 0
  let previous = null
  for (const value of sorted) {
    if (previous === null || value - previous > tolerance) {
      count += 1
      previous = value
    }
  }
  return count
}

function buildResult({ name, recipeInfo, findings, frames, minScore }) {
  const unique = []
  const seen = new Set()
  for (const finding of findings) {
    if (seen.has(finding.code))
      continue
    seen.add(finding.code)
    unique.push(finding)
  }
  const loss = unique.reduce((sum, finding) => sum + finding.weight, 0)
  const score = Math.max(0, 100 - loss)
  const hasError = unique.some(finding => finding.severity === 'error')
  return {
    name,
    recipe: recipeInfo?.id ?? null,
    score,
    passed: !hasError && score >= minScore,
    minScore,
    samples: frames.length,
    findings: unique,
    frames,
  }
}

function makeFinding(code, message, frame) {
  return { code, ...FINDINGS[code], message, ...(frame === undefined ? {} : { frame }) }
}

/**
 * 审计一段 Lottie 动画（生成图标或已有图标）。
 * options: { name, recipe, samples=24, minScore=80 }
 */
export function auditIcon(animation, options = {}) {
  const name = options.name ?? 'icon'
  const minScore = Number.isFinite(options.minScore) ? options.minScore : 80
  const samples = Number.isFinite(options.samples) ? options.samples : 24
  const recipeInfo = resolveRecipe(options.recipe)

  const schema = validateAnimation(animation)
  if (!schema.ok) {
    return buildResult({
      name,
      recipeInfo,
      findings: [makeFinding('error.schema', schema.message)],
      frames: [],
      minScore,
    })
  }

  let rendered
  try {
    rendered = renderFrames(animation, { samples })
  }
  catch (error) {
    return buildResult({
      name,
      recipeInfo,
      findings: [makeFinding('error.render', `播放器渲染失败：${error.message}`)],
      frames: [],
      minScore,
    })
  }

  const frames = []
  try {
    for (const item of rendered) {
      if (/NaN|Infinity|undefined/.test(item.svg))
        throw new Error(`第 ${item.frame} 帧输出包含非有限数值`)
      const stats = analyzeFrame(item.svg, { size: animation.w })
      frames.push({ ...item, ...stats })
    }
  }
  catch (error) {
    return buildResult({
      name,
      recipeInfo,
      findings: [makeFinding('error.render', `帧解析失败：${error.message}`)],
      frames,
      minScore,
    })
  }

  const findings = []
  const size = animation.w
  const lastFrame = frames.at(-1)
  if (!lastFrame || lastFrame.pathCount === 0)
    findings.push(makeFinding('error.empty', '最后一帧没有可见图形', lastFrame?.frame))

  for (const frame of frames) {
    if (!frame.bounds)
      continue
    const [minX, minY, maxX, maxY] = frame.bounds
    if (minX < -0.5 || minY < -0.5 || maxX > size + 0.5 || maxY > size + 0.5) {
      findings.push(makeFinding('warn.outOfBounds', `图形超出 ${size}×${size} 画布：${frame.bounds.map(v => Math.round(v * 100) / 100).join(', ')}`, frame.frame))
      break
    }
  }

  if (lastFrame?.bounds) {
    const center = lastFrame.center
    if (Math.abs(center[0] - size / 2) > size * 0.08 || Math.abs(center[1] - size / 2) > size * 0.08)
      findings.push(makeFinding('warn.offCenter', `末帧内容中心 (${center.map(v => Math.round(v * 100) / 100).join(', ')}) 偏离画布中心`, lastFrame.frame))
    const maxDim = Math.max(lastFrame.size[0], lastFrame.size[1])
    if (maxDim < size * 0.45)
      findings.push(makeFinding('warn.small', `末帧内容最大边 ${maxDim.toFixed(2)} 小于画布的 45%`, lastFrame.frame))
    if (maxDim > size * 0.92)
      findings.push(makeFinding('warn.large', `末帧内容最大边 ${maxDim.toFixed(2)} 大于画布的 92%`, lastFrame.frame))
    if (lastFrame.strokeWidths.length > 0) {
      const kinds = distinctWithinTolerance(lastFrame.strokeWidths)
      const outOfRange = lastFrame.strokeWidths.some(width => width < 1 - 1e-6 || width > 4 + 1e-6)
      if (kinds > 2 || outOfRange)
        findings.push(makeFinding('warn.strokeWidth', `末帧描边宽度种类 ${kinds} 或超出 [1, 4]：${lastFrame.strokeWidths.join(', ')}`, lastFrame.frame))
    }
    if (lastFrame.colors.length > 2)
      findings.push(makeFinding('warn.palette', `末帧颜色超过 2 种：${lastFrame.colors.join(', ')}`, lastFrame.frame))
  }

  if (frames.length >= 2 && frames.every((frame) => {
    if (frame.geometrySignature !== frames[0].geometrySignature)
      return false
    if (!frame.bounds && !frames[0].bounds)
      return true
    if (!frame.bounds || !frames[0].bounds)
      return false
    const BOUNDS_TOLERANCE = 0.05
    return frame.bounds.every((value, index) => Math.abs(value - frames[0].bounds[index]) <= BOUNDS_TOLERANCE)
  })) {
    findings.push(makeFinding('warn.still', '所有采样帧的画布空间几何与样式完全相同'))
  }

  const steps = new Array(frames.length).fill(0)
  for (let i = 1; i < frames.length; i += 1)
    steps[i] = maxPathDelta(frames[i - 1], frames[i])
  for (let i = 2; i <= frames.length - 3; i += 1) {
    const step = steps[i]
    if (step > 2 && step > 4 * Math.max(steps[i - 1], steps[i + 1])) {
      findings.push(makeFinding('warn.jump', `第 ${frames[i].frame} 帧附近位移 ${step.toFixed(2)} 远大于相邻帧`, frames[i].frame))
      break
    }
  }

  if (recipeInfo?.restAtEnd) {
    const peak = Math.max(...steps)
    const lastStep = steps.at(-1) ?? 0
    if (steps.length >= 2 && peak > 0.01 && lastStep > peak * 0.25)
      findings.push(makeFinding('warn.abruptEnd', `最后一步位移 ${lastStep.toFixed(2)} 超过峰值步 ${peak.toFixed(2)} 的 25%`, frames.at(-1).frame))
  }

  if (recipeInfo?.restAtEnd && recipeInfo?.startsAtRest && frames.length >= 2) {
    const first = frames[0]
    const last = frames.at(-1)
    const tolerance = Math.max(0.5, size * 0.02)
    const mismatch = !first.bounds || !last.bounds
      || Math.abs(first.center[0] - last.center[0]) > tolerance
      || Math.abs(first.center[1] - last.center[1]) > tolerance
      || Math.abs(first.size[0] - last.size[0]) > tolerance
      || Math.abs(first.size[1] - last.size[1]) > tolerance
      || maxPathDelta(first, last) > tolerance
    if (mismatch)
      findings.push(makeFinding('warn.notAtRest', '末帧静止姿态与首帧不一致', last.frame))
  }

  return buildResult({ name, recipeInfo, findings, frames, minScore })
}