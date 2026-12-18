import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateAnimation } from './audit/audit.mjs'

const DEFAULT_ICONS_DATA = resolve(dirname(fileURLToPath(import.meta.url)), '../../../icons-data')
export const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const INTERACTIONS = new Set(['hover', 'hover-loop', 'hover-replay', 'click-toggle', 'click-replay', 'loop'])

function validateMeta(data, catalog) {
  if (!data || typeof data !== 'object')
    throw new Error('图标数据必须是对象')
  if (typeof data.name !== 'string' || !NAME_RE.test(data.name))
    throw new Error(`图标名必须是 kebab-case：${data.name}`)
  if (typeof data.title !== 'string' || data.title.trim() === '')
    throw new Error('图标 title 不能为空')
  if (typeof data.category !== 'string' || !Array.isArray(catalog.categories) || !catalog.categories.includes(data.category))
    throw new Error(`未知分类 "${data.category}"，需在 catalog.categories 中`)
  if (!INTERACTIONS.has(data.interaction))
    throw new Error(`未知 interaction "${data.interaction}"`)
  if (!Array.isArray(data.keywords) || data.keywords.some(keyword => typeof keyword !== 'string' || keyword.trim() === ''))
    throw new Error('keywords 必须是非空字符串数组')
  const schema = validateAnimation(data.animation)
  if (!schema.ok)
    throw new Error(`动画无效：${schema.message}`)
}

/**
 * 写入 data/<name>.json 并更新 catalog.json（两者都保持单行 minified）。
 */
export function installIcon(data, options = {}) {
  const dataDir = options.dataDir ? resolve(options.dataDir) : resolve(DEFAULT_ICONS_DATA, 'data')
  const catalogPath = options.catalogPath ? resolve(options.catalogPath) : resolve(DEFAULT_ICONS_DATA, 'catalog.json')
  const force = Boolean(options.force)
  let catalog
  try {
    catalog = JSON.parse(readFileSync(catalogPath, 'utf8'))
  }
  catch (error) {
    throw new Error(`读取 catalog 失败：${catalogPath} (${error.message})`)
  }
  validateMeta(data, catalog)
  const icons = Array.isArray(catalog.icons) ? catalog.icons : []
  const dataPath = resolve(dataDir, `${data.name}.json`)
  const existingData = existsSync(dataPath)
  const existingEntry = icons.find(icon => icon.name === data.name)
  if ((existingData || existingEntry) && !force)
    throw new Error(`图标 "${data.name}" 已存在，使用 --force 覆盖`)

  const meta = {
    name: data.name,
    title: data.title,
    category: data.category,
    interaction: data.interaction,
    keywords: data.keywords,
  }
  const output = { ...meta, animation: data.animation }
  mkdirSync(dataDir, { recursive: true })
  writeFileSync(dataPath, JSON.stringify(output))
  if (existingEntry) {
    Object.assign(existingEntry, meta)
  }
  else {
    icons.push(meta)
    catalog.icons = icons
  }
  writeFileSync(catalogPath, JSON.stringify(catalog))
  return { dataPath, catalogPath, updated: Boolean(existingEntry) }
}