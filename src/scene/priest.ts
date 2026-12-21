import * as THREE from 'three'
import type { TongPhase } from '../components/QianTong'

export interface LikenessEyes {
  left: { x: number; y: number }
  right: { x: number; y: number }
}

export interface PriestRig {
  root: THREE.Group
  torso: THREE.Group
  head: THREE.Group
  leftArm: THREE.Group
  rightArm: THREE.Group
  whisk: THREE.Group
  stick: THREE.Group
  stickLabel: THREE.Mesh
  incense: THREE.Group
  incenseTips: THREE.Mesh[]
  scroll: THREE.Group
  skull: THREE.Mesh
  features: THREE.Object3D[]
  lids: THREE.Mesh[]
  skinMats: THREE.MeshStandardMaterial[]
  headCanvas: HTMLCanvasElement
  headTexture: THREE.CanvasTexture
  defaultSkin: THREE.Color
  chest: THREE.Mesh
  skirt: THREE.Mesh
}

export interface PriestPose {
  bow: number
  rightArm: number
  leftArm: number
  rightLift: number
  present: number
  turn: number
  sit: number
  incense: number
  scroll: number
}

const REST_POSE: PriestPose = {
  bow: 0.02,
  rightArm: -0.22,
  leftArm: 0.28,
  rightLift: 0.06,
  present: 0,
  turn: 0.06,
  sit: 0,
  incense: 0,
  scroll: 0,
}

export const PRIEST_POSES: Record<TongPhase, PriestPose> = {
  idle: { ...REST_POSE, bow: 0.08, rightArm: -0.18, leftArm: 0.22, rightLift: 0.04, turn: 0.04 },
  ready: { ...REST_POSE, bow: 0.03, rightArm: -0.28, leftArm: 0.24, rightLift: 0.1, turn: 0.08 },
  incense: {
    bow: 0.12,
    rightArm: -1.55,
    leftArm: -0.35,
    rightLift: 0.55,
    present: 0,
    turn: 0.02,
    sit: 0,
    incense: 1,
    scroll: 0,
  },
  meditating: {
    bow: 0.08,
    rightArm: -0.72,
    leftArm: -0.72,
    rightLift: 0.22,
    present: 0,
    turn: 0,
    sit: 0.55,
    incense: 0,
    scroll: 0,
  },
  shaking: { bow: 0.16, rightArm: -1.05, leftArm: -0.88, rightLift: 0.48, present: 0, turn: 0.05, sit: 0, incense: 0, scroll: 0 },
  anticipating: { bow: 0.1, rightArm: -0.74, leftArm: -0.36, rightLift: 0.3, present: 0.18, turn: 0.08, sit: 0, incense: 0, scroll: 0 },
  drawing: { bow: 0.03, rightArm: -1.42, leftArm: -0.14, rightLift: 0.16, present: 0.7, turn: 0.02, sit: 0, incense: 0, scroll: 0 },
  fallen: { bow: -0.02, rightArm: -2.05, leftArm: 0.18, rightLift: 0.04, present: 1, turn: -0.06, sit: 0, incense: 0, scroll: 0.15 },
  reading: { bow: 0.04, rightArm: -1.1, leftArm: -0.85, rightLift: 0.4, present: 0.35, turn: 0.05, sit: 0, incense: 0, scroll: 1 },
}

const HEAD_RADIUS = 0.186
const HEAD_Y_SCALE = 1.24
const EYE_X = 0.058
const EYE_Y = 0.02
const DEFAULT_SKIN = '#e0b394'

