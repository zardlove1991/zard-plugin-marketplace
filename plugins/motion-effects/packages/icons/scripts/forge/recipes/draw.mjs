import { animatedProp, staticProp } from '../lottie-keyframes.mjs'

export default {
  id: 'draw',
  title: '描边绘制',
  defaultDuration: 0.6,
  defaultAmplitude: null,
  requiresStroke: true,
  usesTrim: true,
  restFrame: 'last',
  restAtEnd: true,
  startsAtRest: false,
  build({ trim, delay, durationFrames }) {
    const span = durationFrames - 1
    trim.m = 1
    trim.s = staticProp(0)
    trim.o = staticProp(0)
    trim.e = animatedProp([
      { t: delay, s: 0, ease: 'easeOut' },
      { t: delay + span, s: 100 },
    ], { dims: 1 })
  },
}