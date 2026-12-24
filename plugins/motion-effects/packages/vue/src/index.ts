import type { App, Component, Plugin } from 'vue'
import HoldButton from './components/HoldButton.vue'
import SpecularButton from './components/SpecularButton.vue'
import SwipeRow from './components/SwipeRow.vue'
import ScrollLockedVideoHero from './components/ScrollLockedVideoHero.vue'
import TerminalReplay from './components/TerminalReplay.vue'
import PeakChart from './components/PeakChart.vue'
import GlassyDashboard from './components/GlassyDashboard.vue'
import SplashCursor from './components/SplashCursor.vue'
import Shredder from './components/Shredder.vue'
import SpotlightCard from './components/SpotlightCard.vue'
import LiquidNavbar from './components/LiquidNavbar.vue'
import GlassSurface from './components/GlassSurface.vue'
import AnimatedList from './components/AnimatedList.vue'
import FlipCard from './components/FlipCard.vue'
import GhostCursor from './components/GhostCursor.vue'
import GridMotion from './components/GridMotion.vue'
import RubberSegment from './components/RubberSegment.vue'
import TiltedCard from './components/TiltedCard.vue'
import TiltedCardLayer from './components/TiltedCardLayer.vue'
import Signature from './components/Signature.vue'
import PaperCrumple from './components/PaperCrumple.vue'
import ReflectiveCard from './components/ReflectiveCard.vue'
import PillNav from './components/PillNav.vue'
import MagicBento from './components/MagicBento.vue'
import GlassFolder from './components/GlassFolder.vue'
import GlassIconReveal from './components/GlassIconReveal.vue'
import GlassReveal21st from './components/GlassReveal21st.vue'
import AIPromptBox from './components/AIPromptBox.vue'
import Stepper from './components/Stepper.vue'
import ClickSpark from './components/ClickSpark.vue'
import GooeyNav from './components/GooeyNav.vue'
import Dock from './components/Dock.vue'
import DockMenu from './components/DockMenu.vue'
import Lanyard from './components/Lanyard.vue'
import CircularGallery from './components/CircularGallery.vue'
import Stack from './components/Stack.vue'
import GhostFibers from './components/GhostFibers.vue'
import ReadingMorphCard from './components/ReadingMorphCard.vue'
import StoneHouseScrollHero from './components/StoneHouseScrollHero.vue'
import { AnimatedIcon } from '@motion-effects/icons'

export {
  HoldButton,
  SpecularButton,
  SwipeRow,
  ScrollLockedVideoHero,
  TerminalReplay,
  PeakChart,
  GlassyDashboard,
  SplashCursor,
  Shredder,
  SpotlightCard,
  LiquidNavbar,
  GlassSurface,
  AnimatedList,
  FlipCard,
  GhostCursor,
  GridMotion,
  RubberSegment,
  TiltedCard,
  TiltedCardLayer,
  Signature,
  PaperCrumple,
  ReflectiveCard,
  PillNav,
  MagicBento,
  GlassFolder,
  GlassIconReveal,
  GlassReveal21st,
  AIPromptBox,
  Stepper,
  ClickSpark,
  GooeyNav,
  Dock,
  DockMenu,
  Lanyard,
  CircularGallery,
  Stack,
  GhostFibers,
  ReadingMorphCard,
  StoneHouseScrollHero,
  AnimatedIcon
}

export interface MotionEffectsPluginOptions {
  /** 可选组件名前缀，例如 'Me' 时注册为 MeHoldButton */
  prefix?: string
}

const ALL_COMPONENTS: Record<string, Component> = {
  HoldButton,
  SpecularButton,
  SwipeRow,
  ScrollLockedVideoHero,
  TerminalReplay,
  PeakChart,
  GlassyDashboard,
  SplashCursor,
  Shredder,
  SpotlightCard,
  LiquidNavbar,
  GlassSurface,
  AnimatedList,
  FlipCard,
  GhostCursor,
  GridMotion,
  RubberSegment,
  TiltedCard,
  TiltedCardLayer,
  Signature,
  PaperCrumple,
  ReflectiveCard,
  PillNav,
  MagicBento,
  GlassFolder,
  GlassIconReveal,
  GlassReveal21st,
  AIPromptBox,
  Stepper,
  ClickSpark,
  GooeyNav,
  Dock,
  DockMenu,
  Lanyard,
  CircularGallery,
  Stack,
  GhostFibers,
  ReadingMorphCard,
  StoneHouseScrollHero,
  AnimatedIcon
}

export const MotionEffectsPlugin: Plugin<[MotionEffectsPluginOptions?]> = {
  install(app: App, options: MotionEffectsPluginOptions = {}) {
    const prefix = options.prefix ?? ''
    for (const [name, component] of Object.entries(ALL_COMPONENTS)) {
      app.component(`${prefix}${name}`, component)
    }
  }
}

export default MotionEffectsPlugin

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
  ReadingStat,
  ReadingScene,
  ReadingMorphState,
  UseReadingMorphCardOptions
} from './composables/useReadingMorphCard'
export type {
  LanyardAnchor,
  LanyardFinish,
  LanyardImageFit,
  LanyardMetal,
  LanyardOrientation,
  LanyardSettings
} from './composables/lanyardPhysics'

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
export type { PeakChartSeries } from './composables/usePeakChart'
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
export {
  loadAnimatedIcon,
  loadAnimatedIconCatalog
} from '@motion-effects/icons'
export type {
  AnimatedIconCatalog,
  AnimatedIconData,
  AnimatedIconMeta
} from '@motion-effects/icons'
export type {
  AnimatedIconInteraction,
  LottieAnimationData
} from '@motion-effects/icons'

/** 轻量鼠标跟随倾斜（attach to any element，平台注入缝） */
export { useCardTilt } from './composables/useCardTilt'
export type { CardTiltOptions, CardTiltReturn } from './composables/useCardTilt'

/** 共享动效原语：新组件默认用它们处理降级与帧循环 */
export {
  prefersReducedMotion,
  usePrefersReducedMotion
} from './composables/usePrefersReducedMotion'
export { createRafLoop } from './composables/rafLoop'
export type { RafLoop } from './composables/rafLoop'
export { useRafLoop } from './composables/useRafLoop'
export type { RafLoopOptions } from './composables/useRafLoop'