export function buildPriest(): PriestRig {
  const root = new THREE.Group()
  const torso = new THREE.Group()
  root.add(torso)

  const robeMap = clothTexture('#1e3a6e', '#142848', '#c9a24b')
  const robe = new THREE.MeshPhysicalMaterial({
    map: robeMap,
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.03,
    sheen: 0.7,
    sheenColor: new THREE.Color(0x9eb0d0),
    sheenRoughness: 0.42,
  })
  const robeInner = new THREE.MeshStandardMaterial({ color: 0x2a4a78, roughness: 0.66 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xd7b56a, roughness: 0.28, metalness: 0.68 })
  const sash = new THREE.MeshPhysicalMaterial({
    color: 0x9c241c,
    roughness: 0.4,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xe3947c),
  })
  const skin = new THREE.MeshPhysicalMaterial({
    color: 0xe0b394,
    roughness: 0.48,
    sheen: 0.28,
    sheenColor: new THREE.Color(0xffe0cc),
    sheenRoughness: 0.5,
  })
  const hairMap = hairTexture()
  const hair = new THREE.MeshPhysicalMaterial({
    map: hairMap,
    color: 0xffffff,
    roughness: 0.42,
    sheen: 0.55,
    sheenColor: new THREE.Color(0x6a5348),
    sheenRoughness: 0.35,
  })
  const lacquer = new THREE.MeshPhysicalMaterial({
    color: 0x161310,
    roughness: 0.28,
    metalness: 0.18,
    clearcoat: 0.45,
    clearcoatRoughness: 0.3,
  })
  const shoe = new THREE.MeshStandardMaterial({ color: 0x14110f, roughness: 0.55 })

  const skirt = new THREE.Mesh(robeGeometry(), robe)
  skirt.position.y = 0.02
  torso.add(skirt)
  addRobePanels(torso, robe, gold)

  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.012, 10, 56), gold)
  hem.rotation.x = Math.PI / 2
  hem.scale.z = 0.78
  hem.position.y = 0.05
  torso.add(hem)

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.26, 36, 24), robe)
  chest.scale.set(1.22, 0.82, 0.74)
  chest.position.set(0, 1.3, 0.01)
  torso.add(chest)

  const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), robe)
  shoulderL.scale.set(1.2, 0.7, 0.95)
  shoulderL.position.set(-0.27, 1.42, 0.01)
  const shoulderR = shoulderL.clone()
  shoulderR.position.x = 0.27
  torso.add(shoulderL, shoulderR)

  addCrossCollar(torso, robe, robeInner, gold)

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.345, 0.07, 36), sash)
  belt.position.y = 1.02
  torso.add(belt)
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), sash)
  knot.scale.set(1.35, 0.78, 0.72)
  knot.position.set(0.015, 1.0, 0.33)
  torso.add(knot)
  const sashTail = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.4, 0.016), sash)
  sashTail.position.set(0.06, 0.78, 0.32)
  sashTail.rotation.z = -0.06
  torso.add(sashTail)
  const sashTailB = sashTail.clone()
  sashTailB.position.set(-0.015, 0.76, 0.315)
  sashTailB.rotation.z = 0.09
  torso.add(sashTailB)

  const leftArm = makeArm(robe, robeInner, skin, gold, -1)
  const rightArm = makeArm(robe, robeInner, skin, gold, 1)
  torso.add(leftArm, rightArm)

  const whisk = makeWhisk(gold)
  leftArm.add(whisk)

  const stick = makeStick()
  rightArm.add(stick.group)

  const incense = makeIncense()
  rightArm.add(incense.group)

  const scroll = makeScroll()
  leftArm.add(scroll)

  const shoeL = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 12), shoe)
  shoeL.scale.set(0.7, 0.36, 1.4)
  shoeL.position.set(-0.12, 0.032, 0.1)
  const shoeR = shoeL.clone()
  shoeR.position.x = 0.12
  torso.add(shoeL, shoeR)

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.07, 0.12, 20), skin)
  neck.position.y = 1.54
  torso.add(neck)

  const head = new THREE.Group()
  head.position.y = 1.76
  torso.add(head)

  const headCanvas = document.createElement('canvas')
  headCanvas.width = 1024
  headCanvas.height = 1024
  const headTexture = new THREE.CanvasTexture(headCanvas)
  headTexture.colorSpace = THREE.SRGBColorSpace
  headTexture.anisotropy = 8
  headTexture.minFilter = THREE.LinearFilter
  headTexture.magFilter = THREE.LinearFilter
  headTexture.generateMipmaps = false
  paintDefaultFace(headCanvas, DEFAULT_SKIN)
  const headMat = new THREE.MeshPhysicalMaterial({
    map: headTexture,
    roughness: 0.46,
    sheen: 0.12,
    sheenColor: new THREE.Color(0xffe4d4),
    sheenRoughness: 0.55,
  })

  const skull = new THREE.Mesh(sculptHead(), headMat)
  head.add(skull)

  addEar(head, skin, -1)
  addEar(head, skin, 1)

  const features = new THREE.Group()
  const lids = addFaceFeatures(features)
  head.add(features)

  addHair(head, hair)
  addCrown(head, lacquer, hair, gold)

  return {
    root,
    torso,
    head,
    leftArm,
    rightArm,
    whisk,
    stick: stick.group,
    stickLabel: stick.label,
    incense: incense.group,
    incenseTips: incense.tips,
    scroll,
    skull,
    features: [features],
    lids,
    skinMats: [skin],
    headCanvas,
    headTexture,
    defaultSkin: new THREE.Color(DEFAULT_SKIN),
    chest,
    skirt,
  }
}

export function applyPriestLikeness(
  priest: PriestRig,
  face: HTMLCanvasElement | null,
  skinHex?: string,
  eyes?: LikenessEyes | null,
) {
  const showFeatures = !face
  priest.features.forEach((item) => {
    item.visible = showFeatures
  })
  if (!face) {
    paintDefaultFace(priest.headCanvas, DEFAULT_SKIN)
    priest.headTexture.needsUpdate = true
    priest.skinMats.forEach((item) => item.color.copy(priest.defaultSkin))
    return
  }
  const skin = skinHex ?? '#e0b08c'
  paintLikenessFace(priest.headCanvas, face, skin, eyes ?? null)
  priest.headTexture.needsUpdate = true
  const tone = new THREE.Color(skin)
  priest.skinMats.forEach((item) => item.color.copy(tone))
}

