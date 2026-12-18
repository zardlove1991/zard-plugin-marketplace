import { onBeforeUnmount, onMounted, shallowRef, type Ref } from 'vue'
import { useRafLoop } from './useRafLoop'
import { prefersReducedMotion } from './usePrefersReducedMotion'

/** 已归一化到 0–1 的进度 */
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** 进度 x 在 [a,b] 中的位置，缓入缓出 */
export function seg(x: number, a: number, b: number) {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
/** 一次精确步长的临界阻尼弹簧：不过冲、可中途反向 */
export function springStep(x: number, v: number, target: number, omega: number, dt: number) {
  const d = x - target
  const c = v + omega * d
  const e = Math.exp(-omega * dt)
  return [target + (d + c * dt) * e, (c - omega * (d + c * dt)) * e] as const
}
/** 环形 n 张里，第 j 张相对轮播位置 s 的偏移（取最近一圈） */
export function ringOffset(j: number, s: number, n: number) {
  const k = j + n * Math.round((s - j) / n)
  return k - s
}
/** 领先曲线：比 p 更早到达终点（power k） */
export const lead = (p: number, k: number) => 1 - Math.pow(1 - clamp01(p), k)
/** 盒（顶 y、高 h）被画框底边 fb 切开：[亮墨迹底部内缩, 暗墨迹顶部内缩] */
export function inkCut(y: number, h: number, fb: number) {
  const cut = Math.min(Math.max(fb - y, 0), h)
  return [h - cut, cut] as const
}

export interface ReadingStat {
  value: string
  label: string
  /** 只在暗面显示（亮面按钮旁保留三项） */
  restOnly?: boolean
}

export interface ReadingScene {
  src: string
  alt: string
}

export interface ReadingMorphState {
  /** 当前卡片是否翻开（0 暗 / 1 亮），由弹簧驱动 */
  open: boolean
  /** 当前帧 */
  frame: number
}

type Box = { x: number; y: number; w: number; h: number }
type Geo = {
  frame: [Box, Box]
  title: [Box, Box]
  author: [Box, Box]
  btn: [Box, Box]
  stats: [Box, Box][]
  dividers: Box[]
  synopsis: Box
}

type Live = {
  frame: HTMLElement | null
  scrim: HTMLElement | null
  ctl: HTMLElement | null
  title: HTMLElement | null
  author: HTMLElement | null
  btn: HTMLElement | null
  btnShadow: HTMLElement | null
  glass: HTMLElement | null
  solid: HTMLElement | null
  labelL: HTMLElement | null
  labelD: HTMLElement | null
  syn: HTMLElement | null
  slides: (HTMLImageElement | null)[]
  stats: (HTMLElement | null)[]
  dividers: (HTMLElement | null)[]
}

export interface UseReadingMorphCardOptions {
  card: Ref<HTMLElement | null>
  ghostA: Ref<HTMLElement | null>
  ghostB: Ref<HTMLElement | null>
  live: Live
  /** 场景数 */
  count: () => number
  /** 是否强制打开（受控），undefined 为自由交互 */
  forcedOpen: () => boolean | undefined
  /** 当前轮播帧（受控） */
  index: () => number
  stats: () => ReadingStat[]
  onOpenChange: (open: boolean) => void
}

const R_OUT = 22
const INSET = 7
const R_IN = R_OUT - INSET
const OMEGA = 6

/**
 * Reading Morph Card 的引擎：弹簧驱动的 morph + 双 ghost 布局测量 + 双色墨迹裁剪。
 * 纯函数（clamp01/lerp/seg/...）在上面独立导出，便于单测。
 */
export function useReadingMorphCard(options: UseReadingMorphCardOptions) {
  const { card, ghostA, ghostB, live, count, forcedOpen, index, stats, onOpenChange } = options

  const ready = shallowRef(false)
  let geo: Geo | null = null
  let m = 0
  let mv = 0
  let s = 0
  let sv = 0
  let targetM = 0
  let targetS = 0
  let reduced = false
  let openState = false
  let observer: ResizeObserver | null = null

  const at = (p: [Box, Box], k: number): Box => ({
    x: lerp(p[0].x, p[1].x, k),
    y: lerp(p[0].y, p[1].y, k),
    w: lerp(p[0].w, p[1].w, k),
    h: lerp(p[0].h, p[1].h, k)
  })
  const place = (el: HTMLElement, b: Box) => {
    el.style.transform = `translate3d(${b.x}px,${b.y}px,0)`
  }
  const ink = (el: HTMLElement, b: Box, fb: number) => {
    const c = inkCut(b.y, b.h, fb)
    const l = el.children[0] as HTMLElement | undefined
    const d = el.children[1] as HTMLElement | undefined
    if (l) l.style.clipPath = `inset(0 -40px ${c[0]}px -40px)`
    if (d) d.style.clipPath = `inset(${c[1]}px -40px 0 -40px)`
  }

  const draw = () => {
    const g = geo
    if (!g) return
    const sm = seg(m, 0, 1)
    const mf = lead(sm, 1.5)
    const mt = lead(sm, 2.4)
    const mb = lead(sm, 3)

    const f = at(g.frame, mf)
    const fb = f.y + f.h
    if (live.frame) {
      place(live.frame, f)
      live.frame.style.width = `${f.w}px`
      live.frame.style.height = `${f.h}px`
      live.frame.style.borderRadius = `${lerp(R_OUT + 1, R_IN, mf)}px`
    }
    if (live.scrim) live.scrim.style.opacity = String(1 - seg(sm, 0, 0.5))
    const ctl = seg(sm, 0.9, 1)
    if (live.ctl) {
      live.ctl.style.opacity = String(ctl)
      live.ctl.style.pointerEvents = ctl > 0.6 ? 'auto' : 'none'
    }
    const n = Math.max(count(), 1)
    live.slides.forEach((img, j) => {
      if (!img) return
      const o = ringOffset(j, s, n)
      const near = Math.abs(o) < 0.999
      img.style.transform = `translate3d(${near ? o * f.w : 2 * f.w}px,0,0)`
      img.style.visibility = near ? 'visible' : 'hidden'
    })

    const t = at(g.title, mt)
    if (live.title) {
      place(live.title, t)
      live.title.style.width = `${t.w + 1}px`
      live.title.style.fontSize = `${lerp(25, 29, mt)}px`
      ink(live.title, t, fb)
    }
    const a = at(g.author, mt)
    if (live.author) {
      place(live.author, a)
      live.author.style.width = `${a.w + 1}px`
      ink(live.author, a, fb)
    }
    const b = at(g.btn, mb)
    const cut = inkCut(b.y, b.h, fb)
    if (live.btn) {
      place(live.btn, b)
      live.btn.style.width = `${b.w}px`
      live.btn.style.height = `${b.h}px`
    }
    if (live.btnShadow) {
      place(live.btnShadow, b)
      live.btnShadow.style.width = `${b.w}px`
      live.btnShadow.style.height = `${b.h}px`
      live.btnShadow.style.opacity = String(cut[1] / Math.max(b.h, 1))
    }
    const top = `inset(0 0 ${cut[0]}px 0)`
    const bottom = `inset(${cut[1]}px 0 0 0)`
    if (live.glass) live.glass.style.clipPath = top
    if (live.labelL) live.labelL.style.clipPath = top
    if (live.solid) live.solid.style.clipPath = bottom
    if (live.labelD) live.labelD.style.clipPath = bottom

    g.stats.forEach((p, i) => {
      const el = live.stats[i]
      if (!el) return
      const r = at(p, sm)
      place(el, r)
      el.style.opacity = String(stats()[i]?.restOnly ? 1 - seg(sm, 0, 0.25) : 1)
      ink(el, r, fb)
    })
    g.dividers.forEach((d, i) => {
      const el = live.dividers[i]
      if (!el) return
      place(el, d)
      el.style.height = `${d.h}px`
      el.style.opacity = String(1 - seg(sm, 0, 0.2))
    })
    const syn = seg(sm, 0.84, 1)
    if (live.syn) {
      live.syn.style.transform = `translate3d(${g.synopsis.x}px,${g.synopsis.y + (1 - syn) * 8}px,0)`
      live.syn.style.width = `${g.synopsis.w}px`
      live.syn.style.opacity = String(syn)
    }
  }

  const measure = () => {
    const cr0 = card.value
    const A = ghostA.value
    const B = ghostB.value
    if (!cr0 || !A || !B) return
    const cr = cr0.getBoundingClientRect()
    const r = (el: Element | null): Box => {
      if (!el) return { x: 0, y: 0, w: 0, h: 0 }
      const q = el.getBoundingClientRect()
      return { x: q.left - cr.left, y: q.top - cr.top, w: q.width, h: q.height }
    }
    const qa = (root: HTMLElement, sel: string) => Array.from(root.querySelectorAll(sel))
    const statsA = qa(A, '.rmc-gs').map(r)
    const statsBEls = qa(B, '.rmc-gs').map(r)
    let bi = 0
    const pairs: [Box, Box][] = statsA.map((sa, i) => {
      if (stats()[i]?.restOnly) {
        const prev = statsBEls[Math.max(bi - 1, 0)] || sa
        const prevA = statsA[Math.max(i - 1, 0)]
        return [sa, { x: prev.x + (sa.x - prevA.x), y: prev.y, w: sa.w, h: sa.h }]
      }
      const sb = statsBEls[bi++] || sa
      return [sa, sb]
    })
    geo = {
      frame: [{ x: -1, y: -1, w: cr.width + 2, h: cr.height + 2 }, r(B.querySelector('.rmc-gframe'))],
      title: [r(A.querySelector('.rmc-t')), r(B.querySelector('.rmc-t'))],
      author: [r(A.querySelector('.rmc-a')), r(B.querySelector('.rmc-a'))],
      btn: [r(A.querySelector('.rmc-gbtn')), r(B.querySelector('.rmc-gbtn'))],
      stats: pairs,
      dividers: qa(A, '.rmc-gdiv').map(r),
      synopsis: r(B.querySelector('.rmc-syn'))
    }
    ready.value = true
    draw()
  }

  const loop = useRafLoop({
    onFrame: (delta) => {
      const dt = Math.min(Math.max(delta, 1 / 240), 1 / 30)
      if (reduced) {
        m = targetM; mv = 0; s = targetS; sv = 0
      } else {
        const mm = springStep(m, mv, targetM, OMEGA, dt)
        m = mm[0]; mv = mm[1]
        const ss = springStep(s, sv, targetS, 7.5, dt)
        s = ss[0]; sv = ss[1]
      }
      const settled =
        Math.abs(m - targetM) < 5e-4 && Math.abs(mv) < 5e-3 &&
        Math.abs(s - targetS) < 5e-4 && Math.abs(sv) < 5e-3
      if (settled) {
        m = targetM; mv = 0; s = targetS; sv = 0
      }
      draw()
      if (settled) loop.stop()
    }
  })
  const kick = () => loop.start()

  const setOpen = (next: boolean) => {
    if (openState === next) return
    openState = next
    targetM = next ? 1 : 0
    onOpenChange(next)
    kick()
  }
  const setFrame = (next: number) => {
    targetS = next
    kick()
  }

  onMounted(() => {
    reduced = typeof window.matchMedia === 'function' && prefersReducedMotion()
    const fo = forcedOpen()
    if (fo === true) { m = 1; targetM = 1; openState = true }
    s = index(); targetS = s
    measure()
    observer = new ResizeObserver(() => measure())
    if (card.value) observer.observe(card.value)
    for (const gh of [ghostA.value, ghostB.value]) {
      gh?.querySelectorAll('.rmc-t,.rmc-a,.rmc-gbtn,.rmc-gs,.rmc-syn,.rmc-gframe')
        .forEach((el) => observer?.observe(el))
    }
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => measure())
    }
  })

  onBeforeUnmount(() => {
    loop.stop()
    observer?.disconnect()
  })

  return { ready, setOpen, setFrame, measure, isOpen: () => openState }
}
