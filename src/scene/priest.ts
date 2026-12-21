import * as THREE from 'three'
import type { TongPhase } from '../components/QianTong'

export interface PriestRig {
  root: THREE.Group
  torso: THREE.Group
  head: THREE.Group
  leftArm: THREE.Group
  rightArm: THREE.Group
  whisk: THREE.Group
  stick: THREE.Group
  stickLabel: THREE.Mesh
  skull: THREE.Mesh
  features: THREE.Object3D[]
  skinMats: THREE.MeshStandardMaterial[]
  headCanvas: HTMLCanvasElement
  headTexture: THREE.CanvasTexture
  defaultSkin: THREE.Color
  chest: THREE.Mesh
}

export interface PriestPose {
  bow: number
  rightArm: number
  leftArm: number
  rightLift: number
  present: number
  turn: number
}

const REST_POSE: PriestPose = {
  bow: 0.02,
  rightArm: -0.28,
  leftArm: 0.34,
  rightLift: 0.08,
  present: 0,
  turn: 0.22,
}

export const PRIEST_POSES: Record<TongPhase, PriestPose> = {
  idle: REST_POSE,
  ready: { bow: 0.04, rightArm: -0.34, leftArm: 0.28, rightLift: 0.12, present: 0, turn: 0.28 },
  shaking: { bow: 0.2, rightArm: -1.15, leftArm: -0.95, rightLift: 0.55, present: 0, turn: 0.06 },
  anticipating: { bow: 0.12, rightArm: -0.82, leftArm: -0.4, rightLift: 0.35, present: 0.2, turn: 0.1 },
  drawing: { bow: 0.04, rightArm: -1.55, leftArm: -0.18, rightLift: 0.2, present: 0.72, turn: 0.02 },
  fallen: { bow: -0.02, rightArm: -2.2, leftArm: 0.22, rightLift: 0.05, present: 1, turn: -0.08 },
}