export function applyPriestPose(
  priest: PriestRig,
  pose: PriestPose,
  time: number,
  reduceMotion: boolean,
  stickNumber?: number,
) {
  const breath = reduceMotion ? 0 : Math.sin(time * 1.35)
  const sit = pose.sit
  priest.torso.rotation.x = pose.bow + sit * 0.35
  priest.root.position.y = 0.02 - sit * 0.28
  priest.skirt.scale.y = 1 - sit * 0.12
  priest.skirt.scale.x = 1 + sit * 0.08
  priest.skirt.scale.z = 1 + sit * 0.06
  priest.head.rotation.x = -pose.bow * 0.35 + (reduceMotion ? 0 : Math.sin(time * 0.7) * 0.018)
  priest.head.rotation.y = reduceMotion ? 0 : Math.sin(time * 0.45) * 0.028
  priest.rightArm.rotation.x = pose.rightArm + (reduceMotion ? 0 : Math.sin(time * 1.2) * 0.018)
  priest.leftArm.rotation.x = pose.leftArm + (reduceMotion ? 0 : Math.sin(time * 1.05 + 0.4) * 0.012)
  priest.rightArm.rotation.z = -0.16 - pose.rightLift
  priest.leftArm.rotation.z = 0.16 + pose.rightLift * 0.35 * sit
  priest.chest.scale.y = 0.82 + breath * 0.018
  priest.whisk.visible = pose.incense < 0.2 && pose.scroll < 0.5
  priest.whisk.rotation.z = 0.55 + (reduceMotion ? 0 : Math.sin(time * 1.8) * 0.06)
  priest.whisk.rotation.x = reduceMotion ? 0 : Math.sin(time * 1.3) * 0.035
  priest.stick.visible = pose.present > 0.08 && pose.scroll < 0.6
  priest.stick.scale.setScalar(0.55 + pose.present * 0.45)
  priest.incense.visible = pose.incense > 0.08
  priest.incense.scale.setScalar(0.6 + pose.incense * 0.45)
  priest.incense.rotation.x = -0.4 - pose.incense * 0.5
  priest.incenseTips.forEach((tip, index) => {
    const mat = tip.material as THREE.MeshBasicMaterial
    mat.opacity = 0.55 + Math.sin(time * 10 + index) * 0.25
    tip.scale.y = 0.9 + Math.sin(time * 12 + index) * 0.2
  })
  priest.scroll.visible = pose.scroll > 0.08
  priest.scroll.scale.set(0.3 + pose.scroll * 0.7, 0.3 + pose.scroll * 0.7, 0.3 + pose.scroll * 0.7)
  priest.scroll.rotation.z = -0.2 + pose.scroll * 0.15
  const blink = !reduceMotion && priest.features[0]?.visible && Math.sin(time * 0.85) > 0.992
  priest.lids.forEach((lid) => {
    lid.scale.y = blink ? 1 : 0.08
    lid.visible = blink
  })
  updateStickLabel(priest.stickLabel, stickNumber)
}

export function easePose(pose: PriestPose, target: PriestPose, amount: number) {
  pose.bow += (target.bow - pose.bow) * amount
  pose.rightArm += (target.rightArm - pose.rightArm) * amount
  pose.leftArm += (target.leftArm - pose.leftArm) * amount
  pose.rightLift += (target.rightLift - pose.rightLift) * amount
  pose.present += (target.present - pose.present) * amount
  pose.turn += (target.turn - pose.turn) * amount
  pose.sit += (target.sit - pose.sit) * amount
  pose.incense += (target.incense - pose.incense) * amount
  pose.scroll += (target.scroll - pose.scroll) * amount
}

function sculptHead() {
  const geometry = new THREE.SphereGeometry(HEAD_RADIUS, 72, 56)
  const position = geometry.attributes.position
  for (let i = 0; i < position.count; i += 1) {
    let x = position.getX(i)
    let y = position.getY(i)
    let z = position.getZ(i)
    const ny = y / HEAD_RADIUS
    const front = Math.max(0, z / HEAD_RADIUS)
    const ax = Math.abs(x)

    if (ny < -0.02) {
      const jaw = Math.min(1, (-0.02 - ny) / 0.98)
      x *= 1 - jaw * 0.26
      z *= 1 - jaw * 0.05
    }
    if (ny < -0.62) {
      const chin = Math.min(1, (-0.62 - ny) / 0.38)
      y += HEAD_RADIUS * 0.045 * chin
      z += HEAD_RADIUS * 0.03 * chin * front
    }
    if (ny > 0.35) x *= 1.015
    if (z < 0) z *= 0.92

    if (front > 0.28 && ny > 0.1 && ny < 0.36) z += 0.01 * front
    if (front > 0.42 && ax > 0.028 && ax < 0.078 && ny > -0.02 && ny < 0.1) {
      z -= 0.01 * front
    }
    if (front > 0.22 && ax > 0.055 && ny > -0.2 && ny < 0.08) {
      x += Math.sign(x) * 0.006
      z += 0.005 * front
    }
    if (front > 0.5 && ax < 0.028 && ny > -0.2 && ny < 0.14) {
      const ridge = 1 - ax / 0.028
      z += (ny > -0.04 ? 0.016 : 0.026) * ridge * front
    }
    if (front > 0.45 && ny < -0.16 && ny > -0.28 && ax < 0.04) z += 0.007
    if (front > 0.35 && ny < -0.34 && ny > -0.5 && ax < 0.045) z += 0.006

    position.setXYZ(i, x, y * HEAD_Y_SCALE, z)
  }
  geometry.computeVertexNormals()
  return geometry
}

