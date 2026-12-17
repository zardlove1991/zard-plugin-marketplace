import { animatedProp, staticProp } from './lottie-keyframes.mjs'
import { getRecipe } from './recipes/index.mjs'

const LINE_CAPS = { butt: 1, round: 2, square: 3 }
const LINE_JOINS = { miter: 1, round: 2, bevel: 3 }
const FILL_RULES = { nonzero: 1, evenodd: 2 }

function cloneArray(points) {
  return points.map(point => [Number(point[0]), Number(point[1])])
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

function buildStyleItems(style) {
  // 播放器从 it 末尾向前创建样式节点，先创建的先绘制；
  // 因此按 st、fl 顺序存放，最终 DOM 中 stroke 在 fill 之上。
  const items = []
  if (style.stroke) {
    const [r, g, b, alpha = 1] = style.stroke
    items.push({
      ty: 'st',
      c: { a: 0, k: [r, g, b, 1] },
      o: { a: 0, k: alpha * 100 },
      w: { a: 0, k: style.strokeWidth },
      lc: LINE_CAPS[style.lineCap] ?? 2,
      lj: LINE_JOINS[style.lineJoin] ?? 2,
      ml: 4,
    })
  }
  if (style.fill) {
    const [r, g, b, alpha = 1] = style.fill
    items.push({
      ty: 'fl',
      c: { a: 0, k: [r, g, b, 1] },
      o: { a: 0, k: alpha * 100 },
      r: FILL_RULES[style.fillRule] ?? 1,
    })
  }
  return items
}

function buildLayer(path, index, op, recipe) {
  const [minX, minY, maxX, maxY] = path.bbox
  const pivot = [(minX + maxX) / 2, (minY + maxY) / 2]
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
  const stagger = options.stagger ?? 1
  if (!Number.isFinite(stagger) || stagger < 0)
    throw new Error(`stagger 必须是非负数（帧），收到 ${options.stagger}`)
  const staggerFrames = Math.round(stagger)
  let amount = null
  if (recipe.defaultAmplitude !== null && recipe.defaultAmplitude !== undefined) {
    amount = options.amplitude ?? recipe.defaultAmplitude
    if (!Number.isFinite(amount))
      throw new TypeError(`amplitude 必须是有限数值，收到 ${options.amplitude}`)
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
  const op = durationFrames + Math.max(0, layerCount - 1) * staggerFrames
  const built = source.paths.map((path, index) => {
    const result = buildLayer(path, index, op, recipe)
    recipe.build({
      layer: result.layer,
      group: result.group,
      trim: result.trim,
      path,
      pivot: result.pivot,
      delay: index * staggerFrames,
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
      stagger: staggerFrames,
      layers: layerCount,
      op,
      amplitude: amount,
      restFrame: recipe.restFrame,
      restAtEnd: recipe.restAtEnd,
      startsAtRest: recipe.startsAtRest,
    },
  }
}

export { animatedProp }