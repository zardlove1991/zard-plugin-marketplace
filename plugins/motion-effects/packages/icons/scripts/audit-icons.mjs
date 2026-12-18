#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import process from 'node:process'
import { parseArgs, numberOption } from './forge/args.mjs'
import { auditIcon } from './forge/audit/audit.mjs'
import { ensureNodeDocument } from './forge/audit/node-document.mjs'
import { writeReport } from './forge/audit/report.mjs'
import { getRecipe } from './forge/recipes/index.mjs'

const ICONS_DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../icons-data')

function usage() {
  return `用法:
  node scripts/audit-icons.mjs --file <图标数据.json> [选项]
  node scripts/audit-icons.mjs --name <已安装图标名> [选项]

选项:
  --out <目录>        报告目录，默认 check-out/<name>
  --recipe <配方>     显式指定配方以启用配方相关规则
  --interaction <交互> 覆盖图标自带的交互方式（loop 图标首末帧允许为空）
  --samples <帧数>    默认 24
  --min-score <分数>  默认 80
  --keep-frames       额外输出每帧 SVG
`
}

async function main() {
  const { options } = parseArgs(process.argv.slice(2), {
    booleans: new Set(['keep-frames', 'help']),
    known: new Set(['file', 'name', 'out', 'recipe', 'interaction', 'samples', 'min-score', 'keep-frames', 'help']),
  })
  if (options.help) {
    console.log(usage())
    return
  }
  if (!options.file && !options.name)
    throw new Error('需要 --file 或 --name')
  if (options.file && options.name)
    throw new Error('--file 与 --name 只能二选一')

  let data
  let name
  let animation
  let iconInteraction = null
  if (options.name) {
    const dataPath = resolve(ICONS_DATA_ROOT, 'data', `${options.name}.json`)
    data = JSON.parse(readFileSync(dataPath, 'utf8'))
    name = data.name ?? options.name
    animation = data.animation
    iconInteraction = data.interaction ?? null
  }
  else {
    data = JSON.parse(readFileSync(resolve(options.file), 'utf8'))
    name = data.name ?? basename(options.file, '.json')
    animation = data.animation ?? data
    iconInteraction = data.interaction ?? null
  }
  if (!animation)
    throw new Error('文件中没有 animation 数据')

  const samples = numberOption(options.samples, '--samples') ?? 24
  if (!Number.isInteger(samples) || samples < 12)
    throw new Error('--samples 必须是 >= 12 的整数')
  const minScore = numberOption(options['min-score'], '--min-score') ?? 80
  const recipe = options.recipe ?? null
  if (recipe)
    getRecipe(recipe)
  const interaction = options.interaction ?? iconInteraction
  // Node 环境没有全局 document，审计渲染前先准备一个
  ensureNodeDocument()
  const result = auditIcon(animation, { name, recipe, interaction, samples, minScore })
  const reportDir = options.out ? resolve(options.out) : resolve('check-out', name)
  writeReport(result, reportDir, { keepFrames: Boolean(options['keep-frames']) })
  console.log(`[audit] ${name}: score ${result.score}/100, ${result.passed ? 'passed' : 'failed'}; report: ${reportDir}`)
  for (const finding of result.findings)
    console.log(`  ${finding.severity} ${finding.code}: ${finding.message}${finding.frame === undefined ? '' : ` (frame ${finding.frame})`}`)
  process.exitCode = result.passed ? 0 : 1
}

main().catch((error) => {
  console.error(`[audit] ${error.message}`)
  process.exitCode = 1
})