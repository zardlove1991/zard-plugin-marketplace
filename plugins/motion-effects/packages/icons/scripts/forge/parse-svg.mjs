import { JSDOM } from 'jsdom'
import { parseSvgDocument } from './parse-svg-core.mjs'

export { parseSvgDocument }

/**
 * 读取 SVG 文本并归一化为 ForgeSource（Node 环境：用 jsdom 解析）。
 * 浏览器环境请用 docs/.vitepress/theme/utils/forgeBrowser.mjs 里的 parseSvgText。
 */
export function parseSvg(svgText, options = {}) {
  if (typeof svgText !== 'string' || svgText.trim() === '')
    throw new Error('SVG 输入为空')
  let dom
  try {
    dom = new JSDOM(svgText, { contentType: 'image/svg+xml' })
  }
  catch (error) {
    throw new Error(`SVG 解析失败：${error.message}`)
  }
  return parseSvgDocument(dom.window.document, options)
}