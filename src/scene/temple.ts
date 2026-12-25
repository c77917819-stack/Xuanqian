import * as THREE from 'three'
import type { TongPhase } from '../components/QianTong'
import { loadPriestGender } from '../lib/priestGender'
import { createPriestBillboard, updatePriestBillboard, type PriestBillboard } from './priestBillboard'
import { applyPriestPose, buildPriest, easePose, PRIEST_POSES, type PriestPose, type PriestRig } from './priest'

export interface TempleWorld {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  priest: PriestRig | null
  billboard: PriestBillboard | null
  cylinder: THREE.Group
  cylinderHit: THREE.Object3D
  risingStick: THREE.Group
  bagua: THREE.Group
  clouds: THREE.Group[]
  smoke: THREE.Mesh[]
  embers: THREE.Mesh[]
  emberHalos: THREE.Sprite[]
  emberLight: THREE.PointLight | null
  flames: THREE.Mesh[]
  candleLights: THREE.PointLight[]
  sticks: THREE.Mesh[]
  pose: PriestPose
  rimLight: THREE.DirectionalLight
}

export function buildTemple(variant: 'home' | 'draw', options?: { mobile?: boolean }): TempleWorld {
  const mobile = Boolean(options?.mobile)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x0a101c)
  scene.fog = new THREE.FogExp2(0x121a28, 0.011)

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 80)
  camera.position.set(variant === 'draw' ? 0.28 : 0.55, variant === 'draw' ? 1.48 : 1.58, variant === 'draw' ? 5.9 : 8.0)
  camera.lookAt(variant === 'draw' ? -0.35 : 0.45, variant === 'draw' ? 1.05 : 1.1, variant === 'draw' ? 0.55 : 0.5)

  const hemi = new THREE.HemisphereLight(0x4a5a78, 0x1a1410, 0.48)
  const key = new THREE.DirectionalLight(0xffd2a0, 0.82)
  key.position.set(2.2, 4.8, 3.8)
  const rim = new THREE.DirectionalLight(0xffc878, 0.95)
  rim.position.set(-3.4, 2.6, 2.2)
  const fill = new THREE.DirectionalLight(0x5a7098, 0.32)
  fill.position.set(1.5, 2.2, -3)
  scene.add(hemi, key, rim, fill)

  scene.add(makeMountains())
  scene.add(makeDistantFoliage(mobile))
  scene.add(makeMist())
  scene.add(makeGround(mobile))
  const bagua = makeBagua()
  scene.add(bagua)
  scene.add(makeHall(mobile))
  scene.add(makePaifang(mobile))

  const clouds = makeClouds(mobile)
  clouds.forEach((cloud) => scene.add(cloud))

  const altar = makeAltar(mobile)
  scene.add(altar.group)
  if (variant === 'home') {
    // Altar props sit to the priest's right as small table objects — never cover the torso.
    altar.group.position.x = mobile ? 0.3 : 0.95
    altar.group.position.z = mobile ? -0.25 : -0.2
    if (mobile) {
      altar.burner.scale.setScalar(1.12)
      altar.cylinder.scale.setScalar(0.92)
      altar.lotTable.scale.setScalar(0.92)
      altar.lotLeg.scale.set(0.92, 1, 0.92)
      // Keep candles tiny on phones.
      for (const child of altar.group.children) {
        if (child === altar.cylinder || child === altar.lotTable || child === altar.lotLeg || child === altar.burner) continue
      }
    }
    // Lot cylinder stays inside the phone frame, clear of the priest silhouette.
    altar.cylinder.position.x = mobile ? 0.76 : 1.0
    altar.lotTable.position.x = altar.cylinder.position.x
    altar.lotLeg.position.x = altar.cylinder.position.x
    altar.hit.position.x = altar.cylinder.position.x
    altar.risingStick.position.x = altar.cylinder.position.x
  }

  const priest = buildPriest(loadPriestGender())
  if (variant === 'home') {
    priest.root.position.set(0.05, 0.02, 1.15)
    if (mobile) priest.root.position.x = -0.25
    priest.root.scale.setScalar(1.24)
    priest.root.rotation.y = 0.28
  } else {
    priest.root.position.set(-1.05, 0.02, 1.05)
    priest.root.scale.setScalar(1.38)
  }
  scene.add(priest.root)
  // The procedural figure is assembled from simple blocks; hide it and stand the approved
  // illustration in the same spot instead.
  priest.root.visible = false
  const billboard = createPriestBillboard(loadPriestGender())
  scene.add(billboard.group)

  const priestLight = new THREE.SpotLight(0xffe0b0, variant === 'home' ? 2.6 : 3.4, 9, 0.72, 0.45, 1.1)
  priestLight.position.set(0.2, 3.4, 3.6)
  priestLight.target = priest.root
  const priestFill = new THREE.PointLight(0xffc090, variant === 'home' ? 1.35 : 1.8, 5.2)
  priestFill.position.set(-1.55, 1.7, 2.35)
  const priestRim = new THREE.PointLight(0xffb56a, variant === 'home' ? 1.15 : 1.35, 4.5)
  priestRim.position.set(-1.7, 2.05, 0.4)
  scene.add(priestLight, priestLight.target, priestFill, priestRim)

  return {
    scene,
    camera,
    priest,
    billboard,
    cylinder: altar.cylinder,
    cylinderHit: altar.hit,
    risingStick: altar.risingStick,
    bagua,
    clouds,
    smoke: altar.smoke,
    embers: altar.embers,
    emberHalos: altar.emberHalos,
    emberLight: altar.emberLight,
    flames: altar.flames,
    candleLights: altar.candleLights,
    sticks: altar.sticks,
    pose: { ...PRIEST_POSES.ready },
    rimLight: rim,
  }
}

// Incense smoke that reads as one natural plume:
//  1. three very thin threads, one rooted on each glowing ember, rising almost straight for a short
//     distance (slightly brighter than the smoke above);
//  2. the threads start to waver and bend inward and dissolve where they merge;
//  3. one soft plume above the merge point that widens, loosens into translucent curls, drifts
//     gently to one side and fades out. The plume is built from soft noise-textured puffs that are
//     born at the merge point and rise, spread and fade continuously.
const SMOKE_SEG = 28
const smooth01 = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
function strandPoint(d: Record<string, number>, u: number, time: number, still: boolean, out: THREE.Vector3) {
  const t = still ? 1.7 : time
  const bend = smooth01(0.3, 1.0, u)
  // travelling wave moving up the thread, so the thin root sways gently instead of standing still
  const wob = (Math.sin(u * 9.0 - t * 2.6 + d.seed) * 0.65 + Math.sin(u * 14.0 - t * 1.9 + d.seed * 2.3) * 0.35) * d.k * 0.013 * bend
  const x = d.baseX + (d.centerX - d.baseX) * 0.8 * bend + wob
  const z = d.baseZ + (d.centerZ - d.baseZ) * 0.6 * bend
  out.set(x, d.baseY + u * d.len, z)
  return out
}
const _sp = new THREE.Vector3()
const _sa = new THREE.Vector3()
const _sb = new THREE.Vector3()
const _cam = new THREE.Vector3()
// Re-root the smoke on the embers every frame, using their current world positions, so any later
// change to the burner's scale or the altar's placement (phone layout) cannot detach the smoke.
const _root = new THREE.Vector3()
function rootSmokeOnEmbers(world: { smoke: THREE.Mesh[]; embers: THREE.Mesh[] }) {
  let cx = 0
  let cy = 0
  let cz = 0
  let n = 0
  for (const mesh of world.smoke) {
    const i = mesh.userData.idx as number
    if (mesh.userData.plume || !mesh.parent || !world.embers[i]) continue
    mesh.parent.updateWorldMatrix(true, false)
    world.embers[i].getWorldPosition(_root)
    mesh.parent.worldToLocal(_root)
    mesh.userData.baseX = _root.x
    mesh.userData.baseY = _root.y
    mesh.userData.baseZ = _root.z
    cx += _root.x
    cy += _root.y
    cz += _root.z
    n += 1
  }
  if (!n) return
  for (const mesh of world.smoke) {
    mesh.userData.centerX = cx / n
    mesh.userData.centerZ = cz / n
    if (mesh.userData.plume) mesh.userData.centerY = cy / n
  }
}
function updateStrand(mesh: THREE.Mesh, time: number, still: boolean) {
  const d = mesh.userData as Record<string, number>
  const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute
  const alpha = mesh.geometry.getAttribute('aAlpha') as THREE.BufferAttribute
  for (let i = 0; i <= SMOKE_SEG; i += 1) {
    const u = i / SMOKE_SEG
    strandPoint(d, u, time, still, _sp)
    strandPoint(d, Math.min(1, u + 0.02), time, still, _sa)
    strandPoint(d, Math.max(0, u - 0.02), time, still, _sb)
    const tx = _sa.x - _sb.x
    const ty = _sa.y - _sb.y
    const tl = Math.hypot(tx, ty) || 1
    const w = d.width * (0.8 + 1.0 * u)
    const px = (ty / tl) * w
    const py = (-tx / tl) * w
    pos.setXYZ(i * 2, _sp.x - px, _sp.y - py, _sp.z)
    pos.setXYZ(i * 2 + 1, _sp.x + px, _sp.y + py, _sp.z)
    const a = Math.min(1, u / 0.04) * (1 - smooth01(0.15, 0.9, u)) * (still ? 0.92 : 1)
    alpha.setX(i * 2, a)
    alpha.setX(i * 2 + 1, a)
  }
  pos.needsUpdate = true
  alpha.needsUpdate = true
}
function plumeCenter(d: Record<string, number>, v: number, time: number, still: boolean, out: THREE.Vector3) {
  const t = still ? 0.8 : time
  // slow lean to one side that breathes a little over several seconds
  const lean = still ? 1 : 0.8 + 0.3 * Math.sin(t * 0.23)
  const drift = d.drift * lean * d.H * Math.pow(v, 1.5)
  // bends are travelling waves moving upward (phase speed ~0.3 of the plume height per second),
  // growing with height; the base stays pinned above the embers
  const curl =
    (Math.sin(v * 3.4 - t * 1.35) * 0.85 + Math.sin(v * 5.6 - t * 2.1 + 1.4) * 0.25) *
    d.H * 0.085 * smooth01(0.05, 0.45, v)
  out.set(d.centerX + drift + curl, d.centerY + d.y0 + v * d.H, d.centerZ)
  return out
}
const PLUME_COLS = [-1, -0.5, 0, 0.5, 1]
function updatePlume(mesh: THREE.Mesh, time: number, still: boolean, camera: THREE.Camera) {
  const d = mesh.userData as Record<string, number>
  const mat = mesh.material as THREE.ShaderMaterial
  mat.uniforms.uTime.value = still ? 0 : time
  const g = mesh.geometry
  const pos = g.getAttribute('position') as THREE.BufferAttribute
  mesh.parent!.worldToLocal(_cam.copy(camera.position))
  const cols = PLUME_COLS.length
  for (let i = 0; i <= SMOKE_SEG; i += 1) {
    const v = i / SMOKE_SEG
    plumeCenter(d, v, time, still, _sp)
    plumeCenter(d, Math.min(1, v + 0.02), time, still, _sa)
    plumeCenter(d, Math.max(0, v - 0.02), time, still, _sb)
    // in-plane perpendicular to the tangent
    let tx = _sa.x - _sb.x
    let ty = _sa.y - _sb.y
    const tl = Math.hypot(tx, ty) || 1
    tx /= tl
    ty /= tl
    let px = ty
    let py = -tx
    // face the camera: flip if needed
    let rx = _cam.z - _sp.z
    let rz = -(_cam.x - _sp.x)
    void rz
    if (px * rx < 0) {
      px = -px
      py = -py
    }
    // width swells and narrows in bulges that travel upward with the smoke
    const tt = still ? 0 : time
    const swell = still ? 1 : 1 + 0.2 * Math.sin(v * 7.2 - tt * 2.2 + 0.8) * smooth01(0.1, 0.6, v)
    const w = d.H * (d.wBase + d.wGrow * Math.pow(v, 1.05)) * swell
    for (let c = 0; c < cols; c += 1) {
      const o = PLUME_COLS[c] * w
      pos.setXYZ(i * cols + c, _sp.x + px * o, _sp.y + py * o, _sp.z)
    }
  }
  pos.needsUpdate = true
}

