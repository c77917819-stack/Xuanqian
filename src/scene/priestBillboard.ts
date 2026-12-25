import * as THREE from 'three'
import type { PriestGender } from '../lib/priestGender'
import { loadPriestFace, subscribePriestFace } from '../lib/faceLikeness'

/**
 * Optional 3D hall only: the approved full-body priest / priestess illustrations stand in for the
 * procedural block figure. Each is a camera-facing cutout with its feet on the bagua platform and a
 * soft contact shadow. The procedural rig stays in the scene graph (hidden) so gender switching and
 * the face-likeness plumbing keep working unchanged.
 */
export interface PriestBillboard {
  group: THREE.Group
  figure: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  gender: PriestGender
  textures: Partial<Record<PriestGender, THREE.Texture>>
  aspect: Record<PriestGender, number>
  /** Chosen clay face preview (data URL), or null for the illustration's own face. */
  faceUrl: string | null
  /** Illustration with the clay face painted on, per gender and clay preview. */
  faced: Map<string, THREE.CanvasTexture>
  stopFace: () => void
}

const URLS: Record<PriestGender, string> = {
  male: '/art/priest-male-full.webp',
  female: '/art/priest-female-full.webp',
}

/** Figure height in priest-root units (root is scaled per variant, like the procedural figure). */
const FIGURE_HEIGHT = 1.8

function shadowTexture(): THREE.CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(0,0,0,0.7)')
  g.addColorStop(0.5, 'rgba(0,0,0,0.42)')
  g.addColorStop(0.8, 'rgba(0,0,0,0.08)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export function createPriestBillboard(gender: PriestGender): PriestBillboard {
  const group = new THREE.Group()
  group.name = 'priest-billboard'

  const geometry = new THREE.PlaneGeometry(1, 1)
  // Pivot at the feet so the figure stands on the ground.
  geometry.translate(0, 0.5, 0)
  const material = new THREE.MeshBasicMaterial({
    transparent: true,
    alphaTest: 0.02,
    depthWrite: false,
    side: THREE.DoubleSide,
    // Night hall: take the studio brightness down and warm it slightly toward the lantern light.
    color: new THREE.Color(0.8, 0.75, 0.69),
  })
  const figure = new THREE.Mesh(geometry, material)
  figure.renderOrder = 2
  figure.visible = false

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: shadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.renderOrder = 1

  group.add(shadow, figure)

  const billboard: PriestBillboard = {
    group,
    figure,
    shadow,
    gender,
    textures: {},
    aspect: { male: 728 / 1134, female: 646 / 1126 },
    faceUrl: loadPriestFace()?.dataUrl ?? null,
    faced: new Map(),
    stopFace: () => {},
  }
  billboard.stopFace = subscribePriestFace((face) => {
    billboard.faceUrl = face?.dataUrl ?? null
    refreshFigure(billboard)
  })
  setBillboardGender(billboard, gender)
  return billboard
}

/** Drop the clay-face listener and the painted textures when the hall is torn down. */
export function disposePriestBillboardFace(billboard: PriestBillboard) {
  billboard.stopFace()
  billboard.faced.forEach((texture) => texture.dispose())
  billboard.faced.clear()
}

export function setBillboardGender(billboard: PriestBillboard, gender: PriestGender) {
  billboard.gender = gender
  const apply = (texture: THREE.Texture) => {
    if (billboard.gender !== gender) return
    billboard.figure.material.map = facedTexture(billboard, gender) ?? texture
    billboard.figure.material.needsUpdate = true
    billboard.figure.visible = true
    layout(billboard)
  }
  const cached = billboard.textures[gender]
  if (cached) {
    apply(cached)
    return
  }
  new THREE.TextureLoader().load(URLS[gender], (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    billboard.textures[gender] = texture
    const image = texture.image as { width: number; height: number }
    if (image?.width && image?.height) billboard.aspect[gender] = image.width / image.height
    apply(texture)
  })
}


/**
 * Clay face placement on each full-body illustration, in illustration pixels.
 * The clay preview is a 256px canvas whose eyes sit at y=126 and whose centre line is x=128.
 * `scale` maps clay pixels to illustration pixels; `chinY` is where the jaw ends.
 */
const FACE_PLACE: Record<PriestGender, { cx: number; eyeY: number; scale: number; chinY: number }> = {
  male: { cx: 360, eyeY: 104.5, scale: 0.6, chinY: 186 },
  female: { cx: 322, eyeY: 120, scale: 0.55, chinY: 192 },
}

function refreshFigure(billboard: PriestBillboard) {
  const gender = billboard.gender
  const base = billboard.textures[gender]
  if (!base) return
  billboard.figure.material.map = facedTexture(billboard, gender) ?? base
  billboard.figure.material.needsUpdate = true
}