function addFaceFeatures(features: THREE.Group) {
  const white = new THREE.MeshStandardMaterial({ color: 0xf6f1ea, roughness: 0.32 })
  const iris = new THREE.MeshStandardMaterial({ color: 0x3c2a22, roughness: 0.3 })
  const pupil = new THREE.MeshStandardMaterial({ color: 0x0c0a09, roughness: 0.24 })
  const lidMat = new THREE.MeshStandardMaterial({ color: 0xd4a488, roughness: 0.5 })
  const lids: THREE.Mesh[] = []
  const eyeZ = frontZ(EYE_X, EYE_Y) - 0.004

  for (const side of [-1, 1]) {
    const eye = new THREE.Group()
    eye.position.set(side * EYE_X, EYE_Y * HEAD_Y_SCALE, eyeZ)
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.032, 18, 14), white)
    sclera.scale.set(1.32, 0.78, 0.38)
    eye.add(sclera)
    const irisMesh = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 12), iris)
    irisMesh.position.z = 0.011
    eye.add(irisMesh)
    const pupilMesh = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 8), pupil)
    pupilMesh.position.z = 0.018
    eye.add(pupilMesh)
    const highlight = new THREE.Mesh(
      new THREE.SphereGeometry(0.003, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    )
    highlight.position.set(-0.003, 0.003, 0.018)
    eye.add(highlight)
    features.add(eye)

    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), lidMat)
    lid.scale.set(1.2, 0.38, 0.4)
    lid.position.set(side * EYE_X, EYE_Y * HEAD_Y_SCALE + 0.004, eyeZ + 0.008)
    lid.visible = false
    features.add(lid)
    lids.push(lid)
  }
  return lids
}

function frontZ(x: number, y: number) {
  return Math.sqrt(Math.max(0.0001, HEAD_RADIUS * HEAD_RADIUS - x * x - y * y))
}

function robeGeometry() {
  const points = [
    new THREE.Vector2(0.18, 1.2),
    new THREE.Vector2(0.28, 1.1),
    new THREE.Vector2(0.31, 0.94),
    new THREE.Vector2(0.34, 0.64),
    new THREE.Vector2(0.42, 0.3),
    new THREE.Vector2(0.52, 0.05),
    new THREE.Vector2(0.44, 0.0),
  ]
  const geometry = new THREE.LatheGeometry(points, 64)
  const position = geometry.attributes.position
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    const radius = Math.hypot(x, z)
    if (radius < 0.05) continue
    const angle = Math.atan2(x, z)
    const fold = Math.sin(angle * 9) * 0.016 * THREE.MathUtils.clamp((1.05 - y) / 0.9, 0.15, 1)
    position.setXYZ(i, x + (x / radius) * fold, y, z + (z / radius) * fold)
  }
  geometry.computeVertexNormals()
  return geometry
}

function addRobePanels(torso: THREE.Group, robe: THREE.Material, gold: THREE.Material) {
  const front = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.02), robe)
  front.position.set(0.01, 0.62, 0.3)
  torso.add(front)
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.68, 0.012), gold)
  edge.position.set(0.1, 0.62, 0.312)
  torso.add(edge)
}

function addCrossCollar(
  torso: THREE.Group,
  robe: THREE.Material,
  inner: THREE.Material,
  gold: THREE.Material,
) {
  const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.024), robe)
  lapelL.position.set(-0.05, 1.24, 0.23)
  lapelL.rotation.z = 0.46
  const lapelR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.024), robe)
  lapelR.position.set(0.065, 1.22, 0.245)
  lapelR.rotation.z = -0.52
  torso.add(lapelL, lapelR)

  const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.4, 0.01), gold)
  trimL.position.set(-0.008, 1.24, 0.246)
  trimL.rotation.z = 0.46
  const trimR = trimL.clone()
  trimR.position.set(0.018, 1.22, 0.26)
  trimR.rotation.z = -0.52
  torso.add(trimL, trimR)

  const innerCollar = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.014, 10, 28), inner)
  innerCollar.rotation.x = Math.PI / 2.15
  innerCollar.position.set(0, 1.48, 0.04)
  torso.add(innerCollar)
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.012, 10, 28), gold)
  collar.rotation.x = Math.PI / 2.08
  collar.position.set(0, 1.5, 0.038)
  torso.add(collar)
}

