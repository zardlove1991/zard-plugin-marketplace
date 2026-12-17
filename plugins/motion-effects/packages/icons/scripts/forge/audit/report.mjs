import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

function frameInner(svg) {
  let inner = svg.replace(/^\s*<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  inner = inner.replace(/<defs>[\s\S]*?<\/defs>/g, '')
  inner = inner.replace(/\sclip-path="url\([^)]*\)"/g, '')
  return inner
}

function viewBoxOf(frames) {
  const first = frames.find(frame => frame.svg)
  const match = first ? /viewBox="([^"]+)"/.exec(first.svg) : null
  return match ? match[1] : '0 0 32 32'
}

function escapeMarkdown(text) {
  return String(text).replace(/\|/g, '\\|').replace(/\n/g, ' ')
}

function buildMarkdown(result) {
  const lines = [
    `# Audit: ${result.name}`,
    '',
    `- 配方: ${result.recipe ?? '-'}`,
    `- 得分: ${result.score}/100（${result.passed ? '通过' : '未通过'}，门槛 ${result.minScore}）`,
    `- 采样帧: ${result.samples}`,
    '',
    '## Findings',
    '',
  ]
  if (result.findings.length === 0) {
    lines.push('无问题。')
  }
  else {
    lines.push('| Code | 级别 | 权重 | 说明 | 帧 |', '| --- | --- | --- | --- | --- |')
    for (const finding of result.findings) {
      lines.push(`| ${escapeMarkdown(finding.code)} | ${finding.severity} | ${finding.weight} | ${escapeMarkdown(finding.message)} | ${finding.frame ?? '-'} |`)
    }
  }
  lines.push('')
  return lines.join('\n')
}

function buildSheet(result) {
  const frames = result.frames ?? []
  const cell = 64
  const labelHeight = 14
  const columns = Math.max(1, Math.min(6, frames.length || 1))
  const rows = Math.max(1, Math.ceil(frames.length / columns))
  const width = columns * cell
  const height = rows * (cell + labelHeight)
  const viewBox = viewBoxOf(frames)
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    '<rect width="100%" height="100%" fill="#ffffff"/>',
  ]
  if (frames.length === 0) {
    parts.push(`<text x="8" y="20" font-family="monospace" font-size="12" fill="#333">no frames</text>`)
  }
  frames.forEach((frame, index) => {
    const col = index % columns
    const row = Math.floor(index / columns)
    const x = col * cell
    const y = row * (cell + labelHeight)
    parts.push(`<g transform="translate(${x} ${y})">`)
    parts.push(`<rect width="${cell}" height="${cell}" fill="#ffffff" stroke="#dddddd"/>`)
    parts.push(`<svg x="0" y="0" width="${cell}" height="${cell}" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet">${frameInner(frame.svg)}</svg>`)
    parts.push(`<text x="4" y="${cell + 10}" font-family="monospace" font-size="9" fill="#555">frame ${frame.frame}</text>`)
    parts.push('</g>')
  })
  parts.push('</svg>')
  return `${parts.join('\n')}\n`
}

/**
 * 写出 findings.md / report.json / sheet.svg（可选 frame SVG）。
 */
export function writeReport(result, outDir, { keepFrames = false } = {}) {
  mkdirSync(outDir, { recursive: true })
  const report = {
    name: result.name,
    recipe: result.recipe ?? null,
    score: result.score,
    passed: result.passed,
    minScore: result.minScore,
    samples: result.samples,
    findings: result.findings,
  }
  writeFileSync(join(outDir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`)
  writeFileSync(join(outDir, 'findings.md'), buildMarkdown(result))
  writeFileSync(join(outDir, 'sheet.svg'), buildSheet(result))
  if (keepFrames) {
    const framesDir = join(outDir, 'frames')
    mkdirSync(framesDir, { recursive: true })
    ;(result.frames ?? []).forEach((frame, index) => {
      writeFileSync(join(framesDir, `frame-${String(index).padStart(2, '0')}.svg`), frame.svg)
    })
  }
  return { outDir }
}