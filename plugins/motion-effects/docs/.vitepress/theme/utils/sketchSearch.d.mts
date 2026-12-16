/**
 * 画图搜索纯逻辑的类型声明（实现在 sketchSearch.mjs，三处共用所以写成 .mjs）。
 */
import type { SketchIndex } from 'sketch-svg-match'

/** 一个点，画板坐标（0–240） */
export type SketchPoint = readonly [number, number]

/** 一笔：按落笔顺序排好的点 */
export type SketchStroke = readonly SketchPoint[]

/** 一次匹配结果。`score` 是 0–1 的相似度 */
export interface SketchHit {
  name: string
  score: number
}

export interface SearchSketchOptions {
  /** 只在这些图标里找（分类、关键词筛剩下的那些） */
  names?: Iterable<string>
  /** 最多返回几个图标 */
  limit?: number
}

/** 末帧条目的后缀：一个图标首末两帧长得不一样时，两帧各建一条索引 */
export const END_SUFFIX: '#end'

/** 画图模式下网格里最多摆多少个候选 */
export const MAX_HITS: 48

/** 图标在索引里的条目 id */
export function entryId(name: string, frame?: 'start' | 'end'): string

/** 从条目 id 取回图标名（末帧条目的后缀去掉） */
export function iconNameOf(id: string): string

/** 追加一笔，返回新数组；这一笔是误触时原样返回 */
export function appendStroke(strokes: readonly SketchStroke[], points: SketchStroke): readonly SketchStroke[]

/** 撤销最后一笔，返回新数组 */
export function undoStroke(strokes: readonly SketchStroke[]): readonly SketchStroke[]

/** 找出和这几笔最像的图标，按相似度从高到低 */
export function searchSketch(index: SketchIndex, strokes: readonly SketchStroke[], options?: SearchSketchOptions): SketchHit[]

/** 把索引文件的字节还原成可查询的索引；内容不对时抛错 */
export function parseSketchIndex(bytes: ArrayBuffer | ArrayBufferView): SketchIndex

/** 下载并还原索引。同一个地址只请求一次；请求失败不缓存，下次再试 */
export function loadSketchIndex(url: string): Promise<SketchIndex>
