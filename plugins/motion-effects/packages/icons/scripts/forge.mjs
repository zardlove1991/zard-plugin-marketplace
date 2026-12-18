#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import process from 'node:process'
import { parseArgs, numberOption } from './forge/args.mjs'
import { parseSvg } from './forge/parse-svg.mjs'
import { buildForgeAnimation } from './forge/build-lottie.mjs'
import { auditIcon } from './forge/audit/audit.mjs'
import { ensureNodeDocument } from './forge/audit/node-document.mjs'
import { writeReport } from './forge/audit/report.mjs'
import { installIcon, INTERACTIONS, NAME_RE } from './forge/install.mjs'
import { listRecipes } from './forge/recipes/index.mjs'

const ICONS_DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../icons-data')

function usage() {
  const recipes = listRecipes().map(recipe => `${recipe.id}(${recipe.title})`).join(', ')
  return `用法:
  node scripts/forge.mjs <input.svg> --name <kebab-name> --recipe <配方> [选项]

配方: ${recipes}

选项:
  --title <标题>            默认由 name 生成
  --category <分类>         默认 Other
  --interaction <交互>      默认 hover-replay
  --keywords a,b            默认 [name]
  --duration <秒>           覆盖配方默认时长
  --amplitude <数值>        覆盖配方默认幅度
  --stagger <帧>            多图层帧延迟，默认：入场配方 1、其余 0
  --size <24|32>            默认 32
  --inset <百分比>          四周预留安全区（给运动留空间），默认 0，范围 [0, 40)
  --themeable               渐变/图案填充改成纯黑，跟随 AnimatedIcon 主题色
  --color <颜色>            统一替换填充/描边颜色（#rrggbb / rgb() / black / white），不传保持原色
  --out <文件>              输出图标数据 JSON（单行）
  --install                 写入 icons-data 的 data/ 与 catalog.json
  --data-dir <目录>         配合 --install 覆盖 data 目录
  --catalog <文件>          配合 --install 覆盖 catalog 路径
  --force                   覆盖已存在图标
  --no-audit                跳过审计（仅调试；与 --install 同用时必须加 --force）
  --min-score <分数>        默认 80
  --samples <帧数>          默认 24
  --report-dir <目录>       审计报告目录，默认 check-out/<name>
  --keep-frames             额外输出每帧 SVG
`
}

/** 进度与提示都走 stderr，stdout 只输出图标数据 */
const log = message => console.error(message)

function titleize(name) {
  return name.split('-').filter(Boolean).map(part => part[0].toUpperCase() + part.slice(1)).join(' ')
}

const OPTIONS = [
  'name', 'recipe',
  'title', 'category', 'interaction', 'keywords',
  'duration', 'amplitude', 'stagger', 'size', 'inset', 'themeable', 'color',
  'out', 'install', 'data-dir', 'catalog', 'force',
  'no-audit', 'min-score', 'samples', 'report-dir', 'keep-frames', 'help',
]

