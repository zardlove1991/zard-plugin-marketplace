const KAPPA = 0.5522847498
const TAU = Math.PI * 2
const EPSILON = 1e-6

function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

function createBuilder(start) {
  const vertices = [{ v: [...start], i: [0, 0], o: [0, 0] }]
  let closed = false
  return {
    get current() {
      return vertices.at(-1).v
    },
    get first() {
      return vertices[0].v
    },
    get length() {
      return vertices.length
    },
    get vertices() {
      return vertices
    },
    get closed() {
      return closed
    },
    set closed(value) {
      closed = value
    },
    lineTo(point) {
      if (distance(vertices.at(-1).v, point) < EPSILON)
        return
      vertices.at(-1).o = [0, 0]
      vertices.push({ v: [...point], i: [0, 0], o: [0, 0] })
    },
    cubicTo(c1, c2, point) {
      const from = vertices.at(-1)
      from.o = [c1[0] - from.v[0], c1[1] - from.v[1]]
      vertices.push({
        v: [...point],
        i: [c2[0] - point[0], c2[1] - point[1]],
        o: [0, 0],
      })
    },
    close() {
      if (vertices.length < 2) {
        closed = true
        return
      }
      const last = vertices.at(-1)
      if (distance(last.v, vertices[0].v) < 1e-4) {
        const removed = vertices.pop()
        vertices[0].i = [...removed.i]
      }
      else {
        last.o = [0, 0]
        vertices[0].i = [0, 0]
      }
      closed = true
    },
  }
}

function tokenize(d) {
  if (typeof d !== 'string')
    throw new TypeError('SVG path data must be a string')
  const tokens = []
  const regex = /[a-zA-Z]|[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/g
  let match = regex.exec(d)
  let lastIndex = 0
  while (match) {
    const gap = d.slice(lastIndex, match.index)
    if (!/^[\s,]*$/.test(gap))
      throw new SyntaxError(`Unexpected SVG path token near "${d.slice(lastIndex, match.index + 8)}"`)
    tokens.push(match[0])
    lastIndex = regex.lastIndex
    match = regex.exec(d)
  }
  if (!/^[\s,]*$/.test(d.slice(lastIndex)))
    throw new SyntaxError(`Unexpected SVG path data near "${d.slice(lastIndex)}"`)
  return tokens
}

const COMMANDS = new Set('MmLlHhVvCcSsQqTtAaZz'.split(''))

function isCommand(token) {
  return token.length === 1 && /[a-zA-Z]/.test(token)
}

function arcToCubics(start, rx, ry, rotationDeg, largeArc, sweep, end) {
  const [x1, y1] = start
  const [x2, y2] = end
  if (distance(start, end) < EPSILON)
    return []
  rx = Math.abs(rx)
  ry = Math.abs(ry)
  if (rx < EPSILON || ry < EPSILON)
    return [{ c1: start, c2: end, to: end }]

  const phi = (rotationDeg * Math.PI) / 180
  const cosPhi = Math.cos(phi)
  const sinPhi = Math.sin(phi)
  const dx = (x1 - x2) / 2
  const dy = (y1 - y2) / 2
  const x1p = cosPhi * dx + sinPhi * dy
  const y1p = -sinPhi * dx + cosPhi * dy
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
  if (lambda > 1) {
    const scale = Math.sqrt(lambda)
    rx *= scale
    ry *= scale
  }
  const rx2 = rx * rx
  const ry2 = ry * ry
  const numerator = rx2 * ry2 - rx2 * y1p * y1p - ry2 * x1p * x1p
  const denominator = rx2 * y1p * y1p + ry2 * x1p * x1p
  const sign = largeArc === sweep ? -1 : 1
  const coef = denominator === 0
    ? 0
    : sign * Math.sqrt(Math.max(0, numerator / denominator))
  const cxp = (coef * rx * y1p) / ry
  const cyp = (-coef * ry * x1p) / rx
  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2

  const vectorAngle = (ux, uy, vx, vy) => {
    const dot = ux * vx + uy * vy
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy)
    if (len === 0)
      return 0
    const ratio = Math.max(-1, Math.min(1, dot / len))
    const angle = Math.acos(ratio)
    return ux * vy - uy * vx < 0 ? -angle : angle
  }
  const ux = (x1p - cxp) / rx
  const uy = (y1p - cyp) / ry
  const vx = (-x1p - cxp) / rx
  const vy = (-y1p - cyp) / ry
  const theta1 = vectorAngle(1, 0, ux, uy)
  let deltaTheta = vectorAngle(ux, uy, vx, vy)
  if (!sweep && deltaTheta > 0)
    deltaTheta -= TAU
  else if (sweep && deltaTheta < 0)
    deltaTheta += TAU

  const segmentCount = Math.max(1, Math.ceil(Math.abs(deltaTheta) / (Math.PI / 2)))
  const step = deltaTheta / segmentCount
  const alpha = (4 / 3) * Math.tan(step / 4)
  const pointAt = (theta) => {
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)
    return [
      cx + cosPhi * rx * cos - sinPhi * ry * sin,
      cy + sinPhi * rx * cos + cosPhi * ry * sin,
    ]
  }
  const derivativeAt = (theta) => {
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)
    return [
      -cosPhi * rx * sin - sinPhi * ry * cos,
      -sinPhi * rx * sin + cosPhi * ry * cos,
    ]
  }

  const segments = []
  let theta = theta1
  for (let i = 0; i < segmentCount; i += 1) {
    const nextTheta = theta + step
    const p1 = i === 0 ? start : pointAt(theta)
    const p2 = i === segmentCount - 1 ? end : pointAt(nextTheta)
    const d1 = derivativeAt(theta)
    const d2 = derivativeAt(nextTheta)
    segments.push({
      c1: [p1[0] + alpha * d1[0], p1[1] + alpha * d1[1]],
      c2: [p2[0] - alpha * d2[0], p2[1] - alpha * d2[1]],
      to: p2,
    })
    theta = nextTheta
  }
  return segments
}

