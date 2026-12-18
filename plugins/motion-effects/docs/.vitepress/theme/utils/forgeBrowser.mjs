/**
 * 浏览器里跑 forge 的薄封装：用原生 DOMParser 解析 SVG，
 * 复用 packages/icons/scripts/forge 的解析核心、配方组装和审计（纯函数，不依赖 jsdom）。
 */
import { parseSvgDocument } from '../../../../packages/icons/scripts/forge/parse-svg-core.mjs'
import { buildForgeAnimation } from '../../../../packages/icons/scripts/forge/build-lottie.mjs'
import { auditIcon } from '../../../../packages/icons/scripts/forge/audit/audit.mjs'
import { ICON_INTERACTIONS } from '../../data/icons.mjs'

export const ICON_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const VALID_INTERACTIONS = new Set(ICON_INTERACTIONS)

function titleize(name) {
  return name
    .split('-')
    .filter(Boolean)
    .map(part => part[0].toUpperCase() + part.slice(1))
    .join(' ')
}

/**
 * 解析 SVG 文本（浏览器 DOMParser）并归一化为 ForgeSource。
 * @param {string} svgText
 * @param {{ size?: number, inset?: number, Parser?: typeof DOMParser }} options
 */
export function parseSvgText(svgText, { size = 32, inset = 0, themeable = false, color = null, Parser = globalThis.DOMParser } = {}) {
  if (typeof svgText !== 'string' || svgText.trim() === '')
    throw new Error('请先粘贴 SVG 内容，或选择一个 .svg 文件')
  if (typeof Parser !== 'function')
    throw new Error('当前环境不支持解析 SVG（缺少 DOMParser）')
  const document = new Parser().parseFromString(svgText, 'image/svg+xml')
  const root = document.documentElement
  if (!root || root.localName === 'parsererror' || document.querySelector('parsererror'))
    throw new Error('SVG 解析失败：XML 格式错误，请检查标签是否闭合')
  return parseSvgDocument(document, {
    size,
    inset,
    paintServerFallback: themeable ? 'black' : 'first-stop',
    forceColor: color
  })
}

/**
 * 在线生成：解析 → 组装 Lottie → 用同一套规则审计。
 * 返回 { source, animation, recipeMeta, audit }。
 */
export function forgeFromSvg(svgText, options = {}) {
  const {
    recipe = 'pop',
    duration,
    amplitude,
    stagger,
    inset = 0,
    size = 32,
    name = 'my-icon',
    interaction = 'hover-replay',
    samples = 24,
    themeable = false,
    color = null
  } = options
  const source = parseSvgText(svgText, { size, inset, themeable, color })
  const { animation, recipeMeta } = buildForgeAnimation(source, { recipe, duration, amplitude, stagger })
  const audit = auditIcon(animation, { name, recipe, interaction, samples })
  return { source, animation, recipeMeta, audit, warnings: source.warnings ?? [] }
}

/** 组装成图标库同结构的图标数据（供下载）；校验 kebab-case 名称与交互方式 */
export function buildIconData({ name, title, category = 'Other', interaction = 'hover-replay', keywords, animation }) {
  if (typeof name !== 'string' || !ICON_NAME_RE.test(name))
    throw new Error(`图标名必须是 kebab-case（小写字母、数字和连字符），收到 "${name}"`)
  if (!VALID_INTERACTIONS.has(interaction))
    throw new Error(`未知 interaction "${interaction}"，可用：${ICON_INTERACTIONS.join(', ')}`)
  return {
    name,
    title: typeof title === 'string' && title.trim() ? title.trim() : titleize(name),
    category,
    interaction,
    keywords: Array.isArray(keywords) && keywords.length > 0 ? keywords : [name],
    animation
  }
}

/** 生成一条可在仓库根目录（plugins/motion-effects）直接执行/修改的 CLI 命令 */
export function forgeCommand({ name, recipe, interaction, duration, amplitude, stagger, inset, themeable, color } = {}) {
  const parts = ['node packages/icons/scripts/forge.mjs <输入.svg>', `--name ${name}`, `--recipe ${recipe}`]
  if (interaction) parts.push(`--interaction ${interaction}`)
  if (duration !== undefined && duration !== '') parts.push(`--duration ${duration}`)
  if (amplitude !== undefined && amplitude !== '') parts.push(`--amplitude ${amplitude}`)
  if (stagger !== undefined && stagger !== '') parts.push(`--stagger ${stagger}`)
  if (inset !== undefined && inset !== '' && Number(inset) !== 0) parts.push(`--inset ${inset}`)
  if (themeable) parts.push('--themeable')
  if (color) parts.push(`--color ${color}`)
  parts.push(`--out check-out/${name}.json`)
  return parts.join(' ')
}