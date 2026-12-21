const FACE_KEY = 'xuanqian-priest-face'
const MAX_BYTES = 8 * 1024 * 1024
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp'])

export interface FacePoint {
  x: number
  y: number
}

export interface PriestFace {
  dataUrl: string
  skin: string
  eyes?: { left: FacePoint; right: FacePoint }
}

type Listener = (face: PriestFace | null) => void

const listeners = new Set<Listener>()

export function loadPriestFace(): PriestFace | null {
  try {
    const raw = localStorage.getItem(FACE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PriestFace
    if (!parsed?.dataUrl || !parsed.skin) return null
    return parsed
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

export function faceCanvasFromDataUrl(dataUrl: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Could not read that photo.'))
        return
      }
      ctx.drawImage(image, 0, 0)
      resolve(canvas)
    }
    image.onerror = () => reject(new Error('Could not read that photo.'))
    image.src = dataUrl
  })
}

export async function processFaceFile(file: File): Promise<PriestFace> {
  if (!ALLOWED.has(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP photo.')
  }
  if (file.size > MAX_BYTES) {
    throw new Error('That photo is larger than 8 MB. Please choose a smaller file.')
  }

  const bitmap = await createImageBitmap(file)
  if (bitmap.width < 120 || bitmap.height < 120) {
    bitmap.close()
    throw new Error('That photo is too small. Use a clearer picture of the face.')
  }

  const source = document.createElement('canvas')
  source.width = bitmap.width
  source.height = bitmap.height
  const sourceCtx = source.getContext('2d')
  if (!sourceCtx) {
    bitmap.close()
    throw new Error('This browser could not read the photo.')
  }
  sourceCtx.drawImage(bitmap, 0, 0)
  bitmap.close()

  const detected = await detectFace(source)
  const box = detected?.box ?? portraitFallback(source)
  if (!box) {
    throw new Error('No clear face was found. Use a front-facing photo with the face easy to see.')
  }

  const crop = cropFace(source, box, detected?.eyes ?? null)
  const skin = sampleSkin(crop.canvas)
  return { dataUrl: crop.canvas.toDataURL('image/jpeg', 0.9), skin, eyes: crop.eyes }
}

interface FaceBox {
  x: number
  y: number
  width: number
  height: number
}

interface DetectedFace {
  box: FaceBox
  eyes: { left: FacePoint; right: FacePoint } | null
}

async function detectFace(source: HTMLCanvasElement): Promise<DetectedFace | null> {
  const Detector = (
    window as Window & {
      FaceDetector?: new (options?: { fastMode?: boolean }) => {
        detect: (image: CanvasImageSource) => Promise<
          Array<{
            boundingBox: DOMRectReadOnly
            landmarks?: Array<{ type: string; locations: Array<{ x: number; y: number }> }>
          }>
        >
      }
    }
  ).FaceDetector
  if (Detector) {
    try {
      const detector = new Detector({ fastMode: false })
      const faces = await detector.detect(source)
      if (faces[0]) {
        const box = faces[0].boundingBox
        return {
          box: { x: box.x, y: box.y, width: box.width, height: box.height },
          eyes: eyesFromLandmarks(faces[0].landmarks),
        }
      }
    } catch {
      // Fall through to the local skin search.
    }
  }
  const box = skinFaceBox(source)
  return box ? { box, eyes: null } : null
}

function eyesFromLandmarks(
  landmarks: Array<{ type: string; locations: Array<{ x: number; y: number }> }> | undefined,
) {
  const eyes = landmarks?.filter((item) => item.type === 'eye' && item.locations[0]) ?? []
  if (eyes.length < 2) return null
  const points = eyes.map((item) => item.locations[0]).sort((a, b) => a.x - b.x)
  return { left: points[0], right: points[1] }
}

function skinFaceBox(source: HTMLCanvasElement): FaceBox | null {
  const width = 120
  const height = Math.max(1, Math.round((source.height / source.width) * width))
  const sample = document.createElement('canvas')
  sample.width = width
  sample.height = height
  const ctx = sample.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(source, 0, 0, width, height)
  const pixels = ctx.getImageData(0, 0, width, height).data

  let minX = width
  let minY = height
  let maxX = 0
  let maxY = 0
  let count = 0
  const limitY = Math.floor(height * 0.78)

  for (let y = 0; y < limitY; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4
      if (!isSkin(pixels[i], pixels[i + 1], pixels[i + 2])) continue
      count += 1
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
  }

  if (count < width * height * 0.02 || maxX - minX < 12 || maxY - minY < 12) return null

  const scaleX = source.width / width
  const scaleY = source.height / height
  return {
    x: minX * scaleX,
    y: minY * scaleY,
    width: (maxX - minX) * scaleX,
    height: (maxY - minY) * scaleY,
  }
}

function portraitFallback(source: HTMLCanvasElement): FaceBox | null {
  if (source.height < source.width * 0.9) return null
  const width = source.width * 0.62
  const height = width * 1.15
  return {
    x: (source.width - width) / 2,
    y: source.height * 0.08,
    width,
    height,
  }
}

function cropFace(
  source: HTMLCanvasElement,
  box: FaceBox,
  eyes: { left: FacePoint; right: FacePoint } | null,
) {
  const side = Math.max(box.width, box.height) * 1.12
  const cx = box.x + box.width / 2
  const cy = box.y + box.height * 0.46
  const x = Math.max(0, cx - side / 2)
  const y = Math.max(0, cy - side / 2)
  const width = Math.min(source.width - x, side)
  const height = Math.min(source.height - y, side)
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser could not prepare the face.')
  ctx.fillStyle = '#d7a07a'
  ctx.fillRect(0, 0, size, size)
  ctx.drawImage(source, x, y, width, height, 0, 0, size, size)
  warmGrade(ctx, size)
  const mapped = eyes
    ? {
        left: { x: ((eyes.left.x - x) / width) * size, y: ((eyes.left.y - y) / height) * size },
        right: { x: ((eyes.right.x - x) / width) * size, y: ((eyes.right.y - y) / height) * size },
      }
    : estimateEyes(canvas)
  return {
    canvas,
    eyes: {
      left: { x: mapped.left.x / size, y: mapped.left.y / size },
      right: { x: mapped.right.x / size, y: mapped.right.y / size },
    },
  }
}

function estimateEyes(canvas: HTMLCanvasElement) {
  const fallback = {
    left: { x: canvas.width * 0.36, y: canvas.height * 0.42 },
    right: { x: canvas.width * 0.64, y: canvas.height * 0.42 },
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return fallback
  const { width, height } = canvas
  const pixels = ctx.getImageData(0, 0, width, height).data
  const y0 = Math.floor(height * 0.32)
  const y1 = Math.floor(height * 0.5)
  let bestY = Math.floor(height * 0.42)
  let bestScore = -1
  for (let y = y0; y < y1; y += 2) {
    const left = bandDarkness(pixels, width, Math.floor(width * 0.22), Math.floor(width * 0.46), y)
    const right = bandDarkness(pixels, width, Math.floor(width * 0.54), Math.floor(width * 0.78), y)
    const score = left + right
    if (score > bestScore) {
      bestScore = score
      bestY = y
    }
  }
  const left = darkCentroid(pixels, width, height, Math.floor(width * 0.2), Math.floor(width * 0.48), bestY)
  const right = darkCentroid(pixels, width, height, Math.floor(width * 0.52), Math.floor(width * 0.8), bestY)
  if (!left || !right || right.x - left.x < width * 0.16) return fallback
  if (left.y > height * 0.52 || right.y > height * 0.52 || left.y < height * 0.3 || right.y < height * 0.3) {
    return fallback
  }
  return { left, right }
}

function bandDarkness(pixels: Uint8ClampedArray, width: number, x0: number, x1: number, y: number) {
  let dark = 0
  let count = 0
  for (let x = x0; x < x1; x += 2) {
    const i = (y * width + x) * 4
    const lum = pixels[i] * 0.3 + pixels[i + 1] * 0.59 + pixels[i + 2] * 0.11
    if (lum < 92) dark += 92 - lum
    count += 1
  }
  return count ? dark / count : 0
}

function darkCentroid(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  x0: number,
  x1: number,
  midY: number,
) {
  let sx = 0
  let sy = 0
  let weight = 0
  const y0 = Math.max(0, midY - Math.floor(height * 0.05))
  const y1 = Math.min(height - 1, midY + Math.floor(height * 0.05))
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const i = (y * width + x) * 4
      const lum = pixels[i] * 0.3 + pixels[i + 1] * 0.59 + pixels[i + 2] * 0.11
      if (lum > 88) continue
      const w = 88 - lum
      sx += x * w
      sy += y * w
      weight += w
    }
  }
  if (weight < 8) return null
  return { x: sx / weight, y: sy / weight }
}

function warmGrade(ctx: CanvasRenderingContext2D, size: number) {
  const image = ctx.getImageData(0, 0, size, size)
  const data = image.data
  for (let i = 0; i < data.length; i += 4) {
    data[i] = Math.min(255, data[i] * 1.04 + 6)
    data[i + 1] = Math.min(255, data[i + 1] * 0.98 + 2)
    data[i + 2] = Math.min(255, data[i + 2] * 0.92)
  }
  ctx.putImageData(image, 0, 0)
}

function sampleSkin(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return '#d7a07a'
  const points = [
    [canvas.width * 0.5, canvas.height * 0.58],
    [canvas.width * 0.34, canvas.height * 0.52],
    [canvas.width * 0.66, canvas.height * 0.52],
  ]
  let r = 0
  let g = 0
  let b = 0
  for (const [x, y] of points) {
    const pixel = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data
    r += pixel[0]
    g += pixel[1]
    b += pixel[2]
  }
  const toHex = (value: number) => Math.round(value / points.length).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

function isSkin(r: number, g: number, b: number) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return r > 70 && g > 35 && b > 20 && r > g && r > b && max - min > 12 && Math.abs(r - g) > 8
}
