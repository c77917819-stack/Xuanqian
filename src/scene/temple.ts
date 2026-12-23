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
    altar.group.position.x = mobile ? 0.9 : 0.95
    altar.group.position.z = mobile ? -0.25 : -0.2
    if (mobile) {
      altar.burner.scale.setScalar(0.5)
      altar.cylinder.scale.setScalar(0.48)
      altar.lotTable.scale.setScalar(0.48)
      // Keep candles tiny on phones.
      for (const child of altar.group.children) {
        if (child === altar.cylinder || child === altar.lotTable || child === altar.lotLeg || child === altar.burner) continue
      }
    }
    // Lot cylinder stays inside the phone frame, clear of the priest silhouette.
    altar.cylinder.position.x = mobile ? 0.42 : 1.0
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
    rimLight: rim,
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

  world.rimLight.intensity = mobile ? 0.72 : 0.95

  if (!reduceMotion) {
    world.bagua.rotation.y = time * 0.06
    world.clouds.forEach((cloud, index) => {
      cloud.position.x = cloud.userData.baseX + Math.sin(time * 0.1 + index) * 0.35
      cloud.position.y = cloud.userData.baseY + Math.sin(time * 0.16 + index * 1.3) * 0.06
    })
    world.smoke.forEach((puff, index) => {
      if (mobile && index % 2 === 1) {
        puff.visible = false
        return
      }
      puff.visible = true
      const cycle = (time * 0.32 + index * 0.17) % 1
      puff.position.y = puff.userData.baseY + cycle * 1.25
      puff.position.x = puff.userData.baseX + Math.sin(time * 1.2 + index) * 0.05
      const material = puff.material as THREE.MeshBasicMaterial
      material.opacity = (mobile ? 0.32 : 0.42) * (1 - cycle)
      puff.scale.setScalar(0.9 + cycle * 1.4)
      puff.lookAt(world.camera.position)
    })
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
    world.smoke.forEach((puff, index) => {
      puff.visible = !(mobile && index % 2 === 1)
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
  }

  const restZ = variant === 'draw' ? (mobile ? 8.2 : 6.4) : mobile ? 7.6 : 8.0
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

  const wood = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.68 })
  const woodMid = new THREE.MeshStandardMaterial({ color: 0x3a281c, roughness: 0.64 })
  const woodLite = new THREE.MeshStandardMaterial({ color: 0x4a3424, roughness: 0.6 })
  const tile = new THREE.MeshStandardMaterial({ color: 0x161e2a, roughness: 0.46, metalness: 0.14 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.34, metalness: 0.42 })
  const stone = new THREE.MeshStandardMaterial({ color: 0x5a6878, roughness: 0.7, metalness: 0.06 })
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0x3a4450, roughness: 0.78, metalness: 0.05 })
  const glow = new THREE.MeshStandardMaterial({
    color: 0xffc078,
    emissive: 0xff8a30,
    emissiveIntensity: 0.4,
    roughness: 0.62,
  })
  const lattice = new THREE.MeshStandardMaterial({ color: 0x1c140e, roughness: 0.52 })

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

  // Lattice windows: dim glow behind a dense wood screen (reads as window, not yellow slab).
  const windowXs = mobile ? [0] : [-1.7, 0, 1.7]
  for (const x of windowXs) {
    const recess = beveledMesh(0.9, 0.78, 0.08, wood, 0.015)
    recess.position.set(x, 1.1, -2.08)
    hall.add(recess)
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.58), glow)
    pane.position.set(x, 1.1, -2.03)
    hall.add(pane)
    for (let col = -3; col <= 3; col += 1) {
      const mullion = beveledMesh(0.022, 0.58, 0.018, lattice, 0.003)
      mullion.position.set(x + col * 0.09, 1.1, -2.0)
      hall.add(mullion)
    }
    for (let row = -2; row <= 2; row += 1) {
      const rail = beveledMesh(0.72, 0.022, 0.018, lattice, 0.003)
      rail.position.set(x, 1.1 + row * 0.1, -2.0)
      hall.add(rail)
    }
    // Outer frame stile
    for (const ox of [-0.38, 0.38]) {
      const stile = beveledMesh(0.05, 0.72, 0.04, woodLite, 0.008)
      stile.position.set(x + ox, 1.1, -1.99)
      hall.add(stile)
    }
    const lamp = new THREE.PointLight(0xffa850, mobile ? 0.32 : 0.42, 3.6)
    lamp.position.set(x, 1.15, -1.65)
    hall.add(lamp)
  }

  for (const x of [-2.4, 2.4]) {
    const wing = beveledMesh(1.25, 1.85, 0.2, woodMid, 0.03)
    wing.position.set(x, 1.2, -2.15)
    hall.add(wing)
    if (!mobile) {
      const wingFrame = beveledMesh(0.5, 0.7, 0.05, wood, 0.012)
      wingFrame.position.set(x, 1.15, -2.03)
      hall.add(wingFrame)
      const wingGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.52), glow)
      wingGlow.position.set(x, 1.15, -2.0)
      hall.add(wingGlow)
      for (const ox of [-0.1, 0.1]) {
        const m = beveledMesh(0.02, 0.52, 0.015, lattice, 0.003)
        m.position.set(x + ox, 1.15, -1.98)
        hall.add(m)
      }
    }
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

  // Colonnade with square stone plinth + drum base on the platform.
  for (const x of [-2.25, -1.1, 1.1, 2.25]) {
    const plinth = beveledMesh(0.38, 0.14, 0.38, stone, 0.02)
    plinth.position.set(x, 0.3, 0.55)
    hall.add(plinth)
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.14, 14), stone)
    drum.position.set(x, 0.42, 0.55)
    hall.add(drum)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.016, 6, 16), gold)
    ring.rotation.x = Math.PI / 2
    ring.position.set(x, 0.5, 0.55)
    hall.add(ring)
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.15, mobile ? 10 : 16), wood)
    pillar.position.set(x, 1.55, 0.55)
    hall.add(pillar)
    const capital = beveledMesh(0.3, 0.09, 0.3, gold, 0.015)
    capital.position.set(x, 2.62, 0.55)
    hall.add(capital)
  }

  // Dougong-like brackets under the eaves.
  const bracketMat = new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.55 })
  for (const x of [-2.25, -1.1, 1.1, 2.25]) {
    for (const side of [-1, 1]) {
      const arm = beveledMesh(0.55, 0.06, 0.12, bracketMat, 0.01)
      arm.position.set(x + side * 0.28, 2.52, 0.58)
      hall.add(arm)
      const block = beveledMesh(0.12, 0.14, 0.14, bracketMat, 0.01)
      block.position.set(x + side * 0.5, 2.58, 0.58)
      hall.add(block)
      const tooth = beveledMesh(0.08, 0.1, 0.1, woodLite, 0.008)
      tooth.position.set(x + side * 0.5, 2.48, 0.7)
      hall.add(tooth)
    }
    const strut = beveledMesh(0.09, 0.24, 0.12, bracketMat, 0.01)
    strut.position.set(x, 2.48, 0.68)
    hall.add(strut)
  }
  const beam = beveledMesh(6.2, 0.14, 0.2, gold, 0.02)
  beam.position.set(0, 2.68, 0.55)
  hall.add(beam)
  const fascia = beveledMesh(6.5, 0.1, 0.14, tile, 0.02)
  fascia.position.set(0, 2.82, 0.85)
  hall.add(fascia)

  hall.add(makeRoof(0, 2.82, 0.0, 7.3, 3.15, mobile))
  hall.add(makeEaveTips(7.0, 2.62, 1.35))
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



