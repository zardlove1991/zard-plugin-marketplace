'use client';

import UseAnimations from 'react-useanimations';

/**
 * 动画图标（React 侧）
 *
 * 数据与交互来自 useAnimations（MIT，Copyright (c) 2018-2026 useAnimations）
 *      https://useanimations.com · https://github.com/useAnimations/react-useanimations
 * 上游提供 300 个 Lottie 微动画图标，每个图标自带悬停 / 点击 / 循环交互，
 * 内置 8 kB gzip 的零依赖播放器，不需要 lottie-web。
 *
 * 用法（按图标单独 import，产物里只保留用到的那些）：
 *   import heart from 'react-useanimations/lib/heart';
 *   import UseAnimations from 'react-useanimations';
 *
 *   <AnimatedIcon animation={heart} size={32} />
 *
 * 与 Vue 实装（@motion-effects/vue 的 AnimatedIcon）的差异：
 *   - Vue 版用 name（kebab-case）从注册表按需动态加载；React 版沿用上游的
 *     「每个图标单独 import」写法，因为 React 侧的静态导入才利于 tree-shaking。
 *   - Vue 版多一个 active 受控属性与 toggle 事件，React 版由上游组件自己管。
 *   - 两者共用同一套图标数据与同一套交互语义（loop / click-toggle /
 *     click-replay / hover / hover-loop / hover-replay）。
 */
export default function AnimatedIcon({
  animation,
  interaction,
  active,
  size = 24,
  speed = 1,
  strokeColor,
  fillColor,
  loop,
  autoplay,
  ariaLabel,
  className = '',
  onClick,
  ...rest
}) {
  if (!animation) {
    throw new Error(
      'AnimatedIcon: 缺少 animation 属性。请 import heart from "react-useanimations/lib/heart" 后传入。'
    );
  }

  return (
    <UseAnimations
      animation={animation}
      interaction={interaction}
      active={active}
      size={size}
      speed={speed}
      strokeColor={strokeColor}
      fillColor={fillColor}
      loop={loop}
      autoplay={autoplay}
      aria-label={ariaLabel}
      className={className}
      onClick={onClick}
      {...rest}
    />
  );
}