function midpointControl(from, control, to) {
  return {
    c1: [from[0] + (2 / 3) * (control[0] - from[0]), from[1] + (2 / 3) * (control[1] - from[1])],
    c2: [to[0] + (2 / 3) * (control[0] - to[0]), to[1] + (2 / 3) * (control[1] - to[1])],
  }
}

export function parseSvgPath(d) {
  const tokens = tokenize(d)
  const subpaths = []
  let builder = null
  let cx = 0
  let cy = 0
  let startX = 0
  let startY = 0
  let prevCommand = ''
  let lastCubicControl = null
  let lastQuadControl = null
  let index = 0

  const pushBuilder = () => {
    if (builder && builder.length > 1)
      subpaths.push({ closed: builder.closed, vertices: builder.vertices })
    builder = null
  }
  const ensureBuilder = () => {
    if (!builder) {
      builder = createBuilder([cx, cy])
      startX = cx
      startY = cy
    }
    return builder
  }
  const nextNumber = (label) => {
    const token = tokens[index]
    if (token === undefined || isCommand(token))
      throw new SyntaxError(`Missing number for ${label} command`)
    index += 1
    const value = Number(token)
    if (!Number.isFinite(value))
      throw new SyntaxError(`Invalid number "${token}" for ${label} command`)
    return value
  }
  const nextFlag = (label) => {
    const token = tokens[index]
    if (token === undefined || isCommand(token))
      throw new SyntaxError(`Missing flag for ${label} command`)
    if (token[0] !== '0' && token[0] !== '1')
      throw new SyntaxError(`Arc flag must be 0 or 1, got "${token}"`)
    const flag = token[0] === '1'
    if (token.length === 1)
      index += 1
    else
      tokens[index] = token.slice(1)
    return flag
  }

  while (index < tokens.length) {
    const token = tokens[index]
    if (isCommand(token)) {
      if (!COMMANDS.has(token))
        throw new SyntaxError(`Unsupported SVG path command "${token}"`)
      index += 1
      if (token === 'Z' || token === 'z') {
        if (builder) {
          builder.close()
          pushBuilder()
        }
        cx = startX
        cy = startY
        prevCommand = 'Z'
        lastCubicControl = null
        lastQuadControl = null
        continue
      }
    }
    else if (prevCommand === '') {
      throw new SyntaxError('SVG path must start with a moveto command')
    }

    let explicitCommand = null
    if (isCommand(token)) {
      explicitCommand = token
    }
    else if (prevCommand === 'M') {
      explicitCommand = 'L'
    }
    else if (prevCommand === 'm') {
      explicitCommand = 'l'
    }
    else if (prevCommand === 'Z' || prevCommand === 'z') {
      throw new SyntaxError('SVG path after close must start with a moveto command')
    }
    else {
      explicitCommand = prevCommand
    }

    const command = explicitCommand
    const relative = command === command.toLowerCase()
    const upper = command.toUpperCase()
    const ox = relative ? cx : 0
    const oy = relative ? cy : 0

    switch (upper) {
      case 'M': {
        const x = ox + nextNumber(command)
        const y = oy + nextNumber(command)
        pushBuilder()
        builder = createBuilder([x, y])
        cx = x
        cy = y
        startX = x
        startY = y
        prevCommand = command
        lastCubicControl = null
        lastQuadControl = null
        break
      }
      case 'L': {
        const x = ox + nextNumber(command)
        const y = oy + nextNumber(command)
        const currentBuilder = ensureBuilder()
        currentBuilder.lineTo([x, y])
        cx = x
        cy = y
        prevCommand = command
        lastCubicControl = null
        lastQuadControl = null
        break
      }
      case 'H': {
        const x = (relative ? cx : 0) + nextNumber(command)
        const currentBuilder = ensureBuilder()
        currentBuilder.lineTo([x, cy])
        cx = x
        prevCommand = command
        lastCubicControl = null
        lastQuadControl = null
        break
      }
      case 'V': {
        const y = (relative ? cy : 0) + nextNumber(command)
        const currentBuilder = ensureBuilder()
        currentBuilder.lineTo([cx, y])
        cy = y
        prevCommand = command
        lastCubicControl = null
        lastQuadControl = null
        break
      }
      case 'C': {
        const x1 = ox + nextNumber(command)
        const y1 = oy + nextNumber(command)
        const x2 = ox + nextNumber(command)
        const y2 = oy + nextNumber(command)
        const x = ox + nextNumber(command)
        const y = oy + nextNumber(command)
        const currentBuilder = ensureBuilder()
        currentBuilder.cubicTo([x1, y1], [x2, y2], [x, y])
        cx = x
        cy = y
        lastCubicControl = [x2, y2]
        lastQuadControl = null
        prevCommand = command
        break
      }
      case 'S': {
        const x2 = ox + nextNumber(command)
        const y2 = oy + nextNumber(command)
        const x = ox + nextNumber(command)
        const y = oy + nextNumber(command)
        const reflected = lastCubicControl && /[CcSs]/.test(prevCommand)
          ? [2 * cx - lastCubicControl[0], 2 * cy - lastCubicControl[1]]
          : [cx, cy]
        const currentBuilder = ensureBuilder()
        currentBuilder.cubicTo(reflected, [x2, y2], [x, y])
        cx = x
        cy = y
        lastCubicControl = [x2, y2]
        lastQuadControl = null
        prevCommand = command
        break
      }
      case 'Q': {
        const qx = ox + nextNumber(command)
        const qy = oy + nextNumber(command)
        const x = ox + nextNumber(command)
        const y = oy + nextNumber(command)
        const { c1, c2 } = midpointControl([cx, cy], [qx, qy], [x, y])
        const currentBuilder = ensureBuilder()
        currentBuilder.cubicTo(c1, c2, [x, y])
        cx = x
        cy = y
        lastQuadControl = [qx, qy]
        lastCubicControl = null
        prevCommand = command
        break
      }
      case 'T': {
        const x = ox + nextNumber(command)
        const y = oy + nextNumber(command)
        const control = lastQuadControl && /[QqTt]/.test(prevCommand)
          ? [2 * cx - lastQuadControl[0], 2 * cy - lastQuadControl[1]]
          : [cx, cy]
        const { c1, c2 } = midpointControl([cx, cy], control, [x, y])
        const currentBuilder = ensureBuilder()
        currentBuilder.cubicTo(c1, c2, [x, y])
        cx = x
        cy = y
        lastQuadControl = control
        lastCubicControl = null
        prevCommand = command
        break
      }
      case 'A': {
        const rx = nextNumber(command)
        const ry = nextNumber(command)
        const rotation = nextNumber(command)
        const largeArc = nextFlag(command)
        const sweep = nextFlag(command)
        const x = ox + nextNumber(command)
        const y = oy + nextNumber(command)
        const currentBuilder = ensureBuilder()
        const segments = arcToCubics([cx, cy], rx, ry, rotation, largeArc, sweep, [x, y])
        if (segments.length === 0) {
          currentBuilder.lineTo([x, y])
        }
        else {
          for (const segment of segments)
            currentBuilder.cubicTo(segment.c1, segment.c2, segment.to)
        }
        cx = x
        cy = y
        lastCubicControl = null
        lastQuadControl = null
        prevCommand = command
        break
      }
      default:
        throw new SyntaxError(`Unsupported SVG path command "${command}"`)
    }
  }
  pushBuilder()
  return subpaths
}

