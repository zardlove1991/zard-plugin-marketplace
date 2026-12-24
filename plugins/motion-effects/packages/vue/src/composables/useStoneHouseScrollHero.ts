import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { useRafLoop } from './useRafLoop'
import {
  BEATS,
  CALLS,
  DAMPING,
  COLUMN,
  DOOR,
  DOOR_TIME,
  EDGE_AT_START,
  EXPOSURE,
  EXPOSURE_COLUMN,
  EXPOSURE_NARROW,
  HALT,
  INTERACTIVE,
  SOUND,
  STAIRS,
  STAGGER,
  TIP,
  beatWindow,
  bounds,
  clamp,
  curve,
  edgeAt,
  filmTime,
  gentle,
  postOffset,
  risen,
  seekFrame,
  soundMix,
  toneLight,
  ROOMS,
  type BeatName,
  type Mix,
  type Track
} from './stoneHouseCore'

export interface StoneHouseSheet {
  root: HTMLElement | null
  img: HTMLImageElement | null
  shadow: HTMLElement | null
}

export interface StoneHouseNodes {
  segment: HTMLElement | null
  frame: HTMLElement | null
  film: HTMLVideoElement | null
  exposure: HTMLElement | null
  handover: HTMLElement | null
  grain: HTMLElement | null
  grainAfter: HTMLElement | null
  soundButton: HTMLButtonElement | null
  stairs: HTMLElement | null
  title: HTMLElement | null
  parts: Partial<Record<BeatName, HTMLElement | null>>
  words: (HTMLElement | null)[]
  house: HTMLElement | null
  windowPane: HTMLElement | null
  sheets: StoneHouseSheet[]
  names: HTMLElement[]
  descriptions: HTMLElement[]
  next: HTMLElement | null
  index: HTMLElement | null
}

type Anlage = {
  set: (m: Mix) => void
  door: () => void
  toggle: (shown: boolean) => void
  setVisible: (yes: boolean) => void
  close: () => void
}

/** 编织一张按设备像素密度生成的噪点瓦片，供画面与后文共用 */
function grainTile() {
  const dpr = Math.min(3, window.devicePixelRatio || 1)
  const side = Math.round(96 * dpr)
  const c = document.createElement('canvas')
  c.width = side
  c.height = side
  const g = c.getContext('2d')
  if (!g) return null
  const image = g.createImageData(side, side)
  const d = image.data
  for (let i = 0; i < d.length; i += 4) {
    const bright = Math.random() < 0.5
    const v = bright ? 255 : 0
    d[i] = v
    d[i + 1] = v
    d[i + 2] = v
    d[i + 3] = Math.round(Math.random() * (bright ? 16 : 22))
  }
  g.putImageData(image, 0, 0)
  return { url: c.toDataURL('image/png'), size: side / dpr }
}

/** framer-motion 弹簧（stiffness 170, damping 32, mass 0.4）的离散实现 */
function springStep(x: number, v: number, target: number, dt: number) {
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)))
  const h = dt / steps
  for (let i = 0; i < steps; i += 1) {
    const a = (170 * (target - x) - 32 * v) / 0.4
    v += a * h
    x += v * h
  }
  if (Math.abs(target - x) < 0.0004 && Math.abs(v) < 0.0004) return [target, 0] as const
  return [x, v] as const
}