function makeArm(
  robe: THREE.Material,
  robeInner: THREE.Material,
  skin: THREE.Material,
  gold: THREE.Material,
  side: number,
) {
  const arm = new THREE.Group()
  arm.position.set(side * 0.29, 1.4, 0.02)
  arm.rotation.z = side * 0.14

  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.09, 0.3, 20), robe)
  upper.position.y = -0.13
  arm.add(upper)

  const sleeve = new THREE.Mesh(sleeveGeometry(), robe)
  sleeve.position.y = -0.28
  arm.add(sleeve)

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.2, 0.036, 24), gold)
  cuff.position.y = -0.78
  arm.add(cuff)
  const lining = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.168, 0.03, 20), robeInner)
  lining.position.y = -0.81
  arm.add(lining)

  addHand(arm, skin, side)
  return arm
}

function sleeveGeometry() {
  const geometry = new THREE.CylinderGeometry(0.1, 0.2, 0.54, 28, 6, false)
  const position = geometry.attributes.position
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    const radius = Math.hypot(x, z)
    if (radius < 0.02) continue
    const angle = Math.atan2(x, z)
    const fold = Math.sin(angle * 6 + y * 4) * 0.01
    position.setXYZ(i, x + (x / radius) * fold, y, z + (z / radius) * fold)
  }
  geometry.computeVertexNormals()
  return geometry
}

function addHand(arm: THREE.Group, skin: THREE.Material, side: number) {
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), skin)
  palm.scale.set(0.92, 1.15, 0.48)
  palm.position.set(0, -0.88, 0.018)
  arm.add(palm)

  for (let i = 0; i < 4; i += 1) {
    const finger = new THREE.Group()
    finger.position.set((i - 1.5) * 0.022, -0.93, 0.026)
    const base = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.028, 3, 6), skin)
    base.rotation.x = 0.35
    finger.add(base)
    const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.02, 3, 6), skin)
    tip.position.set(0, -0.028, 0.012)
    tip.rotation.x = 0.7
    finger.add(tip)
    arm.add(finger)
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.034, 3, 6), skin)
  thumb.position.set(side * -0.046, -0.875, 0.03)
  thumb.rotation.z = side * 0.85
  thumb.rotation.x = 0.35
  arm.add(thumb)
}


function makeIncense() {
  const group = new THREE.Group()
  group.position.set(0.02, -0.92, 0.06)
  group.visible = false
  const wood = new THREE.MeshStandardMaterial({ color: 0xc4a574, roughness: 0.55 })
  const tips: THREE.Mesh[] = []
  for (let i = 0; i < 3; i += 1) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.42, 6), wood)
    stick.position.set((i - 1) * 0.014, -0.12, 0.01)
    stick.rotation.z = (i - 1) * 0.04
    group.add(stick)
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.8 }),
    )
    tip.position.set((i - 1) * 0.014, 0.1, 0.01)
    group.add(tip)
    tips.push(tip)
  }
  return { group, tips }
}

function makeScroll() {
  const group = new THREE.Group()
  group.position.set(-0.02, -0.88, 0.05)
  group.visible = false
  const paper = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.28),
    new THREE.MeshStandardMaterial({ color: 0xf0e2c8, roughness: 0.7, side: THREE.DoubleSide }),
  )
  paper.rotation.y = 0.15
  group.add(paper)
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x6b3a22, roughness: 0.45 })
  for (const y of [-0.15, 0.15]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.46, 8), rodMat)
    rod.rotation.z = Math.PI / 2
    rod.position.y = y
    group.add(rod)
  }
  return group
}

function makeWhisk(gold: THREE.Material) {
  const whisk = new THREE.Group()
  whisk.position.set(0.01, -0.9, 0.05)
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.38, 10), gold)
  handle.position.y = -0.12
  whisk.add(handle)
  const strands = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.88 })
  for (let i = 0; i < 36; i += 1) {
    const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.006, 0.5, 5), strands)
    const spread = (i - 17.5) * 0.0075
    strand.position.set(spread, -0.5, Math.abs(spread) * 0.32)
    strand.rotation.z = spread * 1.7
    strand.rotation.x = (i % 3) * 0.035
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
  const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), skin)
  ear.scale.set(0.32, 1.05, 0.52)
  ear.position.set(side * 0.176, -0.008, -0.004)
  head.add(ear)
  const inner = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xc48474, roughness: 0.55 }),
  )
  inner.scale.set(0.28, 0.72, 0.32)
  inner.position.set(side * 0.182, -0.008, 0.01)
  head.add(inner)
}

