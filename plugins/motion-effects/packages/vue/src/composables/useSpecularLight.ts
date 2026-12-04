import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { useRafLoop } from './useRafLoop'

export interface SpecularSettings {
  radius: number
  lineColor: string
  baseColor: string
  intensity: number
  idleIntensity: number
  shineSize: number
  shineFade: number
  thickness: number
  glow: number
  speed: number
  followMouse: boolean
  proximity: number
  autoAnimate: boolean
  disabled: boolean
}

const PAD = 24
const TAU = Math.PI * 2

const VERTEX = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uCenter;
uniform vec2 uHalf;
uniform float uRadius;
uniform float uPx;
uniform float uSpot;
uniform vec2 uEntry;
uniform vec3 uLineColor;
uniform vec3 uBaseColor;
uniform float uIntensity;
uniform vec2 uWindow;
uniform float uThickness;
uniform float uGlow;
out vec4 outColor;

float roundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float loopPosition(vec2 p, vec2 b, float r) {
  vec2 inner = b - r;
  float arc = 1.5707963 * r;
  float quarter = inner.x + inner.y + arc;
  vec2 a = abs(p);
  vec2 q = a - inner;
  float s = q.x > 0.0 && q.y > 0.0
    ? inner.y + atan(q.y, q.x) * r
    : (q.x > q.y ? min(a.y, inner.y) : inner.y + arc + inner.x - min(a.x, inner.x));
  if (p.x < 0.0) s = p.y >= 0.0 ? 2.0 * quarter - s : 2.0 * quarter + s;
  else if (p.y < 0.0) s = 4.0 * quarter - s;
  return s / max(4.0 * quarter, 0.0001);
}

float lobe(float position, float center) {
  float gap = abs(fract(position - center + 0.5) - 0.5);
  return 1.0 - smoothstep(uWindow.x, uWindow.x + uWindow.y, gap);
}

