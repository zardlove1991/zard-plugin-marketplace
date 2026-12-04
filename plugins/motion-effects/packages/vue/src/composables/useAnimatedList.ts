import { prefersReducedMotion } from './usePrefersReducedMotion'
import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { useRafLoop } from './useRafLoop'
import type { AnimatedListAnimation, AnimatedListItem, AnimatedListSettings } from '../types'

const HIDDEN: Record<string, { above: string; below: string }> = {
  pop: { above: 'translate3d(0, -12px, 0) scale(0.8)', below: 'translate3d(0, 12px, 0) scale(0.8)' },
  slide: { above: 'translate3d(0, -28px, 0) scale(0.98)', below: 'translate3d(0, 28px, 0) scale(0.98)' },
  fade: { above: 'translate3d(0, -4px, 0)', below: 'translate3d(0, 4px, 0)' }
}

const SPRING =
  'linear(0, 0.0603, 0.2033, 0.3821, 0.5633, 0.7258, 0.8584, 0.9574, 1.0242, 1.0634, 1.0809, 1.0828, 1.0747, 1.0613, 1.046, 1.0313, 1.0186, 1.0085, 1.0012, 0.9965, 0.994, 0.9931, 0.9933, 0.9941, 0.9953, 0.9966, 0.9978, 0.9988, 1)'

const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

const FADE_MASK = (() => {
  const steps = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1]
  const top = steps.map(t => `rgba(0, 0, 0, ${smootherstep(t).toFixed(3)}) calc(var(--al-fade-top) * ${t})`)
  const bottom = [...steps]
    .reverse()
    .map(t => `rgba(0, 0, 0, ${smootherstep(t).toFixed(3)}) calc(100% - var(--al-fade-bottom) * ${t})`)
  return `linear-gradient(to bottom, ${[...top, ...bottom].join(', ')})`
})()

export { FADE_MASK }

export interface UseAnimatedListOptions {
  root: Ref<HTMLElement | null>
  viewport: Ref<HTMLElement | null>
  track: Ref<HTMLElement | null>
  indicator: Ref<HTMLElement | null>
  ring: Ref<HTMLElement | null>
  /** v-for 里按序号登记的项节点（函数式 ref） */
  itemEls: (HTMLElement | null)[]
  /** withDefaults 之后的响应式 props */
  settings: Required<AnimatedListSettings>
  /** 当前选中项，引擎与 SFC 共用 */
  selected: Ref<number>
  onSelect: (item: AnimatedListItem, index: number) => void
}

