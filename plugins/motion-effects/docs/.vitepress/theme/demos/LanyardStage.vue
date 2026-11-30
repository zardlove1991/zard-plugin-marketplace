<script setup lang="ts">
import { computed } from 'vue'
import { Lanyard } from '@motion-effects/vue'
import { pick, useValues } from '../composables/useValues'

/** 内置卡面 / 挂绳图案，用 data URL 保持预览台自包含 */
const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

const frontImage = svgUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1000" viewBox="0 0 720 1000">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1d2540"/><stop offset="0.55" stop-color="#2a1d4d"/><stop offset="1" stop-color="#101526"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#7cf7d2"/><stop offset="1" stop-color="#7c9cff"/>
    </linearGradient>
  </defs>
  <rect width="720" height="1000" fill="url(#bg)"/>
  <circle cx="600" cy="130" r="240" fill="#7c9cff" opacity="0.10"/>
  <circle cx="120" cy="880" r="280" fill="#7cf7d2" opacity="0.07"/>
  <rect x="60" y="64" width="140" height="8" rx="4" fill="url(#accent)"/>
  <text x="60" y="130" fill="#dfe7ff" font-family="Arial, sans-serif" font-size="34" letter-spacing="8">MEMBER</text>
  <text x="60" y="180" fill="#8f9dc7" font-family="Arial, sans-serif" font-size="22" letter-spacing="3">NORTHWIND STUDIO</text>
  <circle cx="360" cy="410" r="122" fill="#ffffff" opacity="0.06"/>
  <circle cx="360" cy="410" r="96" fill="url(#accent)" opacity="0.85"/>
  <text x="360" y="440" text-anchor="middle" fill="#101526" font-family="Arial, sans-serif" font-size="92" font-weight="bold">AC</text>
  <text x="60" y="640" fill="#ffffff" font-family="Arial, sans-serif" font-size="54" font-weight="bold">ALEX CHEN</text>
  <text x="60" y="692" fill="#9fb0d8" font-family="Arial, sans-serif" font-size="26">Product Designer</text>
  <rect x="60" y="770" width="600" height="2" fill="#ffffff" opacity="0.15"/>
  <text x="60" y="838" fill="#7cf7d2" font-family="monospace" font-size="30" letter-spacing="6">ID 0042 8891</text>
  <g fill="#dfe7ff" opacity="0.55">
    <rect x="60" y="900" width="6" height="52"/><rect x="74" y="900" width="12" height="52"/>
    <rect x="94" y="900" width="4" height="52"/><rect x="106" y="900" width="16" height="52"/>
    <rect x="130" y="900" width="6" height="52"/><rect x="144" y="900" width="10" height="52"/>
    <rect x="162" y="900" width="18" height="52"/><rect x="188" y="900" width="5" height="52"/>
    <rect x="201" y="900" width="13" height="52"/><rect x="222" y="900" width="7" height="52"/>
  </g>
</svg>`)

const backImage = svgUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1000" viewBox="0 0 720 1000">
  <defs>
    <linearGradient id="bg2" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#101526"/><stop offset="1" stop-color="#2a1d4d"/>
    </linearGradient>
  </defs>
  <rect width="720" height="1000" fill="url(#bg2)"/>
  <rect x="0" y="130" width="720" height="110" fill="#080b16"/>
  <text x="60" y="340" fill="#8f9dc7" font-family="Arial, sans-serif" font-size="24" letter-spacing="4">AUTHORIZED SIGNATURE</text>
  <path d="M60 440 C160 360 190 500 280 410 S400 480 480 400 S580 470 650 420" stroke="#7cf7d2" stroke-width="8" fill="none" stroke-linecap="round"/>
  <rect x="60" y="560" width="600" height="2" fill="#ffffff" opacity="0.15"/>
  <text x="60" y="640" fill="#dfe7ff" font-family="Arial, sans-serif" font-size="26">This card is property of Northwind Studio.</text>
  <text x="60" y="686" fill="#dfe7ff" font-family="Arial, sans-serif" font-size="26">If found, please return to the front desk.</text>
  <text x="60" y="820" fill="#7c9cff" font-family="monospace" font-size="28" letter-spacing="4">NWS / 0042 8891</text>
</svg>`)

const strapImage = svgUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="128" height="512" viewBox="0 0 128 512">
  <rect width="128" height="512" fill="#1b1b22"/>
  <g stroke="#3a3a46" stroke-width="10">
    <path d="M-20 20 L148 84 M-20 116 L148 180 M-20 212 L148 276 M-20 308 L148 372 M-20 404 L148 468"/>
  </g>
  <g fill="#7cf7d2" opacity="0.75" font-family="Arial, sans-serif" font-size="18" letter-spacing="4">
    <text x="10" y="64">NWS</text><text x="10" y="160">NWS</text><text x="10" y="256">NWS</text>
    <text x="10" y="352">NWS</text><text x="10" y="448">NWS</text>
  </g>
</svg>`)

const values = useValues()
const props = computed(() =>
  pick(values, [
    'imageFit', 'cardColor', 'orientation', 'finish', 'cornerRadius', 'size', 'anchor',
    'strapLength', 'strapColor', 'strapWidth', 'metal', 'gravity', 'damping',
    'elasticity', 'breeze', 'interactive', 'intro'
  ])
)
</script>

<template>
  <div class="lanyard-stage">
    <div class="lanyard-stage__area">
      <Lanyard
        :front-image="frontImage"
        :back-image="backImage"
        :strap-image="strapImage"
        v-bind="props"
      />
    </div>
    <p class="stage-status">拖住卡片可以拉伸、甩动，轻点一下翻到背面 · 参数改动实时生效</p>
  </div>
</template>

<style scoped>
.lanyard-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 12px;
}
.lanyard-stage__area {
  width: min(100%, 520px);
  height: 520px;
  border-radius: var(--me-r-lg, 18px);
  background: radial-gradient(120% 100% at 50% 0%, #262a3a, #10121a 72%);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 6%);
  overflow: hidden;
}
</style>