function addHair(head: THREE.Group, hair: THREE.Material) {
  const shell = new THREE.SphereGeometry(0.196, 56, 32, 0, Math.PI * 2, 0, Math.PI * 0.5)
  const position = shell.attributes.position
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i)
    let y = position.getY(i)
    const z = position.getZ(i)
    if (z > 0.01) {
      const hairline = 0.098 + Math.sin(x * 28) * 0.005 + Math.max(0, Math.abs(x) - 0.05) * 0.28
      if (y < hairline) y = hairline + 0.004
    }
    const strand = 1 + Math.sin(x * 48 + z * 30) * 0.012
    position.setXYZ(i, x * strand, y * HEAD_Y_SCALE * 1.01, z * strand)
  }
  shell.computeVertexNormals()
  const cap = new THREE.Mesh(shell, hair)
  cap.position.set(0, 0.012, -0.008)
  head.add(cap)

  const back = new THREE.Mesh(new THREE.SphereGeometry(0.162, 28, 20), hair)
  back.scale.set(1.05, 1.12, 0.62)
  back.position.set(0, -0.015, -0.095)
  head.add(back)

  const nape = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.08, 4, 10), hair)
  nape.position.set(0, -0.125, -0.085)
  head.add(nape)

  for (const side of [-1, 1]) {
    const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.11, 4, 8), hair)
    lock.position.set(side * 0.158, -0.005, 0.018)
    lock.rotation.z = side * 0.16
    head.add(lock)
  }

  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.066, 22, 16), hair)
  bun.scale.set(1.05, 0.82, 0.95)
  bun.position.set(0, 0.188, -0.01)
  head.add(bun)
}

function addCrown(head: THREE.Group, lacquer: THREE.Material, hair: THREE.Material, gold: THREE.Material) {
  const crown = new THREE.Group()
  crown.position.set(0, 0.272, -0.008)

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.098, 0.07, 8), lacquer)
  crown.add(base)
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.008, 8, 28), gold)
  band.rotation.x = Math.PI / 2
  band.position.y = -0.02
  crown.add(band)

  const tier = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.055, 8), lacquer)
  tier.position.y = 0.055
  crown.add(tier)
  const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.006, 8, 20), gold)
  ridge.rotation.x = Math.PI / 2
  ridge.position.y = 0.078
  crown.add(ridge)

  const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.034, 0.08, 10), lacquer)
  peak.position.y = 0.12
  crown.add(peak)
  const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), gold)
  lotus.position.y = 0.168
  crown.add(lotus)

  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.26, 8), gold)
  pin.rotation.z = Math.PI / 2
  pin.position.y = 0.04
  crown.add(pin)

  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.01), gold)
  wingL.position.set(-0.1, 0.012, 0.016)
  wingL.rotation.z = 0.42
  const wingR = wingL.clone()
  wingR.position.x = 0.1
  wingR.rotation.z = -0.42
  crown.add(wingL, wingR)

  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.03, 0.01), gold)
  plaque.position.set(0, 0.006, 0.09)
  crown.add(plaque)

  const bunHint = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), hair)
  bunHint.position.set(0, -0.01, -0.04)
  crown.add(bunHint)
  head.add(crown)
}

function clothTexture(base: string, shade: string, trim: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.repeat.set(2, 2)
  if (!ctx) return texture
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 512, 512)
  for (let x = 0; x < 512; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? shade : 'rgba(255,255,255,0.03)'
    ctx.fillRect(x, 0, 1.2, 512)
  }
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = 'rgba(0,0,0,0.045)'
    ctx.fillRect(0, y, 512, 1)
  }
  ctx.strokeStyle = trim
  ctx.globalAlpha = 0.14
  ctx.lineWidth = 1.5
  for (let y = 24; y < 512; y += 42) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(140, y + 8, 340, y - 8, 512, y + 4)
    ctx.stroke()
  }
  texture.needsUpdate = true
  return texture
}

function hairTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.repeat.set(3, 2)
  if (!ctx) return texture
  ctx.fillStyle = '#1a1412'
  ctx.fillRect(0, 0, 256, 256)
  for (let x = 0; x < 256; x += 2) {
    const shade = 18 + ((x * 17) % 22)
    ctx.fillStyle = `rgb(${shade + 8}, ${shade}, ${shade - 4})`
    ctx.fillRect(x, 0, 1, 256)
  }
  texture.needsUpdate = true
  return texture
}

function uvOf(x: number, y: number, z: number, size: number) {
  let phi = Math.atan2(z, -x)
  if (phi < 0) phi += Math.PI * 2
  const radius = Math.hypot(x, y, z) || 1
  const theta = Math.acos(Math.min(1, Math.max(-1, y / radius)))
  return { x: (phi / (Math.PI * 2)) * size, y: (theta / Math.PI) * size }
}

function faceLandmarks(size: number) {
  const eyeZ = frontZ(EYE_X, EYE_Y)
  const left = uvOf(-EYE_X, EYE_Y, eyeZ, size)
  const right = uvOf(EYE_X, EYE_Y, eyeZ, size)
  const nose = uvOf(0, -0.028, frontZ(0, -0.028), size)
  const mouth = uvOf(0, -0.078, frontZ(0, -0.078), size)
  const chin = uvOf(0, -0.125, frontZ(0, -0.12), size)
  return { left, right, nose, mouth, chin, cx: size * 0.25 }
}