function animateEmbers(world: TempleWorld, time: number, still: boolean) {
  world.embers.forEach((ember, i) => {
    const m = ember.material as THREE.MeshStandardMaterial
    const pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(time * 3.1 + i * 2.1) * Math.sin(time * 1.3 + i)
    m.emissiveIntensity = 2.6 + pulse * 1.6
    ember.scale.setScalar(0.9 + pulse * 0.2)
  })
  world.emberHalos.forEach((halo, i) => {
    const pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(time * 3.1 + i * 2.1) * Math.sin(time * 1.3 + i)
    ;(halo.material as THREE.SpriteMaterial).opacity = 0.7 + pulse * 0.3
    halo.scale.setScalar(halo.userData.base * (0.9 + pulse * 0.18))
  })
  if (world.emberLight) world.emberLight.intensity = still ? 0.25 : 0.22 + 0.08 * Math.sin(time * 4.2)
}

export function updateTemple(
  world: TempleWorld,
  options: {
    variant: 'home' | 'draw'
    phase: TongPhase
    stickNumber?: number
    time: number
    reduceMotion: boolean
    mobile: boolean
  },
) {
  const { time, phase, reduceMotion, variant, mobile } = options
  const drawing = phase === 'shaking' || phase === 'anticipating' || phase === 'drawing' || phase === 'fallen' || phase === 'reading'

  world.rimLight.intensity = mobile ? 0.72 : 0.95

  if (!reduceMotion) {
    world.bagua.rotation.y = time * 0.06
    world.clouds.forEach((cloud, index) => {
      cloud.position.x = cloud.userData.baseX + Math.sin(time * 0.1 + index) * 0.35
      cloud.position.y = cloud.userData.baseY + Math.sin(time * 0.16 + index * 1.3) * 0.06
    })
    rootSmokeOnEmbers(world)
    world.smoke.forEach((strand) => { if (strand.userData.plume) updatePlume(strand, time, false, world.camera); else updateStrand(strand, time, false) })
    animateEmbers(world, time, false)
    world.flames.forEach((flame, index) => {
      flame.scale.y = 1 + Math.sin(time * 9 + index) * 0.16
      flame.scale.x = 0.75 + Math.sin(time * 11 + index) * 0.08
      flame.rotation.z = Math.sin(time * 7 + index) * 0.1
    })
    world.candleLights.forEach((light, index) => {
      const base = mobile ? 1.2 : 1.7
      light.intensity = base + Math.sin(time * 7.5 + index * 1.7) * 0.28
    })
  } else {
    // Reduced motion: faint static wisps frozen mid-rise, steady embers.
    rootSmokeOnEmbers(world)
    world.smoke.forEach((strand) => { if (strand.userData.plume) updatePlume(strand, 0, true, world.camera); else updateStrand(strand, 0, true) })
    animateEmbers(world, 0, true)
  }

  const shake = phase === 'shaking' && !reduceMotion ? Math.sin(time * 28) * 0.08 : 0
  world.cylinder.rotation.z = shake
  world.cylinder.rotation.x = phase === 'shaking' && !reduceMotion ? Math.sin(time * 22) * 0.04 : 0
  world.sticks.forEach((stick, index) => {
    stick.rotation.z = phase === 'shaking' && !reduceMotion ? Math.sin(time * 24 + index) * 0.08 : (index - 5) * 0.015
  })

  const showRise = phase === 'drawing' || phase === 'fallen'
  world.risingStick.visible = showRise && variant === 'draw'
  if (showRise) {
    world.risingStick.position.y = phase === 'fallen' ? 1.2 : 1.0
    setStickLabel(world.risingStick, options.stickNumber)
  }

  if (world.priest) {
    const targetPhase = variant === 'home' ? 'idle' : phase
    const target = PRIEST_POSES[targetPhase] ?? PRIEST_POSES.ready
    easePose(world.pose, target, reduceMotion ? 1 : 0.08)
    applyPriestPose(world.priest, world.pose, time, reduceMotion, options.stickNumber)
    const homeTurn = variant === 'home' ? 0.22 : 0
    world.priest.root.rotation.y = homeTurn + world.pose.turn
    if (variant === 'home') {
      world.priest.root.position.x = mobile ? -0.25 : 0.05
      world.priest.root.position.y = 0.02
      world.priest.root.scale.setScalar(mobile ? 1.0 : 1.24)
    } else {
      world.priest.root.position.x = mobile ? -0.15 : -1.05
      world.priest.root.scale.setScalar(mobile ? 1.2 : 1.38)
    }
    if (world.pose.sit < 0.2) {
      world.priest.root.position.y += reduceMotion ? 0 : Math.sin(time * 1.4) * 0.012
    }
    if (phase === 'shaking' && !reduceMotion) {
      world.priest.rightArm.rotation.x += Math.sin(time * 14) * 0.1
      world.priest.leftArm.rotation.x += Math.sin(time * 14 + 0.5) * 0.08
    }
    world.priest.root.visible = false
    if (world.billboard) {
      const bob = reduceMotion ? 0 : Math.sin(time * 1.3) * 0.004
      updatePriestBillboard(world.billboard, world.priest.root, world.camera, bob)
    }
  }

  const restZ = variant === 'draw' ? (mobile ? 9.4 : 8.0) : mobile ? 7.6 : 8.0
  const closeZ = variant === 'draw' ? (mobile ? 7.2 : 5.85) : restZ
  const incenseZ = variant === 'draw' ? (mobile ? 6.9 : 6.0) : restZ
  const targetZ = phase === 'incense' || phase === 'meditating' ? incenseZ : drawing ? closeZ : restZ
  const targetY =
    phase === 'incense'
      ? mobile
        ? 1.65
        : 1.5
      : drawing
        ? mobile
          ? 1.7
          : 1.58
        : variant === 'draw'
          ? mobile
            ? 1.82
            : 1.72
          : mobile
            ? 1.48
            : 1.68
  const sway = reduceMotion || variant === 'home' ? 0 : Math.sin(time * 0.18) * 0.08
  world.camera.position.z += (targetZ - world.camera.position.z) * (reduceMotion ? 1 : 0.035)
  world.camera.position.y += (targetY - world.camera.position.y) * (reduceMotion ? 1 : 0.035)
  world.camera.position.x = (variant === 'draw' ? (mobile ? 0.05 : 0.22) : mobile ? 0.18 : 0.4) + sway
  const lookX = variant === 'draw' ? (mobile ? -0.05 : -0.4) : mobile ? 0.1 : 0.12
  const lookY =
    phase === 'incense'
      ? mobile
        ? 0.78
        : 1.1
      : drawing
        ? mobile
          ? 0.75
          : 1.15
        : variant === 'draw'
          ? mobile
            ? 0.68
            : 1.18
          : mobile
            ? 1.12
            : 1.2
  const lookZ = variant === 'draw' ? 0.55 : 0.55
  world.camera.lookAt(lookX, lookY, lookZ)
}


function makeBeveledBox(
  width: number,
  height: number,
  depth: number,
  bevel = 0.035,
): THREE.ExtrudeGeometry {
  const hw = width / 2
  const hd = depth / 2
  const b = Math.min(bevel, hw * 0.35, hd * 0.35)
  const shape = new THREE.Shape()
  shape.moveTo(-hw + b, -hd)
  shape.lineTo(hw - b, -hd)
  shape.quadraticCurveTo(hw, -hd, hw, -hd + b)
  shape.lineTo(hw, hd - b)
  shape.quadraticCurveTo(hw, hd, hw - b, hd)
  shape.lineTo(-hw + b, hd)
  shape.quadraticCurveTo(-hw, hd, -hw, hd - b)
  shape.lineTo(-hw, -hd + b)
  shape.quadraticCurveTo(-hw, -hd, -hw + b, -hd)
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: b * 0.55,
    bevelSize: b * 0.45,
    bevelSegments: 1,
    curveSegments: 2,
  })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, height / 2, 0)
  return geo
}

