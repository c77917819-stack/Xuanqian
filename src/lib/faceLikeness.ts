// Stylized clay / Q-version faces for the Taoist.
// Nothing here pastes a photograph onto the priest. A chosen preset is drawn
// procedurally. An optional photo is only measured in this browser (skin tone,
// warmth, eye spacing, face roundness) and then a clay face is drawn from those
// measurements; the photo pixels are never stored or shown on the priest.

const FACE_KEY = 'xuanqian-priest-face'
const MAX_BYTES = 8 * 1024 * 1024
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp'])

export type ClayPresetId = 'round' | 'bright' | 'calm' | 'serene'
export type ClayStyleId = ClayPresetId | 'photo'

export interface ClayTraits {
  /** Clay base colour, always one of the clay palette tones. */
  skin: string
  /** 0..1 blush strength on the cheeks. */
  blush: number
  eyes: 'smile' | 'round' | 'soft' | 'dot'
  mouth: 'smile' | 'small' | 'open' | 'gentle'
  brows: 'soft' | 'arched' | 'straight'
  /** 0.85..1.15 face width relative to the default clay head. */
  width: number
}

export interface PriestFace {
  kind: 'clay'
  style: ClayStyleId
  skin: string
  traits: ClayTraits
  /** Preview of the drawn clay face (generated locally, never a photo). */
  dataUrl: string
}

export const CLAY_PRESETS: ReadonlyArray<{ id: ClayPresetId; traits: ClayTraits }> = [
  { id: 'round', traits: { skin: '#efc3a4', blush: 0.55, eyes: 'smile', mouth: 'smile', brows: 'soft', width: 1.08 } },
  { id: 'bright', traits: { skin: '#f1cbb0', blush: 0.45, eyes: 'round', mouth: 'open', brows: 'arched', width: 1 } },
  { id: 'calm', traits: { skin: '#dcae8d', blush: 0.3, eyes: 'soft', mouth: 'gentle', brows: 'straight', width: 0.95 } },
  { id: 'serene', traits: { skin: '#c9977a', blush: 0.35, eyes: 'dot', mouth: 'small', brows: 'soft', width: 1.02 } },
]

const CLAY_PALETTE = ['#f3d0b6', '#efc3a4', '#e6b594', '#dcae8d', '#cf9d7d', '#c08c6d', '#a9755a']

type Listener = (face: PriestFace | null) => void
const listeners = new Set<Listener>()

function isTraits(value: unknown): value is ClayTraits {
  const t = value as ClayTraits | undefined
  return Boolean(t && typeof t.skin === 'string' && typeof t.eyes === 'string' && typeof t.mouth === 'string')
}

