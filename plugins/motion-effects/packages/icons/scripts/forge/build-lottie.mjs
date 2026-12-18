import { animatedProp, staticProp } from './lottie-keyframes.mjs'
import { maxAmplitude, MIN_AMPLITUDE_RATIO } from './headroom.mjs'
import { getRecipe } from './recipes/index.mjs'

const LINE_CAPS = { butt: 1, round: 2, square: 3 }
const LINE_JOINS = { miter: 1, round: 2, bevel: 3 }
const FILL_RULES = { nonzero: 1, evenodd: 2 }

/** 顶点坐标保留 3 位小数：既不改变画面（播放器只输出 2 位），又能让图标数据小一半 */
function cloneArray(points) {
  return points.map(point => [Number(point[0].toFixed(3)) || 0, Number(point[1].toFixed(3)) || 0])
}

function buildShapeItems(path) {
  return path.subpaths.map((subpath, index) => ({
    ty: 'sh',
    ind: index,
    ks: {
      a: 0,
      k: {
        c: subpath.closed,
        v: cloneArray(subpath.vertices.map(vertex => vertex.v)),
        i: cloneArray(subpath.vertices.map(vertex => vertex.i)),
        o: cloneArray(subpath.vertices.map(vertex => vertex.o)),
      },
    },
  }))
}

/** 把 [r, g, b, a] 拆成播放器的写法：颜色进 c，不透明度进 o */
function paint(color, extra) {
  const [r, g, b, alpha = 1] = color
  return {
    c: { a: 0, k: [r, g, b, 1] },
    o: { a: 0, k: alpha * 100 },
    ...extra,
  }
}

function buildStyleItems(style) {
  // 播放器从 it 末尾向前创建样式节点，先创建的先绘制：
  // 存放顺序 st、fl 时描边在填充之上；paint-order="stroke" 时反过来，描边垫在填充下面。
  const stroke = style.stroke
    ? { ty: 'st', ...paint(style.stroke, {
        w: { a: 0, k: style.strokeWidth },
        lc: LINE_CAPS[style.lineCap] ?? 2,
        lj: LINE_JOINS[style.lineJoin] ?? 2,
        ml: style.miterLimit ?? 4,
      }) }
    : null
  const fill = style.fill
    ? { ty: 'fl', ...paint(style.fill, { r: FILL_RULES[style.fillRule] ?? 1 }) }
    : null
  return (style.paintOrder === 'stroke-first' ? [fill, stroke] : [stroke, fill]).filter(Boolean)
}

function buildLayer(path, index, op, recipe, pivot = [(path.bbox[0] + path.bbox[2]) / 2, (path.bbox[1] + path.bbox[3]) / 2]) {
  const shapes = buildShapeItems(path)
  const trim = recipe.usesTrim
    ? { ty: 'tm', s: staticProp(0), e: staticProp(0), o: staticProp(0), m: 1 }
    : undefined
  const styles = buildStyleItems(path.style)
  const group = {
    ty: 'gr',
    nm: path.name,
    it: [
      ...shapes,
      ...(trim ? [trim] : []),
      ...styles,
      {
        ty: 'tr',
        p: staticProp([0, 0]),
        a: staticProp([0, 0]),
        s: staticProp([100, 100]),
        r: staticProp(0),
        o: staticProp(100),
        sk: staticProp(0),
        sa: staticProp(0),
      },
    ],
  }
  const layer = {
    ty: 4,
    ind: index + 1,
    nm: path.name,
    sr: 1,
    ao: 0,
    ip: 0,
    op,
    st: 0,
    bm: 0,
    ks: {
      o: staticProp(100),
      r: staticProp(0),
      p: staticProp([pivot[0], pivot[1], 0]),
      a: staticProp([pivot[0], pivot[1], 0]),
      s: staticProp([100, 100, 100]),
    },
    shapes: [group],
  }
  return { layer, group, trim, pivot }
}

function validateSource(source) {
  if (!source || !Array.isArray(source.paths) || source.paths.length === 0)
    throw new Error('SVG 源数据为空，无法生成动画')
  if (!Number.isFinite(source.size) || source.size <= 0)
    throw new Error('SVG 画布尺寸无效')
}