function beveledMesh(
  width: number,
  height: number,
  depth: number,
  material: THREE.Material,
  bevel = 0.035,
) {
  return new THREE.Mesh(makeBeveledBox(width, height, depth, bevel), material)
}

function stoneFloorTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#3a4552'
  ctx.fillRect(0, 0, 512, 512)
  const tile = 64
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const x = col * tile
      const y = row * tile
      const light = (row + col) % 2 === 0
      const moss = (row * 3 + col * 5) % 11 === 0
      ctx.fillStyle = moss ? '#3a4a40' : light ? '#5a6878' : '#4a5666'
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4)
      ctx.strokeStyle = 'rgba(200, 214, 230, 0.22)'
      ctx.strokeRect(x + 3, y + 3, tile - 6, tile - 6)
      ctx.strokeStyle = 'rgba(8, 12, 18, 0.75)'
      ctx.lineWidth = 2
      ctx.strokeRect(x + 1, y + 1, tile - 2, tile - 2)
      ctx.lineWidth = 1
    }
  }
  const g = ctx.createRadialGradient(256, 300, 8, 256, 300, 120)
  g.addColorStop(0, 'rgba(55, 46, 36, 0.45)')
  g.addColorStop(1, 'rgba(55, 46, 36, 0)')
  ctx.fillStyle = g
  ctx.fillRect(130, 190, 250, 230)
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(2.6, 2.6)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}



function treeSilhouetteTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 384
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 256, 384)
  ctx.fillStyle = 'rgba(12, 18, 14, 0.92)'
  ctx.fillRect(118, 210, 20, 150)
  for (const [cx, cy, r] of [
    [128, 170, 70],
    [100, 140, 48],
    [160, 145, 50],
    [128, 110, 55],
    [110, 95, 36],
    [150, 90, 38],
  ] as const) {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function makeGround(mobile = false) {
  const group = new THREE.Group()
  const floorMap = stoneFloorTexture()
  const courtyard = new THREE.Mesh(
    new THREE.CircleGeometry(13, mobile ? 40 : 56),
    new THREE.MeshStandardMaterial({
      map: floorMap,
      color: 0xc2ccd8,
      roughness: 0.78,
      metalness: 0.06,
    }),
  )
  courtyard.rotation.x = -Math.PI / 2
  group.add(courtyard)

  const stepMat = new THREE.MeshStandardMaterial({ color: 0x6a7888, roughness: 0.7, metalness: 0.05 })
  const riserMat = new THREE.MeshStandardMaterial({ color: 0x4a5666, roughness: 0.74, metalness: 0.04 })
  for (let i = 0; i < 4; i += 1) {
    const w = 4.4 - i * 0.2
    const tread = beveledMesh(w, 0.07, 0.58, stepMat, 0.02)
    tread.position.set(0.05, 0.035 + i * 0.07, -1.05 - i * 0.5)
    group.add(tread)
    const riser = beveledMesh(w * 0.98, 0.07, 0.08, riserMat, 0.012)
    riser.position.set(0.05, 0.01 + i * 0.07, -0.76 - i * 0.5)
    group.add(riser)
  }

  const pathMat = new THREE.MeshStandardMaterial({ color: 0x7a8898, roughness: 0.68, metalness: 0.05 })
  const path = beveledMesh(1.8, 0.03, 3.6, pathMat, 0.01)
  path.position.set(0.05, 0.015, 0.95)
  group.add(path)

  // Foreground stone slabs for readable paving near the camera
  const slabMat = new THREE.MeshStandardMaterial({ color: 0x687888, roughness: 0.72, metalness: 0.05 })
  for (const [x, z, w, d] of [
    [-1.4, 2.2, 1.1, 0.85],
    [0.05, 2.35, 1.2, 0.9],
    [1.45, 2.15, 1.05, 0.8],
    [-0.7, 3.1, 1.0, 0.75],
    [0.85, 3.05, 1.0, 0.75],
  ] as const) {
    const slab = beveledMesh(w, 0.035, d, slabMat, 0.01)
    slab.position.set(x, 0.02, z)
    group.add(slab)
  }
  return group
}



function makeMountains() {
  const group = new THREE.Group()
  const texture = mountainTexture()
  const layers = [
    { z: -26, y: 5.4, scale: 42, opacity: 0.22 },
    { z: -20, y: 4.3, scale: 32, opacity: 0.34 },
    { z: -15.5, y: 3.2, scale: 24, opacity: 0.48 },
  ]
  for (const layer of layers) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(layer.scale, layer.scale * 0.34),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: layer.opacity,
        depthWrite: false,
        color: 0x6a7e96,
      }),
    )
    mesh.position.set(0, layer.y, layer.z)
    group.add(mesh)
  }
  return group
}

function makeDistantFoliage(mobile = false) {
  const group = new THREE.Group()
  const map = treeSilhouetteTexture()
  const mat = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
    color: 0x9aa89a,
  })
  const spots = mobile
    ? [
        [-6.4, -0.2, 2.6, 1.0],
        [6.5, 0.3, 2.4, 0.95],
        [-7.2, 1.5, 2.0, 0.8],
      ]
    : [
        [-6.4, -0.2, 2.6, 1.0],
        [-5.6, 1.1, 2.2, 0.85],
        [6.5, 0.3, 2.4, 0.95],
        [7.1, 1.4, 2.0, 0.8],
      ]
  for (const [x, z, h, s] of spots) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(1.35 * s, 2.0 * s), mat)
    card.position.set(x, h * 0.55, z)
    group.add(card)
  }
  return group
}

function makeMist() {
  const group = new THREE.Group()
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0x152032,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  })
  for (const [x, y, z, sx, sy] of [
    [0, 1.55, -7.0, 20, 3.6],
    [-3.4, 1.05, -4.6, 10, 2.2],
    [3.5, 1.15, -5.3, 10, 2.3],
    [0.2, 0.35, -1.2, 6.5, 0.9],
  ] as const) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), mistMat.clone())
    plane.position.set(x, y, z)
    group.add(plane)
  }
  return group
}

