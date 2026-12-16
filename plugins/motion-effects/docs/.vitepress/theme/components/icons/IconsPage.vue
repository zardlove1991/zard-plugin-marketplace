<script setup lang="ts">
import IconBrowser from './IconBrowser.vue'
import IconInstall from './IconInstall.vue'
import { ICONS } from './catalog'
import { ICONS_PACKAGE } from '../../../data/icons.mjs'
</script>

<template>
  <div class="icons">
    <header class="browse__head">
      <div>
        <p class="me-label">Icons · {{ ICONS_PACKAGE }}</p>
        <h1 class="browse__title">
          图标库
          <span class="browse__count">{{ ICONS.length }}</span>
        </h1>
      </div>
      <p class="browse__desc">
        {{ ICONS.length }} 个 Lottie 微动画图标和一个 <code>AnimatedIcon</code> 组件，单独一个 npm 包：只依赖 Vue ≥
        3.5，不用装特效库。图标进视口才加载，悬停、点一下下面的图标试试；记不住名字就点「画图搜索」，画几笔按形状找。
      </p>
    </header>

    <IconInstall />
    <IconBrowser />
  </div>
</template>
