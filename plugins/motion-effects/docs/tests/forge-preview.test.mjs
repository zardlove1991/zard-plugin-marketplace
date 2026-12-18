import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { auditIcon } from '../../packages/icons/scripts/forge/audit/audit.mjs'
import { ensureNodeDocument } from '../../packages/icons/scripts/forge/audit/node-document.mjs'
import { buildForgePreview, serializeForgePreview } from '../scripts/build-forge-preview.mjs'

// node:test 跑在普通 Node 环境里，审计渲染需要 document
ensureNodeDocument()

const docsRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)))

const preview = buildForgePreview()

/* ---------- 覆盖范围 ---------- */

test('预览覆盖 5 个配方与多类代表 SVG', () => {
  assert.deepEqual(
    preview.recipes.map(recipe => recipe.id),
    ['draw', 'pop', 'bounce', 'pulse', 'swing']
  )
  assert.ok(preview.examples.length >= 5)
  const kinds = preview.examples.map(example => example.kind).join('\n')
  assert.match(kinds, /填充/)
  assert.match(kinds, /描边/)
  assert.match(kinds, /多路径|多部件/)
})

test('每个配方都带默认参数、适用类型与说明', () => {
  for (const recipe of preview.recipes) {
    assert.ok(recipe.title.length > 0)
    assert.ok(recipe.defaultDuration > 0)
    assert.notEqual(recipe.defaultAmplitude, undefined)
    assert.equal(recipe.requiresStroke, recipe.id === 'draw')
    assert.ok(recipe.summary.length > 0)
    assert.ok(recipe.notes.length > 0)
  }
  const limitations = preview.limitations.join('\n')
  assert.match(limitations, /一个图标.*一个配方/)
  assert.match(limitations, /所有图层/)
  assert.match(limitations, /draw.*纯描边/)
  assert.match(limitations, /多子路径.*同时/)
})

/* ---------- 矩阵数据 ---------- */

test('预览矩阵里每个可用组合都能通过播放器渲染与审计', () => {
  for (const example of preview.examples) {
    for (const recipe of preview.recipes) {
      const cell = preview.cells[example.id][recipe.id]
      assert.ok(cell, `${example.id} × ${recipe.id} 缺数据`)
      if (cell.notApplicable) {
        assert.ok(cell.notApplicable.length > 0)
        continue
      }
      assert.ok(cell.animation && Array.isArray(cell.animation.layers), `${example.id} × ${recipe.id} 没有动画数据`)
      assert.ok(cell.animation.op > 1)
      const result = auditIcon(cell.animation, {
        name: `${example.id}-${recipe.id}`,
        recipe: recipe.id,
        interaction: 'hover-replay'
      })
      const findings = result.findings.map(finding => finding.code).join(', ')
      assert.equal(result.passed, true, `${example.id} × ${recipe.id} 未通过审计: ${findings}`)
      assert.equal(result.findings.some(finding => finding.code.startsWith('error.')), false, `${example.id} × ${recipe.id}: ${findings}`)
    }
  }
})

test('draw 对填充示例标为不适用，对描边示例可用', () => {
  for (const example of preview.examples) {
    const cell = preview.cells[example.id].draw
    if (example.kind.includes('填充')) {
      assert.ok(cell.notApplicable, `${example.id} 是填充示例，draw 应标为不适用`)
      assert.equal(cell.animation, undefined)
    } else {
      assert.equal(cell.notApplicable, undefined, `${example.id} 是描边示例，draw 应可用`)
      assert.ok(cell.animation)
    }
  }
})

test('幅度被画布留白收敛时数据里记下请求值与实际值', () => {
  // trash-2 上方只留 1.33：bounce 默认 3 会被收敛
  const cell = preview.cells['trash-2'].bounce
  assert.equal(cell.clamped, true)
  assert.equal(cell.requestedAmplitude, 3)
  assert.ok(cell.amplitude < 3 && cell.amplitude > 0)
  // spark 上下留白足够，pop 的 12% 原样保留
  assert.equal(preview.cells.spark.pop.clamped, false)
  assert.equal(preview.cells.spark.pop.amplitude, 12)
})

/* ---------- 静态产物与页面入口 ---------- */

test('生成的数据文件与脚本输出一致', () => {
  const file = path.join(docsRoot, '.vitepress/data/forge-preview.json')
  assert.ok(fs.existsSync(file), '缺少 .vitepress/data/forge-preview.json，请运行 node scripts/build-forge-preview.mjs')
  assert.equal(fs.readFileSync(file, 'utf8'), serializeForgePreview(preview))
})

test('示例矩阵不显示幅度收敛提示', () => {
  const page = fs.readFileSync(
    path.join(docsRoot, '.vitepress/theme/components/icons/ForgePreviewPage.vue'),
    'utf8'
  )
  assert.doesNotMatch(page, /clampLabel|forge-matrix__meta/)
})

test('在线生成的默认图标是 logo', () => {
  assert.equal(preview.examples[0].id, 'logo')
  const page = fs.readFileSync(
    path.join(docsRoot, '.vitepress/theme/components/icons/ForgePreviewPage.vue'),
    'utf8'
  )
  assert.match(page, /example\.id === 'logo'/)
  const panel = fs.readFileSync(
    path.join(docsRoot, '.vitepress/theme/components/icons/ForgeUploadPanel.vue'),
    'utf8'
  )
  assert.match(panel, /const iconName = ref\('logo'\)/)
})

test('预览页已注册且图标库页有入口', () => {
  const page = path.join(docsRoot, 'icons/forge.md')
  assert.ok(fs.existsSync(page), '缺少 icons/forge.md')
  assert.match(fs.readFileSync(page, 'utf8'), /<ForgePreviewPage\s*\/>/)

  const component = path.join(docsRoot, '.vitepress/theme/components/icons/ForgePreviewPage.vue')
  assert.ok(fs.existsSync(component), '缺少 ForgePreviewPage.vue')
  const source = fs.readFileSync(component, 'utf8')
  assert.match(source, /@motion-effects\/icons\/lottie/, '预览页应复用现有播放器')

  const themeIndex = fs.readFileSync(path.join(docsRoot, '.vitepress/theme/index.ts'), 'utf8')
  assert.match(themeIndex, /ForgePreviewPage/)

  const iconsPage = fs.readFileSync(path.join(docsRoot, '.vitepress/theme/components/icons/IconsPage.vue'), 'utf8')
  assert.match(iconsPage, /\/icons\/forge/)
})