function numberAttr(value, fallback = 0) {
  if (value === undefined || value === null || value === '')
    return fallback
  const parsed = Number(value)
  if (!Number.isFinite(parsed))
    throw new SyntaxError(`Invalid SVG number "${value}"`)
  return parsed
}

function parsePoints(points) {
  if (!points)
    return []
  const numbers = String(points).trim().split(/[\s,]+/).filter(Boolean).map(Number)
  if (numbers.length % 2 !== 0 || numbers.some(n => !Number.isFinite(n)))
    throw new SyntaxError(`Invalid SVG points "${points}"`)
  const result = []
  for (let i = 0; i < numbers.length; i += 2)
    result.push([numbers[i], numbers[i + 1]])
  return result
}

function ellipseSubpath(cx, cy, rx, ry) {
  const builder = createBuilder([cx, cy - ry])
  const k = KAPPA
  builder.cubicTo([cx + rx * k, cy - ry], [cx + rx, cy - ry * k], [cx + rx, cy])
  builder.cubicTo([cx + rx, cy + ry * k], [cx + rx * k, cy + ry], [cx, cy + ry])
  builder.cubicTo([cx - rx * k, cy + ry], [cx - rx, cy + ry * k], [cx - rx, cy])
  builder.cubicTo([cx - rx, cy - ry * k], [cx - rx * k, cy - ry], [cx, cy - ry])
  builder.close()
  return [{ closed: true, vertices: builder.vertices }]
}

