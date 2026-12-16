/**
 * 图标库的静态数据：npm 包名、交互方式、安装命令、首页演示用的图标。
 * 300 个图标的目录不在这里手写，直接读 @motion-effects/icons-data/catalog.json
 * （见 theme/components/icons/catalog.ts）。
 */

export const ICONS_PACKAGE = '@motion-effects/icons'

/** 与 @motion-effects/icons 的 AnimatedIconInteraction 一致 */
export const ICON_INTERACTIONS = ['loop', 'click-toggle', 'click-replay', 'hover', 'hover-loop', 'hover-replay']

export const ICON_INSTALL_COMMANDS = {
  npm: `npm install ${ICONS_PACKAGE}`,
  pnpm: `pnpm add ${ICONS_PACKAGE}`,
  yarn: `yarn add ${ICONS_PACKAGE}`
}

/** 首页「图标库」区块现场演示的图标：六种交互方式各占一个，看得出它们是会动的（一行正好摆满） */
export const HOME_ICON_SAMPLES = ['heart', 'loading', 'home', 'check-circle', 'github', 'settings']