function makeHall(mobile = false) {
  const hall = new THREE.Group()
  hall.position.z = -3.35

  const woodMid = new THREE.MeshStandardMaterial({ color: 0x3a281c, roughness: 0.64 })
  const woodLite = new THREE.MeshStandardMaterial({ color: 0x4a3424, roughness: 0.6 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.34, metalness: 0.42 })
  const stone = new THREE.MeshStandardMaterial({ color: 0x5a6878, roughness: 0.7, metalness: 0.06 })
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0x3a4450, roughness: 0.78, metalness: 0.05 })
  const baseStone = new THREE.MeshStandardMaterial({ color: 0x8c97a4, roughness: 0.72 })
  const baseStoneDark = new THREE.MeshStandardMaterial({ color: 0x5e6976, roughness: 0.8 })

  // Raised stone platform with apron and front steps edge.
  const platform = beveledMesh(6.8, 0.36, 2.8, stone, 0.04)
  platform.position.y = 0.08
  hall.add(platform)
  const apron = beveledMesh(7.1, 0.12, 3.05, stoneDark, 0.03)
  apron.position.y = -0.02
  hall.add(apron)
  const frontStep = beveledMesh(5.2, 0.1, 0.45, stone, 0.02)
  frontStep.position.set(0, 0.02, 1.55)
  hall.add(frontStep)

  // Back wall
  const wall = beveledMesh(6.2, 1.45, 0.22, woodMid, 0.03)
  wall.position.set(0, 1.0, -2.2)
  hall.add(wall)
  const wallCap = beveledMesh(6.35, 0.1, 0.28, woodLite, 0.02)
  wallCap.position.set(0, 1.78, -2.17)
  hall.add(wallCap)

  // 格窗: dark recess, dim warm window paper, a wooden outer frame and a grid of
  // vertical + horizontal 棂条 standing proud of the paper (no bright horizontal slats).
  const paper = new THREE.MeshStandardMaterial({
    color: 0x8a6a44,
    emissive: 0xc8782a,
    emissiveIntensity: 0.28,
    roughness: 0.85,
  })
  const barMat = new THREE.MeshStandardMaterial({ color: 0x6a4526, roughness: 0.6 })
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x7a4e2a, roughness: 0.58 })
  const recessMat = new THREE.MeshStandardMaterial({ color: 0x120c08, roughness: 0.9 })
  const addLatticeWindow = (x: number, y: number, zFront: number, w: number, h: number, cols: number, rows: number, lampI: number) => {
    const recess = beveledMesh(w + 0.16, h + 0.16, 0.08, recessMat, 0.012)
    recess.position.set(x, y, zFront - 0.09)
    hall.add(recess)
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), paper)
    pane.position.set(x, y, zFront - 0.04)
    hall.add(pane)
    // vertical 棂条
    for (let col = 1; col < cols; col += 1) {
      const bx = x - w / 2 + (w * col) / cols
      // beveledMesh geometry spans [h/2, 1.5h] above its origin, so drop it by h to centre it
      const mullion = beveledMesh(0.02, h, 0.03, barMat, 0.003)
      mullion.position.set(bx, y - h, zFront - 0.012)
      hall.add(mullion)
    }
    // horizontal 棂条, slightly thinner, crossing the verticals
    for (let row = 1; row < rows; row += 1) {
      const by = y - h / 2 + (h * row) / rows
      const rail = beveledMesh(w, 0.018, 0.026, barMat, 0.003)
      rail.position.set(x, by, zFront - 0.01)
      hall.add(rail)
    }
    // outer frame
    for (const ox of [-1, 1]) {
      const stile = beveledMesh(0.05, h + 0.1, 0.05, frameMat, 0.008)
      stile.position.set(x + ox * (w / 2 + 0.025), y - (h + 0.1), zFront)
      hall.add(stile)
    }
    for (const oy of [-1, 1]) {
      const rail = beveledMesh(w + 0.1, 0.05, 0.05, frameMat, 0.008)
      rail.position.set(x, y + oy * (h / 2 + 0.025) - 0.05, zFront)
      hall.add(rail)
    }
    const lamp = new THREE.PointLight(0xffa850, lampI, 3.2)
    lamp.position.set(x, y + 0.05, zFront + 0.35)
    hall.add(lamp)
  }
  const windowXs = mobile ? [0] : [-1.7, 0, 1.7]
  for (const x of windowXs) addLatticeWindow(x, 1.1, -1.99, 0.72, 0.58, 5, 4, mobile ? 0.25 : 0.32)
  const brickWall = new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 0.88 })
  for (const x of [-2.4, 2.4]) {
    const wing = beveledMesh(1.25, 1.85, 0.2, brickWall, 0.03)
    wing.position.set(x, 1.2, -2.15)
    hall.add(wing)
    // square lattice window set high in the side bay, in a pale stone surround (窗套)
    const surround = beveledMesh(0.5, 0.5, 0.05, baseStone, 0.01)
    surround.position.set(x, 1.5 - 0.5, -2.02)
    hall.add(surround)
    addLatticeWindow(x, 1.5, -1.985, 0.34, 0.34, 4, 4, mobile ? 0.18 : 0.22)
  }

  const plaque = beveledMesh(
    1.5,
    0.46,
    0.08,
    new THREE.MeshStandardMaterial({ color: 0x1a120e, roughness: 0.5, map: daoPlaqueTexture() }),
    0.02,
  )
  plaque.position.set(0, 2.35, 0.5)
  hall.add(plaque)

  const columnLacquer = new THREE.MeshStandardMaterial({ color: 0x6e2a1e, roughness: 0.48 })
  // Colonnade with square stone plinth + drum base on the platform.
  for (const x of [-2.25, -1.1, 1.1, 2.25]) {
    const plinth = beveledMesh(0.42, 0.12, 0.42, baseStoneDark, 0.02)
    plinth.position.set(x, 0.57, 0.55)
    hall.add(plinth)
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.15, 18), baseStone)
    drum.position.set(x, 0.765, 0.55)
    hall.add(drum)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.012, 6, 18), gold)
    ring.rotation.x = Math.PI / 2
    ring.position.set(x, 0.845, 0.55)
    hall.add(ring)
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.118, 1.8, mobile ? 12 : 20), columnLacquer)
    pillar.position.set(x, 1.73, 0.55)
    hall.add(pillar)
    const capital = beveledMesh(0.3, 0.09, 0.3, gold, 0.015)
    capital.position.set(x, 2.62, 0.55)
    hall.add(capital)
  }

  // 斗拱: layered bracket sets standing PROUD of the architrave (the old sets sat inside the beam,
  // so only thin strips showed). Each 柱头铺作: 栌斗, 泥道拱 + 华拱, then a second, longer tier carried
  // outward, small 散斗 at the arm ends, and a 昂 / 耍头 projecting forward toward the eave.
  const bracketMat = new THREE.MeshStandardMaterial({ color: 0xb0703e, roughness: 0.55, emissive: 0x3a1e0e, emissiveIntensity: 0.28 })
  const dgGreen = new THREE.MeshStandardMaterial({ color: 0x3f8a6a, roughness: 0.55, emissive: 0x14382a, emissiveIntensity: 0.28 })
  const dgRed = new THREE.MeshStandardMaterial({ color: 0xa8442c, roughness: 0.52, emissive: 0x3e160c, emissiveIntensity: 0.28 })
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, yBottom: number, z: number) => {
    // beveledMesh spans [h/2, 1.5h] above its origin
    const m = beveledMesh(w, h, d, mat, Math.min(0.01, h * 0.25))
    m.position.set(x, yBottom - h / 2, z)
    hall.add(m)
    return m
  }
  const addDou = (x: number, yBase: number, z: number, w: number, mat: THREE.Material) => {
    // 斗: narrower foot (欹) under a wider 耳
    const h = w * 0.7
    box(w * 0.7, h * 0.42, w * 0.7, mat, x, yBase, z)
    box(w, h * 0.58, w, mat, x, yBase + h * 0.42, z)
    return h
  }
  const addGong = (x: number, yBase: number, z: number, len: number, alongX: boolean, mat: THREE.Material, h = 0.07) => {
    if (alongX) box(len, h, 0.085, mat, x, yBase, z)
    else box(0.085, h, len, mat, x, yBase, z)
    // 卷杀: the arm ends rise in two small steps, the classic curved bracket-arm profile
    for (const side of [-1, 1]) {
      for (const [f, up, wl] of [[0.4, 0, 0.2], [0.45, 0.45, 0.1]] as const) {
        if (alongX) box(len * wl, h * 0.5, 0.088, mat, x + side * len * f, yBase + h * (0.5 + up), z)
        else box(0.088, h * 0.5, len * wl, mat, x, yBase + h * (0.5 + up), z + side * len * f)
      }
    }
    return h
  }
  const bracketSet = (x: number, big: boolean) => {
    const zf = 0.73 // in front of the 额枋 face (z 0.65)
    const k = big ? 1 : 0.8
    let y = 2.49
    y += addDou(x, y, zf, 0.2 * k, bracketMat)
    // tier 1
    addGong(x, y, zf, 0.62 * k, true, dgGreen)
    addGong(x, y, zf + 0.02, 0.5 * k, false, bracketMat)
    const t1 = y + 0.07
    for (const side of [-1, 1]) addDou(x + side * 0.24 * k, t1, zf, 0.085 * k, dgRed)
    addDou(x, t1, zf + 0.22 * k, 0.09 * k, dgRed)
    y = t1 + 0.085 * k * 0.7
    // tier 2: longer arms, stepping out
    addGong(x, y, zf + 0.02, 0.8 * k, true, bracketMat, 0.075)
    addGong(x, y, zf + 0.05, 0.66 * k, false, dgGreen, 0.075)
    const t2 = y + 0.075
    for (const side of [-1, 1]) {
      addDou(x + side * 0.4 * k, t2, zf + 0.02, 0.08 * k, dgRed)
      if (big) addDou(x + side * 0.2 * k, t2, zf + 0.02, 0.07, dgRed)
    }
    addDou(x, t2, zf + 0.36 * k, 0.09 * k, dgRed)
    // 昂: lever sloping down and forward out of the set
    const ang = box(0.065 * k, 0.05, 0.62 * k, dgRed, x, t2 - 0.02, zf + 0.2 * k)
    ang.rotation.x = 0.38
    const tip = box(0.05 * k, 0.1, 0.06, bracketMat, x, t2 - 0.15, zf + 0.49 * k)
    void tip
  }
  for (const x of [-2.25, -1.1, 1.1, 2.25]) bracketSet(x, true)
  // 补间铺作 between the columns
  for (const x of [-1.675, 0, 1.675]) bracketSet(x, false)

  // 额枋: dark lacquer ground with 旋子彩画 panels (blue/green with gold outlines), gold banding top and bottom.
  const caihua = (() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 64
    const g = c.getContext('2d')!
    g.fillStyle = '#3a1a12'
    g.fillRect(0, 0, 1024, 64)
    // continuous painted band: no separate framed panels. A muted blue-green centre band runs the full
    // length, edged by fine gold lines, with a soft continuous scroll line; reads as one beam, not little frames.
    const band = g.createLinearGradient(0, 10, 0, 54)
    band.addColorStop(0, '#23485a')
    band.addColorStop(0.5, '#2c5a66')
    band.addColorStop(1, '#23485a')
    g.fillStyle = band
    g.fillRect(0, 10, 1024, 44)
    g.fillStyle = '#a8843c'
    g.fillRect(0, 8, 1024, 2)
    g.fillRect(0, 54, 1024, 2)
    // gentle continuous wave along the band, low contrast
    g.strokeStyle = 'rgba(190, 160, 90, 0.55)'
    g.lineWidth = 1.5
    g.beginPath()
    for (let x = 0; x <= 1024; x += 2) {
      const y = 32 + Math.sin((x / 1024) * Math.PI * 2 * 16) * 7
      if (x === 0) g.moveTo(x, y)
      else g.lineTo(x, y)
    }
    g.stroke()
    g.fillStyle = '#c9a24b'
    g.fillRect(0, 0, 1024, 4)
    g.fillRect(0, 60, 1024, 4)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  })()
  const lacquerBeam = new THREE.MeshStandardMaterial({ color: 0x4a2218, roughness: 0.5 })
  const beam = beveledMesh(6.3, 0.2, 0.2, lacquerBeam, 0.02)
  beam.position.set(0, 2.66, 0.55)
  hall.add(beam)
  const caihuaPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(6.1, 0.18),
    new THREE.MeshStandardMaterial({ map: caihua, emissive: 0xffffff, emissiveMap: caihua, emissiveIntensity: 0.22, roughness: 0.6 }),
  )
  caihuaPlane.position.set(0, 2.66, 0.653)
  hall.add(caihuaPlane)
  // 由额: a slimmer lower tie beam under the main architrave
  const youe = beveledMesh(6.2, 0.07, 0.16, lacquerBeam, 0.012)
  youe.position.set(0, 2.47, 0.55)
  hall.add(youe)
  const pingban = beveledMesh(6.45, 0.07, 0.26, woodLite, 0.012)
  pingban.position.set(0, 2.8, 0.56)
  hall.add(pingban)
  // 垫板 between 额枋 and 由额 is left as dark shadow; 雀替 at the column heads
  const queti = new THREE.MeshStandardMaterial({ color: 0x3f6a58, roughness: 0.55, emissive: 0x10281e, emissiveIntensity: 0.25 })
  for (const x of [-2.25, -1.1, 1.1, 2.25]) {
    for (const side of x === -2.25 ? [1] : x === 2.25 ? [-1] : [-1, 1]) {
      const q = beveledMesh(0.26, 0.11, 0.06, queti, 0.01)
      q.position.set(x + side * 0.24, 2.47 - 0.11, 0.63)
      hall.add(q)
    }
  }

  // 檐椽 / 飞椽 under the eave: a row of rafter ends giving depth above the brackets
  const rafterMat = new THREE.MeshStandardMaterial({ color: 0x5a3a26, roughness: 0.6 })
  for (let i = 0; i < 30; i += 1) {
    const rx = -3.3 + (i * 6.6) / 29
    const r = beveledMesh(0.05, 0.05, 0.5, rafterMat, 0.006)
    r.position.set(rx, 2.86, 0.85)
    hall.add(r)
  }

  hall.add(makeRoof(0, 2.82, 0.0, 7.3, 3.15, mobile))
  for (const lx of mobile ? [-1.5, 1.5] : [-1.85, 1.85]) {
    const hallLantern = makeLantern(mobile)
    hallLantern.scale.setScalar(0.72)
    hallLantern.position.set(lx, 2.2, 1.0)
    hall.add(hallLantern)
  }
  if (!mobile) {
    hall.add(makeRoof(-3.0, 2.1, -0.2, 1.7, 1.55, true))
    hall.add(makeRoof(3.0, 2.1, -0.2, 1.7, 1.55, true))
  }
  return hall
}