export function buildForgeAnimation(source, options = {}) {
  validateSource(source)
  const recipe = getRecipe(options.recipe)
  const duration = options.duration ?? recipe.defaultDuration
  if (!Number.isFinite(duration) || duration <= 0)
    throw new Error(`duration 必须是正数（秒），收到 ${options.duration}`)
  const stagger = options.stagger ?? recipe.defaultStagger ?? 1
  if (!Number.isFinite(stagger) || stagger < 0)
    throw new Error(`stagger 必须是非负数（帧），收到 ${options.stagger}`)
  const staggerFrames = Math.round(stagger)
  let amount = null
  if (recipe.defaultAmplitude !== null && recipe.defaultAmplitude !== undefined) {
    amount = options.amplitude ?? recipe.defaultAmplitude
    if (!Number.isFinite(amount))
      throw new TypeError(`amplitude 必须是有限数值，收到 ${options.amplitude}`)
    // 负幅度会让图层镜像翻转，而且从包围盒上审计不出来
    if (amount < 0)
      throw new RangeError(`amplitude 必须是非负数，收到 ${amount}`)
  }
  else if (options.amplitude !== undefined && options.amplitude !== null) {
    if (!Number.isFinite(options.amplitude))
      throw new TypeError(`amplitude 必须是有限数值，收到 ${options.amplitude}`)
  }

  if (recipe.requiresStroke) {
    for (const path of source.paths) {
      if (!path.style.stroke || path.style.fill)
        throw new Error('draw 配方仅支持纯描边 SVG（fill="none" 且有 stroke），请改用 pop 或先移除填充')
    }
  }

  const durationFrames = Math.max(2, Math.round(duration * 30))
  const layerCount = source.paths.length
  // 入场配方（draw/pop）先保持 1 帧完整姿态：AnimatedIcon 停在第 0 帧时图标可见
  const leadFrames = recipe.enters ? 1 : 0
  const op = leadFrames + durationFrames + Math.max(0, layerCount - 1) * staggerFrames
  // 刚性配方（bounce/pulse/swing）所有图层共用整个图标外接框的中心：部件之间不会错位
  const iconBounds = source.paths.reduce(
    (bounds, path) => [
      Math.min(bounds[0], path.bbox[0]),
      Math.min(bounds[1], path.bbox[1]),
      Math.max(bounds[2], path.bbox[2]),
      Math.max(bounds[3], path.bbox[3]),
    ],
    [...source.paths[0].bbox],
  )
  const iconPivot = [(iconBounds[0] + iconBounds[2]) / 2, (iconBounds[1] + iconBounds[3]) / 2]
  // 幅度收敛到图形周围留白能容纳的范围：超出画布的运动会被播放器裁掉
  const requestedAmplitude = amount
  if (amount > 0) {
    const limit = maxAmplitude({
      recipeId: recipe.id,
      paths: source.paths,
      size: source.size,
      iconBounds,
      iconPivot,
      requested: amount,
    })
    amount = Math.min(amount, limit)
    if (amount < requestedAmplitude * MIN_AMPLITUDE_RATIO) {
      throw new Error(
        `画布留白不足：${recipe.title}幅度 ${requestedAmplitude} 最多只能到 ${Number(amount.toFixed(2))}，`
        + '超出画布的部分会被裁掉；请给 SVG 留边，或用 --inset <百分比> 预留安全区',
      )
    }
  }
  const built = source.paths.map((path, index) => {
    const result = buildLayer(path, index, op, recipe, recipe.rigid ? iconPivot : undefined)
    recipe.build({
      layer: result.layer,
      group: result.group,
      trim: result.trim,
      path,
      pivot: result.pivot,
      lead: leadFrames,
      delay: leadFrames + index * staggerFrames,
      durationFrames,
      amount,
      layerIndex: index,
      layerCount,
      source,
    })
    return result.layer
  })

  const animation = {
    fr: 30,
    ip: 0,
    op,
    w: source.size,
    h: source.size,
    layers: built.reverse(),
  }
  return {
    animation,
    recipeMeta: {
      id: recipe.id,
      title: recipe.title,
      durationFrames,
      leadFrames,
      stagger: staggerFrames,
      layers: layerCount,
      op,
      pivot: recipe.rigid ? 'icon' : 'layer',
      amplitude: amount,
      requestedAmplitude,
      clamped: requestedAmplitude !== null && amount < requestedAmplitude,
      restFrame: recipe.restFrame,
      restAtEnd: recipe.restAtEnd,
      startsAtRest: recipe.startsAtRest,
    },
  }
}

export { animatedProp }