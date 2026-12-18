/**
 * 把 forge 生成的 Lottie 动画（本包播放器子集）导出成独立的 SMIL 动画 SVG。
 *
 * 导出的文件不依赖任何播放器：双击用浏览器打开就能动，也可以直接内联进 HTML。
 * 只覆盖 forge 的 5 个配方会生成的内容：ty:4 形状层、gr/sh/tm/fl/st/tr，
 * 以及层变换 o/p/r/s 和 trim 的 e 关键帧。
 */

const LINE_CAPS = ['', 'butt', 'round', 'square']
const LINE_JOINS = ['', 'miter', 'round', 'bevel']
const LINEAR = '0 0 1 1'

const fmt = (value, digits = 3) => {
  const rounded = Number(Number(value).toFixed(digits))
  return Object.is(rounded, -0) ? '0' : String(rounded)
}

function keysOf(prop) {
  return prop && prop.a === 1 && Array.isArray(prop.k) ? prop.k : null
}

function colorOf(color) {
  const channels = color.slice(0, 3).map(value => Math.round(value * 255))
  // 纯黑用 currentColor：内联到页面里时能跟着文字颜色走
  if (channels.every(value => value === 0))
    return 'currentColor'
  return `rgb(${channels.join(',')})`
}

function shapePathData(shape) {
  const k = shape.ks?.k
  if (!k || !Array.isArray(k.v) || k.v.length === 0)
    return ''
  const { v, i, o } = k
  let d = `M${fmt(v[0][0])} ${fmt(v[0][1])}`
  for (let index = 1; index < v.length; index += 1) {
    const c1 = [v[index - 1][0] + o[index - 1][0], v[index - 1][1] + o[index - 1][1]]
    const c2 = [v[index][0] + i[index][0], v[index][1] + i[index][1]]
    d += `C${fmt(c1[0])} ${fmt(c1[1])} ${fmt(c2[0])} ${fmt(c2[1])} ${fmt(v[index][0])} ${fmt(v[index][1])}`
  }
  if (k.c) {
    const last = v.length - 1
    const c1 = [v[last][0] + o[last][0], v[last][1] + o[last][1]]
    const c2 = [v[0][0] + i[0][0], v[0][1] + i[0][1]]
    d += `C${fmt(c1[0])} ${fmt(c1[1])} ${fmt(c2[0])} ${fmt(c2[1])} ${fmt(v[0][0])} ${fmt(v[0][1])}Z`
  }
  return d
}

function splineOf(key) {
  const { o, i } = key
  if (!o || !i || !Array.isArray(o.x) || !Array.isArray(i.x) || !Array.isArray(o.y) || !Array.isArray(i.y))
    return LINEAR
  return [o.x[0], o.y[0], i.x[0], i.y[0]].map(value => fmt(value, 4)).join(' ')
}

/**
 * 把 Lottie 关键帧数组转成 SMIL 的 values / keyTimes / keySplines：
 * - 时间按 totalFrames 归一化到 [0, 1]；
 * - 保持关键帧（h: 1）到下一帧前保持旧值再瞬间切换；
 * - 末尾补一段到 1 的停留，覆盖到 op 的最后一帧。
 */
function smilTiming(keyframes, totalFrames, format) {
  const norm = frame => frame / totalFrames
  const intervals = []
  const first = keyframes[0]
  const firstTime = norm(first.t)
  if (firstTime > 0)
    intervals.push({ from: 0, to: firstTime, a: format(first.s), b: format(first.s), spline: LINEAR })

  for (let index = 0; index < keyframes.length - 1; index += 1) {
    const key = keyframes[index]
    const next = keyframes[index + 1]
    const a = format(key.s)
    const b = format(next.s)
    const from = norm(key.t)
    const to = norm(next.t)
    if (key.h === 1) {
      const step = Math.min(0.002, (to - from) / 4)
      intervals.push({ from, to: to - step, a, b: a, spline: LINEAR })
      intervals.push({ from: to - step, to, a, b, spline: LINEAR })
    }
    else {
      intervals.push({ from, to, a, b, spline: splineOf(key) })
    }
  }

  const last = keyframes.at(-1)
  const lastTime = norm(last.t)
  if (lastTime < 1) {
    const value = format(last.s)
    intervals.push({ from: lastTime, to: 1, a: value, b: value, spline: LINEAR })
  }
  if (intervals.length === 0)
    return { values: format(first.s), keyTimes: '0;1', keySplines: LINEAR }

  const values = []
  const keyTimes = []
  const keySplines = []
  for (const interval of intervals) {
    if (keyTimes.length === 0) {
      values.push(interval.a)
      keyTimes.push(interval.from)
    }
    values.push(interval.b)
    keyTimes.push(interval.to)
    keySplines.push(interval.spline)
  }
  return {
    values: values.join(';'),
    keyTimes: keyTimes.map(time => fmt(Math.min(1, Math.max(0, time)), 5)).join(';'),
    keySplines: keySplines.join(';'),
  }
}

