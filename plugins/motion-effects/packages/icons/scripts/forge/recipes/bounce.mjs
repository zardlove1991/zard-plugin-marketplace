import { animatedProp } from '../lottie-keyframes.mjs'
import { fractionFrame } from './shared.mjs'

export default {
  id: 'bounce',
  title: '弹跳',
  defaultDuration: 0.6,
  defaultAmplitude: 3,
  // 刚性运动：所有图层共用整个图标的锚点，默认不交错
  rigid: true,
  defaultStagger: 0,
  restFrame: 'last',
  restAtEnd: true,
  startsAtRest: true,
  build({ layer, pivot, delay, durationFrames, amount }) {
    const span = durationFrames - 1
    const [px, py] = pivot
    layer.ks.p = animatedProp([
      { t: delay, s: [px, py, 0], ease: 'easeOut' },
      { t: delay + fractionFrame(span, 0.35), s: [px, py - amount, 0], ease: 'easeIn' },
      { t: delay + fractionFrame(span, 0.64), s: [px, py, 0], ease: 'easeOut' },
      { t: delay + fractionFrame(span, 0.82), s: [px, py - amount * 0.3, 0], ease: 'easeOut' },
      { t: delay + span, s: [px, py, 0] },
    ], { dims: 3 })
  },
}