import { motionValue } from 'motion-v'

// Stack 的常量与纯函数：逐字照搬 React 原件，保证观感一致。
// 引擎本体在 useStack.ts。

export type StackLayout = 'fan' | 'cascade' | 'deck' | 'pile'

/** 一张卡片：图片地址，或用 #card 插槽自定义内容 */
export interface StackCard {
  image?: string
  /** 图片替代文本 */
  alt?: string
  /** 卡片标题，同时用作默认 alt */
  title?: string
}

export const ORIGINS: Record<StackLayout, [number, number]> = {
  fan: [0.9, 0.9],
  cascade: [0.5, 0.5],
  deck: [0.5, 0],
  pile: [0.5, 0.5]
}

export const EXITS: Partial<Record<StackLayout, [number, number]>> = {
  fan: [1, -0.3],
  cascade: [0.8, 0.6],
  deck: [0, 1]
}

export const SHADOW =
  '0 14px 34px -10px rgba(0, 0, 0, 0.45), 0 3px 8px -2px rgba(0, 0, 0, 0.18)'

export const CLICK_SLOP = 6
export const FLICK_SPEED = 650
export const LEAN_SPEED = 1300
export const LEAN_REACH = 260
export const PRESS_SCALE = 1.035

export const SPRINGS = {
  place: [260, 24],
  settle: [320, 34],
  tuck: [240, 28],
  face: [240, 30],
  lean: [240, 28],
  press: [420, 34],
  fling: [650, 42]
} as const

export type SpringKind = keyof typeof SPRINGS

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

export const noise = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

export interface StackPlacement {
  x: number
  y: number
  rotate: number
  scale: number
}

export const placement = (
  layout: StackLayout,
  position: number,
  card: number,
  spread: number,
  depth: number
): StackPlacement => {
  if (layout === 'cascade') {
    return {
      x: -position * spread * 28,
      y: -position * spread * 28,
      rotate: 0,
      scale: 1 - position * depth * 0.07
    }
  }
  if (layout === 'deck') {
    return { x: 0, y: -position * spread * 32, rotate: 0, scale: 1 - position * depth * 0.1 }
  }
  if (layout === 'pile') {
    return {
      x: (noise(card + 1) - 0.5) * spread * 56,
      y: (noise(card + 2) - 0.5) * spread * 44,
      rotate: (noise(card + 3) - 0.5) * spread * 40,
      scale: 1 - position * depth * 0.03
    }
  }
  return { x: 0, y: 0, rotate: position * spread * 8, scale: 1 - position * depth * 0.12 }
}

export const releaseVelocity = (samples: number[][], time: number): [number, number] => {
  const recent = samples.filter(sample => time - sample[2] <= 100)
  if (recent.length < 2) return [0, 0]
  const first = recent[0]
  const last = recent[recent.length - 1]
  const elapsed = Math.max((last[2] - first[2]) / 1000, 0.008)
  return [(last[0] - first[0]) / elapsed, (last[1] - first[1]) / elapsed]
}

export interface StackSettings {
  layout: StackLayout
  visible: number
  spread: number
  depth: number
  tilt: number
  threshold: number
  speed: number
  sendToBackOnClick: boolean
  count: number
}

/** motionValue() 的返回类型；motion-dom 与 framer-motion 各有一份 MotionValue 声明，取实际类型避免冲突 */
export type StackMotionValue = ReturnType<typeof motionValue<number>>

export interface StackCardValues {
  x: StackMotionValue
  y: StackMotionValue
  rotate: StackMotionValue
  scale: StackMotionValue
  tiltX: StackMotionValue
  tiltY: StackMotionValue
  spin: StackMotionValue
  lift: StackMotionValue
  grabX: StackMotionValue
  grabY: StackMotionValue
  z: StackMotionValue
  opacity: StackMotionValue
  shade: StackMotionValue
}
