import { describe, expect, it } from 'vitest'
import { parseSvg } from '../../scripts/forge/parse-svg.mjs'

const strokeSvg = (body, attrs = 'viewBox="0 0 24 24"') => `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${body}</svg>`

describe('parseSvg', () => {
  it('normalizes a stroked 24px path into a 32px canvas', () => {
    const source = parseSvg(strokeSvg('<path d="M2 2H22V22H2Z" fill="none" stroke="currentColor" stroke-width="2"/>'))
    expect(source.size).toBe(32)
    expect(source.paths).toHaveLength(1)
    const path = source.paths[0]
    expect(path.style.fill).toBeNull()
    expect(path.style.stroke).toEqual([0, 0, 0, 1])
    expect(path.style.strokeWidth).toBeCloseTo(2 * (32 / 24), 6)
    expect(path.style.lineCap).toBe('butt')
    expect(path.style.lineJoin).toBe('miter')
    expect(path.style.fillRule).toBe('nonzero')
    expect(path.style.opacity).toBe(1)
    expect(path.bbox[0]).toBeCloseTo(2 * (32 / 24) - 1 * (32 / 24), 5)
    expect(path.bbox[2]).toBeCloseTo(22 * (32 / 24) + 1 * (32 / 24), 5)
  })

  it('defaults fill to black and treats none/transparent as absent', () => {
    const source = parseSvg(strokeSvg('<path d="M4 4h16v16H4z"/><path d="M6 6h4" fill="transparent" stroke="#000"/>'))
    expect(source.paths).toHaveLength(2)
    expect(source.paths[0].style.fill).toEqual([0, 0, 0, 1])
    expect(source.paths[0].style.stroke).toBeNull()
    expect(source.paths[1].style.fill).toBeNull()
  })

  it('parses colors with exact channel division', () => {
    const source = parseSvg(strokeSvg(
      '<path d="M0 0h10v10H0z" fill="#ff0000"/>'
      + '<path d="M0 0h10v10H0z" fill="none" stroke="rgb(0, 128, 255)"/>'
      + '<path d="M0 0h10v10H0z" fill="rgba(0,0,0,0.5)"/>',
    ))
    expect(source.paths[0].style.fill).toEqual([1, 0, 0, 1])
    expect(source.paths[1].style.stroke).toEqual([0, 128 / 255, 1, 1])
    expect(source.paths[2].style.fill).toEqual([0, 0, 0, 0.5])
  })

  it('parses inline style with precedence over presentation attributes', () => {
    const source = parseSvg(strokeSvg(
      '<path d="M2 2h20v20H2z" fill="#ff0000" stroke-width="4" style="fill:none;stroke:#000;stroke-width:2;stroke-linecap:round"/>',
    ))
    const style = source.paths[0].style
    expect(style.fill).toBeNull()
    expect(style.stroke).toEqual([0, 0, 0, 1])
    expect(style.strokeWidth).toBeCloseTo(2 * (32 / 24), 6)
    expect(style.lineCap).toBe('round')
  })

  it('converts basic shapes and rounded rects', () => {
    const source = parseSvg(strokeSvg(
      '<rect x="2" y="3" width="10" height="8" rx="2" fill="#000"/>'
      + '<circle cx="12" cy="12" r="5" fill="#000"/>'
      + '<ellipse cx="12" cy="12" rx="6" ry="3" fill="#000"/>'
      + '<line x1="1" y1="1" x2="20" y2="20" stroke="#000"/>'
      + '<polyline points="1,1 5,5 9,1" fill="none" stroke="#000"/>'
      + '<polygon points="1,1 5,5 9,1" fill="#000"/>',
    ))
    expect(source.paths).toHaveLength(6)
    expect(source.paths[0].subpaths[0].vertices).toHaveLength(8)
    expect(source.paths[1].subpaths[0].vertices).toHaveLength(4)
    expect(source.paths[2].subpaths[0].vertices).toHaveLength(4)
    expect(source.paths[3].subpaths[0].closed).toBe(false)
    expect(source.paths[4].subpaths[0].closed).toBe(false)
    expect(source.paths[5].subpaths[0].closed).toBe(true)
  })

  it('fits and centers non-square viewBoxes into the square canvas', () => {
    const source = parseSvg(strokeSvg('<path d="M0 0h48v24H0z" fill="#000"/>', 'viewBox="0 0 48 24"'))
    const [minX, minY, maxX, maxY] = source.paths[0].bbox
    expect(maxX - minX).toBeCloseTo(32, 5)
    expect(maxY - minY).toBeCloseTo(16, 5)
    expect(minX).toBeCloseTo(0, 5)
    expect(minY).toBeCloseTo(8, 5)
    expect(maxY).toBeCloseTo(24, 5)
  })

  it('inherits styles from groups and bakes transforms', () => {
    const source = parseSvg(strokeSvg(
      '<g fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" transform="translate(2 3)">'
      + '<path d="M0 0h10v10H0z"/>'
      + '</g>',
    ))
    const path = source.paths[0]
    expect(path.style.fill).toBeNull()
    expect(path.style.stroke).toEqual([0, 0, 0, 1])
    expect(path.style.lineCap).toBe('round')
    const scale = 32 / 24
    expect(path.bbox[0]).toBeCloseTo((0 + 2) * scale - 1 * scale, 5)
    expect(path.bbox[1]).toBeCloseTo((0 + 3) * scale - 1 * scale, 5)
    expect(path.bbox[2]).toBeCloseTo((10 + 2) * scale + 1 * scale, 5)
  })

  it('supports scale, rotate, matrix and skew transforms', () => {
    const source = parseSvg(strokeSvg(
      '<g transform="translate(12 12) rotate(90) translate(-12 -12)">'
      + '<path d="M12 4v16" fill="none" stroke="#000"/>'
      + '</g>'
      + '<g transform="scale(0.5)"><path d="M20 20h4v4h-4z" fill="#000"/></g>'
      + '<path d="M0 0h4v4H0z" transform="matrix(2 0 0 2 4 4)" fill="#000"/>'
      + '<path d="M0 0h4v4H0z" transform="skewX(45)" fill="#000"/>',
      'viewBox="0 0 24 24"',
    ))
    const scale = 32 / 24
    const [minX, minY, maxX, maxY] = source.paths[0].bbox
    expect(minX).toBeCloseTo((4 - 0.5) * scale, 4)
    expect(maxX).toBeCloseTo((20 + 0.5) * scale, 4)
    expect(minY).toBeCloseTo((12 - 0.5) * scale, 4)
    expect(maxY).toBeCloseTo((12 + 0.5) * scale, 4)
    const scaled = source.paths[1].bbox
    expect(scaled[0]).toBeCloseTo(10 * scale, 4)
    expect(scaled[1]).toBeCloseTo(10 * scale, 4)
    expect(scaled[2]).toBeCloseTo(12 * scale, 4)
    expect(scaled[3]).toBeCloseTo(12 * scale, 4)
    const matrix = source.paths[2].bbox
    expect(matrix[0]).toBeCloseTo(4 * scale, 4)
    expect(matrix[1]).toBeCloseTo(4 * scale, 4)
    expect(matrix[2]).toBeCloseTo(12 * scale, 4)
    expect(matrix[3]).toBeCloseTo(12 * scale, 4)
    const skew = source.paths[3].bbox
    expect(skew[0]).toBeCloseTo(0, 4)
    expect(skew[2]).toBeCloseTo(8 * scale, 4)
    expect(skew[3]).toBeCloseTo(4 * scale, 4)
  })

  it('inherits presentation attributes and inline style from the root svg and applies its transform', () => {
    const source = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" transform="translate(2 0)">'
      + '<path d="M4 12h16"/></svg>',
    )
    const path = source.paths[0]
    expect(path.style.fill).toBeNull()
    expect(path.style.stroke).toEqual([0, 0, 0, 1])
    expect(path.style.strokeWidth).toBeCloseTo(2 * (32 / 24), 6)
    expect(path.style.lineCap).toBe('round')
    expect(path.bbox[0]).toBeCloseTo(5 * (32 / 24), 4)

    const styled = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" style="fill:none;stroke:#000;stroke-width:2">'
      + '<path d="M4 12h16"/></svg>',
    )
    expect(styled.paths[0].style.fill).toBeNull()
    expect(styled.paths[0].style.strokeWidth).toBeCloseTo(2 * (32 / 24), 6)
  })

  it('rejects clip-path, mask and filter attributes or inline styles', () => {
    expect(() => parseSvg(strokeSvg('<path d="M0 0h10" clip-path="url(#c)"/>'))).toThrow()
    expect(() => parseSvg(strokeSvg('<path d="M0 0h10" mask="url(#m)"/>'))).toThrow()
    expect(() => parseSvg(strokeSvg('<path d="M0 0h10" filter="url(#f)"/>'))).toThrow()
    expect(() => parseSvg(strokeSvg('<path d="M0 0h10" style="clip-path:url(#c)"/>'))).toThrow()
    expect(() => parseSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke-dasharray="4 2"><path d="M0 0h10"/></svg>')).toThrow()
  })

  it('maps evenodd fill-rule and opacity', () => {
    const source = parseSvg(strokeSvg(
      '<path d="M0 0h20v20H0z M5 5h10v10H5z" fill-rule="evenodd" fill="#000" fill-opacity="0.5" opacity="0.5"/>',
    ))
    expect(source.paths[0].style.fillRule).toBe('evenodd')
    expect(source.paths[0].style.fill[3]).toBeCloseTo(0.25, 6)
  })

  it('rejects unsupported elements, styles and paint servers', () => {
    expect(() => parseSvg(strokeSvg('<text>hi</text>'))).toThrow()
    expect(() => parseSvg(strokeSvg('<style>path{fill:none}</style><path class="x" d="M0 0h10"/>'))).toThrow()
    expect(() => parseSvg(strokeSvg('<path class="x" d="M0 0h10"/>'))).toThrow()
    expect(() => parseSvg(strokeSvg('<use href="#x"/>'))).toThrow()
    expect(() => parseSvg(strokeSvg('<mask id="m"/><path d="M0 0h10"/>'))).toThrow()
    expect(() => parseSvg(strokeSvg('<path d="M0 0h10" fill="none" stroke="#000" stroke-dasharray="4 2"/>'))).toThrow()
    expect(() => parseSvg(strokeSvg('<path d="M0 0h10" fill="url(#g)"/>'))).toThrow()
    expect(() => parseSvg(strokeSvg('<path d="M0 0h10" fill="chartreuse"/>'))).toThrow()
    expect(() => parseSvg('<svg><not-svg/></svg>')).toThrow()
    expect(() => parseSvg('<svg xmlns="http://www.w3.org/2000/svg"/>')).toThrow()
  })

  it('keeps document order and target size option', () => {
    const source = parseSvg(strokeSvg(
      '<path id="a" d="M1 1h2"/><rect id="b" x="5" y="5" width="2" height="2"/>',
      'viewBox="0 0 24 24"',
    ), { size: 24 })
    expect(source.size).toBe(24)
    expect(source.paths).toHaveLength(2)
    expect(source.paths[0].bbox[0]).toBeCloseTo(1, 5)
    expect(source.paths[1].bbox[0]).toBeCloseTo(5, 5)
  })
})