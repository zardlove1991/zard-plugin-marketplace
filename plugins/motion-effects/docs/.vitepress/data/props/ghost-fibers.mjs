/** GhostFibers 的 props 清单：Customize 面板、Props 表和用法代码都由它驱动。 */
import { p } from './define.mjs'

export default {
  component: 'GhostFibers',
  deps: [],
  labels: {
    glowColor: '主色',
    lineColor: '亮线色',
    secondaryColor: '副色',
    gradient: '渐变方式',
    layers: '飘带数',
    waves: '起伏',
    twist: '翻转',
    threads: '纤维数',
    volume: '厚度',
    spread: '宽度',
    scale: '缩放',
    rotation: '旋转',
    perspective: '透视',
    density: '点密度',
    thickness: '点大小',
    fiberStyle: '纤维样式',
    tips: '端点亮起',
    foldGlow: '折痕亮度',
    speed: '波动速度',
    flow: '流动速度',
    rollSpeed: '滚动速度',
    depthOfField: '景深',
    focusDepth: '焦平面',
    particles: '尘埃',
    sparkle: '闪烁',
    glow: '辉光',
    brightness: '亮度',
    vignette: '暗角',
    grain: '颗粒',
    mouseInteraction: '鼠标跟随',
    hoverEffect: '悬停效果',
    mouseStrength: '悬停强度',
    pulseOnClick: '点击脉冲',
    intro: '入场动画',
    lightMode: '浅色模式',
    paused: '暂停'
  },
  props: [
    p('glowColor', 'string', '#8b5cf6', '纤维的主色', 'color'),
    p('lineColor', 'string', '#f2e6ff', '折痕与亮点的颜色；留空则用主色的浅色调', 'color', { example: true }),
    p('secondaryColor', 'string', '#6d28d9', '渐变混合的第二个颜色；留空则用主色的深色调', 'color', { example: true }),
    p('gradient', '"depth" | "along" | "across"', 'depth', '两种颜色的混合方式：按深度 / 沿长度 / 跨宽度', 'select', {
      options: [
        { value: 'depth', label: '按深度' },
        { value: 'along', label: '沿长度' },
        { value: 'across', label: '跨宽度' }
      ]
    }),
    p('layers', 'number', 3, '飘带数量 1–3', 'slider', { min: 1, max: 3, step: 1 }),
    p('waves', 'number', 1, '飘带的起伏幅度，0 为直线', 'slider', { min: 0, max: 3, step: 0.05 }),
    p('twist', 'number', 1.2, '飘带沿长度方向翻转的频率', 'slider', { min: 0, max: 4, step: 0.05 }),
    p('threads', 'number', 72, '每条飘带上的纤维数', 'slider', { min: 6, max: 180, step: 1 }),
    p('volume', 'number', 0.7, '飘带厚度，0 为单张薄片', 'slider', { min: 0, max: 2, step: 0.05 }),
    p('spread', 'number', 1, '飘带宽度', 'slider', { min: 0.2, max: 3, step: 0.05 }),
    p('scale', 'number', 1, '整体缩放', 'slider', { min: 0.3, max: 3, step: 0.05 }),
    p('rotation', 'number', 18, '整体旋转角度', 'slider', { min: 0, max: 90, step: 1 }),
    p('perspective', 'number', 0.65, '飘带没入远景的程度，0 为侧视', 'slider', { min: 0, max: 1, step: 0.05 }),
    p('density', 'number', 1, '每根纤维上的点密度', 'slider', { min: 0.2, max: 3, step: 0.05 }),
    p('thickness', 'number', 1, '点的大小', 'slider', { min: 0.2, max: 4, step: 0.05 }),
    p('fiberStyle', '"dots" | "dashes" | "lines"', 'dots', '纤维的画法：点 / 短划 / 连续线', 'select', {
      options: [
        { value: 'dots', label: '点' },
        { value: 'dashes', label: '短划' },
        { value: 'lines', label: '连续线' }
      ]
    }),
    p('tips', 'number', 0, '切断纤维并点亮末端（光纤效果）', 'slider', { min: 0, max: 1, step: 0.05 }),
    p('foldGlow', 'number', 1, '飘带侧视折痕处的亮度', 'slider', { min: 0, max: 3, step: 0.05 }),
    p('speed', 'number', 0.5, '波动与翻转的速度，0 为静止', 'slider', { min: 0, max: 2, step: 0.05 }),
    p('flow', 'number', 0.4, '点沿纤维流动的速度，负值反向', 'slider', { min: -1, max: 1, step: 0.05 }),
    p('rollSpeed', 'number', 0.15, '飘带绕自身轴滚动的速度', 'slider', { min: 0, max: 1, step: 0.05 }),
    p('depthOfField', 'number', 0.85, '景深强度，0 为全清晰', 'slider', { min: 0, max: 2, step: 0.05 }),
    p('focusDepth', 'number', 0, '焦平面位置，负值更近、正值更远', 'slider', { min: -1, max: 1, step: 0.05 }),
    p('particles', 'number', 0.5, '周围漂浮的尘埃量', 'slider', { min: 0, max: 2, step: 0.05 }),
    p('sparkle', 'number', 0.5, '单点闪烁的频率', 'slider', { min: 0, max: 2, step: 0.05 }),
    p('glow', 'number', 0.8, '高亮区的辉光强度', 'slider', { min: 0, max: 2, step: 0.05 }),
    p('brightness', 'number', 1, '整体亮度', 'slider', { min: 0, max: 2, step: 0.05 }),
    p('vignette', 'number', 0.3, '边缘渐隐 0–1', 'slider', { min: 0, max: 1, step: 0.05 }),
    p('grain', 'number', 0.06, '胶片颗粒强度', 'slider', { min: 0, max: 0.3, step: 0.01 }),
    p('mouseInteraction', 'boolean', true, '视角跟随鼠标', 'switch'),
    p('hoverEffect', '"focus" | "part" | "none"', 'focus', '悬停效果：跟随焦点 / 拨开纤维 / 无', 'select', {
      options: [
        { value: 'focus', label: '跟随焦点' },
        { value: 'part', label: '拨开纤维' },
        { value: 'none', label: '无' }
      ]
    }),
    p('mouseStrength', 'number', 1, '悬停效果强度', 'slider', { min: 0, max: 2, step: 0.05 }),
    p('pulseOnClick', 'boolean', true, '点击时沿纤维送出一道光脉冲', 'switch'),
    p('intro', 'boolean', true, '入场时从一端画出飘带', 'switch'),
    p('lightMode', 'boolean', false, '浅色背景下画成彩色墨迹', 'switch'),
    p('paused', 'boolean', false, '冻结动画', 'switch')
  ],
  events: [],
  expose: []
}
