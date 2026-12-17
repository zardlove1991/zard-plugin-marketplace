import { describe, expect, it } from 'vitest'
import { parseSvgPath, shapeToSubpaths } from '../../scripts/forge/svg-path.mjs'

const round = v => Math.round(v * 1e6) / 1e6
const roundVertices = sp => sp.vertices.map(vertex => ({
  v: vertex.v.map(round),
  i: vertex.i.map(round),
  o: vertex.o.map(round),
}))

describe('parseSvgPath', () => {
  it('parses straight closed lines into zero-offset vertices', () => {
    const [sp] = parseSvgPath('M0,0 L10,0 L10,10 Z')
    expect(sp.closed).toBe(true)
    expect(sp.vertices).toHaveLength(3)
    expect(sp.vertices.map(v => v.v)).toEqual([[0, 0], [10, 0], [10, 10]])
    for (const vertex of sp.vertices) {
      expect(vertex.i).toEqual([0, 0])
      expect(vertex.o).toEqual([0, 0])
    }
  })

  it('converts a cubic segment into relative in/out handles', () => {
    const [sp] = parseSvgPath('M0,0 C0,5 5,10 10,10')
    expect(sp.closed).toBe(false)
    expect(roundVertices(sp)).toEqual([
      { v: [0, 0], i: [0, 0], o: [0, 5] },
      { v: [10, 10], i: [-5, 0], o: [0, 0] },
    ])
  })

  it('converts quadratic curves to cubics', () => {
    const [sp] = parseSvgPath('M0,0 Q5,10 10,0')
    const last = sp.vertices[1]
    expect(last.v).toEqual([10, 0])
    expect(roundVertices(sp)).toEqual([
      { v: [0, 0], i: [0, 0], o: [round(10 / 3), round(20 / 3)] },
      { v: [10, 0], i: [round(-10 / 3), round(20 / 3)], o: [0, 0] },
    ])
  })

  it('supports smooth cubic continuation', () => {
    const [sp] = parseSvgPath('M0,0 C0,5 5,10 10,10 S20,15 20,0')
    expect(sp.vertices).toHaveLength(3)
    expect(roundVertices(sp)[1]).toEqual({ v: [10, 10], i: [-5, 0], o: [5, 0] })
    expect(roundVertices(sp)[2]).toEqual({ v: [20, 0], i: [0, 15], o: [0, 0] })
  })

  it('supports smooth quadratic continuation', () => {
    const [sp] = parseSvgPath('M0,0 T10,0')
    expect(roundVertices(sp)).toEqual([
      { v: [0, 0], i: [0, 0], o: [0, 0] },
      { v: [10, 0], i: [round(10 / 3 - 10), 0], o: [0, 0] },
    ])
  })

  it('supports relative commands and lowercase close', () => {
    const [sp] = parseSvgPath('M0,0 h10 v10 h-10 z')
    expect(sp.closed).toBe(true)
    expect(sp.vertices.map(v => v.v)).toEqual([[0, 0], [10, 0], [10, 10], [0, 10]])
  })

  it('converts a semicircle arc into two cubic segments ending at the target', () => {
    const [sp] = parseSvgPath('M0,10 A10,10 0 0 1 20,10')
    expect(sp.vertices).toHaveLength(3)
    expect(roundVertices(sp)[2].v).toEqual([20, 10])
    expect(sp.vertices[0].o[1]).toBeLessThan(0)
    expect(sp.vertices[1].v[0]).toBeCloseTo(10, 3)
  })

  it('converts a quarter arc with nonzero rotation', () => {
    const [rotated] = parseSvgPath('M0,0 A10,5 90 0 1 10,10')
    const [swapped] = parseSvgPath('M0,0 A5,10 0 0 1 10,10')
    expect(roundVertices(rotated)).toEqual(roundVertices(swapped))
    expect(roundVertices(rotated).at(-1).v).toEqual([10, 10])
  })

  it('parses compact arc flags without separators', () => {
    expect(parseSvgPath('M0 0 A10 10 0 0110 10')).toEqual(parseSvgPath('M0 0 A10 10 0 0 1 10 10'))
    expect(parseSvgPath('M0 0 A10 10 0 0010 10')).toEqual(parseSvgPath('M0 0 A10 10 0 0 0 10 10'))
  })

  it('keeps multiple subpaths separate', () => {
    const subpaths = parseSvgPath('M0,0 L1,0 M2,0 L3,0')
    expect(subpaths).toHaveLength(2)
    expect(subpaths[0].vertices.map(v => v.v)).toEqual([[0, 0], [1, 0]])
    expect(subpaths[1].vertices.map(v => v.v)).toEqual([[2, 0], [3, 0]])
  })

  it('merges an explicit closing vertex back to the start', () => {
    const [sp] = parseSvgPath('M0,0 L10,0 L10,10 L0,0 Z')
    expect(sp.closed).toBe(true)
    expect(sp.vertices).toHaveLength(3)
    expect(sp.vertices[0].v).toEqual([0, 0])
  })

  it('throws on invalid commands and malformed numbers', () => {
    expect(() => parseSvgPath('M0,0 X')).toThrow()
    expect(() => parseSvgPath('M0,0 L10')).toThrow()
  })
})

describe('shapeToSubpaths', () => {
  it('converts basic shapes and rounded rectangles', () => {
    expect(shapeToSubpaths('rect', { x: 0, y: 0, width: 10, height: 8 })[0].vertices).toHaveLength(4)
    const rounded = shapeToSubpaths('rect', { x: 0, y: 0, width: 10, height: 8, rx: 2, ry: 2 })[0]
    expect(rounded.closed).toBe(true)
    expect(rounded.vertices.length).toBe(8)
    expect(rounded.vertices.some(v => v.o[0] !== 0 || v.o[1] !== 0)).toBe(true)
    expect(shapeToSubpaths('circle', { cx: 5, cy: 5, r: 3 })[0].vertices).toHaveLength(4)
    expect(shapeToSubpaths('ellipse', { cx: 5, cy: 5, rx: 4, ry: 2 })[0].vertices).toHaveLength(4)
    expect(shapeToSubpaths('line', { x1: 1, y1: 2, x2: 3, y2: 4 })[0].closed).toBe(false)
    expect(shapeToSubpaths('polyline', { points: '0,0 2,2 4,0' })[0].vertices).toHaveLength(3)
    expect(shapeToSubpaths('polygon', { points: '0,0 2,2 4,0' })[0].closed).toBe(true)
  })
})