// @ts-nocheck
// GhostFibers 引擎：把 React 原件的 useEffect 主体逐段搬成 Vue 生命周期。
// WebGL2 渲染、bloom 链、命中检测与交互逻辑与上游一致。
import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { useRafLoop } from './useRafLoop'
import {
  BLOOM_LEVELS,
  CAMERA,
  COMPOSITE_FRAGMENT,
  COMPOSITE_UNIFORMS,
  DOT_FRAGMENT,
  DOT_UNIFORMS,
  DOT_VERTEX,
  DUST_UNIFORMS,
  DUST_VERTEX,
  FULLSCREEN,
  BRIGHT_FRAGMENT,
  DOWN_FRAGMENT,
  UP_FRAGMENT,
  INTRO_SECONDS,
  MAX_RENDER_DIM,
  PLACEMENTS,
  PASS_UNIFORMS,
  RIBBON_GAIN,
  RIBBON_LENGTH,
  RIBBON_TINT,
  applyMat3,
  clamp,
  frustum,
  link,
  multiply,
  orientation
} from './ghostFibersCore'

export interface GhostFibersSettings {
  glowColor: string
  lineColor: string
  secondaryColor: string
  gradient: number
  speed: number
  scale: number
  rotation: number
  rollSpeed: number
  layers: number
  waves: number
  twist: number
  threads: number
  volume: number
  spread: number
  density: number
  thickness: number
  flow: number
  dotLength: number
  tips: number
  foldGlow: number
  perspective: number
  depthOfField: number
  focusDepth: number
  particles: number
  sparkle: number
  glow: number
  brightness: number
  vignette: number
  grain: number
  mouseInteraction: boolean
  hover: number
  mouseStrength: number
  pulseOnClick: boolean
  intro: boolean
  lightMode: boolean
  paused: boolean
  dpr?: number
}

export interface UseGhostFibersOptions {
  root: Ref<HTMLElement | null>
  canvas: Ref<HTMLCanvasElement | null>
  getSettings: () => GhostFibersSettings
}

