import { animatedProp } from '../lottie-keyframes.mjs'
import { fractionFrame } from './shared.mjs'

export default {
  id: 'pulse',
  title: '脉动',
  defaultDuration: 0.67,
  defaultAmplitude: 8,
  // 刚性运动：所有图层共用整个图标的锚点，默认不交错
  rigid: true,
  defaultStagger: 0,
  restFrame: 'last',
  restAtEnd: true,
  startsAtRest: true,
  build({ layer, delay, durationFrames, amount }) {
    const span = durationFrames - 1
    const peak = 100 + amount
    layer.ks.s = animatedProp([
      { t: delay, s: [100, 100], ease: 'easeInOut' },
      { t: delay + fractionFrame(span, 0.45), s: [peak, peak], ease: 'easeInOut' },
      { t: delay + span, s: [100, 100] },
    ], { dims: 2 })
  },
}