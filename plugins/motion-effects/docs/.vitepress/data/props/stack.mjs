/** Stack 的 props 清单：Customize 面板、Props 表和用法代码都由它驱动。 */
import { p } from './define.mjs'

export default {
  component: 'Stack',
  deps: ['motion-v'],
  slot: 'card',
  labels: {
    layout: '排布',
    visible: '可见卡片数',
    spread: '散开程度',
    depth: '纵深',
    radius: '圆角',
    frame: '白边宽度',
    frameColor: '白边颜色',
    shadow: '投影',
    tilt: '拖拽倾斜',
    threshold: '翻卡阈值',
    speed: '动画速度',
    sendToBackOnClick: '点击翻卡',
    autoplay: '自动轮播',
    autoplayDelay: '轮播间隔',
    pauseOnHover: '悬停暂停'
  },
  props: [
    p('cards', 'StackCard[]', '9 张风景照', '卡片列表，从上到下；每项含 image / alt / title，或用 #card 插槽自定义内容', { example: true }),
    p('layout', '"fan" | "cascade" | "deck" | "pile"', 'fan', '后面卡片的排布：扇形 / 层叠 / 上叠 / 散落', 'select', {
      options: [
        { value: 'fan', label: '扇形' },
        { value: 'cascade', label: '层叠' },
        { value: 'deck', label: '上叠' },
        { value: 'pile', label: '散落' }
      ]
    }),
    p('visible', 'number', 4, '可见卡片数（含最上面一张）', 'slider', { min: 1, max: 9, step: 1 }),
    p('spread', 'number', 0.5, '后面卡片的散开程度 0–2', 'slider', { min: 0, max: 2, step: 0.05 }),
    p('depth', 'number', 0.5, '后面卡片变小变暗的程度 0–1', 'slider', { min: 0, max: 1, step: 0.05 }),
    p('radius', 'number', 16, '卡片圆角（px）', 'slider', { min: 0, max: 40, step: 1 }),
    p('frame', 'number', 0, '卡片白边宽度（px）', 'slider', { min: 0, max: 20, step: 1 }),
    p('frameColor', 'string', '#ffffff', '白边颜色', 'color'),
    p('shadow', 'boolean', true, '卡片投影', 'switch'),
    p('tilt', 'number', 30, '拖拽时最上面那张的 3D 倾斜角度', 'slider', { min: 0, max: 89, step: 1 }),
    p('threshold', 'number', 90, '拖多远算翻到最底下（px）', 'slider', { min: 10, max: 300, step: 5 }),
    p('speed', 'number', 1, '动画速度倍率', 'slider', { min: 0.4, max: 3, step: 0.1 }),
    p('sendToBackOnClick', 'boolean', false, '点击最上面那张也把它送到底下', 'switch'),
    p('autoplay', 'boolean', false, '自动轮播', 'switch'),
    p('autoplayDelay', 'number', 3000, '自动轮播间隔（ms）', 'number', { min: 300, max: 8000, step: 100, unit: 'ms' }),
    p('pauseOnHover', 'boolean', false, '指针悬停时暂停自动轮播', 'switch')
  ],
  events: [{ name: 'change', args: '[index: number]', desc: '顶层卡片变化' }],
  expose: [
    { name: 'sendToBack', desc: '把最上面那张送到最底下' }
  ]
}