export function useGhostFibers({ root, canvas, getSettings }: UseGhostFibersOptions) {
  const status = ref<'loading' | 'ready' | 'error'>('loading')
  let wakeEngine: (() => void) | null = null

  // 帧循环只有一个，onMounted 里装上逐帧函数；滚出视口、切到后台时停下，回来再启动，卸载时自动停
  let onFrame: ((delta: number) => void) | null = null
  const loop = useRafLoop({ onFrame: delta => onFrame?.(delta) })

  onMounted(() => {
    const container = root.value
    const canvasEl = canvas.value
    const gl = canvasEl?.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false
    })
    if (!container || !canvasEl || !gl) {
      status.value = 'error'
      return
    }

    const floatTargets = !!gl.getExtension('EXT_color_buffer_float')
    const dots = link(gl, DOT_VERTEX, DOT_FRAGMENT, DOT_UNIFORMS)
    const dust = link(gl, DUST_VERTEX, DOT_FRAGMENT, DUST_UNIFORMS)
    const bright = link(gl, FULLSCREEN, BRIGHT_FRAGMENT, PASS_UNIFORMS)
    const down = link(gl, FULLSCREEN, DOWN_FRAGMENT, PASS_UNIFORMS)
    const up = link(gl, FULLSCREEN, UP_FRAGMENT, PASS_UNIFORMS)
    const composite = link(gl, FULLSCREEN, COMPOSITE_FRAGMENT, COMPOSITE_UNIFORMS)
    if (!dots || !dust || !bright || !down || !up || !composite) {
      status.value = 'error'
      return
    }

    const format = floatTargets ? gl.RGBA16F : gl.RGBA8
    const makeTarget = () => ({ texture: null, framebuffer: gl.createFramebuffer(), width: 0, height: 0 })
    const allocate = (target, width, height) => {
      if (target.texture && target.width === width && target.height === height) return
      if (target.texture) gl.deleteTexture(target.texture)
      const texture = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
      target.texture = texture
      target.width = width
      target.height = height
    }
    const scene = makeTarget()
    const chain = Array.from({ length: BLOOM_LEVELS }, makeTarget)
    const vao = gl.createVertexArray()

    const probe = document.createElement('canvas')
    probe.width = 1
    probe.height = 1
    const probeContext = probe.getContext('2d', { willReadFrequently: true })
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const state = {
      time: 0,
      roll: 0,
      flow: 0,
      frame: 0,
      intro: getSettings().intro && !reduce ? 0 : INTRO_SECONDS,
      width: 1,
      height: 1,
      fit: 1,
      colorKey: '',
      glow: [0.55, 0.36, 0.96],
      line: [1, 0.85, 0.98],
      secondary: [0.44, 0.29, 0.77],
      pointer: { x: 0, y: 0, inside: false },
      hover: { x: 0, y: 0, presence: 0, placed: false },
      look: { x: 0, y: 0, vx: 0, vy: 0 },
      focus: CAMERA + getSettings().focusDepth * 3,
      pulse: { s: 0, age: 9, strength: 0, ribbon: 0 },
      camera: null
    }
    let visible = true

    const toRgb = (value, fallback) => {
      if (!probeContext || !value) return fallback
      const css = /^[0-9a-f]{3,8}$/i.test(value) ? `#${value}` : value
      probeContext.clearRect(0, 0, 1, 1)
      probeContext.fillStyle = '#000000'
      probeContext.fillStyle = css
      probeContext.fillRect(0, 0, 1, 1)
      const [r, g, b] = probeContext.getImageData(0, 0, 1, 1).data
      return [r / 255, g / 255, b / 255]
    }

    const resolveColors = s => {
      const key = `${s.glowColor}|${s.lineColor}|${s.secondaryColor}|${s.lightMode}`
      if (key === state.colorKey) return
      state.colorKey = key
      state.glow = toRgb(s.glowColor, [0.55, 0.36, 0.96])
      state.secondary = s.secondaryColor ? toRgb(s.secondaryColor, state.glow) : state.glow.map(c => c * 0.8)
      if (s.lineColor) state.line = toRgb(s.lineColor, state.glow)
      else state.line = s.lightMode ? state.glow : state.glow.map(c => c + (1 - c) * 0.72)
    }

    const centerLocal = (s, t, ribbon, waves) => {
      const place = PLACEMENTS[ribbon]
      const ph = place[3]
      const x = s * RIBBON_LENGTH
      const y =
        waves * (0.52 * Math.sin(x * 0.43 + t * 0.31 + ph) + 0.26 * Math.sin(x * 0.79 - t * 0.23 + 1.3 + ph * 0.7)) +
        place[0] +
        x * place[2]
      const z = waves * 0.65 * Math.sin(x * 0.33 + t * 0.19 + 0.7 + ph * 1.3) + place[1]
      return [x, y, z]
    }

    const cameraFor = s => {
      const aspect = state.width / Math.max(state.height, 1)
      const eye = [0, 0, CAMERA]
      const projection = frustum(0.56, aspect, 0.1, 60)
      const view = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -eye[0], -eye[1], -eye[2], 1]
      const orient = orientation(s.perspective * 0.85 + state.look.x * 0.22, 0.12 - state.look.y * 0.14, s.rotation)
      return { eye, viewProj: multiply(projection, view), orient }
    }

    const screenOf = (camera, world) => {
      const m = camera.viewProj
      const x = m[0] * world[0] + m[4] * world[1] + m[8] * world[2] + m[12]
      const y = m[1] * world[0] + m[5] * world[1] + m[9] * world[2] + m[13]
      const w = m[3] * world[0] + m[7] * world[1] + m[11] * world[2] + m[15]
      return { x: ((x / w) * 0.5 + 0.5) * state.width, y: (0.5 - (y / w) * 0.5) * state.height, depth: w }
    }

    const nearestOnRibbon = (s, px, py) => {
      const camera = state.camera
      if (!camera) return null
      let best = null
      for (let ribbon = 0; ribbon < s.layers; ribbon += 1) {
        for (let i = 0; i <= 96; i += 1) {
          const u = i / 96 - 0.5
          const local = centerLocal(u, state.time, ribbon, s.waves).map(c => c * s.scale * state.fit)
          const world = applyMat3(camera.orient, local)
          const screen = screenOf(camera, world)
          const gap = Math.hypot(screen.x - px, screen.y - py)
          if (!best || gap < best.gap) best = { gap, s: u, ribbon, depth: screen.depth }
        }
      }
      return best
    }

    const resize = () => {
      const s = getSettings()
      const width = Math.max(1, container.clientWidth)
      const height = Math.max(1, container.clientHeight)
      const baseDpr = Math.min(s.dpr || window.devicePixelRatio || 1, 2)
      const longest = Math.max(width, height) * baseDpr
      const ratio = longest > MAX_RENDER_DIM ? (baseDpr * MAX_RENDER_DIM) / longest : baseDpr
      const pixelWidth = Math.max(1, Math.round(width * ratio))
      const pixelHeight = Math.max(1, Math.round(height * ratio))
      if (canvasEl.width !== pixelWidth || canvasEl.height !== pixelHeight) {
        canvasEl.width = pixelWidth
        canvasEl.height = pixelHeight
      }
      state.width = width
      state.height = height
      state.fit = clamp(width / height / 1.5, 0.6, 1)
      render()
    }

    const drawPass = (program, target, source, texel) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer)
      gl.viewport(0, 0, target.width, target.height)
      gl.useProgram(program.program)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, source.texture)
      gl.uniform1i(program.uniforms.uSource, 0)
      gl.uniform2f(program.uniforms.uTexel, texel[0], texel[1])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    const render = () => {
      const s = getSettings()
      resolveColors(s)
      const camera = cameraFor(s)
      state.camera = camera
      const ratio = canvasEl.height / Math.max(state.height, 1)
      const intro = s.paused || reduce ? 1 : clamp(state.intro / INTRO_SECONDS, 0, 1)
      const introEase = 1 - (1 - intro) * (1 - intro) * (1 - intro)

      allocate(scene, canvasEl.width, canvasEl.height)
      gl.bindVertexArray(vao)
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.framebuffer)
      gl.viewport(0, 0, canvasEl.width, canvasEl.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)

      const dotsPerFiber = Math.round(260 * s.density)
      const blurCap = 22 * clamp(Math.sqrt(56000 / (s.threads * dotsPerFiber * s.layers)), 0.45, 1)
      const area = Math.max(0.8 * s.thickness, 0.45) ** 2 / 0.64
      const load = Math.pow((s.threads / 72) * s.density * area, -0.75)
      gl.useProgram(dots.program)
      const u = dots.uniforms
      gl.uniform1f(u.uTime, state.time)
      gl.uniform1f(u.uTwist, s.twist)
      gl.uniform1f(u.uRoll, state.roll)
      gl.uniform1f(u.uWaves, s.waves)
      gl.uniform1f(u.uWidth, 0.62 * s.spread)
      gl.uniformMatrix3fv(u.uOrient, false, camera.orient)
      gl.uniform1f(u.uScale, s.scale * state.fit)
      gl.uniformMatrix4fv(u.uViewProj, false, camera.viewProj)
      gl.uniform3f(u.uEye, camera.eye[0], camera.eye[1], camera.eye[2])
      gl.uniform2f(u.uViewport, canvasEl.width, canvasEl.height)
      gl.uniform1f(u.uDpr, ratio)
      gl.uniform1f(u.uFibers, s.threads)
      gl.uniform1f(u.uDots, dotsPerFiber)
      gl.uniform1f(u.uFlow, state.flow)
      gl.uniform1f(u.uSize, 1.6 * s.thickness)
      gl.uniform1f(u.uFocus, state.focus)
      gl.uniform1f(u.uDof, s.depthOfField)
      gl.uniform1f(u.uMaxCoc, blurCap)
      gl.uniform1f(u.uFocal, CAMERA)
      gl.uniform1f(u.uIntro, introEase)
      gl.uniform4f(u.uPulse, state.pulse.s, state.pulse.age, state.pulse.strength, state.pulse.ribbon)
      gl.uniform4f(
        u.uHover,
        state.hover.x * ratio,
        (state.height - state.hover.y) * ratio,
        140 * ratio,
        state.hover.presence * s.mouseStrength
      )
      gl.uniform1f(u.uPart, s.hover === 1 ? 1 : 0)
      gl.uniform1f(u.uDotLength, s.dotLength)
      gl.uniform1f(u.uSparkle, s.sparkle)
      gl.uniform1f(u.uDepthSpread, 0.12)
      gl.uniform1f(u.uVolume, s.volume)
      gl.uniform3f(u.uGlowColor, state.glow[0], state.glow[1], state.glow[2])
      gl.uniform3f(u.uLineColor, state.line[0], state.line[1], state.line[2])
      gl.uniform3f(u.uSecondaryColor, state.secondary[0], state.secondary[1], state.secondary[2])
      gl.uniform1f(u.uTips, s.tips)
      gl.uniform1f(u.uGradient, s.gradient)
      gl.uniform1f(u.uFold, s.foldGlow)
      for (let ribbon = 0; ribbon < s.layers; ribbon += 1) {
        const place = PLACEMENTS[ribbon]
        gl.uniform1f(u.uRibbon, ribbon)
        gl.uniform4f(u.uPlace, place[0], place[1], place[2], place[3])
        gl.uniform1f(u.uGain, RIBBON_GAIN[ribbon] * load)
        gl.uniform1f(u.uTint, RIBBON_TINT[ribbon])
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.threads * dotsPerFiber)
      }

      const dustCount = Math.round(420 * s.particles)
      if (dustCount > 0) {
        gl.useProgram(dust.program)
        const d = dust.uniforms
        gl.uniformMatrix4fv(d.uViewProj, false, camera.viewProj)
        gl.uniform2f(d.uViewport, canvasEl.width, canvasEl.height)
        gl.uniform1f(d.uDpr, ratio)
        gl.uniform1f(d.uTime, state.time)
        gl.uniform1f(d.uSize, 2.2 * s.thickness)
        gl.uniform1f(d.uFocus, state.focus)
        gl.uniform1f(d.uDof, s.depthOfField)
        gl.uniform1f(d.uMaxCoc, 22)
        gl.uniform1f(d.uFocal, CAMERA)
        gl.uniform1f(d.uIntro, introEase)
        gl.uniform1f(d.uSparkle, s.sparkle)
        gl.uniform1f(d.uScale, s.scale * state.fit)
        gl.uniform1f(d.uGradient, s.gradient)
        gl.uniform1f(d.uGain, 1 / s.thickness)
        gl.uniform3f(d.uGlowColor, state.glow[0], state.glow[1], state.glow[2])
        gl.uniform3f(d.uLineColor, state.line[0], state.line[1], state.line[2])
        gl.uniform3f(d.uSecondaryColor, state.secondary[0], state.secondary[1], state.secondary[2])
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, dustCount)
      }
      gl.disable(gl.BLEND)

      const blooming = s.glow > 0.001 && !s.lightMode
      gl.bindVertexArray(vao)
      if (blooming) {
        chain.forEach((target, index) => {
          allocate(
            target,
            Math.max(1, Math.round(canvasEl.width / 2 ** (index + 1))),
            Math.max(1, Math.round(canvasEl.height / 2 ** (index + 1)))
          )
        })
        drawPass(bright, chain[0], scene, [0.5 / scene.width, 0.5 / scene.height])
        for (let index = 1; index < BLOOM_LEVELS; index += 1) {
          drawPass(down, chain[index], chain[index - 1], [1 / chain[index - 1].width, 1 / chain[index - 1].height])
        }
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE)
        for (let index = BLOOM_LEVELS - 1; index > 0; index -= 1) {
          drawPass(up, chain[index - 1], chain[index], [0.5 / chain[index].width, 0.5 / chain[index].height])
        }
        gl.disable(gl.BLEND)
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, canvasEl.width, canvasEl.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(composite.program)
      const c = composite.uniforms
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, scene.texture)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, blooming ? chain[0].texture : scene.texture)
      gl.uniform1i(c.uScene, 0)
      gl.uniform1i(c.uBloom, 1)
      gl.uniform1f(c.uGlow, blooming ? s.glow : 0)
      gl.uniform1f(c.uBrightness, s.brightness)
      gl.uniform1f(c.uLightMode, s.lightMode ? 1 : 0)
      gl.uniform1f(c.uGrain, s.grain)
      gl.uniform1f(c.uVignette, s.vignette)
      gl.uniform1f(c.uFrame, state.frame % 977)
      gl.uniform2f(c.uView, canvasEl.width, canvasEl.height)
      gl.uniform1f(c.uDpr, ratio)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, null)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, null)
      gl.bindVertexArray(null)
    }

    onFrame = delta => {
      if (!visible || document.hidden) {
        loop.stop()
        return
      }
      const s = getSettings()
      // 重新启动（含从不可见恢复）之后的第一帧 delta 为 0：沿用原来的约定，这一帧按 1/60 秒推进
      const elapsed = delta > 0 ? delta / 1000 : 1 / 60
      const dt = Math.min(0.05, elapsed)
      const moving = !s.paused && !reduce
      if (moving) {
        state.frame += 1
        state.time += dt * s.speed
        state.roll += dt * s.speed * s.rollSpeed
        state.flow += dt * s.flow * 12
        state.intro += Math.min(elapsed, 1)
      } else if (state.intro < INTRO_SECONDS) {
        state.intro = INTRO_SECONDS
      }
      state.pulse.age += dt
      state.pulse.strength = Math.max(0, 1 - state.pulse.age / 1.8) ** 2

      const { pointer, hover, look } = state
      const active = s.mouseInteraction && pointer.inside && !reduce
      if (active && !hover.placed) {
        hover.x = pointer.x
        hover.y = pointer.y
        hover.placed = true
      }
      hover.x += (pointer.x - hover.x) * (1 - Math.exp(-dt / 0.08))
      hover.y += (pointer.y - hover.y) * (1 - Math.exp(-dt / 0.08))
      const goal = active ? 1 : 0
      hover.presence += (goal - hover.presence) * (1 - Math.exp(-dt / (goal > hover.presence ? 0.3 : 0.6)))
      if (!active && hover.presence < 0.001) hover.placed = false
      const lookX = active ? (pointer.x / state.width - 0.5) * 0.5 : 0
      const lookY = active ? (0.5 - pointer.y / state.height) * 0.5 : 0
      look.vx += (30 * (lookX - look.x) - 11 * look.vx) * dt
      look.vy += (30 * (lookY - look.y) - 11 * look.vy) * dt
      look.x += look.vx * dt
      look.y += look.vy * dt

      const resting = CAMERA + s.focusDepth * 3
      let focusGoal = resting
      if (active && s.hover === 0) {
        const near = nearestOnRibbon(s, hover.x, hover.y)
        if (near) focusGoal = resting + (near.depth - resting) * hover.presence * Math.min(1, s.mouseStrength)
      }
      state.focus += (focusGoal - state.focus) * (1 - Math.exp(-dt / 0.35))

      render()
      const settling =
        Math.abs(goal - hover.presence) > 0.002 ||
        Math.abs(lookX - look.x) > 0.0002 ||
        Math.abs(lookY - look.y) > 0.0002 ||
        Math.abs(focusGoal - state.focus) > 0.001 ||
        state.pulse.strength > 0.001
      if (!(moving || settling)) loop.stop()
    }

    // 已经在跑时 start() 什么都不做
    const wake = () => {
      if (visible && !document.hidden) loop.start()
    }

    const onPointerMove = event => {
      const rect = container.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      state.pointer.x = x
      state.pointer.y = y
      state.pointer.inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height
      wake()
    }

    const onPointerDown = event => {
      const s = getSettings()
      if (!s.mouseInteraction || !s.pulseOnClick || event.button !== 0 || reduce) return
      if (
        event.target instanceof Element &&
        event.target.closest('a, button, input, textarea, select, label, [role="button"]')
      )
        return
      const rect = container.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) return
      const near = nearestOnRibbon(s, x, y)
      if (near) state.pulse = { s: near.s, age: 0, strength: 1, ribbon: near.ribbon }
      wake()
    }

    const onPointerLeave = () => {
      state.pointer.inside = false
      wake()
    }

    // 停掉再启动会让下一帧按「刚启动」算：后台积压的那段时间不会被一口气补上
    const onVisibility = () => {
      loop.stop()
      wake()
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(container)
    const intersection = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting)
      if (visible) {
        loop.stop()
        wake()
      }
    })
    intersection.observe(container)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown)
    document.documentElement.addEventListener('pointerleave', onPointerLeave)
    document.addEventListener('visibilitychange', onVisibility)
    resize()
    wake()

    wakeEngine = () => {
      // 没在跑时先同步重绘一帧，设置的变化立刻可见；在跑就交给下一帧
      if (!loop.isRunning()) render()
      wake()
    }
    status.value = 'ready'

    onBeforeUnmount(() => {
      loop.stop()
      onFrame = null
      wakeEngine = null
      resizeObserver.disconnect()
      intersection.disconnect()
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      document.documentElement.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('visibilitychange', onVisibility)
      gl.deleteVertexArray(vao)
      ;[scene, ...chain].forEach(target => {
        if (target.texture) gl.deleteTexture(target.texture)
        gl.deleteFramebuffer(target.framebuffer)
      })
      ;[dots, dust, bright, down, up, composite].forEach(entry => gl.deleteProgram(entry.program))
    })
  })

  // React 的第二个 effect 无依赖数组：每次渲染都会读最新 settings 并重绘。
  watch(
    () => {
      const s = getSettings()
      return [
        s.glowColor, s.lineColor, s.secondaryColor, s.gradient, s.speed, s.scale, s.rotation,
        s.rollSpeed, s.layers, s.waves, s.twist, s.threads, s.volume, s.spread, s.density,
        s.thickness, s.flow, s.dotLength, s.tips, s.foldGlow, s.perspective, s.depthOfField,
        s.focusDepth, s.particles, s.sparkle, s.glow, s.brightness, s.vignette, s.grain,
        s.mouseInteraction, s.hover, s.mouseStrength, s.pulseOnClick, s.intro, s.lightMode,
        s.paused, s.dpr
      ]
    },
    () => wakeEngine?.(),
    { flush: 'post' }
  )

  return { status }
}
