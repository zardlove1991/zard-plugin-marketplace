<script setup lang="ts">
import { computed, ref } from 'vue'
import MeIcon from '../MeIcon.vue'
import { useHref } from '../../composables/useHref'
import { useCopy } from '../../composables/useCopy'
import { ICON_INSTALL_COMMANDS, ICONS_PACKAGE } from '../../../data/icons.mjs'

/** `stack`：两步上下排（放进窄栏时用）；默认左右并排 */
defineProps<{ stack?: boolean }>()

type PackageManager = keyof typeof ICON_INSTALL_COMMANDS
const PACKAGE_MANAGERS: PackageManager[] = ['npm', 'pnpm', 'yarn']
const NPM_URL = `https://www.npmjs.com/package/${ICONS_PACKAGE}`

const pm = ref<PackageManager>('npm')
/** 每行拆成「命令头 + 其余」，命令头高亮 */
const command = computed(() => {
  const full = ICON_INSTALL_COMMANDS[pm.value]
  const at = full.indexOf(' ')
  return [full.slice(0, at), full.slice(at)] as const
})

type Tok = [cls: string, text: string]
const kw = (v: string): Tok => ['kw', v]
const tag = (v: string): Tok => ['tag', v]
const attr = (v: string): Tok => ['attr', v]
const str = (v: string): Tok => ['str', v]
const val = (v: string): Tok => ['val', v]
const plain = (v: string): Tok => ['', v]

// 不能在 <script setup> 里直接写闭合标签的字面量，它会把 SFC 的 script 块提前结束
const SCRIPT_CLOSE = `</${'script'}>`
const TEMPLATE_CLOSE = `</${'template'}>`

const usageLines: Tok[][] = [
  [kw('<script'), plain(' setup'), kw('>')],
  [kw('import'), plain(' { AnimatedIcon } '), kw('from'), str(` '${ICONS_PACKAGE}'`)],
  [kw('import'), str(` '${ICONS_PACKAGE}/style.css'`)],
  [kw(SCRIPT_CLOSE)],
  [],
  [kw('<template>')],
  [plain('  '), tag('<AnimatedIcon'), attr(' name'), plain('='), str('"heart"'), tag('/>')],
  // 属性多的写法竖着排：左右并排时这一栏不宽，一行放不下会折在属性中间
  [plain('  '), tag('<AnimatedIcon')],
  [plain('    '), attr('name'), plain('='), str('"bookmark"')],
  [plain('    '), attr('interaction'), plain('='), str('"click-toggle"')],
  [plain('  '), tag('/>')],
  [plain('  '), tag('<AnimatedIcon'), attr(' name'), plain('='), str('"loading"'), attr(' :size'), plain('='), val('16'), tag('/>')],
  [kw(TEMPLATE_CLOSE)]
]
const usageText = usageLines.map(line => line.map(([, text]) => text).join('')).join('\n')

const { copied, copy } = useCopy()
const { href } = useHref()
</script>

<template>
  <div class="icon-install" :class="{ 'icon-install--stack': stack }">
    <div class="icon-install__grid">
      <section class="studio studio--code icon-install__cmd" aria-label="安装">
        <div class="studio__bar">
          <span class="studio__title">01 安装</span>
          <div class="icon-pm" role="group" aria-label="包管理器">
            <button
              v-for="name in PACKAGE_MANAGERS"
              :key="name"
              type="button"
              :aria-pressed="pm === name"
              @click="pm = name"
            >
              {{ name }}
            </button>
          </div>
          <button
            class="studio__copy"
            type="button"
            :aria-label="copied === 'install' ? '已复制' : '复制安装命令'"
            @click="copy(command.join(''), 'install')"
          >
            <MeIcon :name="copied === 'install' ? 'check' : 'copy'" :size="14" />
          </button>
        </div>
        <p class="icon-install__hint">只依赖 Vue ≥ 3.5，不用装特效库，也不需要任何动画运行时。</p>
        <div class="studio__code">
          <span class="studio__line"><span class="tok-kw">{{ command[0] }}</span><span>{{ command[1] }}</span></span>
        </div>
      </section>

      <section class="studio studio--code icon-install__usage" aria-label="使用">
        <div class="studio__bar">
          <span class="studio__title">02 使用</span>
          <button
            class="studio__copy"
            type="button"
            :aria-label="copied === 'usage' ? '已复制' : '复制代码'"
            @click="copy(usageText, 'usage')"
          >
            <MeIcon :name="copied === 'usage' ? 'check' : 'copy'" :size="14" />
          </button>
        </div>
        <p class="icon-install__hint">样式引一次就行；交互方式不传，就用图标自带的那种。</p>
        <div class="studio__code">
          <span v-for="(line, i) in usageLines" :key="i" class="studio__line"><span
            v-for="(tok, j) in line"
            :key="j"
            :class="tok[0] ? `tok-${tok[0]}` : undefined"
          >{{ tok[1] }}</span></span>
        </div>
      </section>
    </div>

    <p class="icon-install__links">
      <a :href="href('/guide/vue-components')">完整 Props 与交互方式</a>
      <a :href="NPM_URL" target="_blank" rel="noopener">
        npm 包
        <MeIcon name="external" :size="12" />
      </a>
    </p>
  </div>
</template>
