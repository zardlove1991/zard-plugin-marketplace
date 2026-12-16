import { ref } from 'vue'

/**
 * 写剪贴板，并短暂记住「刚复制的是哪一段」，按钮据此切成「已复制」。
 *
 * @param timeout 已复制态保留的毫秒数
 */
export function useCopy(timeout = 1600) {
  const copied = ref('')
  let timer: ReturnType<typeof setTimeout> | undefined

  async function copy(text: string, key = text) {
    try {
      await navigator.clipboard.writeText(text)
      copied.value = key
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (copied.value === key) copied.value = ''
      }, timeout)
    } catch {
      /* 剪贴板不可用（非安全上下文或被拒绝）：保持原状 */
    }
  }

  return { copied, copy }
}