export function buildPriest(): PriestRig {
  const root = new THREE.Group()
  const torso = new THREE.Group()
  root.add(torso)

  const robeMap = clothTexture('#243656', '#1a2740', '#c9a24b')
  const robe = new THREE.MeshStandardMaterial({
    map: robeMap,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.02,
  })
  const robeInner = new THREE.MeshStandardMaterial({ color: 0x31486c, roughness: 0.7 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xd7b56a, roughness: 0.28, metalness: 0.55 })
  const sash = new THREE.MeshStandardMaterial({ color: 0x9e241c, roughness: 0.46 })
  const skin = new THREE.MeshStandardMaterial({ color: 0xe0b08c, roughness: 0.48 })
  const hair = new THREE.MeshStandardMaterial({ color: 0x161311, roughness: 0.62 })
  const shoe = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.7 })

  const skirt = new THREE.Mesh(robeGeometry(), robe)
  skirt.position.y = 0.02
  torso.add(skirt)

  for (const [x, rot] of [
    [-0.16, 0.08],
    [0.02, -0.04],
    [0.18, -0.1],
  ] as Array<[number, number]>) {
    const fold = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.72, 4, 8), robeInner)
    fold.position.set(x, 0.52, 0.28)
    fold.rotation.z = rot
    torso.add(fold)
  }

  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.018, 8, 36), gold)
  hem.rotation.x = Math.PI / 2
  hem.scale.z = 0.72
  hem.position.y = 0.06
  torso.add(hem)

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.3, 28, 20), robe)
  chest.scale.set(1.12, 0.72, 0.78)
  chest.position.set(0, 1.3, 0.01)
  torso.add(chest)

  const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.035), robeInner)
  lapelL.position.set(-0.06, 1.24, 0.26)
  lapelL.rotation.z = 0.38
  const lapelR = lapelL.clone()
  lapelR.position.x = 0.06
  lapelR.rotation.z = -0.38
  torso.add(lapelL, lapelR)

  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.38, 0.018), gold)
  frontTrim.position.set(0, 1.2, 0.28)
  torso.add(frontTrim)

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 10, 28), gold)
  collar.rotation.x = Math.PI / 2.05
  collar.position.set(0, 1.5, 0.05)
  torso.add(collar)

  const innerCollar = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.014, 8, 24), robeInner)
  innerCollar.rotation.x = Math.PI / 2.1
  innerCollar.position.set(0, 1.48, 0.06)
  torso.add(innerCollar)

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.07, 28), sash)
  belt.position.y = 1.02
  torso.add(belt)

  const sashTail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.38, 0.025), sash)
  sashTail.position.set(0.08, 0.8, 0.32)
  sashTail.rotation.z = -0.06
  torso.add(sashTail)

  const leftArm = makeArm(robe, robeInner, skin, gold, -1)
  const rightArm = makeArm(robe, robeInner, skin, gold, 1)
  torso.add(leftArm, rightArm)

  const whisk = makeWhisk(gold)
  leftArm.add(whisk)

  const stick = makeStick()
  rightArm.add(stick.group)

  const shoeL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), shoe)
  shoeL.scale.set(0.7, 0.4, 1.3)
  shoeL.position.set(-0.14, 0.04, 0.08)
  const shoeR = shoeL.clone()
  shoeR.position.x = 0.14
  torso.add(shoeL, shoeR)

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.14, 16), skin)
  neck.position.y = 1.56
  torso.add(neck)

  const head = new THREE.Group()
  head.position.y = 1.84
  torso.add(head)

  const headCanvas = document.createElement('canvas')
  headCanvas.width = 1024
  headCanvas.height = 1024
  const headTexture = new THREE.CanvasTexture(headCanvas)
  headTexture.colorSpace = THREE.SRGBColorSpace
  headTexture.anisotropy = 4
  paintDefaultFace(headCanvas)
  const headMat = new THREE.MeshStandardMaterial({ map: headTexture, roughness: 0.46 })

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.228, 48, 36), headMat)
  skull.scale.set(0.98, 1.12, 0.94)
  head.add(skull)

  addEar(head, skin, -1)
  addEar(head, skin, 1)
  addHair(head, hair)
  addCrown(head, hair, gold)

  return {
    root,
    torso,
    head,
    leftArm,
    rightArm,
    whisk,
    stick: stick.group,
    stickLabel: stick.label,
    skull,
    features: [],
    skinMats: [skin],
    headCanvas,
    headTexture,
    defaultSkin: new THREE.Color(0xe0b08c),
    chest,
  }
}

export function applyPriestLikeness(priest: PriestRig, face: HTMLCanvasElement | null, skinHex?: string) {
  if (!face) {
    paintDefaultFace(priest.headCanvas)
    priest.headTexture.needsUpdate = true
    priest.skinMats.forEach((item) => item.color.copy(priest.defaultSkin))
    return
  }
  paintLikenessFace(priest.headCanvas, face, skinHex ?? '#e0b08c')
  priest.headTexture.needsUpdate = true
  const skin = new THREE.Color(skinHex ?? '#e0b08c')
  priest.skinMats.forEach((item) => item.color.copy(skin))
}

export function applyPriestPose(
  priest: PriestRig,
  pose: PriestPose,
  time: number,
  reduceMotion: boolean,
  stickNumber?: number,
) {
  const breath = reduceMotion ? 0 : Math.sin(time * 1.35)
  priest.torso.rotation.x = pose.bow
  priest.head.rotation.x = -pose.bow * 0.35 + (reduceMotion ? 0 : Math.sin(time * 0.7) * 0.02)
  priest.head.rotation.y = reduceMotion ? 0 : Math.sin(time * 0.45) * 0.03
  priest.rightArm.rotation.x = pose.rightArm + (reduceMotion ? 0 : Math.sin(time * 1.2) * 0.02)
  priest.leftArm.rotation.x = pose.leftArm
  priest.rightArm.rotation.z = -0.18 - pose.rightLift
  priest.chest.scale.y = 0.78 + breath * 0.015
  priest.whisk.rotation.z = 0.55 + (reduceMotion ? 0 : Math.sin(time * 1.8) * 0.07)
  priest.whisk.rotation.x = reduceMotion ? 0 : Math.sin(time * 1.3) * 0.04
  priest.stick.visible = pose.present > 0.08
  priest.stick.scale.setScalar(0.55 + pose.present * 0.45)
  updateStickLabel(priest.stickLabel, stickNumber)
}