function roofProfileGeometry(width: number, depth: number, rise: number, thickness: number) {
  // Cross-section along depth: low upturned eave at the front, rising to the ridge, mirrored at the back.
  const half = depth / 2
  const top: [number, number][] = []
  const steps = 14
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps // 0 front eave -> 1 ridge
    const z = half - t * half
    const curve = Math.pow(1 - t, 1.7)
    let y = rise * (1 - curve)
    if (t < 0.22) y += (0.22 - t) * 1.75 // upturned eave tip
    top.push([z, y])
  }
  const shape = new THREE.Shape()
  shape.moveTo(top[0][0], top[0][1])
  for (const [z, y] of top.slice(1)) shape.lineTo(z, y)
  for (let i = top.length - 2; i >= 0; i -= 1) shape.lineTo(-top[i][0], top[i][1])
  for (let i = 0; i < top.length; i += 1) shape.lineTo(-top[i][0], top[i][1] - thickness)
  for (let i = top.length - 2; i >= 0; i -= 1) shape.lineTo(top[i][0], top[i][1] - thickness)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 4 })
  // shape x = depth axis, extrusion = width axis
  geo.rotateY(Math.PI / 2)
  geo.translate(-width / 2, 0, 0)
  return geo
}

function roofTileTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#141c28'
  ctx.fillRect(0, 0, 256, 256)
  for (let row = 0; row < 16; row += 1) {
    for (let col = 0; col < 12; col += 1) {
      const x = col * 22 + (row % 2) * 11
      const y = row * 16
      ctx.fillStyle = row % 2 === 0 ? '#1a2434' : '#121820'
      ctx.beginPath()
      ctx.ellipse(x + 11, y + 10, 9, 7, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(60, 80, 110, 0.35)'
      ctx.stroke()
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(6, 3)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function makeRoof(x: number, y: number, z: number, width: number, depth: number, lite = false) {
  const roof = new THREE.Group()
  roof.position.set(x, y, z)
  const tileMap = lite ? null : roofTileTexture()
  const tile = new THREE.MeshStandardMaterial({
    color: 0x2a384c,
    map: tileMap || undefined,
    roughness: 0.5,
    metalness: 0.1,
    side: THREE.DoubleSide,
  })
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x2e3c50, roughness: 0.5 })
  const woodTrim = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.62 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.36, metalness: 0.4 })
  const rise = lite ? 0.68 : 1.12
  const shell = new THREE.Mesh(roofProfileGeometry(width, depth, rise, 0.09), tile)
  roof.add(shell)

  const ribCount = lite ? 6 : Math.min(16, Math.max(10, Math.round(width / 0.42)))
  const half = depth / 2
  for (let i = 0; i < ribCount; i += 1) {
    const rx = -width * 0.46 + (i * width * 0.92) / Math.max(1, ribCount - 1)
    for (const dir of [1, -1]) {
      const segs = lite ? 5 : 8
      for (let k = 0; k < segs; k += 1) {
        const t0 = k / segs
        const t1 = (k + 1) / segs
        const pt = (t: number) => {
          const zz = half - t * half
          let yy = rise * (1 - Math.pow(1 - t, 1.55))
          if (t < 0.2) yy += (0.2 - t) * 1.6
          return [zz, yy] as const
        }
        const [z0, y0] = pt(t0)
        const [z1, y1] = pt(t1)
        const len = Math.hypot(z1 - z0, y1 - y0)
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, len * 1.02, 6), ribMat)
        rib.position.set(rx, (y0 + y1) / 2 + 0.03, (dir * (z0 + z1)) / 2)
        rib.rotation.x = Math.atan2(dir * (z0 - z1), y1 - y0)
        roof.add(rib)
      }
    }
  }

  const ridge = beveledMesh(width * 0.86, 0.14, 0.22, tile, 0.02)
  ridge.position.y = rise + 0.05
  roof.add(ridge)
  const ridgeCap = beveledMesh(width * 0.7, 0.06, 0.12, gold, 0.015)
  ridgeCap.position.y = rise + 0.14
  roof.add(ridgeCap)
  for (let i = -3; i <= 3; i += 1) {
    if (i === 0) continue
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), gold)
    knob.position.set((i / 3) * width * 0.38, rise + 0.16, 0)
    roof.add(knob)
  }
  for (const side of [-1, 1]) {
    const chiwen = beveledMesh(0.16, 0.36, 0.24, tile, 0.02)
    chiwen.position.set(side * width * 0.43, rise + 0.18, 0)
    chiwen.rotation.z = side * -0.28
    roof.add(chiwen)
    const tip = beveledMesh(0.55, 0.055, 0.36, tile, 0.015)
    tip.position.set(side * width * 0.5, 0.18, depth * 0.5)
    tip.rotation.z = side * -0.7
    tip.rotation.x = -0.32
    roof.add(tip)
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), gold)
    finial.position.set(side * (width * 0.5 + 0.2), 0.42, depth * 0.5 + 0.05)
    roof.add(finial)
  }

  const fascia = beveledMesh(width * 1.0, 0.08, 0.07, woodTrim, 0.012)
  fascia.position.set(0, -0.06, depth * 0.5 + 0.02)
  roof.add(fascia)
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



