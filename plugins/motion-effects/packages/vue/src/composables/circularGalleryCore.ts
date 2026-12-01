// CircularGallery 的常量、shader 与纯函数：逐字照搬 React 原件，保证观感一致。
// 引擎本体在 useCircularGallery.ts。

export const DEFAULT_FONT = 'bold 30px Figtree'
export const DEFAULT_FONT_URL = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;700&display=swap'

export const SEGMENTS_X = 32
export const SEGMENTS_Y = 24
export const INTRO_SECONDS = 1.4
export const WORLD_HEIGHT = 16.57

export const CLASSES = {
  root: 'circular-gallery',
  canvas: 'circular-gallery-canvas',
  labels: 'circular-gallery-labels',
  label: 'circular-gallery-label',
  caption: 'circular-gallery-caption',
  captionText: 'circular-gallery-caption-text',
  close: 'circular-gallery-close',
  hidden: 'circular-gallery-hidden'
}

export const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

export interface CircularGalleryItem {
  image: string
  text?: string
  description?: string
  alt?: string
}

export const DEFAULT_ITEMS: CircularGalleryItem[] = [
  { image: 'https://picsum.photos/seed/1/800/600', text: 'Bridge' },
  { image: 'https://picsum.photos/seed/2/800/600', text: 'Desk Setup' },
  { image: 'https://picsum.photos/seed/3/800/600', text: 'Waterfall' },
  { image: 'https://picsum.photos/seed/4/800/600', text: 'Strawberries' },
  { image: 'https://picsum.photos/seed/5/800/600', text: 'Deep Diving' },
  { image: 'https://picsum.photos/seed/16/800/600', text: 'Train Track' },
  { image: 'https://picsum.photos/seed/17/800/600', text: 'Santorini' },
  { image: 'https://picsum.photos/seed/8/800/600', text: 'Blurry Lights' },
  { image: 'https://picsum.photos/seed/9/800/600', text: 'New York' },
  { image: 'https://picsum.photos/seed/10/800/600', text: 'Good Boy' },
  { image: 'https://picsum.photos/seed/21/800/600', text: 'Coastline' },
  { image: 'https://picsum.photos/seed/12/800/600', text: 'Palm Trees' }
]

export const VERTEX = `#version 300 es
in vec2 aPosition;
uniform vec2 uResolution;
uniform vec2 uCenter;
uniform vec2 uSize;
uniform float uAngle;
uniform float uPad;
uniform float uWave;
uniform float uWaveTime;
uniform float uFocal;
out vec2 vLocal;
void main() {
  vec2 local = aPosition * (uSize + 2.0 * uPad);
  vec2 unit = local / max(uSize, vec2(1.0));
  float z = uWave * (sin(unit.x * 4.0 + uWaveTime) + cos(unit.y * 2.0 + uWaveTime)) * 0.5;
  float depth = uFocal / max(uFocal - z, 1.0);
  float c = cos(uAngle);
  float s = sin(uAngle);
  vec2 turned = vec2(c * local.x - s * local.y, s * local.x + c * local.y);
  vLocal = local;
  gl_Position = vec4((uCenter + turned * depth) / (uResolution * 0.5), 0.0, 1.0);
}`

export const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uTexture;
uniform vec2 uResolution;
uniform vec2 uSize;
uniform float uRadius;
uniform float uImageAspect;
uniform float uReady;
uniform vec3 uPlaceholder;
uniform float uGray;
uniform float uDim;
uniform float uAlpha;
uniform float uRing;
uniform vec3 uRingColor;
uniform float uRingWidth;
uniform float uRingGap;
uniform float uFade;
uniform float uShadow;
uniform float uBlur;
uniform vec2 uShadowOffset;
in vec2 vLocal;
out vec4 outColor;

float roundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float smoother(float x) {
  x = clamp(x, 0.0, 1.0);
  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
}

float edgeFade() {
  if (uFade <= 0.0) return 1.0;
  float u = gl_FragCoord.x / uResolution.x;
  return smoother(u / uFade) * smoother((1.0 - u) / uFade);
}

