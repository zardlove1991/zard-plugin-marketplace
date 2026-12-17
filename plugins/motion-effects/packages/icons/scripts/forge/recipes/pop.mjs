import { animatedProp } from '../lottie-keyframes.mjs'
import { fractionFrame } from './shared.mjs'

export default {
  id: 'pop',
  title: '弹入',
  defaultDuration: 0.47,
  defaultAmplitude: 12,
  restFrame: 'last',
  restAtEnd: true,
  startsAtRest: false,
  build({ layer, delay, durationFrames, amount }) {
    const span = durationFrames - 1
    const peak = 100 + amount
    layer.ks.o = animatedProp([
      { t: delay, s: 0, ease: 'easeOut' },
      { t: delay + fractionFrame(span, 0.35), s: 100 },
    ], { dims: 1 })
    layer.ks.s = animatedProp([
      { t: delay, s: [40, 40], ease: 'easeOut' },
      { t: delay + fractionFrame(span, 0.6), s: [peak, peak], ease: 'easeInOut' },
      { t: delay + span, s: [100, 100] },
    ], { dims: 2 })
  },
}