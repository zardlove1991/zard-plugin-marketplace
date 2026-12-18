import { animatedProp, staticProp } from '../lottie-keyframes.mjs'

export default {
  id: 'draw',
  title: '描边绘制',
  defaultDuration: 0.6,
  defaultAmplitude: null,
  // 入场配方：各层依次绘制
  defaultStagger: 1,
  requiresStroke: true,
  usesTrim: true,
  // 入场配方：先保持 1 帧完整描边再隐藏入场，未触发时图标可见
  enters: true,
  restFrame: 'last',
  restAtEnd: true,
  startsAtRest: true,
  build({ trim, lead, delay, durationFrames }) {
    const span = durationFrames - 1
    trim.m = 1
    trim.s = staticProp(0)
    trim.o = staticProp(0)
    trim.e = animatedProp([
      // 保持关键帧统一落在第 0 帧：到本层入场起点之前一直是完整描边
      ...(lead > 0 ? [{ t: 0, s: 100, hold: true }] : []),
      { t: delay, s: 0, ease: 'easeOut' },
      { t: delay + span, s: 100 },
    ], { dims: 1 })
  },
}