void main() {
  vec2 extent = uSize * 0.5;
  if (uShadow > 0.0) {
    float d = roundBox(vLocal - uShadowOffset, extent, uRadius);
    float a = uShadow * (1.0 - smoothstep(-uBlur, uBlur, d)) * uAlpha * edgeFade();
    outColor = vec4(0.0, 0.0, 0.0, a);
    return;
  }
  float d = roundBox(vLocal, extent, uRadius);
  float pixel = max(length(vec2(dFdx(d), dFdy(d))), 1e-4);
  float cover = clamp(0.5 - d / pixel, 0.0, 1.0);
  vec2 uv = vLocal / uSize + 0.5;
  float aspect = uSize.x / uSize.y;
  vec2 crop = aspect > uImageAspect ? vec2(1.0, uImageAspect / aspect) : vec2(aspect / uImageAspect, 1.0);
  vec3 image = texture(uTexture, (uv - 0.5) * crop + 0.5).rgb;
  vec3 color = mix(uPlaceholder, image, uReady);
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(color, vec3(luma), uGray) * (1.0 - uDim);
  float body = cover * mix(0.08, 1.0, uReady);
  float band = abs(d - uRingGap - uRingWidth * 0.5) - uRingWidth * 0.5;
  float ring = clamp(0.5 - band / pixel, 0.0, 1.0) * uRing;
  vec4 card = vec4(color * body, body);
  vec4 outline = vec4(uRingColor * ring, ring);
  outColor = (card + outline * (1.0 - card.a)) * uAlpha * edgeFade();
}`

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (value: number) => value * value * (3 - 2 * value)
export const wrap = (value: number, length: number) => ((value % length) + length) % length

export interface CircularGallerySettings {
  items: CircularGalleryItem[]
  bend: number
  textColor: string
  borderRadius: number
  scrollSpeed: number
  scrollEase: number
  itemSize: number
  itemAspect: number
  gap: number
  wave: number
  fadeEdges: number
  shadow: number
  grayscale: boolean
  showTitles: boolean
  snap: boolean
  autoScroll: number
  openOnClick: boolean
  intro: boolean
  font: string
  fontUrl?: string
  dpr?: number
}

export interface CircularGalleryCard {
  slot: number
  index: number
  item: CircularGalleryItem
  entry: TextureEntry
  x: number
  y: number
  angle: number
  w: number
  h: number
  radius: number
  alpha: number
  dim: number
  gray: number
  focus: number
  labelAlpha: number
  labelSize: number
  frame: OpenFrame
}

export interface OpenFrame {
  width: number
  height: number
  y: number
  titleSpace: number
}

export interface TextureEntry {
  texture: WebGLTexture | null
  aspect: number
  ready: number
  loaded: boolean
}

export function deriveFontFamilyFromUrl(url: string) {
  const fileName = (url.split('/').pop() || 'custom-font').split('?')[0]
  const base = fileName.replace(/\.(woff2?|ttf|otf|eot)$/i, '')
  return base.replace(/[^a-zA-Z0-9-_ ]/g, '').trim() || 'CircularGalleryFont'
}

export async function loadFontFromStylesheet(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Failed to fetch font stylesheet (${response.status})`)
  const cssText = await response.text()
  const faceBlocks = cssText.match(/@font-face\s*{[^}]*}/g) || []
  let family: string | null = null
  const fontFaces: FontFace[] = []
  for (const block of faceBlocks) {
    const familyMatch = block.match(/font-family:\s*['"]?([^;'"]+)['"]?/)
    const urlMatch = block.match(/url\(\s*['"]?([^'")]+)['"]?\s*\)/)
    if (!familyMatch || !urlMatch) continue
    family = familyMatch[1].trim()
    const descriptors: FontFaceDescriptors = {}
    const weightMatch = block.match(/font-weight:\s*([^;]+);/)
    const styleMatch = block.match(/font-style:\s*([^;]+);/)
    const rangeMatch = block.match(/unicode-range:\s*([^;]+);/)
    if (weightMatch) descriptors.weight = weightMatch[1].trim()
    if (styleMatch) descriptors.style = styleMatch[1].trim()
    if (rangeMatch) descriptors.unicodeRange = rangeMatch[1].trim()
    fontFaces.push(new FontFace(family, `url(${urlMatch[1]})`, descriptors))
  }
  if (!family) throw new Error('No @font-face rule found in the stylesheet')
  await Promise.allSettled(
    fontFaces.map(async face => {
      await face.load()
      document.fonts.add(face)
    })
  )
  return family
}

export async function loadFontFromFile(url: string) {
  const family = deriveFontFamilyFromUrl(url)
  const fontFace = new FontFace(family, `url(${url})`)
  await fontFace.load()
  document.fonts.add(fontFace)
  return family
}

export async function resolveFont(font: string, fontUrl?: string) {
  const url = fontUrl || (font === DEFAULT_FONT ? DEFAULT_FONT_URL : null)
  if (!url) return font
  try {
    const isStylesheet = url.includes('fonts.googleapis.com') || /\.css(\?.*)?$/i.test(url)
    const family = isStylesheet ? await loadFontFromStylesheet(url) : await loadFontFromFile(url)
    const sizeMatch = font.match(/^\s*(.*?\d+px)/)
    return `${sizeMatch ? sizeMatch[1].trim() : 'bold 30px'} "${family}"`
  } catch {
    return font
  }
}

export const fontScale = (font: string) => {
  const match = String(font).match(/(\d+(?:\.\d+)?)px/)
  return match ? parseFloat(match[1]) / 30 : 1
}