function mobileRibCount(width: number) {
  return Math.max(8, Math.round(width / 0.34))
}

function makeEaveTips(width: number, y: number, z: number) {
  const group = new THREE.Group()
  const mat = new THREE.MeshStandardMaterial({ color: 0x1a2434, roughness: 0.48 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.34, metalness: 0.42 })
  for (const side of [-1, 1]) {
    const tip = beveledMesh(0.55, 0.045, 0.34, mat, 0.015)
    tip.position.set(side * width * 0.48, y + 0.08, z)
    tip.rotation.z = side * -0.65
    tip.rotation.x = -0.2
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), gold)
    finial.position.set(side * width * 0.52, y + 0.24, z + 0.04)
    group.add(tip, finial)
  }
  return group
}

function makePaifang(_mobile = false) {
  // Intentionally empty: a near-camera gate beam was reading as a bright orange bar
  // sliced under the header. Lanterns now hang from the hall eaves instead.
  return new THREE.Group()
}




function makeLantern(mobile = false) {
  const group = new THREE.Group()
  const frame = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.55 })
  const paper = new THREE.MeshStandardMaterial({
    color: 0xffb060,
    emissive: 0xff7a28,
    emissiveIntensity: 0.55,
    roughness: 0.6,
    transparent: true,
    opacity: 0.9,
  })
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 10), paper)
  group.add(body)
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.05, 10), frame)
  top.position.y = 0.16
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.045, 10), frame)
  bottom.position.y = -0.15
  group.add(top, bottom)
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
  burner.scale.setScalar(mobile ? 0.55 : 0.95)
  burner.position.set(0.32, 0.48, 0.9)
  group.add(burner)
  const puffCount = mobile ? 3 : 6
  for (let i = 0; i < puffCount; i += 1) {
    const puff = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.22),
      new THREE.MeshBasicMaterial({
        map: cloudTexture(),
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        color: 0xd8c8a8,
      }),
    )
    puff.position.set(0.32, 1.05, 0.9)
    puff.userData.baseX = 0.32
    puff.userData.baseY = 1.05
    group.add(puff)
    smoke.push(puff)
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

  const bamboo = new THREE.MeshStandardMaterial({ color: 0xe8c988, roughness: 0.48 })
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xb02822, roughness: 0.45 })
  const stickCount = mobile ? 7 : 12
  for (let i = 0; i < stickCount; i += 1) {
    const stick = new THREE.Group()
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.55, 5), bamboo)
    stick.add(shaft)
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.04, 5), tipMat)
    tip.position.y = 0.29
    stick.add(tip)
    const angle = (i / stickCount) * Math.PI * 2
    const radius = 0.055 + (i % 3) * 0.012
    stick.position.set(Math.cos(angle) * radius, 0.82, Math.sin(angle) * radius)
    stick.rotation.z = Math.cos(angle) * 0.08
    stick.rotation.x = Math.sin(angle) * 0.08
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

  return { group, cylinder, hit, risingStick, smoke, flames, candleLights, sticks, lotTable, lotLeg, burner }
}


