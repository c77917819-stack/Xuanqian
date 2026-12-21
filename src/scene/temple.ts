import * as THREE from 'three'
import type { TongPhase } from '../components/QianTong'
import { loadPriestGender } from '../lib/priestGender'
import { applyPriestPose, buildPriest, easePose, PRIEST_POSES, type PriestPose, type PriestRig } from './priest'

export interface TempleWorld {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  priest: PriestRig | null
  cylinder: THREE.Group
  cylinderHit: THREE.Object3D
  risingStick: THREE.Group
  bagua: THREE.Group
  clouds: THREE.Group[]
  smoke: THREE.Mesh[]
  flames: THREE.Mesh[]
  candleLights: THREE.PointLight[]
  sticks: THREE.Mesh[]
  pose: PriestPose
}

export function buildTemple(variant: 'home' | 'draw'): TempleWorld {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x7d8f9e)
  scene.fog = new THREE.FogExp2(0x9aabba, 0.009)

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80)
  camera.position.set(variant === 'draw' ? 0.35 : 0.55, variant === 'draw' ? 1.55 : 2.05, variant === 'draw' ? 6.2 : 10.4)
  camera.lookAt(variant === 'draw' ? -0.55 : -0.35, variant === 'draw' ? 1.05 : 1.25, variant === 'draw' ? 0.55 : 0.2)

  scene.add(new THREE.HemisphereLight(0xc9d4ea, 0x1a120c, 0.72))
  const key = new THREE.DirectionalLight(0xffe2b8, 1.25)
  key.position.set(3.2, 6.5, 5)
  const rim = new THREE.DirectionalLight(0x8eadd4, 0.35)
  rim.position.set(-4, 3, -2)
  scene.add(key, rim)

  scene.add(makeMountains())
  scene.add(makeBamboo())
  scene.add(makeMist())
  scene.add(makeGround())
  const bagua = makeBagua()
  scene.add(bagua)
  scene.add(makeHall())
  scene.add(makePaifang())

  const clouds = makeClouds()
  clouds.forEach((cloud) => scene.add(cloud))

  const altar = makeAltar()
  scene.add(altar.group)

  let priest: PriestRig | null = null
  priest = buildPriest(loadPriestGender())
  if (variant === 'home') {
    priest.root.position.set(-0.85, 0.02, 1.35)
    priest.root.scale.setScalar(1.28)
    priest.root.rotation.y = 0.18
  } else {
    priest.root.position.set(-1.28, 0.02, 1.05)
    priest.root.scale.setScalar(1.38)
  }
  scene.add(priest.root)
  const priestLight = new THREE.SpotLight(0xffe6c4, variant === 'home' ? 2.6 : 3.4, 8, 0.78, 0.5, 1.15)
  priestLight.position.set(-0.15, 3.4, 3.6)
  priestLight.target = priest.root
  const priestFill = new THREE.PointLight(0xffd2a0, variant === 'home' ? 1.35 : 1.8, 5)
  priestFill.position.set(-1.85, 1.7, 2.3)
  scene.add(priestLight, priestLight.target, priestFill)

  return {
    scene,
    camera,
    priest,
    cylinder: altar.cylinder,
    cylinderHit: altar.hit,
    risingStick: altar.risingStick,
    bagua,
    clouds,
    smoke: altar.smoke,
    flames: altar.flames,
    candleLights: altar.candleLights,
    sticks: altar.sticks,
    pose: { ...PRIEST_POSES.ready },
  }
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

  if (!reduceMotion) {
    world.bagua.rotation.y = time * 0.08
    world.clouds.forEach((cloud, index) => {
      cloud.position.x = cloud.userData.baseX + Math.sin(time * 0.12 + index) * 0.45
      cloud.position.y = cloud.userData.baseY + Math.sin(time * 0.2 + index * 1.3) * 0.08
    })
    world.smoke.forEach((puff, index) => {
      const cycle = (time * 0.35 + index * 0.17) % 1
      puff.position.y = puff.userData.baseY + cycle * 1.15
      puff.position.x = puff.userData.baseX + Math.sin(time * 1.4 + index) * 0.06
      const material = puff.material as THREE.MeshBasicMaterial
      material.opacity = 0.48 * (1 - cycle)
      puff.scale.setScalar(0.85 + cycle * 1.35)
      puff.lookAt(world.camera.position)
    })
    world.flames.forEach((flame, index) => {
      flame.scale.y = 1 + Math.sin(time * 9 + index) * 0.12
      flame.rotation.z = Math.sin(time * 7 + index) * 0.08
    })
    world.candleLights.forEach((light, index) => {
      light.intensity = 1.1 + Math.sin(time * 8 + index * 1.7) * 0.25
    })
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
    world.risingStick.position.y = phase === 'fallen' ? 1.55 : 1.25
    setStickLabel(world.risingStick, options.stickNumber)
  }

  if (world.priest) {
    const targetPhase = variant === 'home' ? 'idle' : phase
    const target = PRIEST_POSES[targetPhase] ?? PRIEST_POSES.ready
    easePose(world.pose, target, reduceMotion ? 1 : 0.08)
    applyPriestPose(world.priest, world.pose, time, reduceMotion, options.stickNumber)
    const homeTurn = variant === 'home' ? 0.18 : 0
    world.priest.root.rotation.y = homeTurn + world.pose.turn
    if (variant === 'home') {
      world.priest.root.position.x = mobile ? -0.15 : -0.85
      world.priest.root.position.y = 0.02
      world.priest.root.scale.setScalar(mobile ? 1.12 : 1.28)
    } else {
      world.priest.root.position.x = mobile ? -0.2 : -1.28
      world.priest.root.scale.setScalar(mobile ? 1.18 : 1.38)
    }
    if (world.pose.sit < 0.2) {
      world.priest.root.position.y += reduceMotion ? 0 : Math.sin(time * 1.4) * 0.012
    }
    if (phase === 'shaking' && !reduceMotion) {
      world.priest.rightArm.rotation.x += Math.sin(time * 14) * 0.1
      world.priest.leftArm.rotation.x += Math.sin(time * 14 + 0.5) * 0.08
    }
  }

  const restZ = variant === 'draw' ? (mobile ? 8.8 : 6.7) : mobile ? 9.6 : 10.2
  const closeZ = variant === 'draw' ? (mobile ? 7.6 : 6.1) : restZ
  const incenseZ = variant === 'draw' ? (mobile ? 7.2 : 6.3) : restZ
  const targetZ = phase === 'incense' || phase === 'meditating' ? incenseZ : drawing ? closeZ : restZ
  const targetY = phase === 'incense' ? (mobile ? 1.72 : 1.55) : drawing ? (mobile ? 1.78 : 1.65) : variant === 'draw' ? (mobile ? 1.92 : 1.85) : (mobile ? 1.55 : 2.05)
  const sway = reduceMotion || variant === 'home' ? 0 : Math.sin(time * 0.18) * 0.08
  world.camera.position.z += (targetZ - world.camera.position.z) * (reduceMotion ? 1 : 0.035)
  world.camera.position.y += (targetY - world.camera.position.y) * (reduceMotion ? 1 : 0.035)
  world.camera.position.x = (variant === 'draw' ? (mobile ? 0.05 : 0.22) : (mobile ? 0.15 : 0.45)) + sway
  const lookX = variant === 'draw' ? (mobile ? -0.05 : -0.55) : (mobile ? -0.15 : -0.25)
  const lookY = phase === 'incense' ? (mobile ? 0.72 : 1.15) : drawing ? (mobile ? 0.7 : 1.2) : variant === 'draw' ? (mobile ? 0.62 : 1.22) : (mobile ? 1.15 : 1.25)
  const lookZ = variant === 'draw' ? 0.55 : 0.35
  world.camera.lookAt(lookX, lookY, lookZ)
}

