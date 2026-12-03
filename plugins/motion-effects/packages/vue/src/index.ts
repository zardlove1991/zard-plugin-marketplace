export { default as HoldButton } from './components/HoldButton.vue'
export { default as SpecularButton } from './components/SpecularButton.vue'
export { default as SwipeRow } from './components/SwipeRow.vue'
export { default as ScrollLockedVideoHero } from './components/ScrollLockedVideoHero.vue'
export { default as TerminalReplay } from './components/TerminalReplay.vue'
export { default as PeakChart } from './components/PeakChart.vue'
export { default as GlassyDashboard } from './components/GlassyDashboard.vue'
export { default as SplashCursor } from './components/SplashCursor.vue'
export { default as Shredder } from './components/Shredder.vue'
export { default as SpotlightCard } from './components/SpotlightCard.vue'
export { default as LiquidNavbar } from './components/LiquidNavbar.vue'
export { LIQUID_NAVBAR_ITEMS, NimbusIcons } from './components/liquidNavbarIcons'
export { default as GlassSurface } from './components/GlassSurface.vue'
export { default as AnimatedList } from './components/AnimatedList.vue'
export { default as FlipCard } from './components/FlipCard.vue'
export { default as GhostCursor } from './components/GhostCursor.vue'
export { default as GridMotion } from './components/GridMotion.vue'
export { default as RubberSegment } from './components/RubberSegment.vue'
export { default as TiltedCard } from './components/TiltedCard.vue'
export { default as TiltedCardLayer } from './components/TiltedCardLayer.vue'
export { default as Signature } from './components/Signature.vue'
export { default as PaperCrumple } from './components/PaperCrumple.vue'
export { default as ReflectiveCard } from './components/ReflectiveCard.vue'
export { default as PillNav } from './components/PillNav.vue'
export { default as MagicBento } from './components/MagicBento.vue'
export { default as GlassFolder } from './components/GlassFolder.vue'
export { default as GlassIconReveal } from './components/GlassIconReveal.vue'
export { default as GlassReveal21st } from './components/GlassReveal21st.vue'
export { default as AIPromptBox } from './components/AIPromptBox.vue'
export { default as Stepper } from './components/Stepper.vue'
export { default as ClickSpark } from './components/ClickSpark.vue'
export { default as GooeyNav } from './components/GooeyNav.vue'
export { default as Dock } from './components/Dock.vue'
export { default as DockMenu } from './components/DockMenu.vue'
export { default as Lanyard } from './components/Lanyard.vue'
export { default as CircularGallery } from './components/CircularGallery.vue'
export { default as Stack } from './components/Stack.vue'
export { default as GhostFibers } from './components/GhostFibers.vue'
export type {
  CircularGalleryItem,
  CircularGallerySettings
} from './composables/circularGalleryCore'
export type {
  StackCard,
  StackLayout,
  StackSettings
} from './composables/stackCore'
export type {
  GhostFibersFiberStyle,
  GhostFibersGradient,
  GhostFibersHoverEffect
} from './composables/ghostFibersCore'
export type {
  GhostFibersSettings,
  UseGhostFibersOptions
} from './composables/useGhostFibers'
export type {
  LanyardAnchor,
  LanyardFinish,
  LanyardImageFit,
  LanyardMetal,
  LanyardOrientation,
  LanyardSettings
} from './composables/lanyardPhysics'
export { MARK_21ST } from './composables/liquidGlassMark'
export { ANIMATED_LIST_ITEMS, ANIMATED_LIST_ICONS } from './components/animatedListIcons'
export {
  DEFAULT_LABELS as AI_PROMPT_BOX_LABELS,
  DEFAULT_MAX_FILE_SIZE as AI_PROMPT_BOX_MAX_FILE_SIZE
} from './composables/useAIPromptBox'