/** 点击后才创建的五轨环境声与单发音效 */
function buildSound(): Anlage | null {
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  const ctx = new Ctx()
  const sum = ctx.createGain()
  sum.gain.value = 0
  sum.connect(ctx.destination)
  const muffled = ctx.createBiquadFilter()
  muffled.type = 'lowpass'
  muffled.frequency.value = 16000
  muffled.Q.value = 0.4
  muffled.connect(sum)
  const tracks: Record<Track, GainNode> = {
    birds: ctx.createGain(),
    wald: ctx.createGain(),
    surf: ctx.createGain(),
    water: ctx.createGain(),
    room: ctx.createGain()
  }
  tracks.birds.connect(muffled)
  tracks.wald.connect(muffled)
  tracks.surf.connect(muffled)
  tracks.water.connect(muffled)
  tracks.room.connect(sum)
  for (const g of Object.values(tracks)) g.gain.value = 0

  let calls: AudioBuffer[] = []
  let door: AudioBuffer | null = null
  let shown = false
  let onScreen = true
  let nextCall = 0
  let sleep = 0
  const alt: Mix = { birds: -1, wald: -1, surf: -1, water: -1, room: -1, muffled: -1 }

  const loadBuffer = async (url: string) => {
    const reply = await fetch(url)
    return ctx.decodeAudioData(await reply.arrayBuffer())
  }
  void Promise.all([...Object.values(SOUND), ...CALLS, DOOR].map(loadBuffer))
    .then((puffer) => {
      (Object.keys(SOUND) as Track[]).forEach((track, i) => {
        const b = puffer[i]
        const [a, e] = bounds(b)
        const q = ctx.createBufferSource()
        q.buffer = b
        q.loop = true
        q.loopStart = a
        q.loopEnd = e
        q.connect(tracks[track])
        // 每条循环从不同位置起播，避免它们的周期对齐
        q.start(0, a + Math.random() * (e - a))
      })
      calls = puffer.slice(Object.keys(SOUND).length, -1)
      door = puffer[puffer.length - 1]
    })
    .catch(() => {})

  const updateLevel = () => {
    const loud = shown && onScreen
    window.clearTimeout(sleep)
    if (loud && ctx.state !== 'running') void ctx.resume()
    sum.gain.setTargetAtTime(loud ? 1 : 0, ctx.currentTime, loud ? 0.6 : 0.2)
    if (!loud) sleep = window.setTimeout(() => void ctx.suspend(), 1200)
  }

  const call = (strength: number) => {
    const b = calls[Math.floor(Math.random() * calls.length)]
    if (!b) return
    const q = ctx.createBufferSource()
    q.buffer = b
    q.playbackRate.value = 0.93 + Math.random() * 0.14
    const g = ctx.createGain()
    g.gain.value = (0.3 + Math.random() * 0.35) * strength
    q.connect(g)
    if (typeof ctx.createStereoPanner === 'function') {
      const side = ctx.createStereoPanner()
      side.pan.value = (Math.random() * 2 - 1) * 0.75
      g.connect(side)
      side.connect(muffled)
    } else {
      g.connect(muffled)
    }
    q.start()
  }

  return {
    set(m) {
      if (!shown || ctx.state !== 'running') return
      const current = ctx.currentTime
      for (const track of Object.keys(SOUND) as Track[]) {
        if (Math.abs(m[track] - alt[track]) < 0.01) continue
        alt[track] = m[track]
        tracks[track].gain.setTargetAtTime(m[track] * TIP[track], current, 0.35)
      }
      if (Math.abs(m.muffled - alt.muffled) >= 0.01) {
        alt.muffled = m.muffled
        muffled.frequency.setTargetAtTime(16000 * Math.pow(900 / 16000, m.muffled), current, 0.35)
      }
      const clock = performance.now()
      if (calls.length && m.birds > 0.35 && clock > nextCall) {
        if (nextCall) call(m.birds)
        nextCall = clock + 3500 + Math.random() * 6500
      }
    },
    door() {
      if (!shown || !onScreen || !door || ctx.state !== 'running') return
      const q = ctx.createBufferSource()
      q.buffer = door
      const g = ctx.createGain()
      g.gain.value = 0.85
      q.connect(g)
      g.connect(sum)
      q.start()
    },
    toggle(yes) {
      shown = yes
      updateLevel()
    },
    setVisible(yes) {
      onScreen = yes
      updateLevel()
    },
    close() {
      window.clearTimeout(sleep)
      void ctx.close()
    }
  }
}

/**
 * Stone House 滚动胶片的 DOM 引擎。
 *
 * 逐帧样式只写变化的属性，不进 Vue 响应式；帧循环走共享的 useRafLoop，
 * 卸载、切后台与远离视口都会自动停。
 */