export function shapeToSubpaths(tag, attrs = {}) {
  switch (tag) {
    case 'path':
      return parseSvgPath(attrs.d ?? '')
    case 'rect': {
      const x = numberAttr(attrs.x)
      const y = numberAttr(attrs.y)
      const width = numberAttr(attrs.width)
      const height = numberAttr(attrs.height)
      if (width <= 0 || height <= 0)
        return []
      let rx = numberAttr(attrs.rx, attrs.ry !== undefined ? numberAttr(attrs.ry) : 0)
      let ry = numberAttr(attrs.ry, attrs.rx !== undefined ? numberAttr(attrs.rx) : 0)
      rx = Math.min(Math.max(rx, 0), width / 2)
      ry = Math.min(Math.max(ry, 0), height / 2)
      if (rx === 0 || ry === 0) {
        const builder = createBuilder([x, y])
        builder.lineTo([x + width, y])
        builder.lineTo([x + width, y + height])
        builder.lineTo([x, y + height])
        builder.close()
        return [{ closed: true, vertices: builder.vertices }]
      }
      const k = KAPPA
      const builder = createBuilder([x + rx, y])
      builder.lineTo([x + width - rx, y])
      builder.cubicTo(
        [x + width - rx + rx * k, y],
        [x + width, y + ry - ry * k],
        [x + width, y + ry],
      )
      builder.lineTo([x + width, y + height - ry])
      builder.cubicTo(
        [x + width, y + height - ry + ry * k],
        [x + width - rx + rx * k, y + height],
        [x + width - rx, y + height],
      )
      builder.lineTo([x + rx, y + height])
      builder.cubicTo(
        [x + rx - rx * k, y + height],
        [x, y + height - ry + ry * k],
        [x, y + height - ry],
      )
      builder.lineTo([x, y + ry])
      builder.cubicTo(
        [x, y + ry - ry * k],
        [x + rx - rx * k, y],
        [x + rx, y],
      )
      builder.close()
      return [{ closed: true, vertices: builder.vertices }]
    }
    case 'circle': {
      const cx = numberAttr(attrs.cx)
      const cy = numberAttr(attrs.cy)
      const r = numberAttr(attrs.r)
      if (r <= 0)
        return []
      return ellipseSubpath(cx, cy, r, r)
    }
    case 'ellipse': {
      const cx = numberAttr(attrs.cx)
      const cy = numberAttr(attrs.cy)
      const rx = numberAttr(attrs.rx)
      const ry = numberAttr(attrs.ry)
      if (rx <= 0 || ry <= 0)
        return []
      return ellipseSubpath(cx, cy, rx, ry)
    }
    case 'line': {
      const builder = createBuilder([numberAttr(attrs.x1), numberAttr(attrs.y1)])
      builder.lineTo([numberAttr(attrs.x2), numberAttr(attrs.y2)])
      return builder.length > 1 ? [{ closed: false, vertices: builder.vertices }] : []
    }
    case 'polyline':
    case 'polygon': {
      const points = parsePoints(attrs.points)
      if (points.length < 2)
        return []
      const builder = createBuilder(points[0])
      for (const point of points.slice(1))
        builder.lineTo(point)
      if (tag === 'polygon')
        builder.close()
      return [{ closed: builder.closed, vertices: builder.vertices }]
    }
    default:
      throw new Error(`Unsupported SVG shape <${tag}>`)
  }
}