function makeGround() {
  const group = new THREE.Group()
  const stone = new THREE.MeshStandardMaterial({ color: 0x6d7884, roughness: 0.92 })
  const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), stone)
  floor.rotation.x = -Math.PI / 2
  floor.position.y = 0
  group.add(floor)
  const path = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 8.5),
    new THREE.MeshStandardMaterial({ color: 0x7a8794, roughness: 0.88 }),
  )
  path.rotation.x = -Math.PI / 2
  path.position.set(0, 0.01, 1.2)
  group.add(path)
  // flagstones
  for (let i = 0; i < 10; i += 1) {
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(0.85 + (i % 3) * 0.08, 0.04, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x667280, roughness: 0.9 }),
    )
    slab.position.set(((i % 5) - 2) * 1.05, 0.02, -0.4 + Math.floor(i / 5) * 1.1)
    group.add(slab)
  }
  return group
}

function makeMountains() {
  const group = new THREE.Group()
  const texture = mountainTexture()
  const layers = [
    { z: -22, y: 5.0, scale: 36, opacity: 0.38 },
    { z: -18, y: 4.0, scale: 28, opacity: 0.52 },
    { z: -14.5, y: 3.0, scale: 23, opacity: 0.66 },
    { z: -11.5, y: 2.15, scale: 18, opacity: 0.8 },
  ]
  for (const layer of layers) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(layer.scale, layer.scale * 0.36),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: layer.opacity,
        depthWrite: false,
      }),
    )
    mesh.position.set(0, layer.y, layer.z)
    group.add(mesh)
  }
  return group
}


