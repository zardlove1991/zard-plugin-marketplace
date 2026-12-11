import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: [
      { find: /^@motion-effects\/icons$/, replacement: fileURLToPath(new URL('../icons/src/index.ts', import.meta.url)) },
      { find: /^@motion-effects\/icons\/lottie$/, replacement: fileURLToPath(new URL('../icons/src/lottie/index.ts', import.meta.url)) }
    ]
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['tests/**/*.spec.ts'],
    setupFiles: ['./tests/setup.ts'],
    restoreMocks: true,
    // 真实帧动画测试（PeakChart / Shredder / SpotlightCard）在并行负载下接近 5s 默认上限
    testTimeout: 15000
  }
})
