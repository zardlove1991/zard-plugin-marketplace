/**
 * Stone House 滚动胶片 Hero 的纯逻辑层：时间曲线、文字节拍、泳池边缘、
 * 玻璃竖梃、声场曲线与素材地址，均从 React 原件逐值移植，便于独立单测。
 */

export const FILM_WEBM =
  'https://cdn.21st.dev/assets/mirror/4c/4c594a34f2035ac399de31da4c17607a0f8a8600cad555451525ded5bb3f8a5c.webm'
export const FILM_MP4 =
  'https://cdn.21st.dev/assets/mirror/01/017004afe0dc52afeb6159a3010f446361e896494c8637257e4e0d91092914ac.mp4'
export const POSTER =
  'https://cdn.21st.dev/assets/mirror/5e/5e3468966ae011262943ae095525fd2c599d358d364644081cba993be3f6aaf1.webp'
export const FIRST_IMAGE =
  'https://cdn.21st.dev/assets/mirror/95/95c4186c76ab5d51e83e0c8ba312f095ef5d0e01e452a775752bd717fe8a4108.webp'

export const ANCHOR_DETAILS = 'stone-house-details'
export const ANCHOR_HOUSE = 'stone-house-residence'
export const PLACE = 'Morne Clair · Leeward Coast'
export const PLACE_SHORT = 'Morne Clair · West Indies'

/** 镜头停住的那一刻（秒，按镜头自身的时间） */
export const HALT = 19.85
/** 玻璃门开始推开的时刻 */
export const DOOR_TIME = 11.92
/** 文件每秒帧数；seek 一律取整帧 */
export const FRAME_RATE = 24
/** 竖排词组生效的窗口 */
export const COLUMN = '(max-width: 767px), (max-aspect-ratio: 4/3)'
/** 最后一行从泳池边缘后升起的滚动区间 */
export const STAIRS = [0.862, 0.935] as const
/** 文字行之间的错位间隔（滚动进度） */
export const STAGGER = 0.006

/** 滚动进度 → 镜头秒数：平坦处留给阅读，陡峭处留给移动 */
export const TRAVEL: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.04, 0.35],
  [0.16, 2.5],
  [0.25, 5.7],
  [0.3, 6.25],
  [0.35, 6.9],
  [0.48, 10.9],
  [0.555, 11.2],
  [0.625, 11.45],
  [0.66, 11.85],
  [0.71, 14.2],
  [0.77, 16.1],
  [0.82, 16.9],
  [0.86, 17.6],
  [0.93, 18.75],
  [0.96, HALT],
  [1, HALT]
]

/** 泳池远边在画面中的高度比例，随镜头下沉 */
export const EDGE: readonly (readonly [number, number])[] = [
  [16.4, 0.611],
  [16.8, 0.625],
  [17.2, 0.645],
  [17.6, 0.672],
  [17.9, 0.705],
  [18.1, 0.735],
  [18.3, 0.776],
  [18.45, 0.815],
  [18.6, 0.862],
  [18.7, 0.912],
  [18.8, 0.978],
  [18.9, 1.08]
]

/** 玻璃幕墙三条竖梃的右边缘位置（画面宽度占比） */
export const POST: readonly (readonly [number, number, number, number])[] = [
  [10.9, 0.2, 0.491, 0.745],
  [11.0, 0.211, 0.497, 0.756],
  [11.1, 0.224, 0.504, 0.768],
  [11.2, 0.229, 0.507, 0.774],
  [11.3, 0.234, 0.51, 0.779],
  [11.45, 0.236, 0.511, 0.78]
]

/** 两段加密镜头：[起始帧, 结束帧, 倍率] */
export const DENSITY: readonly (readonly [number, number, number])[] = [
  [138, 162, 3],
  [256, 275, 4]
]

/** 画面整体压暗曲线：宽屏 / 窄屏 / 竖排词列 */
export const EXPOSURE = [
  [0.34, 0],
  [0.4, 0.1],
  [0.64, 0.1],
  [0.69, 0],
  [0.74, 0],
  [0.795, 0.22],
  [0.855, 0.22],
  [0.93, 0.1],
  [1, 0.12]
] as const
export const EXPOSURE_NARROW = [
  [0, 0],
  [0.035, 0.22],
  [0.14, 0.22],
  [0.19, 0],
  [0.22, 0],
  [0.26, 0.3],
  [0.335, 0.3],
  [0.37, 0.14],
  [0.47, 0.14],
  [0.51, 0.34],
  [0.655, 0.34],
  [0.7, 0],
  [0.74, 0],
  [0.79, 0.34],
  [0.86, 0.34],
  [0.93, 0.22],
  [1, 0.24]
] as const
export const EXPOSURE_COLUMN = [
  [0.47, 0],
  [0.505, 0.3],
  [0.64, 0.3],
  [0.69, 0]
] as const

