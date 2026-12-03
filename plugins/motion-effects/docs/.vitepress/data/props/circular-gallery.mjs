/** CircularGallery 的 props 清单：Customize 面板、Props 表和用法代码都由它驱动。 */
import { p } from './define.mjs'

export default {
  component: 'CircularGallery',
  deps: [],
  slot: null,
  labels: {
    bend: '弧度',
    itemSize: '卡片大小',
    itemAspect: '宽高比',
    gap: '间距',
    borderRadius: '圆角',
    wave: '波纹',
    fadeEdges: '边缘渐隐',
    shadow: '投影',
    textColor: '文字颜色',
    showTitles: '显示标题',
    scrollSpeed: '滚动速度',
    scrollEase: '跟随速度',
    snap: '吸附对齐',
    autoScroll: '自动漂移',
    grayscale: '灰度',
    openOnClick: '点击展开',
    intro: '入场动画'
  },
  props: [
    p('items', 'CircularGalleryItem[]', '12 张样例图', '图片列表；image 必填，text 是标题，description 展开时显示，alt 是无障碍名称', { example: true }),
    p('bend', 'number', 3, '弧度：正值两端下沉，负值上翘，0 拉平', 'slider', { min: -6, max: 6, step: 0.5 }),
    p('itemSize', 'number', 1, '卡片高度占容器的比例 0.2–2', 'slider', { min: 0.2, max: 2, step: 0.05 }),
    p('itemAspect', 'number', 0.78, '卡片宽高比（宽 ÷ 高）', 'slider', { min: 0.2, max: 5, step: 0.05 }),
    p('gap', 'number', 0.26, '卡片间距（相对卡片宽度）', 'slider', { min: 0, max: 0.8, step: 0.02 }),
    p('borderRadius', 'number', 0.05, '圆角（相对卡片尺寸）0–0.5', 'slider', { min: 0, max: 0.5, step: 0.01 }),
    p('wave', 'number', 1, '移动时卡片的波纹强度，0 为平整', 'slider', { min: 0, max: 3, step: 0.1 }),
    p('fadeEdges', 'number', 0.12, '左右边缘渐隐宽度 0–0.5', 'slider', { min: 0, max: 0.5, step: 0.02 }),
    p('shadow', 'number', 0.25, '卡片下方柔和投影的强度 0–1', 'slider', { min: 0, max: 1, step: 0.05 }),
    p('textColor', 'string', '#ffffff', '标题、焦点环与加载占位色', 'color'),
    p('showTitles', 'boolean', true, '在每张卡片下方显示标题', 'switch'),
    p('scrollSpeed', 'number', 2, '拖拽 / 滚轮时的位移倍率', 'slider', { min: 0, max: 6, step: 0.1 }),
    p('scrollEase', 'number', 0.05, '跟随输入的速度 0.001–1', 'slider', { min: 0.001, max: 1, step: 0.001 }),
    p('snap', 'boolean', true, '停稳后吸附到最近的一张', 'switch'),
    p('autoScroll', 'number', 0, '自动漂移速度，1 ≈ 每 4 秒走一张', 'slider', { min: -2, max: 2, step: 0.1 }),
    p('grayscale', 'boolean', false, '图像转灰，悬停 / 聚焦时恢复彩色', 'switch'),
    p('openOnClick', 'boolean', true, '点击卡片展开大图；关闭时点击只居中', 'switch'),
    p('intro', 'boolean', true, '挂载时卡片滑入', 'switch')
  ],
  events: [
    { name: 'item-click', args: 'item, index', desc: '点击某张卡片' },
    { name: 'active-change', args: 'index', desc: '居中的卡片发生变化' }
  ]
}
