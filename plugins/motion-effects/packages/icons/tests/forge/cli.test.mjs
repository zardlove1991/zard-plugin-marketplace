import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { parseSvg } from '../../scripts/forge/parse-svg.mjs'
import { buildForgeAnimation } from '../../scripts/forge/build-lottie.mjs'
import { auditIcon } from '../../scripts/forge/audit/audit.mjs'
import { writeReport } from '../../scripts/forge/audit/report.mjs'
import { installIcon } from '../../scripts/forge/install.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const iconsRoot = resolve(here, '../..')
const fixtures = resolve(here, '../fixtures/forge')
const forgeScript = resolve(iconsRoot, 'scripts/forge.mjs')
const auditScript = resolve(iconsRoot, 'scripts/audit-icons.mjs')
const packageJson = JSON.parse(readFileSync(resolve(iconsRoot, 'package.json'), 'utf8'))

const FILL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <path d="M4 4h16v16H4z M8 8h8v8H8z" fill="#000" fill-rule="evenodd"/>
</svg>`

function makeAnimation() {
  const source = parseSvg(FILL_SVG)
  return buildForgeAnimation(source, { recipe: 'pulse' }).animation
}

function makeData(name = 'spark') {
  return {
    name,
    title: 'Spark',
    category: 'Shapes & math',
    interaction: 'hover-replay',
    keywords: ['spark', 'star'],
    animation: makeAnimation(),
  }
}

const tempDirs = []

function tempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

// 每个用例的临时目录用完即删，不在系统临时目录里越积越多
afterEach(() => {
  for (const dir of tempDirs.splice(0))
    rmSync(dir, { recursive: true, force: true })
})

function runNode(script, args) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: iconsRoot,
    encoding: 'utf8',
  })
}

describe('writeReport', () => {
  it('writes findings.md, report.json and sheet.svg', () => {
    const animation = makeAnimation()
    const result = auditIcon(animation, { name: 'spark', recipe: 'pulse' })
    const outDir = join(tempDir('forge-report-'), 'report')
    writeReport(result, outDir)
    expect(existsSync(join(outDir, 'findings.md'))).toBe(true)
    expect(existsSync(join(outDir, 'report.json'))).toBe(true)
    expect(existsSync(join(outDir, 'sheet.svg'))).toBe(true)
    const report = JSON.parse(readFileSync(join(outDir, 'report.json'), 'utf8'))
    expect(report.name).toBe('spark')
    expect(report.recipe).toBe('pulse')
    expect(report.score).toBe(result.score)
    expect(report.passed).toBe(result.passed)
    expect(Array.isArray(report.findings)).toBe(true)
    expect(report.samples).toBe(result.samples)
    const markdown = readFileSync(join(outDir, 'findings.md'), 'utf8')
    expect(markdown).toContain('# Audit: spark')
    expect(markdown).toContain(`得分`)
    const sheet = readFileSync(join(outDir, 'sheet.svg'), 'utf8')
    expect(sheet).toContain('<svg')
    expect(sheet).toContain('frame 0')
    expect(sheet).toContain('<path')
  })

  it('writes individual frames when keepFrames is enabled', () => {
    const result = auditIcon(makeAnimation(), { name: 'frames', recipe: 'pulse' })
    const outDir = tempDir('forge-frames-')
    writeReport(result, outDir, { keepFrames: true })
    const files = readdirSync(join(outDir, 'frames'))
    expect(files.length).toBe(result.frames.length)
    expect(files[0]).toMatch(/^frame-\d+\.svg$/)
    expect(readFileSync(join(outDir, 'frames', files[0]), 'utf8')).toContain('<svg')
  })

  it('sorts findings by weight in findings.md', () => {
    const result = {
      name: 'sorted',
      recipe: 'pulse',
      score: 60,
      passed: false,
      minScore: 80,
      samples: 0,
      findings: [
        { code: 'warn.offCenter', severity: 'warn', weight: 8, message: 'light' },
        { code: 'warn.small', severity: 'warn', weight: 12, message: 'medium' },
        { code: 'error.schema', severity: 'error', weight: 40, message: 'heavy' },
      ],
      frames: [],
    }
    const outDir = tempDir('forge-sort-')
    writeReport(result, outDir)
    const markdown = readFileSync(join(outDir, 'findings.md'), 'utf8')
    expect(markdown.indexOf('error.schema')).toBeLessThan(markdown.indexOf('warn.small'))
    expect(markdown.indexOf('warn.small')).toBeLessThan(markdown.indexOf('warn.offCenter'))
  })

  it('keeps defs and scopes clip/mask references per sheet cell', () => {
    const frameSvg = '<svg viewBox="0 0 32 32"><defs><clipPath id="abc__1"><rect width="32" height="32"/></clipPath><mask id="def__2"><rect width="32" height="32" fill="white"/></mask></defs><g clip-path="url(#abc__1)" mask="url(#def__2)"><path d="M0 0h10v10H0z" fill="black"/></g></svg>'
    const result = {
      name: 'scoped',
      recipe: 'pulse',
      score: 100,
      passed: true,
      minScore: 80,
      samples: 2,
      findings: [],
      frames: [{ frame: 0, svg: frameSvg }, { frame: 1, svg: frameSvg }],
    }
    const outDir = tempDir('forge-scope-')
    writeReport(result, outDir)
    const sheet = readFileSync(join(outDir, 'sheet.svg'), 'utf8')
    expect(sheet).toContain('<defs>')
    expect(sheet).toContain('id="c0_abc__1"')
    expect(sheet).toContain('clip-path="url(#c0_abc__1)"')
    expect(sheet).toContain('mask="url(#c0_def__2)"')
    expect(sheet).toContain('id="c1_abc__1"')
    expect(sheet).toContain('clip-path="url(#c1_abc__1)"')
  })
})

describe('installIcon', () => {
  function setupCatalog(dir) {
    const dataDir = join(dir, 'data')
    mkdirSync(dataDir, { recursive: true })
    const catalogPath = join(dir, 'catalog.json')
    writeFileSync(catalogPath, JSON.stringify({
      categories: ['Shapes & math', 'Other'],
      icons: [{ name: 'existing', title: 'Existing', category: 'Other', interaction: 'hover', keywords: ['existing'] }],
    }))
    return { dataDir, catalogPath }
  }

  it('writes minified data and updates a minified catalog', () => {
    const dir = tempDir('forge-install-')
    const { dataDir, catalogPath } = setupCatalog(dir)
    const data = makeData('spark')
    const result = installIcon(data, { dataDir, catalogPath })
    expect(result.dataPath).toBe(join(dataDir, 'spark.json'))
    const dataText = readFileSync(result.dataPath, 'utf8')
    expect(dataText).not.toContain('\n')
    expect(JSON.parse(dataText).name).toBe('spark')
    const catalogText = readFileSync(catalogPath, 'utf8')
    expect(catalogText).not.toContain('\n')
    const catalog = JSON.parse(catalogText)
    expect(catalog.icons).toHaveLength(2)
    expect(catalog.icons[1]).toEqual({
      name: 'spark',
      title: 'Spark',
      category: 'Shapes & math',
      interaction: 'hover-replay',
      keywords: ['spark', 'star'],
    })
  })

  it('rejects duplicates without force and updates in place with force', () => {
    const dir = tempDir('forge-install-force-')
    const { dataDir, catalogPath } = setupCatalog(dir)
    installIcon(makeData('spark'), { dataDir, catalogPath })
    expect(() => installIcon(makeData('spark'), { dataDir, catalogPath })).toThrow(/已存在/)
    const updated = { ...makeData('spark'), title: 'Spark Two' }
    installIcon(updated, { dataDir, catalogPath, force: true })
    expect(JSON.parse(readFileSync(join(dataDir, 'spark.json'), 'utf8')).title).toBe('Spark Two')
    const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'))
    expect(catalog.icons).toHaveLength(2)
    expect(catalog.icons[1].title).toBe('Spark Two')
  })

  it('validates metadata and animation', () => {
    const dir = tempDir('forge-install-invalid-')
    const { dataDir, catalogPath } = setupCatalog(dir)
    expect(() => installIcon({ ...makeData('spark'), name: 'Bad Name' }, { dataDir, catalogPath })).toThrow()
    expect(() => installIcon({ ...makeData('spark'), category: 'Nope' }, { dataDir, catalogPath })).toThrow()
    expect(() => installIcon({ ...makeData('spark'), interaction: 'nope' }, { dataDir, catalogPath })).toThrow()
    const broken = makeData('spark')
    delete broken.animation.layers
    expect(() => installIcon(broken, { dataDir, catalogPath })).toThrow()
  })
})

describe('CLI', () => {
  it('exposes icons:forge and icons:audit scripts', () => {
    expect(packageJson.scripts['icons:forge']).toBe('node scripts/forge.mjs')
    expect(packageJson.scripts['icons:audit']).toBe('node scripts/audit-icons.mjs')
  })

  it('forges a spark icon and audits it', () => {
    const dir = tempDir('forge-cli-')
    const outFile = join(dir, 'spark.json')
    const reportDir = join(dir, 'audit-spark')
    const result = runNode(forgeScript, [
      resolve(fixtures, 'spark.svg'),
      '--name', 'spark',
      '--title', 'Spark',
      '--category', 'Shapes & math',
      '--recipe', 'pop',
      '--out', outFile,
      '--report-dir', reportDir,
    ])
    expect(result.status, result.stderr).toBe(0)
    expect(existsSync(outFile)).toBe(true)
    const data = JSON.parse(readFileSync(outFile, 'utf8'))
    expect(data.name).toBe('spark')
    expect(data.animation.layers.length).toBe(1)
    expect(existsSync(join(reportDir, 'findings.md'))).toBe(true)
    expect(existsSync(join(reportDir, 'report.json'))).toBe(true)
    expect(existsSync(join(reportDir, 'sheet.svg'))).toBe(true)
    expect(JSON.parse(readFileSync(join(reportDir, 'report.json'), 'utf8')).passed).toBe(true)
    // 审计要知道图标怎么用：非 loop 交互下第 0 帧必须可见
    expect(JSON.parse(readFileSync(join(reportDir, 'report.json'), 'utf8')).interaction).toBe('hover-replay')

    const auditDir = join(dir, 'audit-cli')
    const auditResult = runNode(auditScript, ['--file', outFile, '--out', auditDir, '--recipe', 'pop'])
    expect(auditResult.status, auditResult.stderr).toBe(0)
    expect(existsSync(join(auditDir, 'report.json'))).toBe(true)
    const strict = runNode(auditScript, ['--file', outFile, '--out', join(dir, 'strict'), '--min-score', '101'])
    expect(strict.status).toBe(1)
  })

  it('rejects draw for a filled icon', () => {
    const dir = tempDir('forge-cli-draw-')
    const outFile = join(dir, 'bad.json')
    const result = runNode(forgeScript, [
      resolve(fixtures, 'fill-only.svg'),
      '--name', 'bad',
      '--recipe', 'draw',
      '--out', outFile,
      '--report-dir', join(dir, 'report'),
    ])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('描边')
    expect(existsSync(outFile)).toBe(false)
  })

  it('installs into custom data/catalog paths and rejects duplicates without force', () => {
    const dir = tempDir('forge-cli-install-')
    const dataDir = join(dir, 'data')
    const catalogPath = join(dir, 'catalog.json')
    writeFileSync(catalogPath, JSON.stringify({
      categories: ['Shapes & math', 'Other'],
      icons: [],
    }))
    const baseArgs = [
      resolve(fixtures, 'line-check.svg'),
      '--name', 'check-installed',
      '--title', 'Check Installed',
      '--category', 'Shapes & math',
      '--recipe', 'draw',
      '--keywords', 'check,done',
      '--install',
      '--data-dir', dataDir,
      '--catalog', catalogPath,
      '--report-dir', join(dir, 'report'),
    ]
    const first = runNode(forgeScript, baseArgs)
    expect(first.status, first.stderr).toBe(0)
    expect(first.stderr).toContain('icons:gen')
    expect(first.stderr).toContain('motion-effects-docs icons:index')
    const installed = JSON.parse(readFileSync(join(dataDir, 'check-installed.json'), 'utf8'))
    expect(installed.keywords).toEqual(['check', 'done'])
    expect(installed.animation.layers[0].shapes[0].it.some(item => item.ty === 'tm')).toBe(true)
    const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'))
    expect(catalog.icons.map(icon => icon.name)).toEqual(['check-installed'])

    const duplicate = runNode(forgeScript, baseArgs)
    expect(duplicate.status).toBe(1)
    expect(duplicate.stderr).toContain('已存在')

    const forced = runNode(forgeScript, [...baseArgs, '--force'])
    expect(forced.status, forced.stderr).toBe(0)
    expect(JSON.parse(readFileSync(catalogPath, 'utf8')).icons).toHaveLength(1)
  })

  it('recolours the generated animation with --color', () => {
    const dir = tempDir('forge-cli-color-')
    const out = join(dir, 'spark.json')
    const result = runNode(forgeScript, [
      resolve(fixtures, 'spark.svg'),
      '--name', 'spark',
      '--recipe', 'pop',
      '--color', '#03bbfa',
      '--out', out,
      '--report-dir', join(dir, 'report'),
    ])
    expect(result.status, result.stderr).toBe(0)
    const fill = JSON.parse(readFileSync(out, 'utf8')).animation.layers[0].shapes[0].it.find(item => item.ty === 'fl')
    expect(fill.c.k[0]).toBeCloseTo(3 / 255, 6)
    expect(fill.c.k[1]).toBeCloseTo(187 / 255, 6)
    expect(fill.c.k[2]).toBeCloseTo(250 / 255, 6)
  })

  it('turns gradient paints into pure black with --themeable', () => {
    const dir = tempDir('forge-cli-themeable-')
    const out = join(dir, 'gradient-square.json')
    const base = [
      resolve(fixtures, 'gradient-square.svg'),
      '--name', 'gradient-square',
      '--recipe', 'pop',
      '--out', out,
      '--report-dir', join(dir, 'report'),
    ]
    const fillOf = () => JSON.parse(readFileSync(out, 'utf8')).animation.layers[0].shapes[0].it.find(item => item.ty === 'fl')

    // 默认：取渐变第一个色标 #03bbfa 近似成纯色，并给出提示
    const plain = runNode(forgeScript, base)
    expect(plain.status, plain.stderr).toBe(0)
    expect(plain.stderr).toContain('已近似为 #03bbfa')
    expect(fillOf().c.k[0]).toBeCloseTo(3 / 255, 6)

    // --themeable：改成纯黑，跟随主题色
    const themed = runNode(forgeScript, [...base, '--themeable'])
    expect(themed.status, themed.stderr).toBe(0)
    expect(themed.stderr).toContain('纯黑 #000')
    expect(fillOf().c.k).toEqual([0, 0, 0, 1])
  })

  it('refuses a full-bleed icon until --inset reserves a safe area', () => {
    const dir = tempDir('forge-cli-inset-')
    const base = [
      resolve(fixtures, 'full-bleed.svg'),
      '--name', 'bleed',
      '--recipe', 'bounce',
      '--out', join(dir, 'bleed.json'),
      '--report-dir', join(dir, 'report'),
    ]
    const refused = runNode(forgeScript, base)
    expect(refused.status).toBe(1)
    expect(refused.stderr).toContain('--inset')
    expect(existsSync(join(dir, 'bleed.json'))).toBe(false)

    // 上下各留 20% 的一半 = 3.2，默认幅度 3 放得下
    const reserved = runNode(forgeScript, [...base, '--inset', '20'])
    expect(reserved.status, reserved.stderr).toBe(0)
    expect(reserved.stderr).toContain('inset 20%')

    const tooMuch = runNode(forgeScript, [...base, '--inset', '50'])
    expect(tooMuch.status).toBe(1)
    expect(tooMuch.stderr).toContain('inset')
  })

  it('reports an amplitude clamped to the free space', () => {
    const dir = tempDir('forge-cli-clamp-')
    const result = runNode(forgeScript, [
      resolve(fixtures, 'trash-2.svg'),
      '--name', 'trash',
      '--recipe', 'bounce',
      '--out', join(dir, 'trash.json'),
      '--report-dir', join(dir, 'report'),
    ])
    expect(result.status, result.stderr).toBe(0)
    // 上方只留 1.33：默认幅度 3 被收敛到 1.33
    expect(result.stderr).toContain('3 → 1.33')
    const data = JSON.parse(readFileSync(join(dir, 'trash.json'), 'utf8'))
    expect(data.animation.op).toBe(18)
  })

  it('validates metadata before writing, not only when installing', () => {
    const dir = tempDir('forge-cli-meta-')
    const forge = extra => runNode(forgeScript, [
      resolve(fixtures, 'spark.svg'),
      '--name', 'spark',
      '--recipe', 'pop',
      '--out', join(dir, 'spark.json'),
      '--report-dir', join(dir, 'report'),
      ...extra,
    ])
    // 交互方式写错：组件不会触发任何动画，图标等于不动
    const interaction = forge(['--interaction', 'hover-replayy'])
    expect(interaction.status).toBe(1)
    expect(interaction.stderr).toContain('interaction')
    const title = forge(['--title', '   '])
    expect(title.status).toBe(1)
    expect(title.stderr).toContain('title')
    expect(existsSync(join(dir, 'spark.json'))).toBe(false)
  })

  it('refuses to install without an audit unless forced', () => {
    const dir = tempDir('forge-cli-noaudit-')
    const catalogPath = join(dir, 'catalog.json')
    writeFileSync(catalogPath, JSON.stringify({ categories: ['Other'], icons: [] }))
    const base = [
      resolve(fixtures, 'spark.svg'),
      '--name', 'spark',
      '--recipe', 'pop',
      '--install',
      '--no-audit',
      '--data-dir', join(dir, 'data'),
      '--catalog', catalogPath,
    ]
    const refused = runNode(forgeScript, base)
    expect(refused.status).toBe(1)
    expect(refused.stderr).toContain('审计')
    expect(existsSync(join(dir, 'data', 'spark.json'))).toBe(false)

    const forced = runNode(forgeScript, [...base, '--force'])
    expect(forced.status, forced.stderr).toBe(0)
    expect(existsSync(join(dir, 'data', 'spark.json'))).toBe(true)
  })

  it('rejects misspelled options instead of falling back to defaults', () => {
    const dir = tempDir('forge-cli-typo-')
    const result = runNode(forgeScript, [
      resolve(fixtures, 'spark.svg'),
      '--name', 'spark',
      '--recipe', 'pop',
      '--durations', '0.5',
      '--out', join(dir, 'spark.json'),
      '--report-dir', join(dir, 'report'),
    ])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('--durations')
    expect(existsSync(join(dir, 'spark.json'))).toBe(false)

    const audit = runNode(auditScript, ['--name', 'heart', '--out', join(dir, 'audit'), '--min-scores', '90'])
    expect(audit.status).toBe(1)
    expect(audit.stderr).toContain('--min-scores')
  })

  it('prints only the icon JSON on stdout when writing nowhere', () => {
    // 不带 --out / --install 时 stdout 是图标数据，要能直接管道给 jq 或重定向
    const dir = tempDir('forge-cli-stdout-')
    const result = runNode(forgeScript, [
      resolve(fixtures, 'trash-2.svg'),
      '--name', 'trash',
      '--recipe', 'bounce',
      '--report-dir', join(dir, 'report'),
    ])
    expect(result.status, result.stderr).toBe(0)
    expect(JSON.parse(result.stdout).name).toBe('trash')
    // 进度与提示走 stderr
    expect(result.stderr).toContain('audit')
    expect(result.stderr).toContain('3 → 1.33')
  })

  it('audits an installed icon by name', () => {
    const dir = tempDir('forge-cli-by-name-')
    const result = runNode(auditScript, ['--name', 'heart', '--out', join(dir, 'heart')])
    expect(result.status, result.stderr).toBe(0)
    const report = JSON.parse(readFileSync(join(dir, 'heart', 'report.json'), 'utf8'))
    expect(report.name).toBe('heart')
    expect(report.frames ?? report.samples).toBeDefined()
  })

  it('reads the icon interaction so loop seam frames are accepted', () => {
    const dir = tempDir('forge-cli-loop-')
    const loop = runNode(auditScript, ['--name', 'loading', '--out', join(dir, 'loading')])
    expect(loop.status, loop.stderr).toBe(0)
    const report = JSON.parse(readFileSync(join(dir, 'loading', 'report.json'), 'utf8'))
    expect(report.interaction).toBe('loop')
    expect(report.findings.map(finding => finding.code)).not.toContain('error.empty')

    // 同一段动画若按 hover 使用，首帧为空就是图标不显示
    const hover = runNode(auditScript, ['--name', 'loading', '--interaction', 'hover', '--out', join(dir, 'hover')])
    expect(hover.status).toBe(1)
    const hoverReport = JSON.parse(readFileSync(join(dir, 'hover', 'report.json'), 'utf8'))
    expect(hoverReport.interaction).toBe('hover')
    expect(hoverReport.findings.map(finding => finding.code)).toEqual(['error.empty', 'error.blankStart'])
  })

  it('accepts the leading -- forwarded by pnpm script invocations', () => {
    const dir = tempDir('forge-cli-dash-')
    const result = runNode(forgeScript, [
      '--',
      resolve(fixtures, 'spark.svg'),
      '--name', 'spark',
      '--recipe', 'pop',
      '--out', join(dir, 'spark.json'),
      '--report-dir', join(dir, 'report'),
    ])
    expect(result.status, result.stderr).toBe(0)
    expect(existsSync(join(dir, 'spark.json'))).toBe(true)
  })

  it('rejects invalid option bounds and unknown recipes', () => {
    const dir = tempDir('forge-cli-bounds-')
    const samples = runNode(forgeScript, [
      resolve(fixtures, 'spark.svg'),
      '--name', 'spark',
      '--recipe', 'pop',
      '--samples', '6',
      '--out', join(dir, 'spark.json'),
      '--report-dir', join(dir, 'report'),
    ])
    expect(samples.status).toBe(1)
    expect(samples.stderr).toContain('samples')

    const size = runNode(forgeScript, [
      resolve(fixtures, 'spark.svg'),
      '--name', 'spark',
      '--recipe', 'pop',
      '--size', '16',
      '--out', join(dir, 'spark.json'),
      '--report-dir', join(dir, 'report'),
    ])
    expect(size.status).toBe(1)
    expect(size.stderr).toContain('size')

    const recipe = runNode(auditScript, [
      '--name', 'heart',
      '--recipe', 'nope',
      '--out', join(dir, 'audit'),
    ])
    expect(recipe.status).toBe(1)
    expect(recipe.stderr).toContain('配方')
  })
})