function makeBurner() {
  const burner = new THREE.Group()
  const bronze = new THREE.MeshStandardMaterial({
    color: 0xd4a040,
    roughness: 0.36,
    metalness: 0.55,
    side: THREE.DoubleSide,
  })
  const bronzeDark = new THREE.MeshStandardMaterial({ color: 0x6a4418, roughness: 0.45, metalness: 0.48 })
  const gold = new THREE.MeshStandardMaterial({ color: 0xe8c86a, roughness: 0.3, metalness: 0.52 })
  const ashMat = new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.96 })

  // Compact three legs — readable, not oversized.
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2 + Math.PI / 5
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.026, 0.18, 8), bronzeDark)
    leg.position.set(Math.cos(angle) * 0.12, 0.1, Math.sin(angle) * 0.12)
    leg.rotation.z = Math.cos(angle) * 0.4
    leg.rotation.x = Math.sin(angle) * 0.4
    burner.add(leg)
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), bronzeDark)
    paw.position.set(Math.cos(angle) * 0.155, 0.02, Math.sin(angle) * 0.155)
    burner.add(paw)
  }

  // Open bowl via lathe: up the outside, over the rim, down the inside to ash — hollow mouth, no lid.
  const bowlPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.1, 0.01),
    new THREE.Vector2(0.15, 0.06),
    new THREE.Vector2(0.175, 0.16),
    new THREE.Vector2(0.18, 0.24),
    new THREE.Vector2(0.22, 0.28), // outer rim flare
    new THREE.Vector2(0.235, 0.3),
    new THREE.Vector2(0.2, 0.31), // rim top
    new THREE.Vector2(0.155, 0.29), // turn into mouth
    new THREE.Vector2(0.135, 0.2),
    new THREE.Vector2(0.12, 0.12),
    new THREE.Vector2(0.0, 0.11), // ash floor — open cavity
  ]
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPoints, 28), bronze)
  bowl.position.y = 0.12
  burner.add(bowl)

  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.014, 8, 28), gold)
  lip.rotation.x = Math.PI / 2
  lip.position.y = 0.42
  burner.add(lip)

  const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16), ashMat)
  ash.position.y = 0.24
  burner.add(ash)

  // Side ears outside the bowl
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 8, 14, Math.PI), bronze)
    ear.rotation.y = Math.PI / 2
    ear.position.set(side * 0.22, 0.34, 0)
    burner.add(ear)
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), gold)
    cap.position.set(side * 0.22, 0.4, 0)
    burner.add(cap)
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
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.011, 6, 6),
      new THREE.MeshStandardMaterial({
        color: 0xd03028,
        emissive: 0x501010,
        emissiveIntensity: 0.4,
        roughness: 0.45,
      }),
    )
    tip.position.set(x, 0.62, z)
    burner.add(tip)
  }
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