function timingAttributes(timing, dur, repeat) {
  // 先把 keyTimes/keySplines 算好；SMIL 属性值内部含分号，不能放 XML 转义
  return `values="${timing.values}" keyTimes="${timing.keyTimes}" keySplines="${timing.keySplines}" calcMode="spline" dur="${dur}" begin="0s" ${repeat}`
}

function animateTransformXml(type, timing, dur, repeat) {
  return `<animateTransform attributeName="transform" type="${type}" ${timingAttributes(timing, dur, repeat)}/>`
}

function animateXml(attributeName, timing, dur, repeat) {
  return `<animate attributeName="${attributeName}" ${timingAttributes(timing, dur, repeat)}/>`
}

function styleAttributes(style) {
  if (style.ty === 'fl') {
    const attrs = [`fill="${colorOf(style.c.k)}"`]
    const opacity = style.o?.k ?? 100
    if (opacity !== 100)
      attrs.push(`fill-opacity="${fmt(opacity / 100)}"`)
    if (style.r === 2)
      attrs.push('fill-rule="evenodd"')
    return attrs.join(' ')
  }
  const attrs = ['fill="none"', `stroke="${colorOf(style.c.k)}"`]
  const opacity = style.o?.k ?? 100
  if (opacity !== 100)
    attrs.push(`stroke-opacity="${fmt(opacity / 100)}"`)
  attrs.push(`stroke-width="${fmt(style.w?.k ?? 1)}"`)
  attrs.push(`stroke-linecap="${LINE_CAPS[style.lc ?? 2] ?? 'round'}"`)
  attrs.push(`stroke-linejoin="${LINE_JOINS[style.lj ?? 2] ?? 'round'}"`)
  if ((style.lj ?? 2) === 1)
    attrs.push(`stroke-miterlimit="${fmt(style.ml ?? 4)}"`)
  return attrs.join(' ')
}

function groupSvg(group, ctx) {
  const items = group.it ?? []
  const shapes = items.filter(item => item.ty === 'sh')
  const trim = items.find(item => item.ty === 'tm')
  // 播放器从 it 末尾往前创建样式节点，DOM 顺序是 it 里样式的逆序
  const styles = [...items].reverse().filter(item => item.ty === 'fl' || item.ty === 'st')
  if (shapes.length === 0 || styles.length === 0)
    return ''
  const trimKeys = trim ? keysOf(trim.e) : null
  let out = ''
  for (const style of styles) {
    const attrs = styleAttributes(style)
    if (trim) {
      // 绘制动画：每个子路径各自从 1 画到 0（与播放器逐个 sh 裁剪一致）
      const timing = trimKeys ? smilTiming(trimKeys, ctx.totalFrames, value => fmt(1 - value[0] / 100)) : null
      const staticOffset = !timing && typeof trim.e?.k === 'number' ? fmt(1 - trim.e.k / 100) : '0'
      for (const shape of shapes) {
        const d = shapePathData(shape)
        if (!d)
          continue
        const animate = timing ? animateXml('stroke-dashoffset', timing, ctx.dur, ctx.repeat) : ''
        out += `<path d="${d}" ${attrs} pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${staticOffset}">${animate}</path>`
      }
    }
    else {
      const d = shapes.map(shapePathData).filter(Boolean).join(' ')
      if (d)
        out += `<path d="${d}" ${attrs}/>`
    }
  }
  return out
}