function paintDefaultFace(canvas: HTMLCanvasElement, skin: string) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = canvas.width
  const marks = faceLandmarks(size)
  ctx.fillStyle = skin
  ctx.fillRect(0, 0, size, size)

  const glow = ctx.createRadialGradient(marks.cx, marks.left.y, 12, marks.cx, marks.nose.y, size * 0.22)
  glow.addColorStop(0, '#f0ccb2')
  glow.addColorStop(0.55, skin)
  glow.addColorStop(1, '#c48d72')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.ellipse(marks.cx, marks.nose.y, size * 0.16, size * 0.2, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = 'rgba(168, 96, 82, 0.16)'
  ctx.beginPath()
  ctx.ellipse(marks.left.x - 8, marks.nose.y + 18, 22, 12, 0, 0, Math.PI * 2)
  ctx.ellipse(marks.right.x + 8, marks.nose.y + 18, 22, 12, 0, 0, Math.PI * 2)
  ctx.fill()

  paintBrow(ctx, marks.left.x, marks.left.y - 34, -1)
  paintBrow(ctx, marks.right.x, marks.right.y - 34, 1)
  paintLidLine(ctx, marks.left.x, marks.left.y, -1)
  paintLidLine(ctx, marks.right.x, marks.right.y, 1)
  paintNose(ctx, marks.cx, marks.left.y, marks.nose.y)
  paintMouth(ctx, marks.cx, marks.mouth.y)
  paintBeard(ctx, marks.cx, marks.mouth.y, marks.chin.y)
}

function paintBrow(ctx: CanvasRenderingContext2D, x: number, y: number, side: number) {
  ctx.strokeStyle = '#241c18'
  ctx.lineWidth = 8.5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x - side * 26, y + 5)
  ctx.quadraticCurveTo(x, y - 7, x + side * 28, y + 2)
  ctx.stroke()
}

function paintLidLine(ctx: CanvasRenderingContext2D, x: number, y: number, side: number) {
  ctx.strokeStyle = 'rgba(62, 40, 34, 0.7)'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.ellipse(x, y, 22, 11, side * -0.06, Math.PI * 1.08, Math.PI * 1.92)
  ctx.stroke()
}

function paintNose(ctx: CanvasRenderingContext2D, cx: number, eyeY: number, noseY: number) {
    ctx.strokeStyle = 'rgba(132, 78, 64, 0.7)'
  ctx.lineWidth = 3.4
  ctx.beginPath()
  ctx.moveTo(cx - 3, eyeY + 8)
  ctx.quadraticCurveTo(cx - 7, noseY - 6, cx - 8, noseY + 4)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx + 3, eyeY + 8)
  ctx.quadraticCurveTo(cx + 6, noseY - 4, cx + 7, noseY + 2)
  ctx.stroke()
  ctx.fillStyle = 'rgba(255, 226, 206, 0.35)'
  ctx.beginPath()
  ctx.ellipse(cx, noseY - 2, 6, 10, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(120, 70, 60, 0.45)'
  ctx.beginPath()
  ctx.ellipse(cx - 7, noseY + 8, 3.2, 2.1, 0.3, 0, Math.PI * 2)
  ctx.ellipse(cx + 7, noseY + 8, 3.2, 2.1, -0.3, 0, Math.PI * 2)
  ctx.fill()
}