void main() {
  vec2 p = gl_FragCoord.xy - uCenter;
  float d = roundedBox(p, uHalf, uRadius);
  float position = loopPosition(p, uHalf, uRadius);
  float key = lobe(position, uSpot);
  float back = lobe(position, uSpot + 0.5);
  float streak = key + back * 0.45;
  float width = max(uThickness * uPx * mix(1.0, max(key, back), 0.6), 0.35);
  float band = smoothstep(-width - 0.6, -width + 0.6, d) * (1.0 - smoothstep(-0.6, 0.6, d));
  float hair = smoothstep(-uPx - 0.6, -uPx + 0.6, d) * (1.0 - smoothstep(-0.6, 0.6, d));
  float inside = 1.0 - smoothstep(-0.6, 0.6, d);
  vec2 pool = (p - uEntry) / (uHalf.y * vec2(1.6, 1.1));
  float glow = streak * 0.2 * exp(-abs(d + width * 0.5) / (5.0 * uPx)) + inside * 0.08 * exp(-dot(pool, pool));
  float light = clamp((band * streak + glow * uGlow) * uIntensity, 0.0, 1.0);
  vec4 base = vec4(uBaseColor, 1.0) * hair * 0.6;
  outColor = vec4(uLineColor, 1.0) * light + base * (1.0 - light);
}`

const UNIFORMS = [
  'uCenter',
  'uHalf',
  'uRadius',
  'uPx',
  'uSpot',
  'uEntry',
  'uLineColor',
  'uBaseColor',
  'uIntensity',
  'uWindow',
  'uThickness',
  'uGlow'
] as const

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const wrap = (value: number) => value - Math.floor(value)

const loopPosition = (x: number, y: number, halfX: number, halfY: number, r: number) => {
  const innerX = halfX - r
  const innerY = halfY - r
  const arc = (Math.PI / 2) * r
  const quarter = innerX + innerY + arc
  const ax = Math.abs(x)
  const ay = Math.abs(y)
  const qx = ax - innerX
  const qy = ay - innerY
  let s: number
  if (qx > 0 && qy > 0) s = innerY + Math.atan2(qy, qx) * r
  else if (qx > qy) s = Math.min(ay, innerY)
  else s = innerY + arc + innerX - Math.min(ax, innerX)
  if (x < 0) s = y >= 0 ? 2 * quarter - s : 2 * quarter + s
  else if (y < 0) s = 4 * quarter - s
  return wrap(s / Math.max(4 * quarter, 0.0001))
}

const rimPoint = (position: number, halfX: number, halfY: number, r: number): [number, number] => {
  const innerX = halfX - r
  const innerY = halfY - r
  const arc = (Math.PI / 2) * r
  const quarter = innerX + innerY + arc
  let s = wrap(position) * 4 * quarter
  let signX = 1
  let signY = 1
  if (s > 3 * quarter) {
    s = 4 * quarter - s
    signY = -1
  } else if (s > 2 * quarter) {
    s -= 2 * quarter
    signX = -1
    signY = -1
  } else if (s > quarter) {
    s = 2 * quarter - s
    signX = -1
  }
  let x = innerX - (s - innerY - arc)
  let y = halfY
  if (s <= innerY) {
    x = halfX
    y = s
  } else if (s <= innerY + arc) {
    const angle = (s - innerY) / Math.max(r, 0.0001)
    x = innerX + Math.cos(angle) * r
    y = innerY + Math.sin(angle) * r
  }
  return [x * signX, y * signY]
}

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
  gl.deleteShader(shader)
  return null
}

const link = (gl: WebGL2RenderingContext) => {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT)
  const program = gl.createProgram()
  if (!vertex || !fragment || !program) return null
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.bindAttribLocation(program, 0, 'aPosition')
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program
  gl.deleteProgram(program)
  return null
}

interface UseSpecularLightOptions {
  button: Ref<HTMLElement | null>
  canvas: Ref<HTMLCanvasElement | null>
  getSettings: () => SpecularSettings
  disabled: () => boolean
}

/**
 * WebGL2 高光描边引擎。shader / 几何 / 指针数学与 React 版本保持一致。
 * 无 WebGL2 时直接不接管，按钮仍由 CSS 兜底；上下文丢失时暂停，浏览器恢复后重建资源继续渲染。
 */
export function useSpecularLight(options: UseSpecularLightOptions) {
  let wake = () => {}
  let cleanup: (() => void) | undefined

  // 帧循环只有一个：onMounted 里把逐帧函数装上。滚出视口或 WebGL 上下文丢失时暂停，回来接着跑。
  const visible = ref(true)
  const contextLost = ref(false)
  let onTick: ((deltaMs: number) => void) | null = null
  const loop = useRafLoop({
    onFrame: deltaMs => onTick?.(deltaMs),
    enabled: () => visible.value && !contextLost.value,
    maxDelta: 50
  })

  onMounted(() => {
    const button = options.button.value
    const canvas = options.canvas.value
    if (!button || !canvas) return

    let gl: WebGL2RenderingContext | null = null
    try {
      gl = canvas.getContext('webgl2', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false
      })
    } catch {
      gl = null
    }
    if (!gl) return

    // program / buffer / VAO 会随上下文一起丢失，所以创建过程要能在上下文恢复后重放
    let program: WebGLProgram | null = null
    let buffer: WebGLBuffer | null = null
    let vao: WebGLVertexArrayObject | null = null
    let uniforms: Record<string, WebGLUniformLocation | null> = {}

    const createResources = () => {
      if (!gl) return
      buffer = null
      vao = null
      program = link(gl)
      if (!program) return
      uniforms = {}
      for (const name of UNIFORMS) uniforms[name] = gl.getUniformLocation(program, name)
      buffer = gl.createBuffer()
      vao = gl.createVertexArray()
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      gl.bindVertexArray(null)
    }
    createResources()
    if (!program) return

    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const colors = new Map<string, [number, number, number]>()
    const view = { width: 1, height: 1, ratio: 1 }
    const pointer = { x: 0, y: 0, known: false }
    const state = { spot: 0, level: 0, press: 0, ready: false }

    const toRgb = (value: string): [number, number, number] => {
      const cached = colors.get(value)
      if (cached) return cached
      let rgb: [number, number, number] = [1, 1, 1]
      if (probe) {
        probe.clearRect(0, 0, 1, 1)
        probe.fillStyle = '#000000'
        probe.fillStyle = value
        probe.fillRect(0, 0, 1, 1)
        const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
        rgb = [r / 255, g / 255, b / 255]
      }
      colors.set(value, rgb)
      return rgb
    }

    const cornerRadius = (s: SpecularSettings) =>
      Math.min(s.radius, view.width / 2, view.height / 2)

    const restSpot = (s: SpecularSettings) => {
      const r = cornerRadius(s)
      const inset = r * (1 - Math.SQRT1_2)
      return loopPosition(inset - view.width / 2, view.height / 2 - inset, view.width / 2, view.height / 2, r)
    }

    const aim = (s: SpecularSettings) => {
      if (!s.followMouse || s.disabled || !pointer.known) return null
      const rect = button.getBoundingClientRect()
      const scale = rect.width / view.width || 1
      const halfX = view.width / 2
      const halfY = view.height / 2
      const x = (pointer.x - rect.left - rect.width / 2) / scale
      const y = (rect.top + rect.height / 2 - pointer.y) / scale
      const distance = Math.hypot(Math.max(Math.abs(x) - halfX, 0), Math.max(Math.abs(y) - halfY, 0))
      const t = clamp(1 - distance / s.proximity, 0, 1)
      const near = t * t * (3 - 2 * t)
      const nearest = loopPosition(x, y, halfX, halfY, cornerRadius(s))
      if (distance > 0) return { spot: nearest, near }
      const depth = clamp(Math.min(halfX - Math.abs(x), halfY - Math.abs(y)) / (halfY * 0.8), 0, 1)
      const sway = restSpot(s) - (x / halfX) * 0.06 - (y / halfY) * 0.02
      const offset = sway - nearest - Math.round(sway - nearest)
      return { spot: wrap(nearest + offset * depth * depth * (3 - 2 * depth)), near }
    }

    const draw = (s: SpecularSettings) => {
      if (!gl || !program) return
      const { width, height } = view
      const scaleX = canvas.width / (width + PAD * 2)
      const scaleY = canvas.height / (height + PAD * 2)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(program)
      gl.uniform2f(uniforms.uCenter, (PAD + width / 2) * scaleX, (PAD + height / 2) * scaleY)
      gl.uniform2f(uniforms.uHalf, (width / 2) * scaleX, (height / 2) * scaleY)
      gl.uniform1f(uniforms.uRadius, Math.min(s.radius, width / 2, height / 2) * scaleX)
      gl.uniform1f(uniforms.uPx, view.ratio)
      const r = Math.min(s.radius, width / 2, height / 2)
      const [rimX, rimY] = rimPoint(state.spot, width / 2, height / 2, r)
      const pull = 1 - Math.min(0.35 * (height / 2), Math.hypot(rimX, rimY)) / Math.max(Math.hypot(rimX, rimY), 0.0001)
      gl.uniform1f(uniforms.uSpot, state.spot)
      gl.uniform2f(uniforms.uEntry, rimX * pull * scaleX, rimY * pull * scaleY)
      gl.uniform3fv(uniforms.uLineColor, toRgb(s.lineColor))
      gl.uniform3fv(uniforms.uBaseColor, toRgb(s.baseColor))
      gl.uniform1f(uniforms.uIntensity, s.intensity * (state.level + state.press * 0.8))
      gl.uniform2f(uniforms.uWindow, s.shineSize / 360 + state.press * 0.06, s.shineFade / 360 + 0.0001)
      gl.uniform1f(uniforms.uThickness, s.thickness)
      gl.uniform1f(uniforms.uGlow, s.glow)
      gl.bindVertexArray(vao)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindVertexArray(null)
    }

    onTick = (deltaMs: number) => {
      // 可见性与上下文状态由循环的 enabled 门控挡在回调之前
      if (!gl || !program) return
      const s = options.getSettings()
      const dt = deltaMs > 0 ? Math.min(0.05, deltaMs / 1000) : 1 / 60
      const target = aim(s)
      const spinning = s.autoAnimate && !reduce
      const steering = !!target && target.near > 0
      if (!state.ready) {
        state.spot = restSpot(s)
        state.level = s.autoAnimate ? 1 : s.idleIntensity
        state.ready = true
      }
      let diff = 0
      if (spinning && !steering) state.spot = wrap(state.spot + (s.speed / TAU) * dt)
      else {
        diff = (steering ? target.spot : restSpot(s)) - state.spot
        diff -= Math.round(diff)
        state.spot = wrap(state.spot + diff * (1 - Math.exp(-dt * 8)))
      }
      const level = s.autoAnimate ? 1 : s.idleIntensity + (1 - s.idleIntensity) * (target ? target.near : 0)
      state.level += (level - state.level) * (1 - Math.exp(-dt * 7))
      state.press *= Math.exp(-dt * 5)
      draw(s)
      const settling =
        Math.abs(diff) > 0.0002 ||
        Math.abs(level - state.level) > 0.001 ||
        state.press > 0.002
      if (!settling && !(spinning && !steering)) loop.stop()
    }

    const wakeFrame = () => {
      loop.start()
    }

    const measure = (entry?: ResizeObserverEntry) => {
      const box = entry?.borderBoxSize?.[0]
      view.width = Math.max(1, box ? box.inlineSize : button.offsetWidth)
      view.height = Math.max(1, box ? box.blockSize : button.offsetHeight)
      view.ratio = Math.min(window.devicePixelRatio || 1, 3)
      canvas.width = Math.max(1, Math.round((view.width + PAD * 2) * view.ratio))
      canvas.height = Math.max(1, Math.round((view.height + PAD * 2) * view.ratio))
      if (state.ready) draw(options.getSettings())
      wakeFrame()
    }

    const onPointerMove = (event: PointerEvent) => {
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.known = true
      wakeFrame()
    }
    const onPointerDown = (event: PointerEvent) => {
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.known = true
      if (!options.getSettings().disabled) state.press = 1
      wakeFrame()
    }
    const onPointerEnd = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return
      pointer.known = false
      wakeFrame()
    }
    const onPointerLeave = () => {
      pointer.known = false
      wakeFrame()
    }

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(entries => measure(entries[entries.length - 1]))
      resizeObserver.observe(button)
    }

    let intersection: IntersectionObserver | null = null
    if (typeof IntersectionObserver !== 'undefined') {
      intersection = new IntersectionObserver(entries => {
        // 变不可见时 enabled 门控会立刻取消排队的帧；变回可见时再唤一帧
        visible.value = entries.some(entry => entry.isIntersecting)
        if (visible.value) wakeFrame()
      })
      intersection.observe(button)
    }

    const onContextLost = (event: Event) => {
      // preventDefault 表示"之后请恢复上下文"；恢复事件到达时再重建资源
      event.preventDefault()
      contextLost.value = true
    }
    const onContextRestored = () => {
      contextLost.value = false
      // 丢失前创建的 program / buffer / VAO 已全部失效
      createResources()
      // measure 会重设画布尺寸并补画一帧
      if (program) measure()
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerup', onPointerEnd, { passive: true })
    window.addEventListener('pointercancel', onPointerEnd, { passive: true })
    document.documentElement.addEventListener('pointerleave', onPointerLeave)
    button.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('webglcontextlost', onContextLost)
    canvas.addEventListener('webglcontextrestored', onContextRestored)

    measure()
    wake = wakeFrame

    cleanup = () => {
      onTick = null
      loop.stop()
      resizeObserver?.disconnect()
      intersection?.disconnect()
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerEnd)
      window.removeEventListener('pointercancel', onPointerEnd)
      document.documentElement.removeEventListener('pointerleave', onPointerLeave)
      button.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      gl?.deleteBuffer(buffer)
      gl?.deleteVertexArray(vao)
      gl?.deleteProgram(program)
      if (!canvas.isConnected) gl?.getExtension('WEBGL_lose_context')?.loseContext()
      gl = null
    }
  })

  onBeforeUnmount(() => {
    cleanup?.()
    cleanup = undefined
  })

  return {
    /** prop 变化时唤醒一帧 */
    wake: () => wake()
  }
}