export function easePose(pose: PriestPose, target: PriestPose, amount: number) {
  pose.bow += (target.bow - pose.bow) * amount
  pose.rightArm += (target.rightArm - pose.rightArm) * amount
  pose.leftArm += (target.leftArm - pose.leftArm) * amount
  pose.rightLift += (target.rightLift - pose.rightLift) * amount
  pose.present += (target.present - pose.present) * amount
  pose.turn += (target.turn - pose.turn) * amount
}

function robeGeometry() {
  const points = [
    new THREE.Vector2(0.22, 1.2),
    new THREE.Vector2(0.32, 1.08),
    new THREE.Vector2(0.34, 0.9),
    new THREE.Vector2(0.38, 0.58),
    new THREE.Vector2(0.46, 0.24),
    new THREE.Vector2(0.52, 0.05),
    new THREE.Vector2(0.44, 0.0),
  ]
  return new THREE.LatheGeometry(points, 36)
}

function makeArm(
  robe: THREE.Material,
  robeInner: THREE.Material,
  skin: THREE.Material,
  gold: THREE.Material,
  side: number,
) {
  const arm = new THREE.Group()
  arm.position.set(side * 0.3, 1.4, 0.02)
  arm.rotation.z = side * 0.18

  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.36, 16), robe)
  upper.position.y = -0.16
  arm.add(upper)

  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.5, 18), robe)
  sleeve.position.y = -0.52
  arm.add(sleeve)

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.2, 0.055, 18), gold)
  cuff.position.y = -0.76
  arm.add(cuff)

  const lining = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.045, 16), robeInner)
  lining.position.y = -0.8
  arm.add(lining)

  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), skin)
  palm.scale.set(0.85, 1.05, 0.55)
  palm.position.set(0, -0.88, 0.02)
  arm.add(palm)

  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), skin)
  thumb.scale.set(0.7, 1.2, 0.7)
  thumb.position.set(side * -0.045, -0.86, 0.04)
  arm.add(thumb)
  return arm
}

function makeWhisk(gold: THREE.Material) {
  const whisk = new THREE.Group()
  whisk.position.set(0.01, -0.9, 0.05)
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.38, 10), gold)
  handle.position.y = -0.12
  whisk.add(handle)
  const strands = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.9 })
  for (let i = 0; i < 28; i += 1) {
    const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.007, 0.46, 5), strands)
    const spread = (i - 13.5) * 0.009
    strand.position.set(spread, -0.5, Math.abs(spread) * 0.35)
    strand.rotation.z = spread * 1.8
    strand.rotation.x = (i % 3) * 0.04
    whisk.add(strand)
  }
  return whisk
}

function makeStick() {
  const group = new THREE.Group()
  group.position.set(0.01, -0.66, 0.1)
  group.rotation.z = -0.2
  group.visible = false
  const bamboo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.026, 0.86, 12),
    new THREE.MeshStandardMaterial({ color: 0xe7cb82, roughness: 0.42 }),
  )
  group.add(bamboo)
  const tip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.1, 12),
    new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.38 }),
  )
  tip.position.y = 0.4
  group.add(tip)

  const labelCanvas = document.createElement('canvas')
  labelCanvas.width = 64
  labelCanvas.height = 64
  const texture = new THREE.CanvasTexture(labelCanvas)
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.13, 0.13),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true }),
  )
  label.position.set(0, 0.02, 0.03)
  group.add(label)
  return { group, label }
}

function updateStickLabel(label: THREE.Mesh, stickNumber?: number) {
  const material = label.material
  if (!(material instanceof THREE.MeshBasicMaterial) || !material.map) return
  const texture = material.map
  const canvas = texture.image as HTMLCanvasElement
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const text = stickNumber ? String(stickNumber) : ''
  if (canvas.dataset.value === text) return
  canvas.dataset.value = text
  ctx.clearRect(0, 0, 64, 64)
  ctx.fillStyle = '#5a1a14'
  ctx.font = 'bold 30px serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 32, 34)
  texture.needsUpdate = true
}

