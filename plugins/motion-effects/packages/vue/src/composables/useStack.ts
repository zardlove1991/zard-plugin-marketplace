// Stack 引擎：把 React 原件的状态机逐段搬成 Vue 组合式函数。
// 弹簧曲线用 motion-v 的 animate（与 React 的 motion/react 同源），逐帧状态不进响应式。
import { onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue'
import { animate, motionValue, useReducedMotion } from 'motion-v'
import { useRafLoop } from './useRafLoop'
import {
  CLICK_SLOP,
  EXITS,
  FLICK_SPEED,
  LEAN_REACH,
  LEAN_SPEED,
  ORIGINS,
  PRESS_SCALE,
  SPRINGS,
  clamp,
  mix,
  noise,
  placement,
  releaseVelocity,
  type StackCardValues,
  type StackLayout,
  type StackMotionValue,
  type StackSettings,
  type SpringKind
} from './stackCore'

export interface UseStackOptions {
  root: Ref<HTMLElement | null>
  getSettings: () => StackSettings
  onChange?: (index: number) => void
}

/** framer-motion 与 motion-dom 各有一份 MotionValue 声明，animate 的重载匹配不上，这里收一层 */
const animateValue = (value: StackMotionValue, target: number, options: Record<string, unknown>) =>
  (animate as unknown as (v: unknown, t: number, o: unknown) => unknown)(value, target, options)

export function useStack({ root, getSettings, onChange }: UseStackOptions) {
  const reduce = useReducedMotion()
  const order = shallowRef<number[]>([])
  const dragging = ref(false)
  const hovered = ref(false)

  const valuesRef = new Map<number, StackCardValues>()
  const elementsRef = new Map<number, HTMLElement>()
  const flyingRef = new Map<number, { turned: boolean }>()
  const styleCache = new Map<number, { card: any; face: any; shade: any }>()
  let dragRef: any = null
  let alive = true
  let mounted = false
  let changed = false

  // 甩牌时的逐帧巡检：每张飞出去的牌登记一个检查函数，共用一个帧循环，全部落定后循环自己停
  const flights = new Map<() => void, () => void>()
  const flightLoop = useRafLoop({
    onFrame: () => {
      for (const check of [...flights.keys()]) check()
      if (!flights.size) flightLoop.stop()
    }
  })

  const settings = (): StackSettings & { reduceMotion: boolean } => {
    const s = getSettings()
    const count = Math.max(1, s.count)
    return {
      layout: s.layout,
      visible: clamp(Math.round(s.visible), 1, count),
      spread: clamp(s.spread, 0, 2),
      depth: clamp(s.depth, 0, 1),
      tilt: clamp(s.tilt, 0, 89),
      threshold: Math.max(s.threshold, 0),
      speed: clamp(s.speed, 0.2, 4),
      sendToBackOnClick: s.sendToBackOnClick,
      count,
      reduceMotion: !!reduce.value
    }
  }

  const valuesFor = (index: number): StackCardValues => {
    const existing = valuesRef.get(index)
    if (existing) return existing
    const s = settings()
    const position = Math.max(0, order.value.indexOf(index))
    const start = placement(
      s.layout,
      s.reduceMotion ? Math.min(position, s.visible - 1) : 0,
      index,
      s.spread,
      s.depth
    )
    const values: StackCardValues = {
      x: motionValue(start.x),
      y: motionValue(start.y),
      rotate: motionValue(start.rotate),
      scale: motionValue(start.scale),
      tiltX: motionValue(0),
      tiltY: motionValue(0),
      spin: motionValue(0),
      lift: motionValue(1),
      grabX: motionValue(0.5),
      grabY: motionValue(0.5),
      z: motionValue(s.count - position),
      opacity: motionValue(position < s.visible ? 1 : 0),
      shade: motionValue(0)
    }
    valuesRef.set(index, values)
    return values
  }

  /** 每张卡的 style 对象只建一次：motion-v 靠它订阅 MotionValue，重建会打断订阅 */
  const stylesFor = (index: number) => {
    let cached = styleCache.get(index)
    if (!cached) {
      const values = valuesFor(index)
      cached = {
        card: { x: values.x, y: values.y, rotate: values.rotate, scale: values.scale, zIndex: values.z, opacity: values.opacity },
        face: {
          rotateX: values.tiltX,
          rotateY: values.tiltY,
          rotate: values.spin,
          scale: values.lift,
          originX: values.grabX,
          originY: values.grabY,
          transformPerspective: 800
        },
        shade: { opacity: values.shade }
      }
      styleCache.set(index, cached)
    }
    return cached
  }

  const springFor = (s: StackSettings & { reduceMotion: boolean }, kind: SpringKind, extra: Record<string, unknown> = {}) => {
    if (s.reduceMotion) return { duration: 0.2, ease: 'easeOut', delay: (extra.delay as number) || 0 }
    const [stiffness, damping] = SPRINGS[kind]
    return {
      type: 'spring',
      stiffness: stiffness * s.speed * s.speed,
      damping: damping * s.speed,
      restDelta: 0.01,
      restSpeed: 0.5,
      ...extra
    }
  }

  const settleFace = (values: StackCardValues, s: StackSettings & { reduceMotion: boolean }, delay = 0) => {
    const transition = springFor(s, 'face', { delay })
    animateValue(values.tiltX, 0, transition)
    animateValue(values.tiltY, 0, transition)
    animateValue(values.spin, 0, transition)
    animateValue(values.lift, 1, transition)
  }

  const placeCard = (
    index: number,
    position: number,
    {
      delay = 0,
      lift = 0,
      kind = 'place',
      velocity = null,
      keepZ = false
    }: { delay?: number; lift?: number; kind?: SpringKind; velocity?: [number, number] | null; keepZ?: boolean } = {}
  ) => {
    const s = settings()
    const values = valuesFor(index)
    const shown = Math.min(position, s.visible - 1)
    const target = placement(s.layout, shown, index, s.spread, s.depth)
    if (lift > 0 && shown > 0) {
      const ahead = placement(s.layout, shown - 1, index, s.spread, s.depth)
      target.x = mix(target.x, ahead.x, lift)
      target.y = mix(target.y, ahead.y, lift)
      target.rotate = mix(target.rotate, ahead.rotate, lift)
      target.scale = mix(target.scale, ahead.scale, lift)
    }
    const motionSpring = springFor(s, kind, { delay })
    const fade = { duration: s.reduceMotion ? 0.2 : 0.35 / s.speed, ease: 'easeOut', delay }
    if (!keepZ) values.z.set(s.count - position)
    animateValue(values.x, target.x, velocity ? { ...motionSpring, velocity: velocity[0] } : motionSpring)
    animateValue(values.y, target.y, velocity ? { ...motionSpring, velocity: velocity[1] } : motionSpring)
    animateValue(values.rotate, target.rotate, motionSpring)
    animateValue(values.scale, target.scale, motionSpring)
    settleFace(values, s, delay)
    animateValue(values.opacity, position < s.visible ? 1 : 0, fade)
    animateValue(values.shade, Math.min(0.6, shown * s.depth * 0.14 * (1 - lift)), fade)
  }

  const placeAll = ({
    stagger = 0,
    lift = 0,
    released = -1,
    velocity = null,
    kind = 'place'
  }: { stagger?: number; lift?: number; released?: number; velocity?: [number, number] | null; kind?: SpringKind } = {}) => {
    const drag = dragRef
    order.value.forEach((index, position) => {
      const flight = flyingRef.get(index)
      if (flight && !flight.turned) return
      if (drag && drag.moved && drag.card === index) return
      const isReleased = index === released
      placeCard(index, position, {
        delay: position * stagger,
        lift: position > 0 ? lift : 0,
        kind: flight ? 'tuck' : isReleased ? 'settle' : kind,
        velocity: isReleased ? velocity : null,
        keepZ: !!flight
      })
    })
  }

  const commit = (next: number[]) => {
    order.value = next
  }

  const sendToBack = (direction: [number, number] | null, velocity: [number, number] | null = null) => {
    const s = settings()
    const current = order.value
    if (current.length < 2) return
    const top = current[0]
    if (flyingRef.has(top)) return
    const next = [...current.slice(1), top]
    if (s.reduceMotion) {
      commit(next)
      return
    }
    let [dx, dy] =
      direction ||
      EXITS[s.layout] ||
      [Math.cos(noise(top + 9) * 6.283), Math.sin(noise(top + 9) * 6.283)]
    const length = Math.hypot(dx, dy) || 1
    dx /= length
    dy /= length
    const bounds = root.value?.getBoundingClientRect()
    const width = bounds?.width || 240
    const height = bounds?.height || 240
    const clearance = Math.min(width / Math.max(Math.abs(dx), 0.01), height / Math.max(Math.abs(dy), 0.01))
    const home = placement(s.layout, 0, top, s.spread, s.depth)
    const travel = clearance * 1.12 + 40
    const out = [home.x + dx * travel, home.y + dy * travel]
    const values = valuesFor(top)
    const launch = springFor(s, 'fling')
    const flight = { turned: false }
    flyingRef.set(top, flight)
    values.z.set(s.count + 1)
    animateValue(values.x, out[0], velocity ? { ...launch, velocity: velocity[0] } : launch)
    animateValue(values.y, out[1], velocity ? { ...launch, velocity: velocity[1] } : launch)
    settleFace(values, s)
    commit(next)
    const span = Math.max(Math.hypot(out[0] - values.x.get(), out[1] - values.y.get()), 1)
    let landed = false
    const turn = () => {
      flight.turned = true
      const position = order.value.indexOf(top)
      if (position >= 0) placeCard(top, position, { kind: 'tuck', keepZ: !landed })
    }
    const land = () => {
      landed = true
      if (flyingRef.get(top) === flight) flyingRef.delete(top)
      const position = order.value.indexOf(top)
      if (position >= 0) values.z.set(settings().count - position)
    }
    const fallback = setTimeout(() => {
      if (!flight.turned) turn()
      if (!landed) land()
    }, 1500 / s.speed)
    const clearOfPile = () => {
      const element = elementsRef.get(top)
      if (!element) return true
      const mine = element.getBoundingClientRect()
      for (const [index, other] of elementsRef) {
        if (index === top || flyingRef.has(index) || valuesFor(index).opacity.get() < 0.5) continue
        const box = other.getBoundingClientRect()
        if (mine.left < box.right && mine.right > box.left && mine.top < box.bottom && mine.bottom > box.top) {
          return false
        }
      }
      return true
    }
    const check = () => {
      if (!alive || (flight.turned && landed)) {
        release()
        return
      }
      const x = values.x.get()
      const y = values.y.get()
      const outward = values.x.getVelocity() * dx + values.y.getVelocity() * dy
      if (!flight.turned && (Math.hypot(out[0] - x, out[1] - y) <= span * 0.06 || outward < 0)) turn()
      if (!landed && (clearOfPile() || (flight.turned && outward < 0))) land()
    }
    // 落定、或者组件卸载时撤掉巡检并清掉兜底定时器
    const release = () => {
      flights.delete(check)
      clearTimeout(fallback)
    }
    flights.set(check, release)
    flightLoop.start()
  }

  const lean = (drag: any) => {
    const s = settings()
    if (s.reduceMotion) return
    const values = valuesFor(drag.card)
    const offsetX = values.x.get() - drag.homeX
    const offsetY = values.y.get() - drag.homeY
    const sideways = clamp(drag.vx / LEAN_SPEED, -1, 1) * 0.7 + clamp(offsetX / LEAN_REACH, -1, 1) * 0.3
    const upward = clamp(-drag.vy / LEAN_SPEED, -1, 1) * 0.7 + clamp(-offsetY / LEAN_REACH, -1, 1) * 0.3
    const follow = springFor(s, 'lean')
    animateValue(values.tiltY, sideways * s.tilt, follow)
    animateValue(values.tiltX, upward * s.tilt, follow)
    animateValue(values.spin, clamp(offsetX / LEAN_REACH, -1, 1) * 6, follow)
  }

  const onMove = (event: PointerEvent) => {
    const drag = dragRef
    if (!drag || event.pointerId !== drag.id) return
    const s = settings()
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    const values = valuesFor(drag.card)
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < CLICK_SLOP) return
      drag.moved = true
      values.x.stop()
      values.y.stop()
      drag.originX = values.x.get() - dx
      drag.originY = values.y.get() - dy
      try {
        drag.element.setPointerCapture(drag.id)
      } catch {
        drag.capture = false
      }
      dragging.value = true
    }
    values.x.set(drag.originX + dx)
    values.y.set(drag.originY + dy)
    drag.samples.push([event.clientX, event.clientY, event.timeStamp])
    if (drag.samples.length > 12) drag.samples.shift()
    ;[drag.vx, drag.vy] = releaseVelocity(drag.samples, event.timeStamp)
    lean(drag)
    clearTimeout(drag.idle)
    drag.idle = setTimeout(() => {
      if (dragRef !== drag) return
      drag.vx = 0
      drag.vy = 0
      lean(drag)
    }, 70)
    const progress = clamp(Math.hypot(dx, dy) / Math.max(s.threshold, 1), 0, 1)
    if (Math.abs(progress - drag.progress) > 0.02) {
      drag.progress = progress
      placeAll({ lift: progress * 0.4, kind: 'settle' })
    }
  }

  const onUp = (event: PointerEvent) => {
    const drag = dragRef
    if (!drag || event.pointerId !== drag.id) return
    dragRef = null
    clearTimeout(drag.idle)
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    try {
      drag.element.releasePointerCapture(drag.id)
    } catch {
      drag.capture = false
    }
    const s = settings()
    if (!drag.moved) {
      if (event.type === 'pointerup' && s.sendToBackOnClick) sendToBack(null)
      else settleFace(valuesFor(drag.card), s)
      return
    }
    dragging.value = false
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    const [vx, vy] = releaseVelocity(drag.samples, event.timeStamp)
    const distance = Math.hypot(dx, dy)
    const pace = Math.hypot(vx, vy)
    const flick = pace > FLICK_SPEED && distance > 16 && vx * dx + vy * dy > 0
    if (event.type === 'pointerup' && s.count > 1 && (distance > s.threshold || flick)) {
      sendToBack(pace > 300 ? [vx, vy] : [dx, dy], [vx, vy])
    } else {
      placeAll({ released: drag.card, velocity: [clamp(vx, -3000, 3000), clamp(vy, -3000, 3000)] })
    }
  }

  const onDown = (event: PointerEvent, index: number) => {
    if (event.button !== 0 || dragRef) return
    if (order.value[0] !== index || flyingRef.has(index)) return
    const s = settings()
    const values = valuesFor(index)
    const home = placement(s.layout, 0, index, s.spread, s.depth)
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect()
    values.grabX.set(clamp((event.clientX - bounds.left) / Math.max(bounds.width, 1), 0, 1))
    values.grabY.set(clamp((event.clientY - bounds.top) / Math.max(bounds.height, 1), 0, 1))
    if (!s.reduceMotion) animateValue(values.lift, PRESS_SCALE, springFor(s, 'press'))
    dragRef = {
      card: index,
      id: event.pointerId,
      element: event.currentTarget as HTMLElement,
      startX: event.clientX,
      startY: event.clientY,
      originX: 0,
      originY: 0,
      homeX: home.x,
      homeY: home.y,
      vx: 0,
      vy: 0,
      idle: 0,
      moved: false,
      progress: 0,
      samples: [[event.clientX, event.clientY, event.timeStamp]]
    }
    if (event.pointerType === 'mouse') event.preventDefault()
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return
    if (['ArrowRight', 'ArrowDown', 'Enter', ' '].includes(event.key)) {
      event.preventDefault()
      sendToBack(null)
    }
  }

  /* ---------- 生命周期 ---------- */

  // 卡片数量变化时补齐 / 裁剪顺序
  watch(
    () => settings().count,
    count => {
      const current = order.value
      if (current.length === count && current.every(index => index < count)) return
      const next = current.filter(index => index < count)
      for (let index = 0; index < count; index++) if (!next.includes(index)) next.push(index)
      commit(next)
    },
    { immediate: true }
  )

  // 顺序 / 布局参数变化后重新摆位
  watch(
    () => {
      const s = settings()
      return [order.value.join(','), s.layout, s.visible, s.spread, s.depth, s.speed, s.count]
    },
    () => {
      placeAll({ stagger: mounted ? 0 : 0.06 })
      mounted = true
    },
    { flush: 'post', immediate: true }
  )

  // 顶层卡片变化时通知外部
  watch(
    () => order.value[0],
    top => {
      if (!changed) {
        changed = true
        return
      }
      if (top !== undefined) onChange?.(top)
    }
  )

  onBeforeUnmount(() => {
    alive = false
    flights.forEach(release => release())
    flights.clear()
    if (dragRef) clearTimeout(dragRef.idle)
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    valuesRef.forEach(group => Object.values(group).forEach(value => value.stop()))
    valuesRef.clear()
    styleCache.clear()
    elementsRef.clear()
  })

  return {
    order,
    dragging,
    hovered,
    valuesFor,
    stylesFor,
    onDown,
    onKeyDown,
    onMouseEnter: () => {
      hovered.value = true
    },
    onMouseLeave: () => {
      hovered.value = false
    },
    sendToBack: () => sendToBack(null)
  }
}

export { ORIGINS }
export type { StackLayout }