async function main() {
  const { positionals, options } = parseArgs(process.argv.slice(2), {
    booleans: new Set(['install', 'force', 'no-audit', 'keep-frames', 'help', 'themeable']),
    known: new Set(OPTIONS),
  })
  if (options.help) {
    console.log(usage())
    return
  }
  // 跳过审计的图标不应进入 icons-data：--no-audit 只用于调试
  if (options.install && options['no-audit'] && !options.force)
    throw new Error('--install 不能与 --no-audit 同时使用：跳过审计的图标不应写入 icons-data（确需如此请加 --force）')
  const input = positionals[0]
  if (!input)
    throw new Error('缺少输入 SVG 文件路径')
  if (!options.name)
    throw new Error('缺少 --name')
  if (!NAME_RE.test(options.name))
    throw new Error(`--name 必须是 kebab-case：${options.name}`)
  if (!options.recipe)
    throw new Error('缺少 --recipe')

  const title = options.title ?? titleize(options.name)
  const category = options.category ?? 'Other'
  const interaction = options.interaction ?? 'hover-replay'
  // 写出的 JSON 就是图标数据：交互方式写错时组件不会触发任何动画，所以写出前就要校验
  if (typeof title !== 'string' || title.trim() === '')
    throw new Error('--title 不能为空')
  if (typeof category !== 'string' || category.trim() === '')
    throw new Error('--category 不能为空')
  if (!INTERACTIONS.has(interaction))
    throw new Error(`未知 interaction "${interaction}"，可用：${[...INTERACTIONS].join(', ')}`)
  const keywords = options.keywords
    ? String(options.keywords).split(',').map(word => word.trim()).filter(Boolean)
    : [options.name]
  const size = numberOption(options.size, '--size') ?? 32
  if (size !== 24 && size !== 32)
    throw new Error('--size 仅支持 24 或 32')
  const inset = numberOption(options.inset, '--inset') ?? 0
  if (!Number.isFinite(inset) || inset < 0 || inset >= 40)
    throw new Error('--inset 必须在 [0, 40) 之间（百分比），收到 ' + options.inset)
  const duration = numberOption(options.duration, '--duration')
  const amplitude = numberOption(options.amplitude, '--amplitude')
  const stagger = numberOption(options.stagger, '--stagger')
  const samples = numberOption(options.samples, '--samples') ?? 24
  if (!Number.isInteger(samples) || samples < 12)
    throw new Error('--samples 必须是 >= 12 的整数')
  const minScore = numberOption(options['min-score'], '--min-score') ?? 80

  const svgText = readFileSync(resolve(input), 'utf8')
  const source = parseSvg(svgText, {
    size,
    inset,
    paintServerFallback: options.themeable ? 'black' : 'first-stop',
    forceColor: options.color ?? null,
  })
  for (const warning of source.warnings ?? [])
    log(`[forge] 提示：${warning}`)
  const { animation, recipeMeta } = buildForgeAnimation(source, { recipe: options.recipe, duration, amplitude, stagger })
  const data = { name: options.name, title, category, interaction, keywords, animation }
  if (inset > 0)
    log(`[forge] inset ${inset}%：图形缩小并居中，四周给运动预留安全区`)
  if (recipeMeta.clamped)
    log(`[forge] ${options.recipe} 幅度 ${recipeMeta.requestedAmplitude} → ${Number(recipeMeta.amplitude.toFixed(2))}（按画布留白收敛，避免被裁切）`)

  if (!options['no-audit']) {
    // Node 环境没有全局 document，审计渲染前先准备一个
    ensureNodeDocument()
    const result = auditIcon(animation, { name: options.name, recipe: options.recipe, interaction, samples, minScore })
    const reportDir = options['report-dir'] ? resolve(options['report-dir']) : resolve('check-out', options.name)
    writeReport(result, reportDir, { keepFrames: Boolean(options['keep-frames']) })
    log(`[forge] audit: score ${result.score}/100, ${result.passed ? 'passed' : 'failed'}; report: ${reportDir}`)
    if (!result.passed) {
      for (const finding of result.findings)
        log(`  ${finding.severity} ${finding.code}: ${finding.message}`)
      const error = new Error('审计未通过，未写出/安装图标')
      error.exitCode = 1
      throw error
    }
  }

  if (options.out) {
    const outPath = resolve(options.out)
    mkdirSync(dirname(outPath), { recursive: true })
    writeFileSync(outPath, JSON.stringify(data))
    log(`[forge] wrote ${outPath}`)
  }

  if (options.install) {
    const dataDir = options['data-dir'] ? resolve(options['data-dir']) : resolve(ICONS_DATA_ROOT, 'data')
    const catalogPath = options.catalog ? resolve(options.catalog) : resolve(ICONS_DATA_ROOT, 'catalog.json')
    const installed = installIcon(data, { dataDir, catalogPath, force: Boolean(options.force) })
    log(`[forge] installed ${installed.dataPath}`)
    log('[forge] next:')
    log('  pnpm --filter @motion-effects/icons icons:gen')
    log('  pnpm --filter @motion-effects/icons icons:check')
    log('  pnpm --filter motion-effects-docs icons:index')
  }

  // stdout 只留给图标数据：不带 --out / --install 时可以直接管道或重定向
  if (!options.out && !options.install)
    console.log(JSON.stringify(data))
}

main().catch((error) => {
  console.error(`[forge] ${error.message}`)
  process.exitCode = error.exitCode ?? 1
})