// Roof surface height. Base slope from eave (t=0) to ridge, with the front/back eave curling up,
// plus corner lift (翼角起翘): the eave rises toward both ends so each corner turns up as part of the surface.
function roofSurfaceY(x: number, z: number, width: number, depth: number, rise: number, lite: boolean) {
  const hz = depth / 2
  const hw = width / 2
  const t = Math.min(1, 1 - Math.abs(z) / hz) // 0 at eave, 1 at ridge line
  let y = rise * (1 - Math.pow(1 - t, 1.6))
  if (t < 0.2) y += (0.2 - t) * 1.1
  const u = Math.min(1, Math.abs(x) / hw)
  const cornerStart = 0.5
  const cu = Math.max(0, (u - cornerStart) / (1 - cornerStart))
  const eaveBand = Math.pow(Math.max(0, 1 - t / 0.62), 1.5)
  y += (lite ? 0.23 : 0.54) * Math.pow(cu, 1.9) * eaveBand
  return y
}

function roofProfileGeometry(width: number, depth: number, rise: number, thickness: number, lite = false) {
  const hw = width / 2
  const hz = depth / 2
  const nx = lite ? 28 : 48
  const nz = lite ? 18 : 30
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const H = (x: number, z: number) => roofSurfaceY(x, z, width, depth, rise, lite)
  const cols = nx + 1
  const rows = nz + 1
  // top surface
  for (let j = 0; j < rows; j += 1) {
    const z = -hz + (2 * hz * j) / nz
    for (let i = 0; i < cols; i += 1) {
      const x = -hw + (2 * hw * i) / nx
      pos.push(x, H(x, z), z)
      uv.push(i / nx, j / nz)
    }
  }
  const bottomOffset = pos.length / 3
  for (let j = 0; j < rows; j += 1) {
    const z = -hz + (2 * hz * j) / nz
    for (let i = 0; i < cols; i += 1) {
      const x = -hw + (2 * hw * i) / nx
      pos.push(x, H(x, z) - thickness, z)
      uv.push(i / nx, j / nz)
    }
  }
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const a0 = j * cols + i
      const b0 = a0 + 1
      const c0 = a0 + cols
      const d0 = c0 + 1
      idx.push(a0, c0, b0, b0, c0, d0)
      const a1 = bottomOffset + a0
      const b1 = bottomOffset + b0
      const c1 = bottomOffset + c0
      const d1 = bottomOffset + d0
      idx.push(a1, b1, c1, b1, d1, c1)
    }
  }
  // perimeter skirt
  const edge: [number, number][] = []
  for (let i = 0; i <= nx; i += 1) edge.push([i, 0])
  for (let j = 1; j <= nz; j += 1) edge.push([nx, j])
  for (let i = nx - 1; i >= 0; i -= 1) edge.push([i, nz])
  for (let j = nz - 1; j >= 1; j -= 1) edge.push([0, j])
  for (let e = 0; e < edge.length; e += 1) {
    const [i0, j0] = edge[e]
    const [i1, j1] = edge[(e + 1) % edge.length]
    const t0 = j0 * cols + i0
    const t1 = j1 * cols + i1
    const b0 = bottomOffset + t0
    const b1 = bottomOffset + t1
    idx.push(t0, t1, b0, t1, b1, b0)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

function roofTileTexture(lite = false) {
  // Alternating 筒瓦 (rounded bright ridges) and 板瓦 (dark channels), with horizontal lap lines.
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const cols = 16
  const cw = 512 / cols
  for (let col = 0; col < cols; col += 1) {
    const x = col * cw
    const g = ctx.createLinearGradient(x, 0, x + cw, 0)
    g.addColorStop(0.0, '#4a5c70')
    g.addColorStop(0.18, '#6a7f96')
    g.addColorStop(0.5, '#8a9fb6')
    g.addColorStop(0.82, '#6a7f96')
    g.addColorStop(1.0, '#4a5c70')
    ctx.fillStyle = g
    ctx.fillRect(x, 0, cw, 512)
    // 筒瓦 ridge: rounded tube with a lit crown
    const rx = x + cw * 0.72
    const rg = ctx.createLinearGradient(rx - cw * 0.2, 0, rx + cw * 0.2, 0)
    rg.addColorStop(0, '#62768c')
    rg.addColorStop(0.35, '#b4c6d8')
    rg.addColorStop(0.55, '#cfdeec')
    rg.addColorStop(1, '#6a7c90')
    ctx.fillStyle = rg
    ctx.fillRect(rx - cw * 0.2, 0, cw * 0.4, 512)
  }
  // horizontal lap of each tile course
  const rows = 14
  for (let row = 0; row < rows; row += 1) {
    const y = (row * 512) / rows
    ctx.fillStyle = 'rgba(18, 26, 36, 0.38)'
    ctx.fillRect(0, y, 512, 3)
    ctx.fillStyle = 'rgba(150, 175, 200, 0.22)'
    ctx.fillRect(0, y + 3, 512, 2)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(lite ? 1.6 : 3.4, lite ? 2 : 3.2)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function makeRoof(x: number, y: number, z: number, width: number, depth: number, lite = false) {
  const roof = new THREE.Group()
  roof.position.set(x, y, z)
  const tileMap = roofTileTexture(lite)
  const tile = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tileMap || undefined,
    // night scene lights leave the tiles near-black; a faint self-lit blue-grey keeps the 瓦面 readable
    emissive: 0x8aa0b8,
    emissiveMap: tileMap || undefined,
    emissiveIntensity: 0.34,
    roughness: 0.62,
    metalness: 0.04,
    side: THREE.DoubleSide,
  })
  // 筒瓦 ridges: lighter blue-grey so each row reads against the channels
  const ribMat = new THREE.MeshStandardMaterial({ color: 0xa6b8cb, roughness: 0.5, emissive: 0x6f8499, emissiveIntensity: 0.3 })
  const capMat = new THREE.MeshStandardMaterial({ color: 0xaebfd0, roughness: 0.46, emissive: 0x6f8499, emissiveIntensity: 0.3 })
  const capFaceMat = new THREE.MeshStandardMaterial({ color: 0xb4c4d4, roughness: 0.42 })
  const woodTrim = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.62 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.36, metalness: 0.4 })
  const rise = lite ? 0.68 : 1.12
  const shell = new THREE.Mesh(roofProfileGeometry(width, depth, rise, 0.032, lite), tile)
  roof.add(shell)

  const ribCount = lite ? 7 : Math.min(22, Math.max(12, Math.round(width / 0.32)))
  const half = depth / 2
  for (let i = 0; i < ribCount; i += 1) {
    const rx = -width * 0.485 + (i * width * 0.97) / Math.max(1, ribCount - 1)
    for (const dir of [1, -1]) {
      // One continuous tube per 瓦垄 (segment joints used to show as rows of beads).
      const segs = lite ? 8 : 16
      {
        const pts: THREE.Vector3[] = []
        for (let k = 0; k <= segs; k += 1) {
          const z = dir * (half - (k / segs) * half)
          pts.push(new THREE.Vector3(rx, roofSurfaceY(rx, z, width, depth, rise, lite) + 0.022, z))
        }
        const curve = new THREE.CatmullRomCurve3(pts)
        const rr = lite ? 0.02 : 0.03
        roof.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segs * 2, rr, 7, false), ribMat))
      }
    }
  }
  // Eave-end tile caps (瓦当) along the front eave, following the upturned curve.
  const capCount = ribCount
  for (let i = 0; i < capCount; i += 1) {
    const rx = -width * 0.485 + (i * width * 0.97) / Math.max(1, capCount - 1)
    const ye = roofSurfaceY(rx, half, width, depth, rise, lite)
    const cr = lite ? 0.034 : 0.052
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr, 0.03, 12), capMat)
    cap.rotation.x = Math.PI / 2
    cap.position.set(rx, ye + 0.005, half + 0.02)
    roof.add(cap)
    const face = new THREE.Mesh(new THREE.CylinderGeometry(cr * 0.62, cr * 0.62, 0.012, 12), capFaceMat)
    face.rotation.x = Math.PI / 2
    face.position.set(rx, ye + 0.005, half + 0.04)
    roof.add(face)
  }

  const ridge = beveledMesh(width * 0.86, 0.14, 0.22, tile, 0.02)
  // beveledMesh spans [h/2, 1.5h] above origin: drop by h so the ridge sits on the roof
  ridge.position.y = rise + 0.05 - 0.14
  roof.add(ridge)
  const ridgeCap = beveledMesh(width * 0.7, 0.06, 0.12, gold, 0.015)
  ridgeCap.position.y = rise + 0.14 - 0.14 - 0.06
  roof.add(ridgeCap)
  for (let i = -3; i <= 3; i += 1) {
    if (i === 0) continue
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), gold)
    knob.position.set((i / 3) * width * 0.38, rise + 0.16 - 0.2, 0)
    roof.add(knob)
  }
  for (const side of lite ? [] : [-1, 1]) {
    const chiwen = beveledMesh(0.16, 0.36, 0.24, tile, 0.02)
    chiwen.position.set(side * width * 0.43, rise + 0.18 - 0.36, 0)
    chiwen.rotation.z = side * -0.28
    roof.add(chiwen)
  }

  // 檐口板 follows the eave line, rising with the upturned corners.
  const fasciaSegs = lite ? 12 : 28
  for (let i = 0; i < fasciaSegs; i += 1) {
    const xa = -width * 0.5 + (i * width) / fasciaSegs
    const xb = xa + width / fasciaSegs
    const ya = roofSurfaceY(xa, half, width, depth, rise, lite) - 0.13
    const yb = roofSurfaceY(xb, half, width, depth, rise, lite) - 0.13
    const endness = Math.max(Math.abs(xa), Math.abs(xb)) / (width * 0.5)
    const fh = 0.03 - 0.012 * Math.pow(endness, 3)
    const seg = beveledMesh(Math.hypot(xb - xa, yb - ya) * 1.04, fh, 0.04 - 0.012 * Math.pow(endness, 3), woodTrim, 0.005)
    seg.position.set((xa + xb) / 2, (ya + yb) / 2 - 0.005, half + 0.012)
    seg.rotation.z = Math.atan2(yb - ya, xb - xa)
    roof.add(seg)
  }
  // 角脊 hip ridges from the ridge ends out toward the upturned corners.
  if (!lite) {
    const hipMat = new THREE.MeshStandardMaterial({ color: 0x5c6e84, roughness: 0.5 })
    for (const sx of [-1, 1]) {
      for (const sz of [1, -1]) {
        const steps = 8
        for (let k = 0; k < steps; k += 1) {
          const f0 = 0.86 + (0.14 * k) / steps
          const f1 = 0.86 + (0.14 * (k + 1)) / steps
          const g0 = k / steps
          const g1 = (k + 1) / steps
          const p0 = new THREE.Vector3(sx * f0 * (width / 2), 0, sz * (0.02 + 0.98 * g0) * half)
          const p1 = new THREE.Vector3(sx * f1 * (width / 2), 0, sz * (0.02 + 0.98 * g1) * half)
          p0.y = roofSurfaceY(p0.x, p0.z, width, depth, rise, lite) + 0.05
          p1.y = roofSurfaceY(p1.x, p1.z, width, depth, rise, lite) + 0.05
          const len = p0.distanceTo(p1)
          // the end caps stick out past the corner and read as a blunt stub; stop the 角脊 at the corner
          const hip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, len * 1.0, 6), hipMat)
          hip.position.copy(p0).add(p1).multiplyScalar(0.5)
          hip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize())
          roof.add(hip)
        }
      }
    }
  }
  if (!lite) {
    const rafterCount = Math.min(13, Math.round(width / 0.48))
    for (let i = 0; i < rafterCount; i += 1) {
      const rx = -width * 0.42 + (i * width * 0.84) / Math.max(1, rafterCount - 1)
      const rafter = beveledMesh(0.055, 0.045, 0.34, woodTrim, 0.008)
      rafter.position.set(rx, -0.02, depth * 0.5 - 0.04)
      roof.add(rafter)
    }
  }
  return roof
}