function makeBamboo() {
  const group = new THREE.Group()
  const culm = new THREE.MeshStandardMaterial({ color: 0x2a5536, roughness: 0.62 })
  const joint = new THREE.MeshStandardMaterial({ color: 0x1e3f28, roughness: 0.55 })
  const leaf = new THREE.MeshStandardMaterial({
    color: 0x4a7a52,
    roughness: 0.55,
    side: THREE.DoubleSide,
  })
  const clumps: Array<[number, number, number, number]> = [
    [-5.2, -1.2, 3.4, 0],
    [-4.55, 0.35, 2.8, 0.2],
    [-4.9, -0.4, 3.0, -0.15],
    [4.8, -0.8, 3.2, 0.1],
    [5.35, 0.55, 2.6, -0.2],
    [5.0, -0.15, 2.9, 0.05],
    [-3.7, -2.3, 2.4, 0.12],
    [4.15, -2.15, 2.7, -0.08],
    [-5.6, 1.0, 2.2, 0.25],
    [5.7, 1.1, 2.1, -0.18],
  ]
  for (const [x, z, h, lean] of clumps) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.048, h, 10), culm)
    stalk.position.set(x, h / 2, z)
    stalk.rotation.z = lean
    group.add(stalk)
    const segments = Math.max(4, Math.floor(h / 0.55))
    for (let s = 1; s < segments; s += 1) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 6, 12), joint)
      ring.rotation.x = Math.PI / 2
      ring.position.set(x + lean * (s / segments) * h * 0.4, (s / segments) * h, z)
      group.add(ring)
    }
    for (let i = 0; i < 8; i += 1) {
      const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.1), leaf)
      const yy = h * (0.35 + (i % 5) * 0.12)
      blade.position.set(x + Math.sin(i * 1.7) * 0.28, yy, z + Math.cos(i * 1.3) * 0.22)
      blade.rotation.set(-0.5 + (i % 3) * 0.15, i * 0.9, 0.35 * ((i % 2) * 2 - 1))
      group.add(blade)
    }
  }
  return group
}

function makeMist() {
  const group = new THREE.Group()
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xc5d0da,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  })
  for (const [x, y, z, sx, sy] of [
    [0, 1.8, -6.5, 16, 3.2],
    [-3, 1.2, -4.2, 8, 2.0],
    [3.5, 1.4, -5.0, 9, 2.4],
  ] as const) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), mistMat.clone())
    plane.position.set(x, y, z)
    group.add(plane)
  }
  return group
}

