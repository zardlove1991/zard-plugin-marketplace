# 图标数据归属说明

`data/*.json` 共 300 个 Lottie 动画文件，来自 useAnimations。

- 项目：react-useanimations v3.1.1
- 地址：https://github.com/useAnimations/react-useanimations · https://useanimations.com
- 版权：Copyright (c) 2018-2026 useAnimations
- 许可：MIT（代码与动画数据都覆盖，署名非必需）

## 与上游的差异

- 上游以 camelCase 模块名导出 React 组件；这里按图标的 kebab-case `name` 一文件一个 JSON。
- 文件内容保留上游的 `name` / `title` / `category` / `interaction` / `keywords` / `animation` 字段，动画数据未改。
- 目录元信息汇总在 `catalog.json`。

## 上游许可原文

这些文件取自 npm 包 `react-useanimations@3.1.1`，适用该包里的 LICENSE，原文如下：

```
MIT License

Copyright (c) 2018-2026 useAnimations (https://useanimations.com)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 只从 npm 包取，不从官网下载

useAnimations 官网的「Licencing and Terms」页（<https://useanimations.com/licencing-and-terms>）对**从官网下载的文件**写的是另一套条款：CC BY、必须署名、不得再分发。本仓库没有从官网下载过文件，用的全部是 npm 包里的内容，按上面的 MIT 走。

以后补充 useAnimations 的图标，同样只从 npm 包取，或者自己制作；不要从官网下载后放进包里。