function addEar(head: THREE.Group, skin: THREE.Material, side: number) {
  const ear = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), skin)
  ear.scale.set(0.36, 0.92, 0.52)
  ear.position.set(side * 0.22, -0.02, 0.0)
  head.add(ear)
}

function addHair(head: THREE.Group, hair: THREE.Material) {
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.232, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.2),
    hair,
  )
  cap.scale.set(1.0, 0.96, 0.98)
  cap.position.set(0, 0.03, -0.01)
  head.add(cap)

  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.09, 18, 14), hair)
  bun.scale.set(1.05, 0.82, 0.95)
  bun.position.set(0, 0.2, -0.02)
  head.add(bun)

  const back = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), hair)
  back.scale.set(1.02, 0.86, 0.62)
  back.position.set(0, -0.01, -0.12)
  head.add(back)

  const sideL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), hair)
  sideL.scale.set(0.42, 1.05, 0.62)
  sideL.position.set(-0.2, 0.02, -0.01)
  const sideR = sideL.clone()
  sideR.position.x = 0.2
  head.add(sideL, sideR)
}

function addCrown(head: THREE.Group, hair: THREE.Material, gold: THREE.Material) {
  const crown = new THREE.Group()
  crown.position.set(0, 0.28, -0.02)

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.1, 20), hair)
  crown.add(base)

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.014, 8, 24), gold)
  band.rotation.x = Math.PI / 2
  band.position.y = -0.01
  crown.add(band)

  const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.086, 0.2, 14), hair)
  peak.position.y = 0.14
  crown.add(peak)

  const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), gold)
  lotus.position.y = 0.26
  crown.add(lotus)

  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 8), gold)
  pin.rotation.z = Math.PI / 2
  pin.position.y = 0.07
  crown.add(pin)

  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.016), gold)
  wingL.position.set(-0.14, 0.03, 0.02)
  wingL.rotation.z = 0.45
  const wingR = wingL.clone()
  wingR.position.x = 0.14
  wingR.rotation.z = -0.45
  crown.add(wingL, wingR)

  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.042, 0.016), gold)
  plaque.position.set(0, 0.015, 0.12)
  crown.add(plaque)
  head.add(crown)
}

function clothTexture(base: string, shade: string, trim: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  if (!ctx) return texture
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 256, 256)
  for (let x = 0; x < 256; x += 7) {
    ctx.fillStyle = x % 14 === 0 ? shade : 'rgba(255,255,255,0.03)'
    ctx.fillRect(x, 0, 2, 256)
  }
  ctx.strokeStyle = trim
  ctx.globalAlpha = 0.18
  ctx.lineWidth = 2
  for (let y = 18; y < 256; y += 36) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(64, y + 8, 160, y - 8, 256, y + 4)
    ctx.stroke()
  }
  texture.needsUpdate = true
  return texture
}