export function loadPriestFace(): PriestFace | null {
  try {
    const raw = localStorage.getItem(FACE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PriestFace>
    // Older saves hold a cropped photograph. Never apply those; drop them.
    if (parsed?.kind !== 'clay' || !parsed.style || !isTraits(parsed.traits)) {
      localStorage.removeItem(FACE_KEY)
      return null
    }
    const traits = parsed.traits
    return {
      kind: 'clay',
      style: parsed.style,
      skin: traits.skin,
      traits,
      dataUrl: parsed.dataUrl && parsed.dataUrl.startsWith('data:image/png') ? parsed.dataUrl : renderClayPreview(traits),
    }
  } catch {
    return null
  }
}

export function savePriestFace(face: PriestFace | null) {
  if (!face) localStorage.removeItem(FACE_KEY)
  else localStorage.setItem(FACE_KEY, JSON.stringify(face))
  listeners.forEach((listener) => listener(face))
}

export function subscribePriestFace(listener: Listener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function clayFaceFromPreset(id: ClayPresetId): PriestFace {
  const preset = CLAY_PRESETS.find((item) => item.id === id) ?? CLAY_PRESETS[0]
  const traits = { ...preset.traits }
  return { kind: 'clay', style: preset.id, skin: traits.skin, traits, dataUrl: renderClayPreview(traits) }
}

export function renderClayPreview(traits: ClayTraits): string {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  const skin = traits.skin
  ctx.clearRect(0, 0, 256, 256)
  // clay head
  const w = 92 * traits.width
  const head = ctx.createRadialGradient(100, 84, 12, 128, 132, 130)
  head.addColorStop(0, lighten(skin, 26))
  head.addColorStop(0.55, skin)
  head.addColorStop(1, darken(skin, 34))
  ctx.fillStyle = head
  ctx.beginPath()
  ctx.ellipse(128, 132, w, 104, 0, 0, Math.PI * 2)
  ctx.fill()
  // soft clay rim shadow bottom-right
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(128, 132, w, 104, 0, 0, Math.PI * 2)
  ctx.clip()
  const rim = ctx.createLinearGradient(60, 60, 210, 230)
  rim.addColorStop(0, 'rgba(255,255,255,0.12)')
  rim.addColorStop(0.6, 'rgba(0,0,0,0)')
  rim.addColorStop(1, 'rgba(70,30,20,0.22)')
  ctx.fillStyle = rim
  ctx.fillRect(0, 0, 256, 256)
  ctx.restore()
  drawClayFeatures(ctx, traits, {
    left: { x: 128 - 38 * traits.width, y: 126 },
    right: { x: 128 + 38 * traits.width, y: 126 },
    cx: 128,
    nose: 160,
    mouth: 192,
    scale: 0.95,
  })
  return canvas.toDataURL('image/png')
}

export interface ClayMarks {
  left: { x: number; y: number }
  right: { x: number; y: number }
  cx: number
  nose: number
  mouth: number
  scale: number
}

/** Draws sculpted clay features: big Q-style eyes, soft brows, small nose, blush. */
export function drawClayFeatures(ctx: CanvasRenderingContext2D, traits: ClayTraits, m: ClayMarks) {
  const s = m.scale
  const gap = m.right.x - m.left.x
  const eyeY = (m.left.y + m.right.y) / 2

  // blush
  for (const x of [m.left.x - gap * 0.22, m.right.x + gap * 0.22]) {
    const blush = ctx.createRadialGradient(x, m.nose + 8 * s, 2, x, m.nose + 8 * s, gap * 0.36)
    blush.addColorStop(0, 'rgba(214, 104, 96, ' + (0.55 * traits.blush + 0.1).toFixed(3) + ')')
    blush.addColorStop(1, 'rgba(214, 104, 96, 0)')
    ctx.fillStyle = blush
    ctx.beginPath()
    ctx.ellipse(x, m.nose + 8 * s, gap * 0.36, gap * 0.22, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // brows: raised clay ridges
  const browY = eyeY - gap * 0.42
  for (const [eye, side] of [[m.left, -1], [m.right, 1]] as const) {
    const lift = traits.brows === 'arched' ? 0.2 : traits.brows === 'straight' ? 0.04 : 0.12
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(255, 232, 214, 0.35)'
    ctx.lineWidth = 9 * s
    ctx.beginPath()
    ctx.moveTo(eye.x - side * gap * 0.26, browY + 4 * s - 2 * s)
    ctx.quadraticCurveTo(eye.x, browY - gap * lift - 2 * s, eye.x + side * gap * 0.28, browY + 2 * s - 2 * s)
    ctx.stroke()
    ctx.strokeStyle = '#4a3228'
    ctx.lineWidth = 6 * s
    ctx.beginPath()
    ctx.moveTo(eye.x - side * gap * 0.26, browY + 4 * s)
    ctx.quadraticCurveTo(eye.x, browY - gap * lift, eye.x + side * gap * 0.28, browY + 2 * s)
    ctx.stroke()
  }

  // eyes
  for (const eye of [m.left, m.right]) {
    if (traits.eyes === 'smile') {
      ctx.strokeStyle = '#2a1c17'
      ctx.lineWidth = 8 * s
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(eye.x, eyeY + gap * 0.08, gap * 0.2, Math.PI * 1.12, Math.PI * 1.88)
      ctx.stroke()
      continue
    }
    const rx = traits.eyes === 'dot' ? gap * 0.13 : gap * 0.2
    const ry = traits.eyes === 'soft' ? gap * 0.17 : traits.eyes === 'dot' ? gap * 0.15 : gap * 0.25
    // clay socket shadow
    ctx.fillStyle = 'rgba(90, 48, 36, 0.22)'
    ctx.beginPath()
    ctx.ellipse(eye.x, eyeY + 3 * s, rx * 1.18, ry * 1.16, 0, 0, Math.PI * 2)
    ctx.fill()
    if (traits.eyes === 'dot') {
      ctx.fillStyle = '#221612'
      ctx.beginPath()
      ctx.ellipse(eye.x, eyeY, rx, ry, 0, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.fillStyle = '#fbf6ef'
      ctx.beginPath()
      ctx.ellipse(eye.x, eyeY, rx, ry, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#3a261d'
      ctx.beginPath()
      ctx.ellipse(eye.x, eyeY + ry * 0.06, rx * 0.62, ry * 0.78, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#0e0a08'
      ctx.beginPath()
      ctx.ellipse(eye.x, eyeY + ry * 0.06, rx * 0.32, ry * 0.46, 0, 0, Math.PI * 2)
      ctx.fill()
      if (traits.eyes === 'soft') {
        // half-lidded clay lid
        ctx.fillStyle = traits.skin
        ctx.beginPath()
        ctx.ellipse(eye.x, eyeY - ry * 0.95, rx * 1.1, ry * 0.7, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#3a261d'
        ctx.lineWidth = 4 * s
        ctx.beginPath()
        ctx.moveTo(eye.x - rx, eyeY - ry * 0.25)
        ctx.quadraticCurveTo(eye.x, eyeY - ry * 0.55, eye.x + rx, eyeY - ry * 0.25)
        ctx.stroke()
      }
    }
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(eye.x - rx * 0.3, eyeY - ry * 0.32, Math.max(2.5, rx * 0.24), 0, Math.PI * 2)
    ctx.fill()
  }

  // nose: small sculpted bump with highlight
  const noseShade = ctx.createRadialGradient(m.cx - 3 * s, m.nose - 4 * s, 1, m.cx, m.nose, 16 * s)
  noseShade.addColorStop(0, 'rgba(255, 238, 224, 0.7)')
  noseShade.addColorStop(0.6, 'rgba(255, 238, 224, 0.15)')
  noseShade.addColorStop(1, 'rgba(120, 64, 48, 0)')
  ctx.fillStyle = noseShade
  ctx.beginPath()
  ctx.ellipse(m.cx, m.nose, 15 * s, 17 * s, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(128, 70, 56, 0.35)'
  ctx.beginPath()
  ctx.ellipse(m.cx, m.nose + 12 * s, 9 * s, 3.5 * s, 0, 0, Math.PI * 2)
  ctx.fill()

  // mouth
  const my = m.mouth
  ctx.lineCap = 'round'
  if (traits.mouth === 'open') {
    ctx.fillStyle = '#9c4a46'
    ctx.beginPath()
    ctx.ellipse(m.cx, my + 3 * s, 15 * s, 12 * s, 0, 0, Math.PI)
    ctx.lineTo(m.cx - 15 * s, my + 3 * s)
    ctx.fill()
    ctx.fillStyle = '#d98a82'
    ctx.beginPath()
    ctx.ellipse(m.cx, my + 11 * s, 8 * s, 4 * s, 0, Math.PI, Math.PI * 2)
    ctx.fill()
  } else if (traits.mouth === 'small') {
    ctx.fillStyle = '#b0605a'
    ctx.beginPath()
    ctx.ellipse(m.cx, my, 7 * s, 5.5 * s, 0, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.strokeStyle = '#9e514c'
    ctx.lineWidth = 6 * s
    const depth = traits.mouth === 'smile' ? 0.2 : 0.1
    ctx.beginPath()
    ctx.moveTo(m.cx - gap * 0.2, my - 2 * s)
    ctx.quadraticCurveTo(m.cx, my + gap * depth, m.cx + gap * 0.2, my - 2 * s)
    ctx.stroke()
  }
}

// ---------- optional photo -> clay traits (local only) ----------

export async function clayFaceFromPhoto(file: File): Promise<PriestFace> {
  if (!ALLOWED.has(file.type)) throw new Error('Please choose a JPG, PNG, or WebP photo.')
  if (file.size > MAX_BYTES) throw new Error('That photo is larger than 8 MB. Please choose a smaller file.')
  const bitmap = await createImageBitmap(file)
  if (bitmap.width < 120 || bitmap.height < 120) {
    bitmap.close()
    throw new Error('That photo is too small. Use a clearer picture.')
  }
  const source = document.createElement('canvas')
  const scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height))
  source.width = Math.max(1, Math.round(bitmap.width * scale))
  source.height = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = source.getContext('2d', { willReadFrequently: true })
  if (!ctx) {
    bitmap.close()
    throw new Error('This browser could not read the photo.')
  }
  ctx.drawImage(bitmap, 0, 0, source.width, source.height)
  bitmap.close()

  const detected = await detectFace(source)
  const box = detected?.box ?? skinFaceBox(source)
  if (!box) throw new Error('No clear face was found. Use a front-facing photo, or pick a clay face above.')

  const traits = traitsFromPhoto(source, box, detected?.eyes ?? null)
  // The source canvas (photo pixels) is dropped here; only drawn traits are kept.
  source.width = 1
  source.height = 1
  return { kind: 'clay', style: 'photo', skin: traits.skin, traits, dataUrl: renderClayPreview(traits) }
}

interface FaceBox { x: number; y: number; width: number; height: number }
interface Point { x: number; y: number }

async function detectFace(source: HTMLCanvasElement): Promise<{ box: FaceBox; eyes: { left: Point; right: Point } | null } | null> {
  const Detector = (window as Window & {
    FaceDetector?: new (o?: { fastMode?: boolean }) => {
      detect: (i: CanvasImageSource) => Promise<Array<{ boundingBox: DOMRectReadOnly; landmarks?: Array<{ type: string; locations: Point[] }> }>>
    }
  }).FaceDetector
  if (!Detector) return null
  try {
    const faces = await new Detector({ fastMode: false }).detect(source)
    if (!faces[0]) return null
    const b = faces[0].boundingBox
    const eyes = faces[0].landmarks?.filter((l) => l.type === 'eye' && l.locations[0]).map((l) => l.locations[0]).sort((a, b2) => a.x - b2.x)
    return {
      box: { x: b.x, y: b.y, width: b.width, height: b.height },
      eyes: eyes && eyes.length >= 2 ? { left: eyes[0], right: eyes[1] } : null,
    }
  } catch {
    return null
  }
}

function isSkin(r: number, g: number, b: number) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return r > 70 && g > 35 && b > 20 && r > g && r > b && max - min > 12 && Math.abs(r - g) > 8
}

function skinFaceBox(source: HTMLCanvasElement): FaceBox | null {
  const { width, height } = source
  const pixels = source.getContext('2d')!.getImageData(0, 0, width, height).data
  let minX = width, minY = height, maxX = 0, maxY = 0, count = 0
  const limitY = Math.floor(height * 0.85)
  for (let y = 0; y < limitY; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const i = (y * width + x) * 4
      if (!isSkin(pixels[i], pixels[i + 1], pixels[i + 2])) continue
      count += 1
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
  }
  if (count < width * height * 0.01 || maxX - minX < 12 || maxY - minY < 12) return null
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

function traitsFromPhoto(source: HTMLCanvasElement, box: FaceBox, eyes: { left: Point; right: Point } | null): ClayTraits {
  const ctx = source.getContext('2d')!
  const x0 = Math.max(0, Math.floor(box.x))
  const y0 = Math.max(0, Math.floor(box.y))
  const w = Math.max(1, Math.min(source.width - x0, Math.floor(box.width)))
  const h = Math.max(1, Math.min(source.height - y0, Math.floor(box.height)))
  const px = ctx.getImageData(x0, y0, w, h).data
  let r = 0, g = 0, b = 0, n = 0
  // cheeks band
  for (let y = Math.floor(h * 0.45); y < Math.floor(h * 0.7); y += 1) {
    for (let x = Math.floor(w * 0.2); x < Math.floor(w * 0.8); x += 1) {
      const i = (y * w + x) * 4
      if (!isSkin(px[i], px[i + 1], px[i + 2])) continue
      r += px[i]; g += px[i + 1]; b += px[i + 2]; n += 1
    }
  }
  if (!n) { r = 224; g = 179; b = 148; n = 1 }
  r /= n; g /= n; b /= n
  const lum = r * 0.3 + g * 0.59 + b * 0.11
  const skin = nearestClay(lum)
  const warmth = (r - b) / Math.max(1, r)
  const blush = Math.max(0.2, Math.min(0.7, warmth * 1.4))
  const ratio = box.width / Math.max(1, box.height)
  const width = Math.max(0.88, Math.min(1.14, 0.72 + ratio * 0.36))
  let eyeGap = 0.42
  if (eyes) eyeGap = Math.hypot(eyes.right.x - eyes.left.x, eyes.right.y - eyes.left.y) / Math.max(1, box.width)
  const eyeChoices: ClayTraits['eyes'][] = ['smile', 'round', 'soft', 'dot']
  const mouthChoices: ClayTraits['mouth'][] = ['smile', 'open', 'gentle', 'small']
  const pick = Math.min(3, Math.max(0, Math.floor((eyeGap - 0.3) / 0.08)))
  return {
    skin,
    blush,
    eyes: eyeChoices[pick],
    mouth: mouthChoices[(pick + (ratio > 0.85 ? 1 : 0)) % 4],
    brows: ratio > 0.9 ? 'soft' : 'arched',
    width,
  }
}

function nearestClay(lum: number) {
  // Map measured brightness onto the clay palette; hue is always clay.
  const t = Math.max(0, Math.min(1, (lum - 90) / 140))
  const index = Math.round((1 - t) * (CLAY_PALETTE.length - 1))
  return CLAY_PALETTE[index]
}

function parseHex(hex: string) {
  const v = hex.replace('#', '')
  return { r: parseInt(v.slice(0, 2), 16) || 210, g: parseInt(v.slice(2, 4), 16) || 170, b: parseInt(v.slice(4, 6), 16) || 140 }
}
function lighten(hex: string, a: number) {
  const { r, g, b } = parseHex(hex)
  return 'rgb(' + Math.min(255, r + a) + ', ' + Math.min(255, g + a) + ', ' + Math.min(255, b + a) + ')'
}
function darken(hex: string, a: number) {
  const { r, g, b } = parseHex(hex)
  return 'rgb(' + Math.max(0, r - a) + ', ' + Math.max(0, g - a) + ', ' + Math.max(0, b - a) + ')'
}


/** Used by the optional 3D hall to paint the clay preview onto the head texture. */
export function faceCanvasFromDataUrl(dataUrl: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Could not read that face.'))
        return
      }
      ctx.drawImage(image, 0, 0)
      resolve(canvas)
    }
    image.onerror = () => reject(new Error('Could not read that face.'))
    image.src = dataUrl
  })
}
