/**
 * AnimatedIcon 的 props 清单：Customize 面板、Props 表和用法代码都由它驱动。
 * value 是组件的真实默认值；control 为空的 prop 只进 Props 表，不进 Customize。
 */
import { p } from './define.mjs'

const interactionOptions = [
  { value: '', label: '用图标自带' },
  { value: 'hover-replay', label: '悬停重播' },
  { value: 'hover', label: '悬停播放' },
  { value: 'hover-loop', label: '悬停循环' },
  { value: 'click-replay', label: '点击重播' },
  { value: 'click-toggle', label: '点击切换' },
  { value: 'loop', label: '循环常播' }
]

export default {
  component: 'AnimatedIcon',
  deps: ['@motion-effects/icons'],
  // 已拆成独立包：安装命令、用法片段、源码链接按这三项覆盖，其余组件回落到 @motion-effects/vue
  package: '@motion-effects/icons',
  sourcePath: 'packages/icons/src/components/AnimatedIcon.vue',
  styleImport: '@motion-effects/icons/style.css',
  slot: '',
  // 中文显示名：面板与属性表用它，prop.name 仍是真实属性名
  labels: {
    name: '图标名',
    interaction: '交互方式',
    active: '受控状态',
    size: '尺寸',
    speed: '播放速度',
    strokeColor: '描边色',
    fillColor: '填充色',
    loop: '强制循环',
    autoplay: '强制自动播放',
    ariaLabel: '无障碍标签'
  },
  props: [
    p('name', 'string', 'heart', '注册表里的图标名（kebab-case）', 'text', { example: true }),
    p('interaction', '"hover-replay" | "hover" | "hover-loop" | "click-replay" | "click-toggle" | "loop"', '', '交互方式；留空用图标自带的那种', 'select', { example: true, options: interactionOptions }),
    p('active', 'boolean', undefined, '受控状态（click-toggle 用）：勾上表示停在末态；不传表示交给组件自己管', 'switch'),
    p('size', 'number', 24, '图标尺寸（像素）', 'slider', { min: 16, max: 96, step: 4, unit: 'px' }),
    p('speed', 'number', 1, '播放速度倍率', 'slider', { min: 0.25, max: 2, step: 0.25, unit: '×' }),
    p('strokeColor', 'string', '', '描边色；留空继承文字颜色', 'color', { example: true }),
    p('fillColor', 'string', '', '填充色；留空继承描边色', 'color', { example: true }),
    p('loop', 'boolean', undefined, '强制循环：勾上一定循环；不传按图标自带的交互方式推断', 'switch'),
    p('autoplay', 'boolean', undefined, '强制自动播放：勾上一定自动播；不传按图标自带的交互方式推断', 'switch'),
    p('ariaLabel', 'string', '', '无障碍标签；留空视为纯装饰图标', 'text')
  ],
  events: [
    { name: 'toggle', args: '[boolean]', desc: 'click-toggle 切换状态时触发' },
    { name: 'complete', args: '[]', desc: '动画播完时触发一次' }
  ]
}
