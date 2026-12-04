/**
 * 内置演示数据与预设常量（从主入口拆出，避免污染组件库核心命名空间）。
 *
 * 按需引入：
 *   import { PEAK_CHART_SERIES, PROJECT_SETUP_SCRIPT } from '@motion-effects/vue/presets'
 */
export { LIQUID_NAVBAR_ITEMS, NimbusIcons } from './components/liquidNavbarIcons'
export { MARK_21ST } from './composables/liquidGlassMark'
export { ANIMATED_LIST_ITEMS, ANIMATED_LIST_ICONS } from './components/animatedListIcons'
export {
  DEFAULT_LABELS as AI_PROMPT_BOX_LABELS,
  DEFAULT_MAX_FILE_SIZE as AI_PROMPT_BOX_MAX_FILE_SIZE
} from './composables/useAIPromptBox'
export {
  SPOTLIGHT_NOISE as SPOTLIGHT_CARD_NOISE,
  SPOTLIGHT_THEMES as SPOTLIGHT_CARD_THEMES
} from './composables/useSpotlightCard'
export { PROJECT_SETUP_SCRIPT } from './composables/useTerminalReplay'
export { PEAK_CHART_SERIES, MONTH_DATA } from './composables/usePeakChart'
export {
  periods as GLASSY_DASHBOARD_PERIODS,
  analytics as GLASSY_DASHBOARD_ANALYTICS
} from './composables/useGlassyDashboard'