function paintDefaultFace(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = canvas.width
  ctx.fillStyle = '#c99574'
  ctx.fillRect(0, 0, size, size)

  const cx = size * 0.25
  const cy = size * 0.6
  const glow = ctx.createRadialGradient(cx, cy - 28, 16, cx, cy + 8, size * 0.3)
  glow.addColorStop(0, '#f6d4b8')
  glow.addColorStop(0.55, '#e4b494')
  glow.addColorStop(1, '#c99574')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.ellipse(cx, cy, size * 0.2, size * 0.24, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = 'rgba(92, 58, 46, 0.16)'
  ctx.beginPath()
  ctx.ellipse(cx, cy + size * 0.16, size * 0.09, size * 0.035, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = 'rgba(186, 118, 96, 0.22)'
  ctx.beginPath()
  ctx.ellipse(cx - size * 0.07, cy + size * 0.03, size * 0.034, size * 0.02, 0, 0, Math.PI * 2)
  ctx.ellipse(cx + size * 0.07, cy + size * 0.03, size * 0.034, size * 0.02, 0, 0, Math.PI * 2)
  ctx.fill()

  drawBrow(ctx, cx - size * 0.062, cy - size * 0.058, -1)
  drawBrow(ctx, cx + size * 0.062, cy - size * 0.058, 1)
  drawEye(ctx, cx - size * 0.058, cy - size * 0.006)
  drawEye(ctx, cx + size * 0.058, cy - size * 0.006)

  ctx.strokeStyle = 'rgba(132, 82, 64, 0.8)'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.moveTo(cx, cy + size * 0.01)
  ctx.quadraticCurveTo(cx + 10, cy + size * 0.05, cx, cy + size * 0.07)
  ctx.stroke()
  ctx.fillStyle = 'rgba(110, 68, 54, 0.55)'
  ctx.beginPath()
  ctx.ellipse(cx - 14, cy + size * 0.072, 8, 4.5, 0, 0, Math.PI * 2)
  ctx.ellipse(cx + 14, cy + size * 0.072, 8, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#a85d56'
  ctx.beginPath()
  ctx.ellipse(cx, cy + size * 0.112, size * 0.042, size * 0.016, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(110, 58, 52, 0.7)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(cx - size * 0.038, cy + size * 0.11)
  ctx.quadraticCurveTo(cx, cy + size * 0.122, cx + size * 0.038, cy + size * 0.11)
  ctx.stroke()

  ctx.fillStyle = 'rgba(28, 22, 18, 0.18)'
  ctx.beginPath()
  ctx.ellipse(cx, cy - size * 0.145, size * 0.15, size * 0.04, 0, 0, Math.PI * 2)
  ctx.fill()
}

function drawBrow(ctx: CanvasRenderingContext2D, x: number, y: number, side: number) {
  ctx.strokeStyle = '#2c241e'
  ctx.lineWidth = 11
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x - 50, y + side * 4)
  ctx.quadraticCurveTo(x, y - 12, x + 52, y + 2)
  ctx.stroke()
}

function drawEye(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#f7f3ec'
  ctx.beginPath()
  ctx.ellipse(x, y, 38, 18, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#3b2c24'
  ctx.beginPath()
  ctx.ellipse(x, y + 1, 13, 14, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#100e0c'
  ctx.beginPath()
  ctx.arc(x, y + 1, 6.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.95)'
  ctx.beginPath()
  ctx.arc(x - 4, y - 4, 3, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#1c1612'
  ctx.lineWidth = 3.2
  ctx.beginPath()
  ctx.ellipse(x, y, 38, 18, 0, Math.PI * 1.02, Math.PI * 1.98)
  ctx.stroke()
}

function paintLikenessFace(canvas: HTMLCanvasElement, face: HTMLCanvasElement, skin: string) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = canvas.width
  ctx.fillStyle = skin
  ctx.fillRect(0, 0, size, size)

  const faceW = size * 0.42
  const faceH = size * 0.48
  const cx = size * 0.25
  const cy = size * 0.6

  const layer = document.createElement('canvas')
  layer.width = size
  layer.height = size
  const layerCtx = layer.getContext('2d')
  if (!layerCtx) return
  layerCtx.drawImage(face, cx - faceW / 2, cy - faceH * 0.5, faceW, faceH)
  layerCtx.globalCompositeOperation = 'destination-in'
  const mask = layerCtx.createRadialGradient(cx, cy, faceW * 0.28, cx, cy, faceW * 0.46)
  mask.addColorStop(0, 'rgba(0,0,0,1)')
  mask.addColorStop(0.82, 'rgba(0,0,0,1)')
  mask.addColorStop(1, 'rgba(0,0,0,0)')
  layerCtx.fillStyle = mask
  layerCtx.beginPath()
  layerCtx.ellipse(cx, cy, faceW * 0.46, faceH * 0.48, 0, 0, Math.PI * 2)
  layerCtx.fill()
  ctx.drawImage(layer, 0, 0)
}
