# @motion-effects/icons-data

300 个 useAnimations Lottie 微动画图标的原始数据，**构建期数据源**。

- `data/<name>.json`：单个图标的元信息 + Lottie `animation`
- `catalog.json`：分类、标题、交互方式、关键词

## 谁在用

- `@motion-effects/icons`：构建期读取，把 JSON 打进按需 chunks，供 Vue / Web 端运行时使用。
- 小程序生成器：构建期读取，导出 SVG 帧序列上传 OSS；运行时只按需下载帧，不打包原始数据。

## 不要这样用

不要在应用源码里 `import '@motion-effects/icons-data'`。小程序等有主包体积限制的端必须只把它放进 `devDependencies`，由脚本读取后产出静态资源。

## 许可

图标数据来自 useAnimations（MIT）。见 [ATTRIBUTION.md](./ATTRIBUTION.md)。
