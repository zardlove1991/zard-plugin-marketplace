import { JSDOM } from 'jsdom'

let dom = null

/**
 * Node 环境（CLI、node:test）里给审计准备一个全局 document。
 * 浏览器不需要；vitest 的 jsdom 环境里已有 document，调用它是空操作。
 */
export function ensureNodeDocument() {
  if (!globalThis.document) {
    dom ??= new JSDOM('<!doctype html><html><body></body></html>')
    globalThis.document = dom.window.document
  }
  return globalThis.document
}