function layerSvg(layer, ctx) {
  const content = (layer.shapes ?? []).map(group => groupSvg(group, ctx)).join('')
  if (!content)
    return ''
  const ks = layer.ks ?? {}
  let html = content

  // 从里往外套：T(-a) ← scale ← rotate ← T(p) ← opacity（与播放器矩阵 T(p)·R·S·T(-a) 一致）
  const anchor = Array.isArray(ks.a?.k) ? ks.a.k : [0, 0, 0]
  if (anchor[0] !== 0 || anchor[1] !== 0)
    html = `<g transform="translate(${fmt(-anchor[0])} ${fmt(-anchor[1])})">${html}</g>`

  const scaleKeys = keysOf(ks.s)
  if (scaleKeys) {
    const timing = smilTiming(scaleKeys, ctx.totalFrames, value => `${fmt(value[0] / 100)} ${fmt(value[1] / 100)}`)
    html = `<g>${animateTransformXml('scale', timing, ctx.dur, ctx.repeat)}${html}</g>`
  }
  else if (Array.isArray(ks.s?.k) && (ks.s.k[0] !== 100 || ks.s.k[1] !== 100)) {
    html = `<g transform="scale(${fmt(ks.s.k[0] / 100)} ${fmt(ks.s.k[1] / 100)})">${html}</g>`
  }

  const rotateKeys = keysOf(ks.r)
  if (rotateKeys) {
    const timing = smilTiming(rotateKeys, ctx.totalFrames, value => fmt(value[0]))
    html = `<g>${animateTransformXml('rotate', timing, ctx.dur, ctx.repeat)}${html}</g>`
  }
  else if (typeof ks.r?.k === 'number' && ks.r.k !== 0) {
    html = `<g transform="rotate(${fmt(ks.r.k)})">${html}</g>`
  }

  const positionKeys = keysOf(ks.p)
  if (positionKeys) {
    const timing = smilTiming(positionKeys, ctx.totalFrames, value => `${fmt(value[0])} ${fmt(value[1])}`)
    html = `<g>${animateTransformXml('translate', timing, ctx.dur, ctx.repeat)}${html}</g>`
  }
  else if (Array.isArray(ks.p?.k) && (ks.p.k[0] !== 0 || ks.p.k[1] !== 0)) {
    html = `<g transform="translate(${fmt(ks.p.k[0])} ${fmt(ks.p.k[1])})">${html}</g>`
  }

  const opacityKeys = keysOf(ks.o)
  if (opacityKeys) {
    const timing = smilTiming(opacityKeys, ctx.totalFrames, value => fmt(value[0] / 100))
    html = `<g>${animateXml('opacity', timing, ctx.dur, ctx.repeat)}${html}</g>`
  }
  else if (typeof ks.o?.k === 'number' && ks.o.k !== 100) {
    html = `<g opacity="${fmt(ks.o.k / 100)}">${html}</g>`
  }
  return html
}

/**
 * 把 Lottie 动画对象导成独立的 SMIL 动画 SVG 字符串。
 * @param {object} animation forge 生成的 LottieAnimationData
 * @param {{ loop?: boolean }} options loop 默认 true（无限循环）
 */
export function animationToAnimatedSvg(animation, { loop = true } = {}) {
  if (!animation || !Array.isArray(animation.layers))
    throw new Error('animation 数据不完整，无法导出 SVG')
  const { w, h, fr = 30, ip = 0, op } = animation
  const totalFrames = op - ip
  if (!Number.isFinite(totalFrames) || totalFrames <= 0)
    throw new Error('动画总帧数无效，无法导出 SVG')
  const ctx = {
    totalFrames,
    dur: `${fmt(totalFrames / fr, 4)}s`,
    repeat: loop ? 'repeatCount="indefinite"' : 'fill="freeze"'
  }
  // Lottie 里 layers[0] 在最上层；SVG 里后画的元素在上层，所以倒序输出
  const body = [...animation.layers]
    .reverse()
    .map(layer => layerSvg(layer, ctx))
    .filter(Boolean)
    .join('\n')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n${body}\n</svg>\n`
}