import { animatedProp } from '../lottie-keyframes.mjs'
import { fractionFrame } from './shared.mjs'

export default {
  id: 'pop',
  title: '弹入',
  defaultDuration: 0.47,
  defaultAmplitude: 12,
  // 入场配方：各层从自己的中心弹入，按文档顺序交错
  defaultStagger: 1,
  // 先保持 1 帧完整姿态再隐藏入场，未触发时图标可见
  enters: true,
  restFrame: 'last',
  restAtEnd: true,
  startsAtRest: true,
  build({ layer, lead, delay, durationFrames, amount }) {
    const span = durationFrames - 1
    const peak = 100 + amount
    // 保持关键帧统一落在第 0 帧：到本层入场起点之前一直是完整姿态
    const hold = value => (lead > 0 ? [{ t: 0, s: value, hold: true }] : [])
    layer.ks.o = animatedProp([
      ...hold(100),
      { t: delay, s: 0, ease: 'easeOut' },
      { t: delay + fractionFrame(span, 0.35), s: 100 },
    ], { dims: 1 })
    layer.ks.s = animatedProp([
      ...hold([100, 100]),
      { t: delay, s: [40, 40], ease: 'easeOut' },
      { t: delay + fractionFrame(span, 0.6), s: [peak, peak], ease: 'easeInOut' },
      { t: delay + span, s: [100, 100] },
    ], { dims: 2 })
  },
}