export function useAnimatedList({
  root, viewport, track, indicator, ring, itemEls, settings, selected, onSelect
}: UseAnimatedListOptions) {
  const reduced = ref(false)

  let engine: {
    place: (snap: boolean) => void
    syncRing: () => void
    updateFades: () => void
    sync: () => void
  } | null = null

  let keyboard = false
  let navigating = false

  // 帧循环只有一个：onMounted 里把逐帧函数装上；指示条的弹簧落定后循环自己停，卸载时自动停
  let onFrame: ((delta: number) => void) | null = null
  const loop = useRafLoop({ onFrame: delta => onFrame?.(delta), maxDelta: 50 })

  onMounted(() => {
    const host = root.value
    const view = viewport.value
    const rail = track.value
    const bar = indicator.value
    const halo = ring.value
    if (!host || !view || !rail || !bar || !halo) return

    reduced.value = prefersReducedMotion()
    const springEase =
      typeof CSS !== 'undefined' && CSS.supports?.('transition-timing-function', 'linear(0, 1)')
        ? SPRING
        : 'cubic-bezier(0.34, 1.4, 0.64, 1)'
    const transition = `transform 620ms ${springEase}, opacity 300ms cubic-bezier(0.22, 1, 0.36, 1), filter 200ms ease`
    const motion = { y: 0, h: 0, vy: 0, vh: 0, ty: 0, th: 0, ready: false }
    const fades = { top: '', bottom: '' }
    let boxes: ([number, number] | null)[] = []
    let current: AnimatedListAnimation | 'none' = 'none'
    let entered = false
    let engaged = false
    let pointer = [0, 0]

    const mode = (): AnimatedListAnimation | 'none' => {
      const chosen = settings.animation
      if (chosen === 'none' || !HIDDEN[chosen]) return 'none'
      return reduced.value ? 'fade' : chosen
    }

    const apply = (element: HTMLElement, state: string) => {
      element.dataset.state = state
      const pose = current !== 'none' && state !== 'in' ? HIDDEN[current][state as 'above' | 'below'] ?? '' : ''
      element.style.transform = pose
      element.style.opacity = pose ? '0' : ''
    }

    const syncRing = () => {
      const item = itemEls[selected.value]
      if (!item) return
      const state = item.dataset.state || 'in'
      if (state === halo.dataset.state) return
      halo.style.transitionDelay = item.style.transitionDelay
      apply(halo, state)
    }

    const write = () => {
      bar.style.transform = `translate3d(0, ${motion.y.toFixed(2)}px, 0)`
      bar.style.height = `${motion.h.toFixed(2)}px`
    }

    onFrame = delta => {
      const dt = Math.min(0.05, delta / 1000 || 0)
      const omega = 30
      const zeta = 0.78
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)))
      const h = dt / steps
      for (let i = 0; i < steps; i++) {
        motion.vy += (omega * omega * (motion.ty - motion.y) - 2 * zeta * omega * motion.vy) * h
        motion.vh += (omega * omega * (motion.th - motion.h) - 2 * zeta * omega * motion.vh) * h
        motion.y += motion.vy * h
        motion.h += motion.vh * h
      }
      const moving =
        Math.abs(motion.ty - motion.y) > 0.05 ||
        Math.abs(motion.th - motion.h) > 0.05 ||
        Math.abs(motion.vy) + Math.abs(motion.vh) > 0.5
      if (!moving) {
        motion.y = motion.ty
        motion.h = motion.th
        motion.vy = motion.vh = 0
      }
      write()
      // 弹簧落定就停下，等下一次 place()
      if (!moving) loop.stop()
    }

    const place = (snap: boolean) => {
      const item = itemEls[selected.value]
      if (!item) {
        bar.style.opacity = '0'
        motion.ready = false
        return
      }
      bar.style.opacity = '1'
      motion.ty = item.offsetTop
      motion.th = item.offsetHeight
      if (snap || reduced.value || !motion.ready) {
        motion.y = motion.ty
        motion.h = motion.th
        motion.vy = motion.vh = 0
        motion.ready = true
        write()
        return
      }
      loop.start()
    }

    const updateFades = () => {
      const span = Math.max(1, settings.fadeSize)
      const { scrollTop, scrollHeight, clientHeight } = view
      const top = settings.showGradients ? Math.min(span, Math.max(0, scrollTop)) : 0
      const bottom = settings.showGradients ? Math.min(span, Math.max(0, scrollHeight - clientHeight - scrollTop)) : 0
      const nextTop = `${top.toFixed(1)}px`
      const nextBottom = `${bottom.toFixed(1)}px`
      if (nextTop !== fades.top) {
        fades.top = nextTop
        view.style.setProperty('--al-fade-top', nextTop)
      }
      if (nextBottom !== fades.bottom) {
        fades.bottom = nextBottom
        view.style.setProperty('--al-fade-bottom', nextBottom)
      }
    }

    const measure = () => {
      const offset = rail.offsetTop
      boxes = itemEls.map(item => (item ? [offset + item.offsetTop, item.offsetHeight] as [number, number] : null))
    }

    const reveal = (entrance: boolean) => {
      if (!entered) return
      const top = view.scrollTop
      const viewHeight = view.clientHeight
      let order = 0
      itemEls.forEach((item, index) => {
        const box = boxes[index]
        if (!item || !box) return
        const start = box[0] - top
        const overlap = Math.min(viewHeight, start + box[1]) - Math.max(0, start)
        const hidden =
          current !== 'none' && overlap < Math.min(box[1], viewHeight) * 0.5 && !(settings.animateOnce && item.dataset.seen)
        const state = hidden ? (start + box[1] / 2 < viewHeight / 2 ? 'above' : 'below') : 'in'
        if (state === item.dataset.state) return
        const delay = entrance && !hidden ? (order++ * Math.max(0, settings.stagger)).toFixed(3) : 0
        item.style.transitionDelay = delay ? `${delay}s, ${delay}s, 0s` : ''
        if (!hidden) item.dataset.seen = 'true'
        apply(item, state)
      })
      syncRing()
    }

    const sync = () => {
      itemEls.length = settings.items.length
      const items = itemEls.filter(Boolean) as HTMLElement[]
      const next = mode()
      const changed = next !== current
      const restyle = changed ? items : items.filter(item => !item.dataset.state)
      current = next
      if (current === 'none') entered = true
      if (restyle.length) {
        const elements = changed ? [...restyle, halo] : restyle
        for (const element of elements) element.style.transition = 'none'
        for (const item of restyle) apply(item, current === 'none' ? 'in' : item.dataset.state || 'below')
        if (changed) apply(halo, itemEls[selected.value]?.dataset.state || 'in')
        void host.offsetHeight
        for (const element of elements) element.style.transition = transition
      }
      measure()
      reveal(restyle.length > 0)
    }

    sync()

    const gate =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            (entries, observer) => {
              if (!entries.some(entry => entry.isIntersecting)) return
              observer.disconnect()
              if (entered) return
              entered = true
              measure()
              reveal(true)
            },
            { rootMargin: '0px 0px -10% 0px' }
          )
    if (!entered) {
      if (gate) gate.observe(host)
      else {
        entered = true
        reveal(true)
      }
    }

    const resizeObserver = new ResizeObserver(() => {
      place(true)
      updateFades()
      measure()
      reveal(false)
    })
    resizeObserver.observe(view)
    resizeObserver.observe(rail)

    const onScroll = () => {
      updateFades()
      reveal(false)
    }

    const onKey = (event: KeyboardEvent) => {
      if (!settings.enableArrowNavigation || event.defaultPrevented) return
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const active = document.activeElement
      const focused = active === view
      const idle = !active || active === document.body || active === document.documentElement
      if (!focused && !(engaged && idle)) return
      const count = settings.items.length
      if (!count) return
      const index = selected.value
      let next: number | null = null
      if (event.key === 'ArrowDown') next = index < 0 ? 0 : index + 1
      else if (event.key === 'ArrowUp') next = index < 0 ? count - 1 : index - 1
      else if (event.key === 'Home') next = 0
      else if (event.key === 'End') next = count - 1
      else if ((event.key === 'Enter' || (focused && event.key === ' ')) && index >= 0 && index < count) {
        event.preventDefault()
        onSelect(settings.items[index], index)
        return
      }
      if (next === null) return
      event.preventDefault()
      next = settings.loop ? (next + count) % count : Math.min(count - 1, Math.max(0, next))
      keyboard = true
      navigating = true
      selected.value = next
    }

    const onPointerMove = (event: PointerEvent) => {
      const moved = event.clientX !== pointer[0] || event.clientY !== pointer[1]
      pointer = [event.clientX, event.clientY]
      if (!navigating || !moved) return
      navigating = false
      const item = event.target instanceof Element ? event.target.closest('[data-index]') : null
      if (item && host.contains(item) && settings.selectOnHover) selected.value = Number((item as HTMLElement).dataset.index)
    }

    const onEnter = () => { engaged = true }
    const onLeave = () => { engaged = false }

    view.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('keydown', onKey)
    host.addEventListener('pointerenter', onEnter)
    host.addEventListener('pointerleave', onLeave)
    host.addEventListener('pointermove', onPointerMove)

    updateFades()
    place(true)
    syncRing()

    engine = { place, syncRing, updateFades, sync }

    onBeforeUnmount(() => {
      loop.stop()
      onFrame = null
      gate?.disconnect()
      resizeObserver.disconnect()
      view.removeEventListener('scroll', onScroll)
      window.removeEventListener('keydown', onKey)
      host.removeEventListener('pointerenter', onEnter)
      host.removeEventListener('pointerleave', onLeave)
      host.removeEventListener('pointermove', onPointerMove)
      engine = null
    })
  })

  const hover = (index: number) => {
    if (!navigating) selected.value = index
  }
  const choose = (item: AnimatedListItem, index: number) => {
    selected.value = index
    onSelect(item, index)
  }

  watch(
    () => [settings.items, settings.animation] as const,
    () => engine?.sync()
  )

  watch(
    () => [selected.value, settings.fadeSize, settings.showGradients] as const,
    () => {
      const e = engine
      if (!e) return
      e.place(false)
      e.syncRing()
      if (!keyboard) return
      keyboard = false
      const view = viewport.value
      const rail = track.value
      const item = itemEls[selected.value]
      if (!view || !rail || !item) return
      const top = rail.offsetTop + item.offsetTop
      const bottom = top + item.offsetHeight
      const room = Math.max(0, (view.clientHeight - item.offsetHeight) / 2)
      const margin = Math.min(settings.showGradients ? Math.max(12, settings.fadeSize) : 12, room)
      if (top < view.scrollTop + margin) view.scrollTo({ top: Math.max(0, top - margin), behavior: 'smooth' })
      else if (bottom > view.scrollTop + view.clientHeight - margin) view.scrollTo({ top: bottom - view.clientHeight + margin, behavior: 'smooth' })
    }
  )

  watch(
    () => [settings.showGradients, settings.fadeSize, settings.maxHeight, settings.gap] as const,
    () => engine?.updateFades()
  )

  return { hover, choose, reduced }
}