export type WindowPane = { enter: readonly [number, number]; exit?: readonly [number, number] }

/** 每段文字在滚动进度上的进出区间 */
export const BEATS = {
  invitation: [{ enter: [-1, -0.5], exit: [0.13, 0.175] }],
  brand: [{ enter: [0.004, 0.03], exit: [0.155, 0.2] }, { enter: [0.935, 0.955] }],
  privateNote: [{ enter: [0.028, 0.052], exit: [0.155, 0.2] }, { enter: [0.94, 0.96] }],
  place: [{ enter: [0.012, 0.04], exit: [0.155, 0.2] }],
  one: [{ enter: [0.03, 0.06], exit: [0.125, 0.17] }],
  stoneNumber: [{ enter: [0.255, 0.275], exit: [0.32, 0.35] }],
  stoneSentence: [{ enter: [0.26, 0.28], exit: [0.32, 0.35] }],
  stoneNote: [{ enter: [0.272, 0.292], exit: [0.318, 0.348] }],
  shadow: [{ enter: [0.385, 0.405], exit: [0.445, 0.475] }],
  wordHead: [{ enter: [0.49, 0.51], exit: [0.628, 0.66] }],
  wordStone: [{ enter: [0.49, 0.51], exit: [0.628, 0.66] }],
  wordShadow: [{ enter: [0.525, 0.545], exit: [0.628, 0.66] }],
  wordAir: [{ enter: [0.56, 0.58], exit: [0.628, 0.66] }],
  light: [{ enter: [0.785, 0.805], exit: [0.835, 0.865] }],
  endPlace: [{ enter: [0.93, 0.95] }],
  endText: [{ enter: [0.94, 0.96] }],
  cta: [{ enter: [0.945, 0.965] }]
} satisfies Record<string, readonly WindowPane[]>

export type BeatName = keyof typeof BEATS

/** 玻璃前三个词依次退让、再一同抬起的透明度衰减 */
export const DAMPING: Partial<Record<BeatName, readonly (readonly [number, number])[]>> = {
  wordStone: [[0.525, 1], [0.545, 0.3], [0.592, 0.3], [0.607, 1]],
  wordShadow: [[0.56, 1], [0.58, 0.3], [0.592, 0.3], [0.607, 1]]
}

/** 需要参与焦点顺序的交互块 */
export const INTERACTIVE: ReadonlySet<BeatName> = new Set(['cta', 'invitation'])

export const DATA = [
  { title: 'Place', value: 'Morne Clair, on the leeward coast', Icon: 'MapPin' },
  { title: 'Material', value: 'Local stone, dark timber, glass', Icon: 'BrickWall' },
  { title: 'Climate', value: 'Shade from the roof, air through the glass', Icon: 'Wind' },
  { title: 'Orientation', value: 'West, towards the peaks at sunset', Icon: 'Sunset' }
] as const

export const ROOMS = [
  {
    name: 'Steps',
    text: 'Stone steps up from the garden, cut from the ridge the house stands on.',
    image:
      'https://cdn.21st.dev/assets/mirror/d0/d05fd26427cda1b18c53104b7cc0fb7ca1ef0f5bf0cd9d72ec764935bda71ec3.webp',
    alt: 'Wide stone steps leading up to a terrace and a glass pavilion under a flat timber roof'
  },
  {
    name: 'Main room',
    text: 'Under the timber roof, behind glass that slides away on three sides.',
    image:
      'https://cdn.21st.dev/assets/mirror/4b/4b2b5e40828b5e0ac6f0fb1a22ea64c0f6bea75842fe9e236c134cb365171df7.webp',
    alt: 'A low living room with a long sofa, a timber ceiling and glass walls onto the forest'
  },
  {
    name: 'Terrace',
    text: 'Stone paving to the edge of the water, two loungers and the peaks.',
    image:
      'https://cdn.21st.dev/assets/mirror/71/719598a3fcf6cb3f7eebe9dfa2fdeb86536775d56411fb997e8406e2034b9734.webp',
    alt: 'Two loungers on a stone terrace in front of an infinity edge and two green peaks'
  },
  {
    name: 'Pool',
    text: 'An edge of still water, level with the sea beyond it.',
    image:
      'https://cdn.21st.dev/assets/mirror/cf/cfd49212284fdb853f85d5fcc480b65c05a5f89b60f4632d62b4675551a74029.webp',
    alt: 'An infinity pool meeting the sea, with two steep green peaks across the bay'
  }
] as const

