/**
 * Lottie 播放器的类型声明（实现见 player.js，vendored 自 react-useanimations v3.1.1，MIT）。
 */

export interface LottieAnimationData {
  nm?: string
  /** 帧率 */
  fr: number
  /** 起始帧 */
  ip: number
  /** 结束帧 */
  op: number
  /** 画布宽 */
  w: number
  /** 画布高 */
  h: number
  layers: unknown[]
  assets?: unknown[]
  [key: string]: unknown
}

export interface LottieRenderer {
  svg: SVGElement
  render(frame: number): void
}

export interface LottiePlayer {
  isPaused: boolean
  frame: number
  direction: number
  speed: number
  playCount: number
  completedLoop: boolean
  failed: boolean
  frameRate: number
  firstFrame: number
  totalFrames: number
  loop: boolean
  renderer: LottieRenderer
  play(): void
  pause(): void
  /** 跳到某一帧并暂停 */
  goToAndStop(frame: number): void
  setDirection(direction: number): void
  setSpeed(speed: number): void
  /** 播放 [from, to] 片段，倒序时 to 小于 from */
  playSegments(segment: [number, number]): void
  addEventListener(name: string, callback: () => void): () => void
  destroy(): void
  /** 按毫秒推进，等价于 lottie-web 的 advanceTime */
  advance(elapsed: number): void
}

export interface LottiePlayerOptions {
  container: HTMLElement
  animationData: LottieAnimationData
  loop?: boolean
  autoplay?: boolean
}

/** 交互方式：与图标注册表里记录的默认交互同名 */
export type AnimatedIconInteraction =
  | 'loop'
  | 'click-toggle'
  | 'click-replay'
  | 'hover'
  | 'hover-loop'
  | 'hover-replay'

export function loadAnimation(options: LottiePlayerOptions): LottiePlayer

/** 注入主题样式（stroke / fill / knockout 三个 CSS 变量），每个文档或 shadow root 一次 */
export function injectStyles(element: Element): void

export function isHover(interaction: string): boolean
export function toggle(animation: LottiePlayer, toEnd: boolean, reducedMotion: boolean): void
export function replay(animation: LottiePlayer): void
export function hoverStart(animation: LottiePlayer, interaction: string): void
export function hoverEnd(animation: LottiePlayer, interaction: string): boolean | undefined

/** prefers-reduced-motion 的媒体查询 */
export const QUERY: string
export function hasMatchMedia(): boolean
export function subscribe(onChange: () => void): () => void