function paintMouth(ctx: CanvasRenderingContext2D, cx: number, y: number) {
  ctx.fillStyle = '#a85d58'
  ctx.beginPath()
  ctx.ellipse(cx, y, 20, 6.5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#c47a72'
  ctx.beginPath()
  ctx.ellipse(cx, y + 3.4, 16, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(96, 48, 46, 0.75)'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(cx - 15, y)
  ctx.quadraticCurveTo(cx, y + 1.5, cx + 15, y)
  ctx.stroke()
}

function paintBeard(ctx: CanvasRenderingContext2D, cx: number, mouthY: number, chinY: number) {
  ctx.fillStyle = 'rgba(92, 58, 48, 0.16)'
  ctx.beginPath()
  ctx.ellipse(cx, (mouthY + chinY) / 2 + 4, 26, 14, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(70, 46, 40, 0.12)'
  ctx.beginPath()
  ctx.ellipse(cx, mouthY - 7, 16, 4, 0, 0, Math.PI * 2)
  ctx.fill()
}

function paintLikenessFace(
  canvas: HTMLCanvasElement,
  face: HTMLCanvasElement,
  skin: string,
  eyes: LikenessEyes | null,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = canvas.width
  const marks = faceLandmarks(size)
  paintSkinBase(canvas, skin)

  const left = eyes?.left ?? { x: 0.36, y: 0.4 }
  const right = eyes?.right ?? { x: 0.64, y: 0.4 }
  const srcLeft = { x: left.x * face.width, y: left.y * face.height }
  const srcRight = { x: right.x * face.width, y: right.y * face.height }
  const dx = srcRight.x - srcLeft.x
  const dy = srcRight.y - srcLeft.y
  const dist = Math.max(8, Math.hypot(dx, dy))
  const angle = Math.atan2(dy, dx)
  const targetGap = Math.max(24, marks.right.x - marks.left.x)
  const scale = (targetGap / dist) * 1.4
  const midX = (srcLeft.x + srcRight.x) / 2
  const midY = (srcLeft.y + srcRight.y) / 2
  const eyeY = (marks.left.y + marks.right.y) / 2

  const layer = document.createElement('canvas')
  layer.width = size
  layer.height = size
  const layerCtx = layer.getContext('2d')
  if (!layerCtx) return

  layerCtx.save()
  layerCtx.translate(marks.cx, eyeY)
  layerCtx.rotate(-angle)
  layerCtx.scale(scale, scale)
  layerCtx.drawImage(face, -midX, -midY)
  layerCtx.restore()
  warmPhoto(layerCtx, size)

  const faceTop = eyeY - size * 0.07
  const faceBottom = marks.chin.y + size * 0.03
  const faceMid = (faceTop + faceBottom) / 2
  const radiusX = size * 0.168
  const radiusY = Math.max(size * 0.14, (faceBottom - faceTop) / 2)

  layerCtx.globalCompositeOperation = 'destination-in'
  const mask = layerCtx.createRadialGradient(marks.cx, faceMid, radiusX * 0.35, marks.cx, faceMid, radiusX)
  mask.addColorStop(0, 'rgba(0,0,0,1)')
  mask.addColorStop(0.72, 'rgba(0,0,0,1)')
  mask.addColorStop(0.9, 'rgba(0,0,0,0.45)')
  mask.addColorStop(1, 'rgba(0,0,0,0)')
  layerCtx.fillStyle = mask
  layerCtx.beginPath()
  layerCtx.ellipse(marks.cx, faceMid, radiusX, radiusY, 0, 0, Math.PI * 2)
  layerCtx.fill()

  const fade = layerCtx.createLinearGradient(0, eyeY - size * 0.1, 0, eyeY - size * 0.048)
  fade.addColorStop(0, 'rgba(0,0,0,0)')
  fade.addColorStop(1, 'rgba(0,0,0,1)')
  layerCtx.fillStyle = fade
  layerCtx.fillRect(0, 0, size, size)

  // Drop the photographed clothing so only the face remains on the head.
  const chinFade = layerCtx.createLinearGradient(0, marks.chin.y - size * 0.004, 0, marks.chin.y + size * 0.04)
  chinFade.addColorStop(0, 'rgba(0,0,0,1)')
  chinFade.addColorStop(1, 'rgba(0,0,0,0)')
  layerCtx.fillStyle = chinFade
  layerCtx.fillRect(0, 0, size, size)

  ctx.drawImage(layer, 0, 0)
  shadeLikeness(ctx, marks, skin)
}

function paintSkinBase(canvas: HTMLCanvasElement, skin: string) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = canvas.width
  const marks = faceLandmarks(size)
  ctx.fillStyle = skin
  ctx.fillRect(0, 0, size, size)
  const glow = ctx.createRadialGradient(marks.cx, marks.left.y, 10, marks.cx, marks.nose.y, size * 0.22)
  glow.addColorStop(0, lighten(skin, 18))
  glow.addColorStop(0.6, skin)
  glow.addColorStop(1, darken(skin, 22))
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.ellipse(marks.cx, marks.nose.y, size * 0.17, size * 0.21, 0, 0, Math.PI * 2)
  ctx.fill()
}

function warmPhoto(ctx: CanvasRenderingContext2D, size: number) {
  const image = ctx.getImageData(0, 0, size, size)
  const data = image.data
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 8) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    data[i] = Math.min(255, Math.max(0, (r - 128) * 1.1 + 148))
    data[i + 1] = Math.min(255, Math.max(0, (g - 128) * 1.08 + 140))
    data[i + 2] = Math.min(255, Math.max(0, (b - 128) * 1.04 + 130))
  }
  ctx.putImageData(image, 0, 0)
}

function shadeLikeness(
  ctx: CanvasRenderingContext2D,
  marks: ReturnType<typeof faceLandmarks>,
  skin: string,
) {
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.globalAlpha = 0.18
  const side = ctx.createRadialGradient(marks.cx, marks.nose.y, 20, marks.cx, marks.nose.y, 150)
  side.addColorStop(0, '#ffffff')
  side.addColorStop(0.7, '#f0d2c0')
  side.addColorStop(1, darken(skin, 30))
  ctx.fillStyle = side
  ctx.beginPath()
  ctx.ellipse(marks.cx, marks.nose.y, 130, 160, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.globalAlpha = 0.16
  ctx.fillStyle = '#fff4ea'
  ctx.beginPath()
  ctx.ellipse(marks.cx, marks.left.y - 36, 46, 22, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function lighten(hex: string, amount: number) {
  const { r, g, b } = parseHex(hex)
  return `rgb(${Math.min(255, r + amount)}, ${Math.min(255, g + amount)}, ${Math.min(255, b + amount)})`
}

function darken(hex: string, amount: number) {
  const { r, g, b } = parseHex(hex)
  return `rgb(${Math.max(0, r - amount)}, ${Math.max(0, g - amount)}, ${Math.max(0, b - amount)})`
}

function parseHex(hex: string) {
  const value = hex.replace('#', '')
  return {
    r: Number.parseInt(value.slice(0, 2), 16) || 210,
    g: Number.parseInt(value.slice(2, 4), 16) || 170,
    b: Number.parseInt(value.slice(4, 6), 16) || 140,
  }
}
