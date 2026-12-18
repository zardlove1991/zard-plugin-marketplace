/**
 * ReadingMorphCard 的 props 清单：Customize 面板、Props 表和用法代码都由它驱动。
 * stats / scenes 是数组，只在 Props 表展示，不进面板。
 */
import { p } from './define.mjs'

export default {
  component: 'ReadingMorphCard',
  deps: [],
  labels: {
    title: '书名',
    author: '作者',
    synopsis: '简介',
    stats: '统计项',
    scenes: '场景图',
    resumeLabel: '按钮文案',
    open: '受控开合',
    width: '宽度',
    height: '高度',
    fontHref: '字体样式表'
  },
  props: [
    p('title', 'string', 'Cinderwake', '书名', 'text', { example: true }),
    p('author', 'string', 'by Tamsin Ardell', '作者（含 by 前缀）', 'text', { example: true }),
    p('synopsis', 'string', 'Sent to carry the last lantern across the ash coast…', '亮面显示的简介', 'text', { example: true, usage: false }),
    p('resumeLabel', 'string', 'Resume Reading', '继续阅读按钮文案', 'text', { example: true }),
    p('open', 'boolean', undefined, '受控开合（v-model:open）；不传则按悬停 / 聚焦 / 点击切换', 'switch'),
    p('width', 'string', '460px', '卡片宽度，不会超过容器', 'text', { example: true }),
    p('height', 'string', '544px', '卡片高度，必须是确定长度', 'text', { example: true }),
    p('fontHref', 'string | null', 'https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500&display=swap', '字体样式表地址；传 null 自带字体', 'text', { usage: false }),
    p('stats', 'ReadingStat[]', '4 项', '统计项，restOnly 只在暗面显示', null, { usage: false, example: true }),
    p('scenes', 'ReadingScene[]', '5 张 Unsplash', '场景图，首张为封面', null, { usage: false, example: true })
  ],
  events: [
    { name: 'update:open', args: '[boolean]', desc: 'morph 开合状态变化（配合 v-model:open）' },
    { name: 'resume', args: '[]', desc: '点击「继续阅读」按钮' }
  ],
  expose: [
    { name: 'go', desc: 'go(d)：轮播前进 / 后退 d 张' },
    { name: 'goTo', desc: 'goTo(j)：跳到第 j 张场景' }
  ]
}