export type {
  AnimatedListAnimation,
  AnimatedListItem,
  AnimatedListEntry,
  AIPromptMode,
  AIPromptBoxLabels,
  AIPromptBoxSettings,
  PromptAttachment,
  PromptFileError,
  GhostCursorSettings,
  GridMotionDirection,
  GridMotionItem,
  GridMotionSettings,
  GridMotionTile,
  RubberSegmentItem,
  RubberSegmentSize,
  SignatureMode,
  SignaturePen,
  SignaturePoint,
  PillNavItem,
  MagicBentoItem,
  GlassFolderArt,
  GlassFolderArtPreset,
  GlassFolderArtRecipe,
  GlassFolderFile,
  GlassFolderMenuItem,
  SignatureStrokes,
  SignatureTheme,
  StepperStep,
  GhostCursorTheme,
  GlassBackdrop,
  GlassSurfaceChannel,
  GlassSurfaceRenderer,
  GlassSurfaceSettings,
  HoldButtonDirection,
  HoldButtonSize,
  LiquidNavbarFx,
  LiquidNavbarTone,
  LiquidNavItem,
  PeakChartTrend,
  ScrollLockedVideoSignature,
  SpecularButtonSize,
  SwipeAction,
  SwipeDirection,
  TerminalStep
} from './types'
export type { HoldPhase, HoldInput } from './composables/useHoldGesture'
export type {
  StepperIndicator,
  StepperOrientation,
  StepperTransition,
  StepperStatus,
  StepperView
} from './composables/useStepper'
export type {
  ClickSparkShape,
  ClickSparkEasing,
  ClickSparkLayer,
  ClickSparkSettings
} from './composables/useClickSpark'
export type {
  GooeyNavItem,
  GooeyNavSettings,
  GooeyNavSize,
  GooeyNavTheme
} from './composables/useGooeyNav'
export type {
  DockItem,
  DockMenuRow,
  DockSettings,
  DockSide,
  DockTheme
} from './composables/useDock'
export type { SpecularSettings } from './composables/useSpecularLight'
export type { SplashCursorSettings } from './composables/useSplashCursor'
export type {
  ShredderConfig,
  ShredderItem,
  UseShredderOptions
} from './composables/useShredder'
export type {
  SpotlightCardSettings as SpotlightCardProps,
  UseSpotlightCardOptions
} from './composables/useSpotlightCard'
export {
  SPOTLIGHT_NOISE as SPOTLIGHT_CARD_NOISE,
  SPOTLIGHT_THEMES as SPOTLIGHT_CARD_THEMES
} from './composables/useSpotlightCard'
export { PROJECT_SETUP_SCRIPT } from './composables/useTerminalReplay'
export { PEAK_CHART_SERIES, MONTH_DATA } from './composables/usePeakChart'
export type { PeakChartSeries } from './composables/usePeakChart'
export {
  periods as GLASSY_DASHBOARD_PERIODS,
  analytics as GLASSY_DASHBOARD_ANALYTICS
} from './composables/useGlassyDashboard'
export type {
  BackgroundCredit as GlassyDashboardCredit,
  Period as GlassyDashboardPeriod,
  View as GlassyDashboardView,
  WorkItem as GlassyWorkItem,
  WorkStatus as GlassyWorkStatus
} from './composables/useGlassyDashboard'
export type {
  TerminalLine,
  TerminalActive
} from './composables/useTerminalReplay'
export { default as AnimatedIcon } from './components/AnimatedIcon.vue'
export {
  loadAnimatedIcon,
  loadAnimatedIconCatalog
} from './icons/registry'
export type {
  AnimatedIconCatalog,
  AnimatedIconData,
  AnimatedIconMeta
} from './icons/registry'
export type {
  AnimatedIconInteraction,
  LottieAnimationData
} from './lottie/player'

/** 共享动效原语：新组件默认用它们处理降级与帧循环 */
export {
  prefersReducedMotion,
  usePrefersReducedMotion
} from './composables/usePrefersReducedMotion'
export { useRafLoop } from './composables/useRafLoop'
export type { RafLoopOptions } from './composables/useRafLoop'