function makePaifang(_mobile = false) {
  // Intentionally empty: a near-camera gate beam was reading as a bright orange bar
  // sliced under the header. Lanterns now hang from the hall eaves instead.
  return new THREE.Group()
}




function makeLantern(mobile = false) {
  const group = new THREE.Group()
  const frame = new THREE.MeshStandardMaterial({ color: 0x2e1a10, roughness: 0.55 })
  const paper = new THREE.MeshStandardMaterial({
    color: 0xffb060,
    emissive: 0xff8a30,
    emissiveIntensity: 0.85,
    roughness: 0.6,
    transparent: true,
    opacity: 0.92,
  })
  const red = new THREE.MeshStandardMaterial({ color: 0x8e2218, roughness: 0.6 })
  // slightly bulging hexagonal body
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.24, 6), paper)
  body.rotation.y = Math.PI / 6
  group.add(body)
  // six dark vertical ribs on the hexagon corners
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * Math.PI * 2
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.25, 0.014), frame)
    rib.position.set(Math.cos(a) * 0.105, 0, Math.sin(a) * 0.105)
    group.add(rib)
  }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.125, 0.05, 6), frame)
  top.rotation.y = Math.PI / 6
  top.position.y = 0.145
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.075, 0.05, 6), frame)
  bottom.rotation.y = Math.PI / 6
  bottom.position.y = -0.145
  group.add(top, bottom)
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 5), frame)
  hook.position.y = 0.25
  group.add(hook)
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), red)
  knot.position.y = -0.19
  group.add(knot)
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.026, 0.12, 6), red)
  tassel.position.y = -0.26
  group.add(tassel)
  if (!mobile) {
    const light = new THREE.PointLight(0xff9a40, 0.4, 3.5)
    light.position.set(0, 0, 0.08)
    group.add(light)
  }
  return group
}

function makeBagua() {
  const group = new THREE.Group()
  group.position.set(0.05, 0.0, 0.55)

  const stone = new THREE.MeshStandardMaterial({ color: 0x3a414c, roughness: 0.78, metalness: 0.1 })
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.6, 0.07, 40), stone)
  rim.position.y = 0.015
  group.add(rim)

  const recess = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.42, 0.035, 40),
    new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.88, metalness: 0.06 }),
  )
  recess.position.y = 0.04
  group.add(recess)

  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.36, 1.36, 0.03, 40),
    new THREE.MeshStandardMaterial({
      map: baguaTexture(),
      roughness: 0.5,
      metalness: 0.28,
      color: 0xc9b896,
    }),
  )
  disc.position.y = 0.06
  group.add(disc)

  const bronzeRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.025, 8, 40),
    new THREE.MeshStandardMaterial({ color: 0x8a6a32, roughness: 0.38, metalness: 0.55 }),
  )
  bronzeRing.rotation.x = Math.PI / 2
  bronzeRing.position.y = 0.08
  group.add(bronzeRing)
  return group
}

function makeClouds(mobile = false) {
  const texture = cloudTexture()
  const clouds: THREE.Group[] = []
  const spots = mobile
    ? [
        [-4.2, 3.7, -7.2],
        [3.8, 3.9, -7.8],
        [0.1, 4.5, -9.2],
      ]
    : [
        [-4.4, 3.8, -7.0],
        [3.9, 4.0, -7.6],
        [-2.0, 4.4, -8.8],
        [2.6, 4.2, -6.2],
        [0.1, 4.7, -9.4],
      ]
  spots.forEach(([x, y, z], index) => {
    const cloud = new THREE.Group()
    const sprite = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4 + (index % 3) * 0.3, 0.8),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        opacity: 0.4,
        color: 0x9aa8bc,
      }),
    )
    cloud.add(sprite)
    cloud.position.set(x, y, z)
    cloud.userData.baseX = x
    cloud.userData.baseY = y
    clouds.push(cloud)
  })
  return clouds
}

