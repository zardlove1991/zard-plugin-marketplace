/**
 * @motion-effects/icons 主入口：300 个 Lottie 微动画图标、组件与播放器类型。
 * 只依赖 Vue；图标数据由 Vite 在构建期从 @motion-effects/icons-data 打进按需 chunks。
 */
export { default as AnimatedIcon } from './components/AnimatedIcon.vue'
export { useAnimatedIcon } from './composables/useAnimatedIcon'
export type { UseAnimatedIconOptions } from './composables/useAnimatedIcon'
export * from './registry'
export type { AnimatedIconInteraction, LottieAnimationData } from './lottie/player'
