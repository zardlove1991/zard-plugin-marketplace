// @ts-nocheck
// CircularGallery 引擎：把 React 原件的 useEffect 主体逐段搬成 Vue 生命周期。
// 渲染（WebGL2）、布局、命中测试、拖拽 / 滚轮 / 键盘逻辑与上游一致。
import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { useRafLoop } from './useRafLoop'
import {
  CLASSES,
  FRAGMENT,
  INTRO_SECONDS,
  SEGMENTS_X,
  SEGMENTS_Y,
  STEPS,
  DEFAULT_FONT,
  VERTEX,
  clamp,
  ease,
  fontScale,
  mix,
  resolveFont,
  wrap,
  type CircularGalleryItem,
  type CircularGallerySettings
} from './circularGalleryCore'

export interface UseCircularGalleryOptions {
  root: Ref<HTMLElement | null>
  canvas: Ref<HTMLCanvasElement | null>
  labels: Ref<HTMLElement | null>
  caption: Ref<HTMLElement | null>
  getSettings: () => CircularGallerySettings
  onActiveChange?: (index: number) => void
  onItemClick?: (item: CircularGalleryItem, index: number) => void
}

export function useCircularGallery({
  root,
  canvas,
  labels,
  caption,
  getSettings,
  onActiveChange,
  onItemClick
}: UseCircularGalleryOptions) {
  const status = ref<'loading' | 'ready' | 'error'>('loading')
  const fontFamily = ref(DEFAULT_FONT)
  const fontRequested = ref('')
  const active = ref(0)
  const open = ref(false)

  let wakeEngine: (() => void) | null = null
  let openIndex: ((index: number) => void) | null = null
  let focusIndex: ((index: number) => void) | null = null
  let closeEngine: (() => void) | null = null

  // 帧循环只有一个：onMounted 里把逐帧函数装上。没动静时它自己停，wake() 随时再唤起。
  let onFrame: ((delta: number, now: number) => void) | null = null
  const frames = useRafLoop({ onFrame: (delta, _elapsed, now) => onFrame?.(delta, now) })

  onMounted(() => {
    const container = root.value
    const canvasEl = canvas.value
    const labelLayer = labels.value
    const captionEl = caption.value
    if (!container || !canvasEl || !labelLayer || !captionEl) return

    const gl = canvasEl.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false
    })
    if (!gl) {
      status.value = 'error'
      return
    }

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)
      if (!shader) return null
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
      gl.deleteShader(shader)
      return null
    }

    const vertex = compile(gl.VERTEX_SHADER, VERTEX)
    const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT)
    const program = gl.createProgram()
    if (!vertex || !fragment || !program) {
      status.value = 'error'
      return
    }
    gl.attachShader(program, vertex)
    gl.attachShader(program, fragment)
    gl.bindAttribLocation(program, 0, 'aPosition')
    gl.linkProgram(program)
    gl.deleteShader(vertex)
    gl.deleteShader(fragment)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      status.value = 'error'
      return
    }
    const uniforms: Record<string, WebGLUniformLocation | null> = {}
    const uniformCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS)
    for (let i = 0; i < uniformCount; i++) {
      const info = gl.getActiveUniform(program, i)
      if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name)
    }
    const u = uniforms

    const vertices: number[] = []
    for (let y = 0; y <= SEGMENTS_Y; y++) {
      for (let x = 0; x <= SEGMENTS_X; x++) vertices.push(x / SEGMENTS_X - 0.5, y / SEGMENTS_Y - 0.5)
    }
    const indices: number[] = []
    for (let y = 0; y < SEGMENTS_Y; y++) {
      for (let x = 0; x < SEGMENTS_X; x++) {
        const a = y * (SEGMENTS_X + 1) + x
        const b = a + 1
        const c = a + SEGMENTS_X + 1
        const d = c + 1
        indices.push(a, b, d, a, d, c)
      }
    }
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    const vertexBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const indexBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW)

    const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic')
    const blank = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, blank)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]))

    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const colorCache = new Map<string, number[]>()
    const parse = (value: string) => {
      const key = String(value)
      const cached = colorCache.get(key)
      if (cached) return cached
      let rgb = [1, 1, 1]
      if (probe) {
        probe.clearRect(0, 0, 1, 1)
        probe.fillStyle = '#ffffff'
        probe.fillStyle = key
        probe.fillRect(0, 0, 1, 1)
        const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
        rgb = [r / 255, g / 255, b / 255]
      }
      colorCache.set(key, rgb)
      return rgb
    }

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const textures = new Map<string, any>()
    const view = { width: 1, height: 1, ratio: 1 }
    const state = {
      scroll: 0,
      target: 0,
      velocity: 0,
      open: 0,
      openTarget: 0,
      intro: getSettings().intro && !reduce ? 0 : 1,
      waveTime: 0,
      ring: 0,
      keyboard: false,
      hovered: null as number | null,
      hover: new Map<number, number>(),
      focus: new Map<number, number>(),
      drag: null as any,
      lastInput: 0,
      active: 0,
      spacing: 1
    }
    let cards: any[] = []
    let pool: any[] = []
    let visible = true
    let snapTimer = 0
    let lastItems: any = null
    let typing = false
      let alive = true

    const textureFor = (url: string) => {
      const existing = textures.get(url)
      if (existing) return existing
      const entry = { texture: null, aspect: 1, ready: 0, loaded: false }
      textures.set(url, entry)
      const image = new Image()
      image.crossOrigin = 'anonymous'
      image.decoding = 'async'
      image.onload = () => {
        if (!textures.has(url)) return
        const texture = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        if (anisotropy) {
          const max = gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)
          gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max))
        }
        entry.texture = texture
        entry.aspect = image.naturalWidth / Math.max(1, image.naturalHeight)
        entry.loaded = true
        wake()
      }
      image.src = url
      return entry
    }

    const prune = (list: CircularGalleryItem[]) => {
      const keep = new Set(list.map(item => item.image))
      textures.forEach((entry, url) => {
        if (keep.has(url)) return
        if (entry.texture) gl.deleteTexture(entry.texture)
        textures.delete(url)
      })
    }

    const measure = () => {
      const s = getSettings()
      const height = 0.6 * view.height * s.itemSize
      const width = height * s.itemAspect
      const scale = Math.min(1, (view.width * 0.82) / width)
      return { w: width * scale, h: height * scale, spacing: width * scale * (1 + s.gap) }
    }

    const arcOf = (x: number) => {
      const s = getSettings()
      if (!s.bend) return { y: 0, angle: 0 }
      const depth = (Math.abs(s.bend) * view.height) / 16.57
      const half = Math.max(view.width, view.height * 1.9) / 2
      const radius = (half * half + depth * depth) / (2 * depth)
      const reach = Math.min(Math.abs(x), half, radius * 0.999)
      const arc = radius - Math.sqrt(radius * radius - reach * reach)
      const angle = Math.sign(x) * Math.asin(reach / radius)
      return s.bend > 0 ? { y: -arc, angle: -angle } : { y: arc, angle }
    }

    const captionSize = () => clamp(view.height * 0.045, 15, 22)

    const ensurePool = (spacing: number) => {
      const size = Math.ceil(view.width / Math.max(spacing, 1)) + 8
      if (pool.length === size) return
      labelLayer.replaceChildren()
      pool = Array.from({ length: size }, () => {
        const el = document.createElement('span')
        el.className = CLASSES.label
        el.style.opacity = '0'
        labelLayer.appendChild(el)
        return { el, slot: null, font: '', text: '' }
      })
    }

    const layout = () => {
      const s = getSettings()
      const list = s.items
      const count = list.length
      const { w, h, spacing } = measure()
      state.spacing = spacing
      const introEase = 1 - Math.pow(1 - state.intro, 3)
      const scroll = state.scroll + (1 - introEase) * spacing * 1.6
      const margin = Math.max(20, Math.min(view.width, view.height) * 0.06)
      const baseLabel = h * 0.072 * fontScale(fontFamily.value)
      const openFrame = (item: CircularGalleryItem) => {
        const aspect = textureFor(item.image).aspect || w / h
        const titleSpace = item.text && s.showTitles ? captionSize() * 2.4 : 0
        const captionSpace = titleSpace + (item.description ? 52 : 0)
        const width = Math.min(view.width - margin * 2, (view.height - margin * 2 - captionSpace) * aspect)
        return { width, height: width / aspect, y: captionSpace / 2, titleSpace }
      }
      const activeFrame = openFrame(list[wrap(state.active, count)])
      const spread = Math.max(0, activeFrame.width / 2 - w / 2)
      const activeX = state.active * spacing - scroll
      const first = Math.floor((scroll - view.width / 2 - spacing * 2) / spacing)
      const lastSlot = Math.ceil((scroll + view.width / 2 + spacing * 2) / spacing)
      const next: any[] = []
      let lead: any = null
      for (let slot = first; slot <= lastSlot; slot++) {
        const index = wrap(slot, count)
        const item = list[index]
        const entry = textureFor(item.image)
        const focus = ease(state.focus.get(slot) || 0)
        let x = slot * spacing - scroll
        x += Math.sign(x - activeX) * state.open * (1 - focus) * spread
        const arc = arcOf(x)
        const frame = focus > 0 ? openFrame(item) : activeFrame
        const order = Math.abs(slot * spacing - state.scroll) / spacing
        const shown = ease(clamp(state.intro * 2.2 - order * 0.22, 0, 1))
        const hover = state.hover.get(slot) || 0
        const lift = 1 + hover * 0.04 * (1 - focus)
        const card = {
          slot,
          index,
          item,
          entry,
          x: mix(x, 0, focus),
          y: mix(arc.y, frame.y, focus) - (1 - shown) * h * 0.18,
          angle: arc.angle * (1 - focus),
          w: mix(w, frame.width, focus) * lift,
          h: mix(h, frame.height, focus) * lift,
          radius: s.borderRadius * Math.min(w, h),
          alpha: shown * mix(1, 0.12, state.open * (1 - focus)),
          dim: state.open * (1 - focus) * 0.4,
          gray: s.grayscale ? 1 - Math.max(hover, focus, slot === state.active ? state.ring : 0) : 0,
          focus,
          labelAlpha: mix(1 - state.open, 1, focus),
          labelSize: mix(baseLabel, captionSize(), focus),
          frame
        }
        if (!lead || focus > lead.focus) lead = card
        next.push(card)
      }
      next.sort((a, b) => a.focus - b.focus || Math.abs(b.x) - Math.abs(a.x))
      cards = next
      const frame = lead && lead.focus > 0 ? lead.frame : activeFrame
      return { w, h, spacing, openH: frame.height, openY: frame.y, titleSpace: frame.titleSpace }
    }

    const draw = (metrics: any) => {
      const s = getSettings()
      const ratio = view.ratio
      const speed = Math.min(Math.abs(state.velocity) / Math.max(metrics.spacing * 4, 1), 1)
      const wavePx = reduce ? 0 : s.wave * speed * view.height * 0.08 * ratio
      gl.viewport(0, 0, canvasEl.width, canvasEl.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.useProgram(program)
      gl.bindVertexArray(vao)
      gl.uniform2f(u.uResolution, canvasEl.width, canvasEl.height)
      gl.uniform1f(u.uFocal, view.height * 1.207 * ratio)
      gl.uniform1f(u.uWaveTime, state.waveTime)
      gl.uniform1f(u.uFade, s.fadeEdges)
      gl.uniform3fv(u.uPlaceholder, parse(s.textColor))
      gl.uniform3fv(u.uRingColor, parse(s.textColor))
      gl.uniform1f(u.uRingWidth, 2 * ratio)
      gl.uniform1f(u.uRingGap, 5 * ratio)
      gl.activeTexture(gl.TEXTURE0)
      gl.uniform1i(u.uTexture, 0)
      const count = SEGMENTS_X * SEGMENTS_Y * 6
      const blur = Math.max(10, metrics.h * 0.09) * ratio
      const place = (card: any) => {
        gl.uniform2f(u.uCenter, card.x * ratio, card.y * ratio)
        gl.uniform2f(u.uSize, card.w * ratio, card.h * ratio)
        gl.uniform1f(u.uAngle, card.angle)
        gl.uniform1f(u.uRadius, Math.min(card.radius, card.w / 2, card.h / 2) * ratio)
        gl.uniform1f(u.uWave, wavePx * (1 - card.focus))
        gl.uniform1f(u.uAlpha, card.alpha)
      }
      if (s.shadow > 0) {
        gl.uniform1f(u.uShadow, s.shadow)
        gl.uniform1f(u.uBlur, blur)
        gl.uniform2f(u.uShadowOffset, 0, -blur * 0.45)
        gl.uniform1f(u.uPad, blur * 1.6)
        gl.bindTexture(gl.TEXTURE_2D, blank)
        cards.forEach(card => {
          place(card)
          gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
        })
      }
      gl.uniform1f(u.uShadow, 0)
      gl.uniform1f(u.uPad, 10 * ratio)
      cards.forEach(card => {
        place(card)
        const entry = card.entry
        gl.bindTexture(gl.TEXTURE_2D, entry.texture || blank)
        gl.uniform1f(u.uImageAspect, entry.aspect)
        gl.uniform1f(u.uReady, entry.ready)
        gl.uniform1f(u.uGray, card.gray)
        gl.uniform1f(u.uDim, card.dim)
        gl.uniform1f(u.uRing, card.slot === state.active ? state.ring * (1 - card.focus) : 0)
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
      })
    }

    const placeLabels = (metrics: any) => {
      const s = getSettings()
      ensurePool(metrics.spacing)
      const used = new Set()
      const font = fontFamily.value
      const fade = (value: number) => {
        if (s.fadeEdges <= 0) return 1
        const t = clamp(value / s.fadeEdges, 0, 1)
        return t * t * t * (t * (t * 6 - 15) + 10)
      }
      if (s.showTitles) {
        cards.forEach(card => {
          if (!card.item.text) return
          const entry = pool[wrap(card.slot, pool.length)]
          used.add(entry)
          if (entry.slot !== card.slot || entry.text !== card.item.text) {
            entry.slot = card.slot
            entry.text = card.item.text
            entry.el.textContent = card.item.text
          }
          if (entry.font !== font) {
            entry.font = font
            entry.el.style.font = font
          }
          const size = card.labelSize
          const offset = card.h / 2 + size * 1.1
          const x = card.x + Math.sin(card.angle) * offset
          const y = card.y - Math.cos(card.angle) * offset
          const cssX = view.width / 2 + x
          const cssY = view.height / 2 - y
          const edge = fade(cssX / view.width) * fade(1 - cssX / view.width)
          entry.el.style.fontSize = `${size}px`
          entry.el.style.color = s.textColor
          entry.el.style.transform = `translate(${cssX}px, ${cssY}px) translate(-50%, -50%) rotate(${-card.angle}rad)`
          entry.el.style.opacity = String(card.alpha * card.labelAlpha * mix(edge, 1, card.focus))
        })
      }
      pool.forEach(entry => {
        if (used.has(entry)) return
        if (entry.el.style.opacity !== '0') entry.el.style.opacity = '0'
      })
      const top = view.height / 2 - (metrics.openY - metrics.openH / 2) + metrics.titleSpace + 4
      captionEl.style.transform = `translate(-50%, ${top}px)`
      captionEl.style.opacity = String(ease(clamp((state.open - 0.5) / 0.5, 0, 1)))
      captionEl.style.color = s.textColor
      if (captionEl.dataset.font !== font) {
        captionEl.dataset.font = font
        captionEl.style.font = font
        captionEl.style.fontWeight = '400'
      }
      captionEl.style.fontSize = `${captionSize() * 0.8}px`
    }

    const nearest = () => Math.round(state.target / Math.max(state.spacing, 1))

    const setSlot = (slot: number, announce = true) => {
      const s = getSettings()
      state.target = slot * state.spacing
      if (slot !== state.active) {
        state.active = slot
        const index = wrap(slot, s.items.length)
        if (announce) active.value = index
        onActiveChange?.(index)
      }
      wake()
    }

    const openSlot = (slot: number) => {
      setSlot(slot)
      state.openTarget = 1
      open.value = true
      wake()
    }

    const close = () => {
      state.openTarget = 0
      open.value = false
      wake()
    }

    onFrame = (delta, now) => {
      if (resizePending) {
        resizePending = false
        applyResize()
      }
      if (!visible || document.hidden) {
        frames.stop()
        return
      }
      const s = getSettings()
      // 每次 wake 之后的第一帧按整帧（1/60s）推进，之后按实际帧间隔
      const dt = delta > 0 ? clamp(delta / 1000, 0.0005, 0.05) : 1 / 60
      if (s.items !== lastItems) {
        lastItems = s.items
        prune(s.items)
        s.items.forEach(item => textureFor(item.image))
      }
      const idle = now - state.lastInput > 1800
      const auto =
        s.autoScroll &&
        !reduce &&
        !state.drag &&
        state.open < 0.01 &&
        state.hovered === null &&
        !state.keyboard &&
        idle
      if (auto) state.target += s.autoScroll * state.spacing * 0.25 * dt
      const follow = reduce ? 1 : 1 - Math.pow(1 - s.scrollEase, dt * 60)
      const before = state.scroll
      state.scroll += (state.target - state.scroll) * follow
      if (Math.abs(state.target - state.scroll) < 0.05) state.scroll = state.target
      const velocity = (state.scroll - before) / dt
      state.velocity += (velocity - state.velocity) * (1 - Math.exp(-dt / 0.08))
      if (Math.abs(state.velocity) < 0.5) state.velocity = 0
      state.waveTime += dt * 2.4
      const openFollow = reduce ? 1 : 1 - Math.exp(-dt / 0.14)
      state.open += (state.openTarget - state.open) * openFollow
      if (Math.abs(state.openTarget - state.open) < 0.001) state.open = state.openTarget
      state.ring += ((state.keyboard ? 1 : 0) - state.ring) * (1 - Math.exp(-dt / 0.1))
      if (Math.abs((state.keyboard ? 1 : 0) - state.ring) < 0.002) state.ring = state.keyboard ? 1 : 0
      if (state.intro < 1) state.intro = Math.min(1, state.intro + dt / INTRO_SECONDS)
      let settling = false
      state.hover.forEach((value, slot) => {
        const goal = slot === state.hovered ? 1 : 0
        const next = value + (goal - value) * (1 - Math.exp(-dt / 0.12))
        if (Math.abs(goal - next) < 0.002) {
          if (goal === 0) state.hover.delete(slot)
          else state.hover.set(slot, 1)
        } else {
          state.hover.set(slot, next)
          settling = true
        }
      })
      if (state.openTarget > 0 && !state.focus.has(state.active)) state.focus.set(state.active, 0)
      state.focus.forEach((value, slot) => {
        const goal = state.openTarget > 0 && slot === state.active ? 1 : 0
        const next = reduce ? goal : value + (goal - value) * (1 - Math.exp(-dt / 0.16))
        if (Math.abs(goal - next) < 0.001) {
          if (goal === 0) state.focus.delete(slot)
          else state.focus.set(slot, 1)
        } else {
          state.focus.set(slot, next)
          settling = true
        }
      })
      textures.forEach(entry => {
        if (!entry.loaded || entry.ready >= 1) return
        entry.ready = reduce ? 1 : Math.min(1, entry.ready + dt / 0.45)
        settling = true
      })
      const slot = auto ? Math.round(state.scroll / Math.max(state.spacing, 1)) : nearest()
      if (slot !== state.active && !state.drag) {
        state.active = slot
        const index = wrap(slot, s.items.length)
        active.value = index
        onActiveChange?.(index)
      }
      const metrics = layout()
      draw(metrics)
      placeLabels(metrics)
      const moving =
        (s.autoScroll && !reduce) ||
        state.scroll !== state.target ||
        state.velocity !== 0 ||
        state.open !== state.openTarget ||
        state.intro < 1 ||
        (state.ring !== 0 && state.ring !== 1) ||
        settling
      if (!moving) frames.stop()
    }

    function wake() {
      if (visible && !document.hidden) frames.start()
    }

    // 对应原来的 `last = 0`：重排一帧，让下一帧按整帧推进，不把中断期间的时间一次补上
    const resync = () => {
      frames.stop()
      wake()
    }

    let resizePending = false
    const applyResize = () => {
      const s = getSettings()
      view.width = Math.max(1, container.clientWidth)
      view.height = Math.max(1, container.clientHeight)
      view.ratio = Math.min(s.dpr || window.devicePixelRatio || 1, 2)
      canvasEl.width = Math.max(1, Math.round(view.width * view.ratio))
      canvasEl.height = Math.max(1, Math.round(view.height * view.ratio))
      const before = state.spacing
      const { spacing } = measure()
      if (before > 1 && spacing !== before) {
        state.scroll = (state.scroll / before) * spacing
        state.target = (state.target / before) * spacing
      }
      state.spacing = spacing
    }

    const resize = () => {
      resizePending = true
      wake()
    }

    const point = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect()
      return { x: event.clientX - rect.left - rect.width / 2, y: rect.height / 2 - (event.clientY - rect.top) }
    }

    const hit = ({ x, y }: { x: number; y: number }) => {
      for (let i = cards.length - 1; i >= 0; i--) {
        const card = cards[i]
        if (card.alpha < 0.05) continue
        const dx = x - card.x
        const dy = y - card.y
        const c = Math.cos(-card.angle)
        const s = Math.sin(-card.angle)
        const lx = c * dx - s * dy
        const ly = s * dx + c * dy
        if (Math.abs(lx) <= card.w / 2 && Math.abs(ly) <= card.h / 2) return card
      }
      return null
    }

    const setPointer = (card: any) => {
      const slot = card ? card.slot : null
      if (slot !== state.hovered) {
        state.hovered = slot
        if (slot !== null && !state.hover.has(slot)) state.hover.set(slot, 0)
        wake()
      }
      if (card) container.setAttribute('data-pointer', '')
      else container.removeAttribute('data-pointer')
    }

    const snapNow = () => {
      const s = getSettings()
      if (!s.snap && state.open < 0.5) return
      setSlot(nearest())
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || (event.target as HTMLElement)?.closest?.('[data-gallery-close]')) return
      const p = point(event)
      state.drag = {
        id: event.pointerId,
        x0: event.clientX,
        y0: event.clientY,
        start: state.target,
        moved: false,
        samples: [],
        p
      }
      state.lastInput = performance.now()
      wake()
    }

    const onPointerMove = (event: PointerEvent) => {
      const drag = state.drag
      if (drag && drag.id === event.pointerId) {
        const dx = event.clientX - drag.x0
        const dy = event.clientY - drag.y0
        if (!drag.moved && Math.hypot(dx, dy) > 6) {
          if (Math.abs(dy) > Math.abs(dx) && event.pointerType !== 'mouse') {
            state.drag = null
            return
          }
          drag.moved = true
          container.setPointerCapture?.(event.pointerId)
          container.setAttribute('data-dragging', '')
          setPointer(null)
        }
        if (drag.moved) {
          state.target = drag.start - dx * (getSettings().scrollSpeed / 2)
          drag.samples.push({ x: event.clientX, t: performance.now() })
          if (drag.samples.length > 6) drag.samples.shift()
          state.lastInput = performance.now()
          wake()
        }
        return
      }
      if (event.pointerType === 'mouse') setPointer(hit(point(event)))
    }

    const onPointerUp = (event: PointerEvent) => {
      const drag = state.drag
      if (!drag || drag.id !== event.pointerId) return
      state.drag = null
      container.removeAttribute('data-dragging')
      if (container.hasPointerCapture?.(event.pointerId)) container.releasePointerCapture(event.pointerId)
      if (drag.moved) {
        const samples = drag.samples
        if (samples.length > 1) {
          const a = samples[0]
          const b = samples[samples.length - 1]
          const span = Math.max(b.t - a.t, 16)
          const speed = ((b.x - a.x) / span) * 1000
          state.target -= speed * 0.18 * (getSettings().scrollSpeed / 2)
        }
        snapNow()
        return
      }
      const card = hit(drag.p)
      const s = getSettings()
      if (!card) {
        if (state.open > 0.5) close()
        return
      }
      onItemClick?.(card.item, card.index)
      if (!s.openOnClick) {
        setSlot(card.slot)
        return
      }
      if (state.open > 0.5 && card.slot === state.active) close()
      else openSlot(card.slot)
    }

    const onPointerCancel = (event: PointerEvent) => {
      if (state.drag && state.drag.id === event.pointerId) {
        state.drag = null
        container.removeAttribute('data-dragging')
        snapNow()
      }
    }

    const onPointerLeave = () => {
      setPointer(null)
    }

    const onWheel = (event: WheelEvent) => {
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.height : 1
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      if (!delta) return
      event.preventDefault()
      state.target += delta * unit * (getSettings().scrollSpeed / 2)
      state.lastInput = performance.now()
      clearTimeout(snapTimer)
      snapTimer = setTimeout(snapNow, 140)
      wake()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      const s = getSettings()
      const step = STEPS[event.key]
      state.lastInput = performance.now()
      if (step) {
        event.preventDefault()
        if (container.contains(document.activeElement) && document.activeElement !== container) state.keyboard = true
        setSlot(nearest() + step)
        return
      }
      if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault()
        const base = nearest() - wrap(nearest(), s.items.length)
        setSlot(event.key === 'Home' ? base : base + s.items.length - 1)
        return
      }
      if (event.key === 'Escape' && state.openTarget > 0) {
        event.preventDefault()
        close()
      }
    }

    const onFocusIn = (event: FocusEvent) => {
      if (!(event.target as HTMLElement)?.closest?.('[data-gallery-list]')) return
      state.keyboard = typing || (event.target as HTMLElement).matches(':focus-visible')
      wake()
    }

    const onAnyKey = (event: KeyboardEvent) => {
      if (event.key === 'Tab' || event.key.startsWith('Arrow')) typing = true
    }

    const onAnyPointer = () => {
      typing = false
    }

    const onFocusOut = (event: FocusEvent) => {
      if (container.contains(event.relatedTarget as Node)) return
      state.keyboard = false
      wake()
    }

    const onVisibility = () => {
      resync()
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(container)
    const intersection = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting)
      if (visible) resync()
    })
    intersection.observe(container)
    container.addEventListener('pointerdown', onPointerDown)
    container.addEventListener('pointermove', onPointerMove)
    container.addEventListener('pointerup', onPointerUp)
    container.addEventListener('pointercancel', onPointerCancel)
    container.addEventListener('pointerleave', onPointerLeave)
    container.addEventListener('wheel', onWheel, { passive: false })
    container.addEventListener('keydown', onKeyDown)
    container.addEventListener('focusin', onFocusIn)
    container.addEventListener('focusout', onFocusOut)
    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('keydown', onAnyKey, true)
    document.addEventListener('pointerdown', onAnyPointer, true)
    lastItems = getSettings().items
    lastItems.forEach(item => textureFor(item.image))
    resize()

    const slotFor = (index: number) => {
      const count = getSettings().items.length
      const slot = nearest()
      const base = slot - wrap(slot, count) + index
      return [base - count, base, base + count].reduce((best, value) =>
        Math.abs(value - slot) < Math.abs(best - slot) ? value : best
      )
    }

    // 字体在挂载后解析，避免 SSR 阶段访问 document
    const settings = getSettings()
    fontFamily.value = settings.font
    fontRequested.value = `${settings.font}|${settings.fontUrl ?? ''}`
    resolveFont(settings.font, settings.fontUrl).then(resolved => {
      if (!alive) return
      fontFamily.value = resolved
      wake()
    })

    wakeEngine = wake
    openIndex = (index: number) => openSlot(slotFor(index))
    focusIndex = (index: number) => setSlot(slotFor(index), false)
    closeEngine = close
    status.value = 'ready'

    onBeforeUnmount(() => {
      alive = false
      frames.stop()
      onFrame = null
      clearTimeout(snapTimer)
      wakeEngine = null
      openIndex = null
      focusIndex = null
      closeEngine = null
      resizeObserver.disconnect()
      intersection.disconnect()
      container.removeEventListener('pointerdown', onPointerDown)
      container.removeEventListener('pointermove', onPointerMove)
      container.removeEventListener('pointerup', onPointerUp)
      container.removeEventListener('pointercancel', onPointerCancel)
      container.removeEventListener('pointerleave', onPointerLeave)
      container.removeEventListener('wheel', onWheel)
      container.removeEventListener('keydown', onKeyDown)
      container.removeEventListener('focusin', onFocusIn)
      container.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('keydown', onAnyKey, true)
      document.removeEventListener('pointerdown', onAnyPointer, true)
      labelLayer.replaceChildren()
      textures.forEach(entry => entry.texture && gl.deleteTexture(entry.texture))
      gl.deleteTexture(blank)
      gl.deleteProgram(program)
      gl.deleteBuffer(vertexBuffer)
      gl.deleteBuffer(indexBuffer)
      gl.deleteVertexArray(vao)
      if (!canvasEl.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext()
    })
  })

  // 字体解析：解析完成后唤醒引擎，让标题用上真正的字族
  watch(
    () => {
      const s = getSettings()
      return [s.font, s.fontUrl]
    },
    async ([font, fontUrl]) => {
      const key = `${font}|${fontUrl ?? ''}`
      if (key === fontRequested.value) return
      fontRequested.value = key
      fontFamily.value = font
      const resolved = await resolveFont(font, fontUrl)
      fontFamily.value = resolved
      wakeEngine?.()
    },
    { flush: 'post' }
  )

  // props 变化后需要重排 / 重绘
  watch(
    () => {
      const s = getSettings()
      return [
        s.items, s.bend, s.textColor, s.borderRadius, s.scrollSpeed, s.scrollEase, s.itemSize,
        s.itemAspect, s.gap, s.wave, s.fadeEdges, s.shadow, s.grayscale, s.showTitles,
        s.snap, s.autoScroll, s.openOnClick, s.intro, s.dpr
      ]
    },
    () => wakeEngine?.(),
    { flush: 'post' }
  )

  return {
    status,
    active,
    open,
    openItem: (index: number) => openIndex?.(index),
    focusItem: (index: number) => focusIndex?.(index),
    close: () => closeEngine?.()
  }
}
