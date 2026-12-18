import { animatedProp } from '../lottie-keyframes.mjs'
import { fractionFrame } from './shared.mjs'

export default {
  id: 'swing',
  title: '摇摆',
  defaultDuration: 0.67,
  defaultAmplitude: 12,
  // 刚性运动：所有图层共用整个图标的锚点，默认不交错
  rigid: true,
  defaultStagger: 0,
  restFrame: 'last',
  restAtEnd: true,
  startsAtRest: true,
  build({ layer, delay, durationFrames, amount }) {
    const span = durationFrames - 1
    layer.ks.r = animatedProp([
      { t: delay, s: 0, ease: 'easeInOut' },
      { t: delay + fractionFrame(span, 0.25), s: amount, ease: 'easeInOut' },
      { t: delay + fractionFrame(span, 0.5), s: -amount * 0.7, ease: 'easeInOut' },
      { t: delay + fractionFrame(span, 0.72), s: amount * 0.35, ease: 'easeInOut' },
      { t: delay + span, s: 0 },
    ], { dims: 1 })
  },
}