function makeHall() {
  const hall = new THREE.Group()
  hall.position.z = -3.4

  const platform = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.28, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.8 }),
  )
  platform.position.y = 0.14
  hall.add(platform)

  // Low rear screen — open courtyard toward mountains, no closed interior wall
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 1.15, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x3a4552, roughness: 0.9 }),
  )
  wall.position.set(0, 0.72, -2.4)
  hall.add(wall)

  // Side screens only; center stays open
  for (const x of [-2.35, 2.35]) {
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 2.1, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x33404c, roughness: 0.9 }),
    )
    wing.position.set(x, 1.2, -2.35)
    hall.add(wing)
  }

  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.1, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x1a120e, roughness: 0.5, map: daoPlaqueTexture() }),
  )
  plaque.position.set(0, 2.72, 0.62)
  hall.add(plaque)
  const taiji = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 32),
    new THREE.MeshBasicMaterial({ map: baguaTexture(), transparent: true, opacity: 0.85 }),
  )
  taiji.position.set(1.05, 2.72, 0.66)
  hall.add(taiji)

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.62 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.35, metalness: 0.4 })
  for (const x of [-2.6, -1.3, 1.3, 2.6]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 2.35, 14), pillarMat)
    pillar.position.set(x, 1.35, 0.55)
    hall.add(pillar)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.12, 12), gold)
    base.position.set(x, 0.32, 0.55)
    hall.add(base)
  }

  const beam = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.16, 0.22), gold)
  beam.position.set(0, 2.55, 0.55)
  hall.add(beam)

  hall.add(makeRoof(0, 2.72, 0.05, 7.6, 3.1))
  hall.add(makeEaveTips(7.4, 2.58, 1.35))

  const sideRoofL = makeRoof(-3.55, 2.05, 0.15, 2.3, 1.9)
  const sideRoofR = makeRoof(3.55, 2.05, 0.15, 2.3, 1.9)
  hall.add(sideRoofL, sideRoofR)
  return hall
}

function makeRoof(x: number, y: number, z: number, width: number, depth: number) {
  const roof = new THREE.Group()
  roof.position.set(x, y, z)
  const tile = new THREE.MeshStandardMaterial({ color: 0x2a384c, roughness: 0.52, metalness: 0.1 })
  const front = new THREE.Mesh(new THREE.BoxGeometry(width, 0.07, depth * 0.58), tile)
  front.position.set(0, 0.22, depth * 0.2)
  front.rotation.x = 0.34
  const back = front.clone()
  back.position.z = -depth * 0.2
  back.rotation.x = -0.34
  const ridge = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.9, 0.1, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.38, metalness: 0.38 }),
  )
  ridge.position.y = 0.52
  const lip = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.02, 0.05, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x1c2836, roughness: 0.5 }),
  )
  lip.position.set(0, 0.02, depth * 0.46)
  roof.add(front, back, ridge, lip)
  return roof
}

function makeEaveTips(width: number, y: number, z: number) {
  const group = new THREE.Group()
  const mat = new THREE.MeshStandardMaterial({ color: 0x243044, roughness: 0.5 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.36, metalness: 0.4 })
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.34), mat)
    tip.position.set(side * width * 0.48, y + 0.08, z)
    tip.rotation.z = side * -0.62
    tip.rotation.x = -0.18
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), gold)
    finial.position.set(side * width * 0.52, y + 0.22, z + 0.04)
    group.add(tip, finial)
  }
  return group
}

function makePaifang() {
  const gate = new THREE.Group()
  const red = new THREE.MeshStandardMaterial({ color: 0x8d221c, roughness: 0.5 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.34, metalness: 0.42 })
  for (const x of [-4.15, 4.15]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.4, 12), red)
    pillar.position.set(x, 1.7, 2.55)
    gate.add(pillar)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.12, 12), gold)
    base.position.set(x, 0.08, 2.55)
    gate.add(base)
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.12, 0.16), gold)
  beam.position.set(0, 3.28, 2.55)
  gate.add(beam)
  return gate
}

function makeBagua() {
  const group = new THREE.Group()
  group.position.set(0.15, 0.015, 0.7)
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(2.05, 48),
    new THREE.MeshBasicMaterial({ map: baguaTexture() }),
  )
  disc.rotation.x = -Math.PI / 2
  group.add(disc)
  return group
}

function makeClouds() {
  const texture = cloudTexture()
  const clouds: THREE.Group[] = []
  const spots = [
    [-4.2, 3.6, -6.5],
    [3.8, 3.9, -7.2],
    [-2.2, 4.3, -8.4],
    [2.4, 4.1, -5.8],
    [0.2, 4.6, -9],
  ]
  spots.forEach(([x, y, z], index) => {
    const cloud = new THREE.Group()
    const sprite = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4 + (index % 3) * 0.4, 0.9),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0.8 }),
    )
    cloud.add(sprite)
    cloud.position.set(x, y, z)
    cloud.userData.baseX = x
    cloud.userData.baseY = y
    clouds.push(cloud)
  })
  return clouds
}

