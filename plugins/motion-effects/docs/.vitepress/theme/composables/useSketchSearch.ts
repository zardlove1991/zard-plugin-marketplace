import { computed, shallowRef, toValue } from 'vue'
import type { MaybeRefOrGetter } from 'vue'
import type { SketchHit, SketchPoint, SketchStroke } from '../utils/sketchSearch.mjs'

type Core = typeof import('../utils/sketchSearch.mjs')

/** off：还没打开过；loading：第一次打开，正在下载引擎和索引；ready：可以画了；error：索引没加载出来 */
export type SketchStatus = 'off' | 'loading' | 'ready' | 'error'

/** 匹配引擎按需加载：不点「画图搜索」的人不用下载它 */
let coreModule: Promise<Core> | null = null
function loadCore() {
  coreModule ??= import('../utils/sketchSearch.mjs')
  return coreModule
}

/**
 * 画图搜索的状态：画了几笔、像哪些图标。
 *
 * 匹配和过滤本身是纯函数（utils/sketchSearch.mjs，有测试）；这里只管什么时候加载引擎、
 * 把结果变成响应式的。
 *
 * @param names 只在这些图标里找（搜索词、分类筛剩下的那些）；它变了就重新匹配
 */
export function useSketchSearch(names: MaybeRefOrGetter<Iterable<string>>) {
  const status = shallowRef<SketchStatus>('off')
  const strokes = shallowRef<readonly SketchStroke[]>([])
  /** 索引加载好之后才有：拿当前允许的图标名单去比 */
  const search = shallowRef<((current: readonly SketchStroke[]) => SketchHit[]) | null>(null)
  let core: Core | null = null

  /** 按相似度从高到低的候选；一笔都没画时是空数组 */
  const hits = computed(() => (search.value && strokes.value.length ? search.value(strokes.value) : []))

  /** 进入画图模式时调用。索引按地址缓存，反复进出不会重复下载 */
  async function enable(url: string) {
    if (status.value === 'ready' || status.value === 'loading') return
    status.value = 'loading'
    try {
      const loaded = await loadCore()
      const index = await loaded.loadSketchIndex(url)
      core = loaded
      search.value = current => loaded.searchSketch(index, current, { names: toValue(names) })
      status.value = 'ready'
    } catch (error) {
      console.warn('[icons] 画图索引没加载成功', error)
      status.value = 'error'
    }
  }

  /** 画完一笔。误触（拿笔点了一下）会被丢掉 */
  function draw(points: SketchPoint[]) {
    if (core) strokes.value = core.appendStroke(strokes.value, points)
  }

  function undo() {
    if (core) strokes.value = core.undoStroke(strokes.value)
  }

  function clear() {
    strokes.value = []
  }

  return { status, strokes, hits, enable, draw, undo, clear }
}