export const SOUND = {
  birds: 'https://cdn.21st.dev/assets/mirror/7a/7af382ed61b923aa25a9e8440ebb1612f78fc381113433a1584695442f67ee93.mp3',
  wald: 'https://cdn.21st.dev/assets/mirror/90/90742736a1d3cd3ae77a81769743c5b862bad466d4ec0d5b93382c9bffbccc8c.mp3',
  surf: 'https://cdn.21st.dev/assets/mirror/66/6681e5dfb057ab1909691b2e160fdc3d23814333816ac0ace7a4b69e6c68b610.mp3',
  water: 'https://cdn.21st.dev/assets/mirror/60/6007a02e1f8e559126c9c8f86f06f63b3a2f57cd1c6dc6ad1a52c0241468892e.mp3',
  room: 'https://cdn.21st.dev/assets/mirror/30/309081f512bb443e92c1296013146c579b45334d30ac70ad58e323823c95898f.mp3'
} as const
export const CALLS = [
  'https://cdn.21st.dev/assets/mirror/1a/1aee8e33751c07a4b1d46d08c0955d4eb7f3f40e705c5caea0e8a8e16ea62518.mp3',
  'https://cdn.21st.dev/assets/mirror/d4/d4b6bf9be056f8e8516ab1a83c6d5bc733be7a885b83968484685935c32a0f1d.mp3'
] as const
export const DOOR =
  'https://cdn.21st.dev/assets/mirror/b6/b66c7b3c317c14bf0bb09be17ee7795b27e5d8b699270422e56204dbd101ec2b.mp3'
export const TIP = { birds: 0.9, wald: 0.7, surf: 0.45, water: 0.5, room: 0.75 } as const

export type Track = keyof typeof SOUND
export type Mix = Record<Track, number> & { muffled: number }

/** 五条环境声与玻璃低通按镜头秒数的混音曲线 */
export const KLANG = {
  wald: [[0, 0.55], [5.3, 0.6], [6.15, 0.45], [7.52, 0.25], [12.95, 0.25], [15.9, 0.45], [HALT, 0.4]],
  surf: [[0, 0.35], [2.7, 0.2], [7.52, 0.08], [12.3, 0.08], [15.3, 0.4], [18.07, 0.8], [HALT, 0.85]],
  birds: [[0, 1], [5.3, 1], [6.15, 0.75], [7.52, 0.3], [12.95, 0.3], [15.9, 0.7], [HALT, 0.6]],
  water: [[12.3, 0], [14.66, 0.5], [16.86, 1], [HALT, 0.9]],
  room: [[0, 0.1], [6.15, 0.15], [7.76, 0.9], [12.95, 0.9], [15.9, 0.2], [HALT, 0.15]],
  muffled: [[6.45, 0], [7.76, 1], [12.95, 1], [15.3, 0]]
} as const satisfies Record<keyof Mix, readonly (readonly [number, number])[]>

/** 声音开关所在角落的颜色切换时刻 */
export const TONE_COLOR = { wide: [14.65], high: [6.0, 14.5] } as const

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const gentle = (t: number) => t * t * (3 - 2 * t)

/** 单调三次插值（无折角的变速曲线） */
const TANGENTS = (() => {
  const n = TRAVEL.length
  const d: number[] = []
  for (let i = 0; i < n - 1; i += 1) {
    d.push((TRAVEL[i + 1][1] - TRAVEL[i][1]) / (TRAVEL[i + 1][0] - TRAVEL[i][0]))
  }
  const m = new Array<number>(n)
  m[0] = d[0]
  m[n - 1] = d[n - 2]
  for (let i = 1; i < n - 1; i += 1) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2
  for (let i = 0; i < n - 1; i += 1) {
    if (d[i] === 0) {
      m[i] = 0
      m[i + 1] = 0
      continue
    }
    const a = m[i] / d[i]
    const b = m[i + 1] / d[i]
    const s = a * a + b * b
    if (s > 9) {
      const t = 3 / Math.sqrt(s)
      m[i] = t * a * d[i]
      m[i + 1] = t * b * d[i]
    }
  }
  return m
})()

export const filmTime = (p: number) => {
  let i = 0
  while (i < TRAVEL.length - 2 && p > TRAVEL[i + 1][0]) i += 1
  const [x0, y0] = TRAVEL[i]
  const [x1, y1] = TRAVEL[i + 1]
  const h = x1 - x0
  const t = clamp((p - x0) / h)
  const t2 = t * t
  const t3 = t2 * t
  return (
    (2 * t3 - 3 * t2 + 1) * y0 +
    (t3 - 2 * t2 + t) * h * TANGENTS[i] +
    (-2 * t3 + 3 * t2) * y1 +
    (t3 - t2) * h * TANGENTS[i + 1]
  )
}

