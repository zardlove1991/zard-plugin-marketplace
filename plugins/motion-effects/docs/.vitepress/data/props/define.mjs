/**
 * props 清单的构造器：p(名字, 类型, 默认值, 说明, 控件?, 额外选项?)
 *
 * control: text | number | slider | switch | select | color，留空表示不进 Customize 面板
 * extra:   min / max / step / unit（slider、number），options（select；值不是字符串时用 { value, label }），
 *          usage: false（不写进用法代码），
 *          example: true（value 是面板示例值或 composable 内派生的值，props 一致性测试跳过默认值比对）
 */
export function p(name, type, value, desc, control, extra = {}) {
  // 有些清单只写到第 4 个参数，示例标记会落进 control 位；对象一律按 extra 处理
  if (control && typeof control === 'object' && !Array.isArray(control)) {
    extra = control
    control = null
  }
  return { name, type, value, desc, control: control ?? null, ...extra }
}
