export function fractionFrame(durationFrames, ratio) {
  return Math.round(durationFrames * ratio * 1000) / 1000
}