export function useStoneHouseScrollHero(nodes: StoneHouseNodes, calm: Ref<boolean>) {
  const sound = ref(false)
  const heard = ref(false)
  let anlage: Anlage | null = null
  let inImage = false
  let inHouse = false
  let tick: ((delta: number) => void) | null = null
  let houseTick: ((delta: number) => void) | null = null

  const loop = useRafLoop({
    onFrame: delta => {
      if (inImage) tick?.(delta)
      if (inHouse) houseTick?.(delta)
    },
    enabled: () => (inImage || inHouse) && !calm.value
  })

  const audible = () => anlage?.setVisible(inImage && !document.hidden)

  const toggleSound = () => {
    if (!anlage) anlage = buildSound()
    const fresh = !sound.value
    if (fresh) heard.value = true
    anlage?.toggle(fresh)
    sound.value = fresh
  }

  const onAnchorClick = (event: MouseEvent, id: string) => {
    const target = document.getElementById(id)
    if (!target) return
    event.preventDefault()
    target.scrollIntoView({ behavior: calm.value ? 'auto' : 'smooth', block: 'start' })
    target.focus({ preventScroll: true })
  }

  function setupEngine() {
    const el = nodes.segment
    const image = nodes.frame
    const v = nodes.film
    const dark = nodes.exposure
    const fuss = nodes.handover
    if (!el || !image || !v || !dark || !fuss) return () => {}

    const narrow = window.matchMedia('(max-width: 767px)')
    const column = window.matchMedia(COLUMN)

    /* 先唤醒解码器：移动端不预加载视频，立即 play()+pause() 才能显示出 seek 的帧 */
    let kicked = false
    const wake = () => {
      if (kicked) return
      v.muted = true
      v.defaultMuted = true
      v.setAttribute('muted', '')
      const run = v.play()
      if (!run) return
      run
        .then(() => {
          kicked = true
          v.pause()
        })
        .catch(() => {})
    }
    wake()
    window.addEventListener('touchend', wake, { passive: true })
    window.addEventListener('pointerup', wake, { passive: true })

    const last = new Map<HTMLElement, Record<string, string>>()
    const write = (target: HTMLElement | undefined | null, property: string, value: string) => {
      if (!target) return
      let alt = last.get(target)
      if (!alt) last.set(target, (alt = {}))
      if (alt[property] === value) return
      alt[property] = value
      target.style.setProperty(property, value)
    }

    const rows = new Map<BeatName, HTMLElement[]>()
    for (const name of Object.keys(BEATS) as BeatName[]) {
      const block = nodes.parts[name]
      if (block) rows.set(name, [...block.querySelectorAll<HTMLElement>('.sh-zi')])
    }

    const set = (name: BeatName, p: number) => {
      const target = nodes.parts[name]
      if (!target) return
      const { visibility, enter, exit, pane } = beatWindow(name, p)
      const damping = DAMPING[name]
      const opaque = visibility * (damping ? curve(damping, p) : 1)
      const lines = rows.get(name)
      if (lines?.length && pane) {
        lines.forEach((z, j) => {
          const e = gentle(clamp((p - pane.enter[0] - j * STAGGER) / (pane.enter[1] - pane.enter[0])))
          write(z, 'transform', `translate3d(0, ${((1 - e) * 108).toFixed(2)}%, 0)`)
        })
        write(target, 'opacity', opaque.toFixed(3))
        write(target, 'transform', `translate3d(0, ${(-exit * 8).toFixed(2)}px, 0)`)
        write(target, 'filter', exit < 0.02 || opaque < 0.002 ? 'none' : `blur(${(exit * 1.5).toFixed(2)}px)`)
        return
      }
      const y = (1 - enter) * 14 - exit * 8
      const blur = (1 - enter) * 3.5 + exit * 1.5
      write(target, 'opacity', opaque.toFixed(3))
      write(target, 'transform', `translate3d(0, ${y.toFixed(2)}px, 0)`)
      write(target, 'filter', blur < 0.02 || visibility < 0.002 ? 'none' : `blur(${blur.toFixed(2)}px)`)
      if (INTERACTIVE.has(name))
        write(target, 'visibility', visibility < 0.02 ? 'hidden' : 'visible')
    }

    let erst = true
    let actual = 0
    let doorReady = true
    let lastDoor = Number.POSITIVE_INFINITY

    tick = (delta: number) => {
      const dt = delta || 16.7
      const follow = 1 - Math.pow(1 - 0.12, dt / 16.7)

      const high = image.clientHeight
      const r = el.getBoundingClientRect()
      const range = Math.max(1, r.height - high)
      const travel = -r.top
      const goal = clamp(travel / range)
      if (erst) {
        actual = goal
        erst = false
      }
      actual += (goal - actual) * follow
      if (Math.abs(goal - actual) < 0.0003) actual = goal
      const p = actual
      const wide = image.clientWidth
      const filmWide = Math.max(wide, (high * 16) / 9)
      const filmHigh = Math.max(high, wide * 0.5625)

      const open = nodes.stairs
      let openTop = 0
      let openBottom = 0
      if (open && p > 0.8) {
        const a = open.getBoundingClientRect()
        const b = image.getBoundingClientRect()
        openTop = a.top - b.top
        openBottom = a.bottom - b.top
      }

      const time = Math.min(filmTime(p), HALT)
      const imageTime = seekFrame(time)
      if (v.readyState >= 1 && !v.seeking && Math.abs(v.currentTime - imageTime) > 0.04) {
        v.currentTime = imageTime
      }
      if (doorReady && time >= DOOR_TIME && lastDoor < DOOR_TIME) {
        anlage?.door()
        doorReady = false
      }
      if (time < DOOR_TIME - 0.5) doorReady = true
      lastDoor = time

      const halt = gentle(clamp((p - 0.96) / 0.04))
      const walk = clamp((travel - range) / high)
      const scale = 1 + 0.02 * halt + 0.005 * walk
      write(v, 'transform', `translate3d(0, ${(-4 * halt).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`)

      const coverage = narrow.matches
        ? curve(EXPOSURE_NARROW, p)
        : Math.max(curve(EXPOSURE, p), column.matches ? curve(EXPOSURE_COLUMN, p) : 0)
      write(dark, 'opacity', coverage.toFixed(3))
      write(
        fuss,
        'opacity',
        gentle(clamp((travel - (range - high * 0.6)) / (high * 0.6))).toFixed(3)
      )

      for (const name of Object.keys(BEATS) as BeatName[]) set(name, p)

      const inColumn = column.matches
      nodes.words.forEach((w, i) => {
        if (!w) return
        const dx = inColumn ? 0 : postOffset(time, (i + 1) as 1 | 2 | 3) * filmWide
        write(w, 'translate', inColumn ? 'none' : `${dx.toFixed(1)}px 0`)
      })

      const tit = nodes.title
      if (open && tit) {
        if (p <= 0.8) {
          write(open, 'opacity', '0')
        } else {
          const top = (high - filmHigh) / 2
          const edge = top + edgeAt(time) * filmHigh
          const deep = Math.max(0, top + EDGE_AT_START * filmHigh - openTop + 6)
          const rise = gentle(clamp((p - STAIRS[0]) / (STAIRS[1] - STAIRS[0])))
          write(tit, 'transform', `translate3d(0, ${(deep * (1 - rise)).toFixed(2)}px, 0)`)
          write(
            open,
            'clip-path',
            edge > openBottom + 40
              ? 'none'
              : `inset(-40% -12% ${(openBottom - edge).toFixed(1)}px -12%)`
          )
          write(open, 'opacity', '1')
        }
      }

      const tk = nodes.soundButton
      if (tk) {
        const present = heard.value || p > 0.175
        if (tk.dataset.present !== String(present)) tk.dataset.present = String(present)
        const bright = toneLight(time, wide < high)
        write(tk, 'color', bright ? 'var(--sh-bright)' : 'var(--sh-ink)')
      }
      const m = soundMix(time)
      anlage?.set(m)
    }

    const awake = new IntersectionObserver(
      ([entry]) => {
        inImage = !!entry?.isIntersecting
        if (inImage || inHouse) loop.start()
        else loop.stop()
        audible()
      },
      { rootMargin: '35% 0px' }
    )
    awake.observe(el)
    document.addEventListener('visibilitychange', audible)

    /* 住处舞台：四张静片按滚动依次升起，右侧目录与说明跟随切换 */
    let soft = 0
    let softV = 0
    let active = -1
    houseTick = (delta: number) => {
      const house = nodes.house
      if (!house) return
      const dt = Math.max(1 / 120, Math.min(0.064, (delta || 16.7) / 1000))
      const h = house.clientHeight || window.innerHeight
      const vh = window.innerHeight || 1
      const r = house.getBoundingClientRect()
      const travel = clamp(-r.top / Math.max(1, h - vh))
      ;[soft, softV] = springStep(soft, softV, travel, dt)
      const arrival = clamp((vh - r.top) / vh)
      const step = soft * (ROOMS.length - 1)
      write(nodes.windowPane, 'transform', `scale(${(0.9 + 0.1 * arrival).toFixed(4)})`)
      nodes.sheets.forEach((sheet, i) => {
        const lastOne = i === ROOMS.length - 1
        const up = (1 - risen(step, i)) * 100
        const next = lastOne ? 0 : risen(step, i + 1) * 14
        write(sheet.root, 'transform', `translate3d(0, ${(up - next).toFixed(3)}%, 0)`)
        write(sheet.img, 'transform', `translate3d(0, ${(-(1 - risen(step, i)) * 68).toFixed(3)}%, 0) scale(${(1.1 - 0.1 * risen(step, i)).toFixed(4)})`)
        write(sheet.shadow, 'opacity', (lastOne ? 0 : risen(step, i + 1) * 0.55).toFixed(3))
      })
      const n = Math.min(ROOMS.length - 1, Math.max(0, Math.floor(step + 0.48)))
      if (n !== active) {
        active = n
        nodes.names.forEach((li, i) => {
          if (i === n) li.setAttribute('data-on', 'true')
          else li.removeAttribute('data-on')
          if (i === n) li.setAttribute('aria-current', 'step')
          else li.removeAttribute('aria-current')
        })
        nodes.descriptions.forEach((p, i) => {
          if (i === n) p.setAttribute('data-on', 'true')
          else p.removeAttribute('data-on')
          if (i === n) p.setAttribute('aria-hidden', 'false')
          else p.setAttribute('aria-hidden', 'true')
        })
      }
    }

    const houseObserver = nodes.house
      ? new IntersectionObserver(
          ([entry]) => {
            inHouse = !!entry?.isIntersecting
            if (inImage || inHouse) loop.start()
            else loop.stop()
          },
          { rootMargin: '35% 0px' }
        )
      : null
    if (houseObserver && nodes.house) houseObserver.observe(nodes.house)

    /* 后文区块的入场：行从蒙版里升起，其余内容错开淡入 */
    const revealObserver = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting || !(entry.target instanceof HTMLElement)) continue
          entry.target.dataset.inview = 'true'
          revealObserver.unobserve(entry.target)
        }
      },
      { rootMargin: '0px 0px -12% 0px' }
    )
    for (const block of [nodes.next, nodes.index]) {
      if (block) revealObserver.observe(block)
    }

    return () => {
      awake.disconnect()
      houseObserver?.disconnect()
      revealObserver.disconnect()
      document.removeEventListener('visibilitychange', audible)
      window.removeEventListener('touchend', wake)
      window.removeEventListener('pointerup', wake)
      loop.stop()
      inHouse = false
      tick = null
      houseTick = null
    }
  }

  let teardown: (() => void) | null = null
  const restart = () => {
    teardown?.()
    teardown = null
    if (calm.value) {
      nodes.sheets.length = 0
      nodes.names.length = 0
      nodes.descriptions.length = 0
    } else {
      teardown = setupEngine()
    }
  }

  onMounted(() => {
    const tile = grainTile()
    if (tile) {
      for (const k of [nodes.grain, nodes.grainAfter]) {
        if (!k) continue
        k.style.backgroundImage = `url(${tile.url})`
        k.style.backgroundSize = `${tile.size}px ${tile.size}px`
      }
    }
    restart()
  })

  watch(calm, restart, { flush: 'post' })

  onBeforeUnmount(() => {
    teardown?.()
    teardown = null
    anlage?.close()
    anlage = null
  })

  return { sound, toggleSound, onAnchorClick }
}