/** 泳池远边在画面中的高度比例 */
export const edgeAt = (time: number) => {
  if (time <= EDGE[0][0]) return EDGE[0][1]
  for (let i = 0; i < EDGE.length - 1; i += 1) {
    const [t0, y0] = EDGE[i]
    const [t1, y1] = EDGE[i + 1]
    if (time <= t1) return y0 + ((y1 - y0) * (time - t0)) / (t1 - t0)
  }
  return 2
}

/** 竖梃 i 距离最终静止位置的偏移（画面宽度占比） */
export const postOffset = (time: number, i: 1 | 2 | 3) => {
  const rest = POST[POST.length - 1][i]
  if (time <= POST[0][0]) return POST[0][i] - rest
  for (let j = 0; j < POST.length - 1; j += 1) {
    const a = POST[j]
    const b = POST[j + 1]
    if (time <= b[0]) return a[i] + ((b[i] - a[i]) * (time - a[0])) / (b[0] - a[0]) - rest
  }
  return 0
}

/** 镜头秒数在文件里对应的帧号（含两段加密补帧） */
export const fileImage = (time: number) => {
  const image = time * FRAME_RATE
  let n = image
  for (const [from, to, factor] of DENSITY) {
    n += Math.min(Math.max(image - from, 0), to - from) * (factor - 1)
  }
  return n
}

/** 停在文件里的哪一秒（略早于末尾，避免 ended 把画面跳回第一帧） */
export const HALT_FILE = fileImage(HALT) / FRAME_RATE

/** 取整帧中央，避免落在两帧边界上 */
export const seekFrame = (time: number) =>
  Math.min((Math.floor(fileImage(Math.min(time, HALT))) + 0.5) / FRAME_RATE, HALT_FILE)

/** 分段缓动折线 */
export const curve = (points: readonly (readonly [number, number])[], p: number) => {
  if (p <= points[0][0]) return points[0][1]
  for (let i = 0; i < points.length - 1; i += 1) {
    const [x0, y0] = points[i]
    const [x1, y1] = points[i + 1]
    if (p <= x1) return y0 + (y1 - y0) * gentle((p - x0) / (x1 - x0))
  }
  return points[points.length - 1][1]
}

export const EDGE_AT_START = edgeAt(filmTime(STAIRS[0]))

/** 每个房间在舞台步进中的升起进度 */
export const risen = (s: number, i: number) =>
  i <= 0 ? 1 : gentle(clamp((s - (i - 1) - 0.22) / 0.6))

/** 声音开关是否应显示浅色（压在深色画面上） */
export const toneLight = (time: number, portrait: boolean) =>
  portrait ? time >= TONE_COLOR.high[0] && time < TONE_COLOR.high[1] : time < TONE_COLOR.wide[0]

/** 某个文字块在进度 p 下的窗口与进出场进度 */
export function beatWindow(name: BeatName, p: number) {
  let visibility = 0
  let enter = 0
  let exit = 0
  let pane: WindowPane | null = null
  for (const f of BEATS[name] as readonly WindowPane[]) {
    const e = gentle(clamp((p - f.enter[0]) / (f.enter[1] - f.enter[0])))
    const a = f.exit ? gentle(clamp((p - f.exit[0]) / (f.exit[1] - f.exit[0]))) : 0
    const s = e * (1 - a)
    if (s >= visibility || !pane) {
      visibility = s
      enter = e
      exit = a
      pane = f
    }
  }
  return { visibility, enter, exit, pane }
}

export const beatOpacity = (name: BeatName, p: number) =>
  beatWindow(name, p).visibility * (DAMPING[name] ? curve(DAMPING[name]!, p) : 1)

/** 按镜头秒数求当前五轨混音与低通量 */
export const soundMix = (time: number): Mix => ({
  birds: curve(KLANG.birds, time),
  wald: curve(KLANG.wald, time),
  surf: curve(KLANG.surf, time),
  water: curve(KLANG.water, time),
  room: curve(KLANG.room, time),
  muffled: curve(KLANG.muffled, time)
})

/** 去掉解码音频首尾的静音，避免循环时每圈顿一下 */
export const bounds = (b: AudioBuffer) => {
  const d = b.getChannelData(0)
  let a = 0
  while (a < Math.min(d.length, 6000) && Math.abs(d[a]) < 1e-4) a += 1
  let e = d.length - 1
  while (e > d.length - 6000 && e > a && Math.abs(d[e]) < 1e-4) e -= 1
  return [a / b.sampleRate, (e + 1) / b.sampleRate] as const
}
