/** Lanyard 的 props 清单：Customize 面板、Props 表和用法代码都由它驱动。 */
import { p } from './define.mjs'

export default {
  component: 'Lanyard',
  deps: ['three'],
  slot: null,
  labels: {
    frontImage: '正面卡面',
    backImage: '背面卡面',
    imageFit: '图像适配',
    cardColor: '卡片底色',
    orientation: '卡片朝向',
    finish: '表面质感',
    cornerRadius: '圆角',
    size: '卡片大小',
    anchor: '挂点位置',
    strapLength: '挂绳长度',
    strapImage: '挂绳图案',
    strapColor: '挂绳颜色',
    strapWidth: '挂绳宽度',
    metal: '五金配色',
    gravity: '重力',
    damping: '阻尼',
    elasticity: '弹性',
    breeze: '微风',
    interactive: '可交互',
    intro: '入场动画'
  },
  props: [
    p('frontImage', 'string', undefined, '正面卡面图；任意尺寸，cover 填满裁切，contain 完整显示'),
    p('backImage', 'string', undefined, '背面卡面图；不传时回退到正面图'),
    p('imageFit', '"cover" | "contain"', 'cover', '图像如何铺在卡面上', 'select', {
      options: [
        { value: 'cover', label: '填满裁切' },
        { value: 'contain', label: '完整显示' }
      ]
    }),
    p('cardColor', 'string', '#ffffff', '卡片底色，无图时显示，contain 时围在图像四周', 'color'),
    p('orientation', '"portrait" | "landscape"', 'portrait', '卡片竖挂还是横挂', 'select', {
      options: [
        { value: 'portrait', label: '竖版' },
        { value: 'landscape', label: '横版' }
      ]
    }),
    p('finish', '"glossy" | "matte" | "holographic" | "metallic"', 'glossy', '卡面质感：亮面 / 磨砂 / 镭射 / 拉丝金属', 'select', {
      options: [
        { value: 'glossy', label: '亮面' },
        { value: 'matte', label: '磨砂' },
        { value: 'holographic', label: '镭射' },
        { value: 'metallic', label: '金属' }
      ]
    }),
    p('cornerRadius', 'number', 0.3, '圆角大小 0–1', 'slider', { min: 0, max: 1, step: 0.05 }),
    p('size', 'number', 0.6, '卡片高度占容器的比例 0.15–0.9', 'slider', { min: 0.15, max: 0.9, step: 0.05 }),
    p('anchor', '"left" | "center" | "right"', 'center', '挂绳挂在容器顶边的位置', 'select', {
      options: [
        { value: 'left', label: '左侧' },
        { value: 'center', label: '居中' },
        { value: 'right', label: '右侧' }
      ]
    }),
    p('strapLength', 'number', 0.5, '卡片下垂的距离 0–1', 'slider', { min: 0, max: 1, step: 0.05 }),
    p('strapImage', 'string', undefined, '沿挂绳重复铺的图案；宽图沿长度方向重复'),
    p('strapColor', 'string', '#111111', '无挂绳图案时的颜色', 'color'),
    p('strapWidth', 'number', 0.65, '挂绳宽度倍率 0.4–2', 'slider', { min: 0.4, max: 2, step: 0.05 }),
    p('metal', '"graphite" | "silver" | "gold"', 'silver', '夹子与挂环的五金配色', 'select', {
      options: [
        { value: 'graphite', label: '石墨' },
        { value: 'silver', label: '银色' },
        { value: 'gold', label: '金色' }
      ]
    }),
    p('gravity', 'number', 1, '下落重力 0–3，0 为关闭', 'slider', { min: 0, max: 3, step: 0.1 }),
    p('damping', 'number', 0.5, '摆动衰减速度 0–1，越大停得越快', 'slider', { min: 0, max: 1, step: 0.05 }),
    p('elasticity', 'number', 0.5, '挂绳把卡片拉回的力度 0–1', 'slider', { min: 0, max: 1, step: 0.05 }),
    p('breeze', 'number', 0.5, '无人操作时持续摆动的微风 0–1', 'slider', { min: 0, max: 1, step: 0.05 }),
    p('interactive', 'boolean', true, '允许拖拽、拉伸、抛掷与点击翻面', 'switch'),
    p('intro', 'boolean', true, '入场时从侧面甩入并摆动', 'switch')
  ],
  events: []
}
