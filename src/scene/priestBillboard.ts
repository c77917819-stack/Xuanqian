import * as THREE from 'three'
import type { PriestGender } from '../lib/priestGender'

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
  }
  setBillboardGender(billboard, gender)
  return billboard
}

export function setBillboardGender(billboard: PriestBillboard, gender: PriestGender) {
  billboard.gender = gender
  const apply = (texture: THREE.Texture) => {
    if (billboard.gender !== gender) return
    billboard.figure.material.map = texture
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