function makeAltar() {
  const group = new THREE.Group()
  const smoke: THREE.Mesh[] = []
  const flames: THREE.Mesh[] = []
  const candleLights: THREE.PointLight[] = []
  const sticks: THREE.Mesh[] = []

  const dais = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.28, 0.18, 28),
    new THREE.MeshStandardMaterial({ color: 0x3a2c24, roughness: 0.75 }),
  )
  dais.position.set(0.15, 0.1, 0.7)
  group.add(dais)

  const cylinder = new THREE.Group()
  cylinder.position.set(0.15, 0.2, 0.7)
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.36, 0.95, 24),
    new THREE.MeshStandardMaterial({ color: 0x8f241c, roughness: 0.46 }),
  )
  body.position.y = 0.55
  cylinder.add(body)
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.025, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.32, metalness: 0.45 }),
  )
  band.rotation.x = Math.PI / 2
  band.position.y = 0.78
  cylinder.add(band)

  const bamboo = new THREE.MeshStandardMaterial({ color: 0xe4c57a, roughness: 0.5 })
  for (let i = 0; i < 11; i += 1) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 6), bamboo)
    const angle = (i / 11) * Math.PI * 2
    stick.position.set(Math.cos(angle) * 0.12, 1.15, Math.sin(angle) * 0.12)
    stick.rotation.z = (i - 5) * 0.02
    cylinder.add(stick)
    sticks.push(stick)
  }
  group.add(cylinder)

  const hit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 1.6, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  hit.position.set(0.15, 0.9, 0.7)
  group.add(hit)

  const risingStick = new THREE.Group()
  risingStick.position.set(0.15, 1.25, 0.7)
  risingStick.visible = false
  const risen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: 0xf0d48a, roughness: 0.4 }),
  )
  risingStick.add(risen)
  const labelCanvas = document.createElement('canvas')
  labelCanvas.width = 64
  labelCanvas.height = 64
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.22),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(labelCanvas), transparent: true }),
  )
  label.position.set(0, 0.1, 0.04)
  risingStick.add(label)
  group.add(risingStick)

  for (const x of [-1.35, 1.55]) {
    const burner = makeBurner()
    burner.position.set(x, 0.18, 1.15)
    group.add(burner)
    for (let i = 0; i < 10; i += 1) {
      const puff = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.28),
        new THREE.MeshBasicMaterial({ map: cloudTexture(), transparent: true, opacity: 0.5, depthWrite: false }),
      )
      puff.position.set(x, 0.85, 1.15)
      puff.userData.baseX = x
      puff.userData.baseY = 0.85
      group.add(puff)
      smoke.push(puff)
    }
  }

  for (const x of [-2.15, 2.25]) {
    const candle = makeCandle()
    candle.group.position.set(x, 0.18, 1.45)
    group.add(candle.group)
    flames.push(candle.flame)
    candleLights.push(candle.light)
    group.add(candle.light)
  }

  return { group, cylinder, hit, risingStick, smoke, flames, candleLights, sticks }
}

function makeBurner() {
  const burner = new THREE.Group()
  const bronze = new THREE.MeshStandardMaterial({ color: 0x8a6232, roughness: 0.4, metalness: 0.45 })
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.22, 16), bronze)
  bowl.position.y = 0.28
  burner.add(bowl)
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.22, 10), bronze)
  stem.position.y = 0.1
  burner.add(stem)
  for (const x of [-0.04, 0, 0.04]) {
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.28, 5),
      new THREE.MeshStandardMaterial({ color: 0xc4a46a, roughness: 0.6 }),
    )
    stick.position.set(x, 0.52, 0)
    burner.add(stick)
  }
  return burner
}

function makeCandle() {
  const group = new THREE.Group()
  const wax = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 0.32, 12),
    new THREE.MeshStandardMaterial({ color: 0xf0e2c4, roughness: 0.55 }),
  )
  wax.position.y = 0.2
  group.add(wax)
  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffc56a }),
  )
  flame.scale.set(0.7, 1.4, 0.7)
  flame.position.y = 0.42
  group.add(flame)
  const light = new THREE.PointLight(0xffb15a, 1.2, 4.5)
  light.position.set(0, 0.5, 0)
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