function makeAltar(mobile = false) {
  const group = new THREE.Group()
  const smoke: THREE.Mesh[] = []
  const flames: THREE.Mesh[] = []
  const candleLights: THREE.PointLight[] = []
  const sticks: THREE.Mesh[] = []

  const wood = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.65 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.34, metalness: 0.42 })

  const centerTable = beveledMesh(0.95, 0.12, 0.7, wood, 0.03)
  centerTable.position.set(0.32, 0.42, 0.9)
  group.add(centerTable)
  for (const lx of [-0.08, 0.52]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.4, 8), wood)
    leg.position.set(lx, 0.2, 0.9)
    group.add(leg)
  }

  const burner = makeBurner()
  burner.scale.setScalar(mobile ? 0.62 : 1.08)
  burner.position.set(mobile ? 0.2 : 0.32, 0.48, 0.9)
  group.add(burner)
  // Incense smoke: three thin threads rooted on the glowing embers, merging into one soft plume.
  const bs = burner.scale.x
  const tipY = burner.position.y + 0.632 * bs
  const k = bs / 0.95 // size factor so phone smoke scales with the smaller burner
  const smokeMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0xeceae4) }, uPeak: { value: mobile ? 0.16 : 0.16 } },
    vertexShader:
      'attribute float aSide;\nattribute float aAlpha;\nvarying float vSide;\nvarying float vAlpha;\n' +
      'void main(){ vSide = aSide; vAlpha = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader:
      'uniform vec3 uColor;\nuniform float uPeak;\nvarying float vSide;\nvarying float vAlpha;\n' +
      'void main(){ float e = 1.0 - abs(vSide); float soft = smoothstep(0.0, 1.0, e); soft *= soft;\n' +
      'gl_FragColor = vec4(uColor, soft * vAlpha * uPeak);\n' +
      '#include <colorspace_fragment>\n' +
      '}',
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const tips = [[-0.035, 0.01], [0.0, -0.015], [0.035, 0.008]] as const
  tips.forEach(([sx, sz], sIdx) => {
    const g = new THREE.BufferGeometry()
    const n = (SMOKE_SEG + 1) * 2
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    const side = new Float32Array(n)
    const alpha = new Float32Array(n)
    const idx: number[] = []
    for (let i = 0; i <= SMOKE_SEG; i += 1) {
      side[i * 2] = -1
      side[i * 2 + 1] = 1
      if (i < SMOKE_SEG) {
        const a0 = i * 2
        idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2)
      }
    }
    g.setAttribute('aSide', new THREE.BufferAttribute(side, 1))
    g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1))
    g.setIndex(idx)
    const strand = new THREE.Mesh(g, smokeMat)
    strand.frustumCulled = false
    strand.userData.idx = sIdx
    strand.userData.baseX = burner.position.x + sx * bs
    strand.userData.baseY = tipY
    strand.userData.baseZ = burner.position.z + sz * bs
    strand.userData.centerX = burner.position.x
    strand.userData.centerZ = burner.position.z
    strand.userData.seed = sIdx * 2.1
    strand.userData.k = k
    // threads end a little above the merge point, fading as the plume takes over
    strand.userData.len = 0.11 * k
    strand.userData.width = 0.006 * k
    strand.renderOrder = 6
    group.add(strand)
    smoke.push(strand)
  })
  // Soft plume above the merge point: a camera-facing strip shaded with flowing noise so it
  // loosens into translucent curls as it rises.
  {
    const g = new THREE.BufferGeometry()
    const cols = PLUME_COLS.length
    const n = (SMOKE_SEG + 1) * cols
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    const sv = new Float32Array(n * 2)
    const idx: number[] = []
    for (let i = 0; i <= SMOKE_SEG; i += 1) {
      for (let c = 0; c < cols; c += 1) {
        sv[(i * cols + c) * 2] = PLUME_COLS[c]
        sv[(i * cols + c) * 2 + 1] = i / SMOKE_SEG
      }
      if (i < SMOKE_SEG) {
        for (let c = 0; c < cols - 1; c += 1) {
          const a0 = i * cols + c
          idx.push(a0, a0 + 1, a0 + cols, a0 + 1, a0 + cols + 1, a0 + cols)
        }
      }
    }
    g.setAttribute('aSV', new THREE.BufferAttribute(sv, 2))
    g.setIndex(idx)
    const plumeMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xe4e2dc) },
        uPeak: { value: mobile ? 0.8 : 0.85 },
        uTime: { value: 0 },
      },
      vertexShader:
        'attribute vec2 aSV;\nvarying vec2 vSV;\n' +
        'void main(){ vSV = aSV; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader:
        'uniform vec3 uColor;\nuniform float uPeak;\nuniform float uTime;\nvarying vec2 vSV;\n' +
        'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
        'float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);\n' +
        '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }\n' +
        'float fbm(vec2 p){ float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }\n' +
        'void main(){\n' +
        '  float sd = vSV.x;\n' +
        '  float v = vSV.y;\n' +
        '  float t = uTime;\n' +
        // noise flows upward with the smoke (sampled lower as time passes)
        '  vec2 q = vec2(sd * 1.3 + 0.25 * sin(t * 0.5 + v * 3.0), v * 4.2 - t * 1.15);\n' +
        '  float warp = fbm(q * 0.8 + vec2(3.1, 1.7)) - 0.5;\n' +
        '  float n = fbm(q + vec2(warp * 1.6, 0.0));\n' +
        '  float n2 = fbm(q * 1.9 + vec2(7.3, -t * 0.4));\n' +
        // centre line wanders inside the strip more as the smoke rises
        '  float c = (n2 - 0.5) * 0.55 * smoothstep(0.05, 0.7, v);\n' +
        '  float x = sd - c;\n' +
        '  float dens = exp(-x * x * mix(9.0, 3.4, smoothstep(0.0, 0.9, v)));\n' +
        '  float loose = smoothstep(0.15, 0.85, v);\n' +
        '  dens *= mix(1.0, smoothstep(0.28, 0.72, n + 0.05), 0.15 + 0.5 * loose);\n' +
        '  dens *= 1.0 - smoothstep(0.75, 1.0, abs(sd));\n' +
        '  float env = smoothstep(0.0, 0.025, v) * (1.0 - smoothstep(0.5, 1.0, v));\n' +
        '  float a = dens * env * uPeak;\n' +
        '  gl_FragColor = vec4(uColor, a);\n' +
        '  #include <colorspace_fragment>\n' +
        '}',
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const plume = new THREE.Mesh(g, plumeMat)
    plume.frustumCulled = false
    plume.userData.plume = true
    plume.userData.centerX = burner.position.x
    plume.userData.centerY = tipY
    plume.userData.centerZ = burner.position.z
    plume.userData.y0 = 0.0
    plume.userData.H = 0.66 * k
    plume.userData.drift = -0.2
    plume.userData.wBase = mobile ? 0.06 : 0.04
    plume.userData.wGrow = mobile ? 0.25 : 0.19
    group.add(plume)
    smoke.push(plume)
  }

  const lotTable = beveledMesh(0.7, 0.1, 0.55, wood, 0.025)
  lotTable.position.set(0.95, 0.38, 0.95)
  group.add(lotTable)
  const lotLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.36, 8), wood)
  lotLeg.position.set(0.95, 0.18, 0.95)
  group.add(lotLeg)

  const cylinder = new THREE.Group()
  cylinder.position.set(0.95, 0.44, 0.95)
  // Deep temple lacquer — same warm gold trim language as the hall.
  const lacquer = new THREE.MeshStandardMaterial({ color: 0x7a1814, roughness: 0.38, metalness: 0.12 })
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.17, 0.72, mobile ? 14 : 22), lacquer)
  body.position.y = 0.38
  cylinder.add(body)

  // Gold rim, mid band, and foot matching hall gold.
  const rimBand = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.016, 8, 22), gold)
  rimBand.rotation.x = Math.PI / 2
  rimBand.position.y = 0.74
  cylinder.add(rimBand)
  const midBand = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.012, 8, 22), gold)
  midBand.rotation.x = Math.PI / 2
  midBand.position.y = 0.42
  cylinder.add(midBand)
  const baseBand = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.012, 8, 22), gold)
  baseBand.rotation.x = Math.PI / 2
  baseBand.position.y = 0.08
  cylinder.add(baseBand)
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.205, 0.05, 16), gold)
  foot.position.y = 0.03
  cylinder.add(foot)
  // Flared mouth rim and a second slim gold line, lacquer highlight stripe.
  const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.148, 0.05, mobile ? 14 : 22), lacquer)
  mouth.position.y = 0.755
  cylinder.add(mouth)
  const mouthRim = new THREE.Mesh(new THREE.TorusGeometry(0.166, 0.012, 8, 22), gold)
  mouthRim.rotation.x = Math.PI / 2
  mouthRim.position.y = 0.78
  cylinder.add(mouthRim)
  const lowBand = new THREE.Mesh(new THREE.TorusGeometry(0.166, 0.007, 6, 22), gold)
  lowBand.rotation.x = Math.PI / 2
  lowBand.position.y = 0.16
  cylinder.add(lowBand)

  // 籤 / 筒 label on the lacquer face
  const labelCanvas = document.createElement('canvas')
  labelCanvas.width = 128
  labelCanvas.height = 160
  const lctx = labelCanvas.getContext('2d')!
  lctx.clearRect(0, 0, 128, 160)
  lctx.fillStyle = '#d4b05a'
  lctx.font = 'bold 64px "Noto Serif SC", "Songti SC", serif'
  lctx.textAlign = 'center'
  lctx.textBaseline = 'middle'
  lctx.fillText('籤', 64, 55)
  lctx.font = 'bold 42px "Noto Serif SC", "Songti SC", serif'
  lctx.fillText('筒', 64, 115)
  const labelTex = new THREE.CanvasTexture(labelCanvas)
  labelTex.colorSpace = THREE.SRGBColorSpace
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.28),
    new THREE.MeshBasicMaterial({ map: labelTex, transparent: true }),
  )
  label.position.set(0, 0.4, 0.165)
  cylinder.add(label)

  // 竹签: flat bamboo slips (thin in depth, wider across), pale bamboo faces with a slightly
  // darker edge, and a short red-dyed head band near the top — slips, not round incense sticks.
  const bamboo = new THREE.MeshStandardMaterial({ color: 0xdcc089, roughness: 0.62 })
  const bambooEdge = new THREE.MeshStandardMaterial({ color: 0xb08e52, roughness: 0.66 })
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.6 })
  const stickCount = mobile ? 7 : 12
  for (let i = 0; i < stickCount; i += 1) {
    const stick = new THREE.Group()
    const len = 0.5 + (i % 3) * 0.025
    const w = 0.03
    // box faces: +x/-x are the narrow edges, coloured darker
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.0075, len, w), [bambooEdge, bambooEdge, bamboo, bamboo, bamboo, bamboo])
    stick.add(shaft)
    const tipH = 0.02
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.0082, tipH, w + 0.0008), tipMat)
    tip.position.y = len / 2 - tipH / 2 - 0.012
    stick.add(tip)
    const angle = (i / stickCount) * Math.PI * 2 + 0.3
    const radius = 0.05 + (i % 3) * 0.014
    stick.position.set(Math.cos(angle) * radius, 0.8 + len / 2 - 0.25, Math.sin(angle) * radius)
    // turn the flat face roughly toward the viewer, with a small fan twist
    stick.rotation.y = -angle + Math.PI / 2 + ((i % 4) - 1.5) * 0.18
    stick.rotation.z = Math.cos(angle) * 0.07
    stick.rotation.x = Math.sin(angle) * 0.05
    cylinder.add(stick)
    sticks.push(shaft)
  }
  group.add(cylinder)

  const hit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 1.15, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  hit.position.set(0.95, 0.85, 0.95)
  group.add(hit)

  const risingStick = new THREE.Group()
  risingStick.position.set(0.95, 1.05, 0.95)
  risingStick.visible = false
  const risen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.7, 6),
    new THREE.MeshStandardMaterial({ color: 0xf0d48a, roughness: 0.4 }),
  )
  risingStick.add(risen)
  const risingLabelCanvas = document.createElement('canvas')
  risingLabelCanvas.width = 64
  risingLabelCanvas.height = 64
  const risingLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.16),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(risingLabelCanvas), transparent: true }),
  )
  risingLabel.position.set(0, 0.1, 0.03)
  risingStick.add(risingLabel)
  group.add(risingStick)

  const candleXs = mobile ? ([0.12] as const) : ([0.08, 0.48] as const)
  const candleScale = mobile ? 0.38 : 0.75
  for (const x of candleXs) {
    const candle = makeCandle()
    candle.group.scale.setScalar(candleScale)
    candle.group.position.set(x, 0.48, mobile ? 1.2 : 1.3)
    group.add(candle.group)
    flames.push(candle.flame)
    candleLights.push(candle.light)
    group.add(candle.light)
  }

  return { group, cylinder, hit, risingStick, smoke, embers: burner.userData.embers, emberHalos: burner.userData.emberHalos, emberLight: burner.userData.emberLight, flames, candleLights, sticks, lotTable, lotLeg, burner }
}


function emberHaloTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31)
  g.addColorStop(0, 'rgba(255, 220, 150, 0.95)')
  g.addColorStop(0.25, 'rgba(255, 140, 50, 0.55)')
  g.addColorStop(1, 'rgba(255, 90, 20, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(canvas)
}