function facedTexture(billboard: PriestBillboard, gender: PriestGender): THREE.CanvasTexture | null {
  const faceUrl = billboard.faceUrl
  const base = billboard.textures[gender]
  // Clay presets read as a pale mask (curved-line eyes, smeared nose and mouth)
  // and cover the approved young priest / priestess features. Keep the illustration face.
  if (!faceUrl || !base || faceUrl) return null
  const key = `${gender}|${faceUrl}`
  const cached = billboard.faced.get(key)
  if (cached) return cached
  const image = base.image as CanvasImageSource & { width: number; height: number }
  if (!image?.width) return null
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(image, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  billboard.faced.set(key, texture)
  const clay = new Image()
  clay.onload = () => {
    try {
      paintClayFace(ctx, image, clay, gender)
      texture.needsUpdate = true
    } catch {
      /* keep the plain illustration if the composite fails */
    }
  }
  clay.src = faceUrl
  return texture
}

function paintClayFace(
  ctx: CanvasRenderingContext2D,
  base: CanvasImageSource & { width: number; height: number },
  clay: HTMLImageElement,
  gender: PriestGender,
) {
  const W = base.width
  const H = base.height
  const place = FACE_PLACE[gender]
  const s = place.scale
  const left = place.cx - 128 * s
  const top = place.eyeY - 126 * s

  // 1. Clay layer: the clay head, with its lower cheek stretched down to the jaw so the
  //    illustration's own chin and jaw shading do not show under the clay chin.
  const layer = document.createElement('canvas')
  layer.width = W
  layer.height = H
  const lctx = layer.getContext('2d', { willReadFrequently: true })!
  lctx.drawImage(clay, left, top, 256 * s, 256 * s)
  const clayBottom = top + 236 * s
  const srcY0 = top + 200 * s
  const chinY = place.chinY
  const steps = Math.ceil(chinY - srcY0)
  for (let i = 0; i < steps; i++) {
    const y = srcY0 + i
    const sy = srcY0 + (i * (clayBottom - srcY0)) / Math.max(1, chinY - srcY0)
    lctx.drawImage(layer, 0, sy, W, 1, 0, y, W, 1.2)
  }

  // 2. Face-skin mask of the illustration: keeps the clay off the 道巾, hair and background,
  //    and lets hair strands in front of the cheeks stay in front.
  const src = document.createElement('canvas')
  src.width = W
  src.height = H
  const sctx = src.getContext('2d', { willReadFrequently: true })!
  sctx.drawImage(base, 0, 0)
  const px = sctx.getImageData(0, 0, W, H).data
  const y0 = 60
  const y1 = Math.min(H, 215)
  const x0 = Math.floor(W * 0.3)
  const x1 = Math.ceil(W * 0.7)
  let mask: Uint8Array = new Uint8Array(W * H)
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * W + x) * 4
      const r = px[i]
      const g = px[i + 1]
      const b = px[i + 2]
      const a = px[i + 3]
      const lum = (r + g + b) / 3
      if (a > 128 && r > b + 18 && lum > 70 && r > 95) mask[y * W + x] = 1
    }
  }
  // Close: fill the dark eyes, brows and lips inside the face.
  mask = morph(mask, W, H, 4, true)
  mask = morph(mask, W, H, 4, false)

  const maskCanvas = document.createElement('canvas')
  maskCanvas.width = W
  maskCanvas.height = H
  const mctx = maskCanvas.getContext('2d')!
  const md = mctx.createImageData(W, H)
  for (let i = 0; i < W * H; i++) {
    md.data[i * 4] = 255
    md.data[i * 4 + 1] = 255
    md.data[i * 4 + 2] = 255
    md.data[i * 4 + 3] = mask[i] ? 255 : 0
  }
  mctx.putImageData(md, 0, 0)
  // Soft edge.
  const soft = document.createElement('canvas')
  soft.width = W
  soft.height = H
  const fctx = soft.getContext('2d')!
  fctx.filter = 'blur(2px)'
  fctx.drawImage(maskCanvas, 0, 0)
  fctx.filter = 'none'
  // Fade out under the jaw so the neck transition stays soft.
  const jawFade = 8
  fctx.globalCompositeOperation = 'destination-in'
  const grad = fctx.createLinearGradient(0, chinY, 0, chinY + jawFade)
  grad.addColorStop(0, 'rgba(0,0,0,1)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  fctx.fillStyle = grad
  fctx.fillRect(0, 0, W, H)
  fctx.globalCompositeOperation = 'source-over'

  lctx.globalCompositeOperation = 'destination-in'
  lctx.drawImage(soft, 0, 0)
  lctx.globalCompositeOperation = 'source-over'

  ctx.drawImage(layer, 0, 0)
}

/** Square max (dilate) or min (erode) filter of radius r on a binary mask. */
function morph(mask: Uint8Array, W: number, H: number, r: number, dilate: boolean): Uint8Array {
  const pass = (input: Uint8Array, horizontal: boolean) => {
    const out: Uint8Array = new Uint8Array(W * H)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let v = dilate ? 0 : 1
        for (let k = -r; k <= r; k++) {
          const xx = horizontal ? x + k : x
          const yy = horizontal ? y : y + k
          let s = 0
          if (xx >= 0 && yy >= 0 && xx < W && yy < H) s = input[yy * W + xx]
          if (dilate) v = v | s
          else v = v & s
        }
        out[y * W + x] = v
      }
    }
    return out
  }
  return pass(pass(mask, true), false)
}

function layout(billboard: PriestBillboard) {
  const h = FIGURE_HEIGHT
  const w = h * billboard.aspect[billboard.gender]
  billboard.figure.scale.set(w, h, 1)
  // Contact shadow: wide ellipse under the shoes, slightly toward the camera.
  billboard.shadow.scale.set(w * 0.7, w * 0.62, 1)
}

export function updatePriestBillboard(
  billboard: PriestBillboard,
  root: THREE.Object3D,
  camera: THREE.Camera,
  bob: number,
) {
  billboard.group.position.set(root.position.x, 0.078, root.position.z)
  billboard.group.scale.setScalar(root.scale.x)
  const dx = camera.position.x - billboard.group.position.x
  const dz = camera.position.z - billboard.group.position.z
  billboard.figure.rotation.y = Math.atan2(dx, dz)
  billboard.figure.position.y = bob
  billboard.figure.position.z = 0.02
  billboard.shadow.position.set(0, 0.004, 0.2)
}