function makeBurner() {
  const burner = new THREE.Group()
  const embers: THREE.Mesh[] = []
  const halos: THREE.Sprite[] = []
  const bronze = new THREE.MeshStandardMaterial({
    color: 0xd4a040,
    roughness: 0.36,
    metalness: 0.55,
    side: THREE.DoubleSide,
  })
  const bronzeDark = new THREE.MeshStandardMaterial({ color: 0x6a4418, roughness: 0.45, metalness: 0.48 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xe8c86a, roughness: 0.3, metalness: 0.52 })
  const ashMat = new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.96 })

  // 三足: three stout legs, one facing the viewer, splayed slightly outward with paw feet.
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2 + Math.PI / 2
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.2, 8), bronzeDark)
    leg.position.set(Math.cos(angle) * 0.125, 0.105, Math.sin(angle) * 0.125)
    leg.rotation.z = -Math.cos(angle) * 0.18
    leg.rotation.x = Math.sin(angle) * 0.18
    burner.add(leg)
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), bronzeDark)
    paw.scale.set(1, 0.7, 1)
    paw.position.set(Math.cos(angle) * 0.145, 0.022, Math.sin(angle) * 0.145)
    burner.add(paw)
  }

  // 鼎式炉身: rounded lower belly, nearly straight sides, a flat out-turned rim (冲天耳炉),
  // open mouth down to the ash — not a rounded bowl.
  const bowlPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.08, 0.005),
    new THREE.Vector2(0.14, 0.03),
    new THREE.Vector2(0.185, 0.08),
    new THREE.Vector2(0.2, 0.14),
    new THREE.Vector2(0.2, 0.24),
    new THREE.Vector2(0.2, 0.28),
    new THREE.Vector2(0.225, 0.29), // out-turned rim
    new THREE.Vector2(0.228, 0.315), // rim top
    new THREE.Vector2(0.17, 0.31), // turn into mouth
    new THREE.Vector2(0.15, 0.2),
    new THREE.Vector2(0.12, 0.12),
    new THREE.Vector2(0.0, 0.11), // ash floor — open cavity
  ]
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPoints, 28), bronze)
  bowl.position.y = 0.15
  burner.add(bowl)

  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.011, 8, 28), gold)
  lip.rotation.x = Math.PI / 2
  lip.position.y = 0.462
  // Relief bands (弦纹) and a row of small bosses around the belly.
  for (const [yy, rr] of [[0.3, 0.196], [0.4, 0.203]] as const) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.006, 6, 28), bronzeDark)
    band.rotation.x = Math.PI / 2
    band.position.y = yy
    burner.add(band)
  }
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), gold)
    boss.position.set(Math.cos(a) * 0.203, 0.35, Math.sin(a) * 0.203)
    burner.add(boss)
  }
  burner.add(lip)

  const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16), ashMat)
  ash.position.y = 0.24
  burner.add(ash)

  // 立耳: upright rectangular ears rising from the rim, the classic 香炉 silhouette.
  // 冲天耳: tall upright ears rising from the rim, slightly flared outward.
  for (const side of [-1, 1]) {
    const ear = beveledMesh(0.034, 0.19, 0.08, bronze, 0.008)
    ear.position.set(side * 0.2, 0.465 - 0.19, 0)
    ear.rotation.z = side * -0.14
    burner.add(ear)
    const earTop = beveledMesh(0.05, 0.025, 0.085, gold, 0.006)
    earTop.position.set(side * 0.226, 0.465 + 0.19 - 0.025 - 0.025, 0)
    earTop.rotation.z = side * -0.14
    burner.add(earTop)
  }

  for (const [x, z] of [
    [-0.035, 0.01],
    [0.0, -0.015],
    [0.035, 0.008],
  ] as const) {
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.36, 6),
      new THREE.MeshStandardMaterial({ color: 0xd2b07a, roughness: 0.55 }),
    )
    stick.position.set(x, 0.44, z)
    burner.add(stick)
    // Short grey ash section just under the ember.
    const ashTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0085, 0.008, 0.035, 6),
      new THREE.MeshStandardMaterial({ color: 0x8a8680, roughness: 0.9 }),
    )
    ashTip.position.set(x, 0.6, z)
    burner.add(ashTip)
    const ember = new THREE.Mesh(
      new THREE.SphereGeometry(0.0105, 8, 8),
      new THREE.MeshStandardMaterial({
        color: 0xff7a2a,
        emissive: 0xff5e14,
        emissiveIntensity: 3.0,
        roughness: 0.5,
      }),
    )
    ember.position.set(x, 0.623, z)
    burner.add(ember)
    embers.push(ember)
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: emberHaloTexture(),
        color: 0xffa040,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    halo.position.set(x, 0.623, z + 0.004)
    halo.scale.setScalar(0.1)
    halo.userData.base = 0.1
    burner.add(halo)
    halos.push(halo)
  }
  const emberLight = new THREE.PointLight(0xff7a30, 0.25, 0.9, 2)
  emberLight.position.set(0, 0.66, 0.02)
  burner.add(emberLight)
  burner.userData.embers = embers
  burner.userData.emberHalos = halos
  burner.userData.emberLight = emberLight
  return burner
}








function makeCandle() {
  const group = new THREE.Group()
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.36, metalness: 0.45 })
  const waxMat = new THREE.MeshStandardMaterial({ color: 0xf0e2c4, roughness: 0.52 })

  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.028, 14), gold)
  saucer.position.y = 0.015
  group.add(saucer)

  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.3, 14), waxMat)
  wax.position.y = 0.18
  group.add(wax)

  const wick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.032, 4),
    new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.8 }),
  )
  wick.position.y = 0.35
  group.add(wick)

  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffc56a }),
  )
  flame.scale.set(0.65, 1.3, 0.65)
  flame.position.y = 0.41
  group.add(flame)
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xfff6d0 }),
  )
  core.position.y = 0.39
  group.add(core)

  const light = new THREE.PointLight(0xffa040, 1.2, 4.2)
  light.position.set(0, 0.44, 0)
  group.add(light)
  return { group, flame, light }
}


function setStickLabel(stick: THREE.Group, stickNumber?: number) {
  const label = stick.children.find((child) => child instanceof THREE.Mesh && child.geometry instanceof THREE.PlaneGeometry)
  if (!(label instanceof THREE.Mesh)) return
  const material = label.material
  if (!(material instanceof THREE.MeshBasicMaterial) || !material.map) return
  const canvas = material.map.image as HTMLCanvasElement
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const text = stickNumber ? String(stickNumber) : ''
  if (canvas.dataset.value === text) return
  canvas.dataset.value = text
  ctx.clearRect(0, 0, 64, 64)
  ctx.fillStyle = '#5a1a14'
  ctx.font = 'bold 32px serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 32, 34)
  material.map.needsUpdate = true
}

function mountainTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 384
  const ctx = canvas.getContext('2d')
  if (!ctx) return new THREE.CanvasTexture(canvas)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const peaks = [
    [0, 280, 180, 90, 360, 300],
    [220, 310, 430, 70, 640, 320],
    [520, 300, 760, 110, 1024, 290],
  ]
  ctx.fillStyle = 'rgba(18, 24, 34, 0.95)'
  for (const [x1, y1, x2, y2, x3, y3] of peaks) {
    ctx.beginPath()
    ctx.moveTo(x1, 384)
    ctx.lineTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.lineTo(x3, y3)
    ctx.lineTo(x3, 384)
    ctx.closePath()
    ctx.fill()
  }
  ctx.fillStyle = 'rgba(70, 84, 104, 0.28)'
  ctx.beginPath()
  ctx.moveTo(80, 384)
  ctx.lineTo(300, 160)
  ctx.lineTo(520, 384)
  ctx.fill()
  return new THREE.CanvasTexture(canvas)
}

function cloudTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) return new THREE.CanvasTexture(canvas)
  const gradient = ctx.createRadialGradient(128, 64, 8, 128, 64, 110)
  gradient.addColorStop(0, 'rgba(236, 226, 206, 0.7)')
  gradient.addColorStop(0.55, 'rgba(210, 200, 184, 0.28)')
  gradient.addColorStop(1, 'rgba(210, 200, 184, 0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 256, 128)
  return new THREE.CanvasTexture(canvas)
}


function daoPlaqueTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#1a120e'
  ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = '#c9a24b'
  ctx.lineWidth = 8
  ctx.strokeRect(18, 18, 220, 220)
  ctx.fillStyle = '#e8d5a3'
  ctx.font = 'bold 140px "Ma Shan Zheng", "Noto Serif SC", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('道', 128, 138)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function baguaTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (!ctx) return new THREE.CanvasTexture(canvas)
  ctx.fillStyle = '#1a1612'
  ctx.beginPath()
  ctx.arc(256, 256, 250, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#c9a24b'
  ctx.lineWidth = 8
  ctx.stroke()
  ctx.fillStyle = '#f3ebdd'
  ctx.beginPath()
  ctx.arc(256, 256, 78, Math.PI * 0.5, Math.PI * 1.5)
  ctx.fill()
  ctx.fillStyle = '#1a120e'
  ctx.beginPath()
  ctx.arc(256, 256, 78, Math.PI * 1.5, Math.PI * 0.5)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(256, 217, 39, 0, Math.PI * 2)
  ctx.fillStyle = '#f3ebdd'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(256, 295, 39, 0, Math.PI * 2)
  ctx.fillStyle = '#1a120e'
  ctx.fill()
  ctx.fillStyle = '#1a120e'
  ctx.beginPath()
  ctx.arc(256, 217, 10, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#f3ebdd'
  ctx.beginPath()
  ctx.arc(256, 295, 10, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#e6d3a1'
  ctx.lineWidth = 7
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 - Math.PI / 2
    const cx = 256 + Math.cos(angle) * 168
    const cy = 256 + Math.sin(angle) * 168
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(angle + Math.PI / 2)
    for (let line = 0; line < 3; line += 1) {
      const y = (line - 1) * 14
      const broken = ((i + line) % 2 === 0)
      ctx.beginPath()
      if (broken) {
        ctx.moveTo(-28, y)
        ctx.lineTo(-6, y)
        ctx.moveTo(6, y)
        ctx.lineTo(28, y)
      } else {
        ctx.moveTo(-28, y)
        ctx.lineTo(28, y)
      }
      ctx.stroke()
    }
    ctx.restore()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}


export function disposeTemple(scene: THREE.Scene) {
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose()
      const material = object.material
      const materials = Array.isArray(material) ? material : [material]
      for (const item of materials) {
        if ('map' in item && item.map) item.map.dispose()
        item.dispose()
      }
    }
  })
}
