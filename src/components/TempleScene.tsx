import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import * as THREE from 'three'
import type { TongPhase } from './QianTong'
import { buildTemple, disposeTemple, updateTemple } from '../scene/temple'
import { applyPriestLikeness, buildPriest } from '../scene/priest'
import { subscribePriestGender } from '../lib/priestGender'
import { disposePriestBillboardFace, setBillboardGender } from '../scene/priestBillboard'
import { faceCanvasFromDataUrl, loadPriestFace, subscribePriestFace } from '../lib/faceLikeness'
import { reportHallLoad } from '../lib/hallLoadProgress'

interface TempleSceneProps {
  variant: 'home' | 'draw'
  phase?: TongPhase
  stickNumber?: number
  reduceMotion: boolean
  onFail: () => void
  onCylinder?: () => void
  onReady?: () => void
  /** When true the render loop stops (e.g. homepage hero scrolled out of view). */
  paused?: boolean
}

export function TempleScene({
  variant,
  phase = 'idle',
  stickNumber,
  reduceMotion,
  onFail,
  onCylinder,
  onReady,
  paused = false,
}: TempleSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const phaseRef = useRef(phase)
  const stickRef = useRef(stickNumber)
  const reduceRef = useRef(reduceMotion)
  const cylinderRef = useRef(onCylinder)
  const failRef = useRef(onFail)
  const readyRef = useRef(onReady)
  const pausedRef = useRef(paused)
  const resumeRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    pausedRef.current = paused
    if (!paused) resumeRef.current?.()
  }, [paused])

  useEffect(() => {
    phaseRef.current = phase
    stickRef.current = stickNumber
    reduceRef.current = reduceMotion
    cylinderRef.current = onCylinder
    failRef.current = onFail
    readyRef.current = onReady
  }, [phase, stickNumber, reduceMotion, onCylinder, onFail, onReady])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: window.innerWidth >= 768,
        powerPreference: 'high-performance',
        alpha: false,
      })
    } catch {
      failRef.current()
      return
    }
    reportHallLoad('webgl')

    const mobile = window.innerWidth < 768
    const world = buildTemple(variant, { mobile })
    reportHallLoad('scene')
    const clock = new THREE.Clock()
    let disposed = false
    let readySent = false

    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    // Soft film response on desktop; keep mobile flatter/cheaper (no bloom pass).
    renderer.toneMappingExposure = mobile ? 0.92 : 1.08

    const applyFace = async () => {
      if (!world.priest) return
      const face = loadPriestFace()
      if (!face) {
        applyPriestLikeness(world.priest, null)
        return
      }
      try {
        const faceCanvas = await faceCanvasFromDataUrl(face.dataUrl)
        if (!disposed && world.priest) applyPriestLikeness(world.priest, faceCanvas, face.skin, null)
      } catch {
        if (!disposed && world.priest) applyPriestLikeness(world.priest, null)
      }
    }
    const stopFace = subscribePriestFace(() => {
      void applyFace()
    })
    void applyFace()
    const stopGender = subscribePriestGender((gender) => {
      const current = world.priest
      if (!current || current.gender === gender) return
      const next = buildPriest(gender)
      next.root.position.copy(current.root.position)
      next.root.rotation.copy(current.root.rotation)
      next.root.scale.copy(current.root.scale)
      world.scene.remove(current.root)
      disposePriest(current.root)
      world.scene.add(next.root)
      world.priest = next
      next.root.visible = false
      if (world.billboard) setBillboardGender(world.billboard, gender)
      void applyFace()
    })
    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    let frame = 0

    const resize = () => {
      const width = window.innerWidth
      const height = window.innerHeight
      const mobile = width < 768
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.2 : 1.5))
      renderer.setSize(width, height, false)
      world.camera.aspect = width / Math.max(height, 1)
      // Phones: lift the home scene so the eaves meet the header and the priest's feet clear the
      // bottom card; drop the draw scene a little so the question banner stays off the priest's bun.
      if (mobile && variant === 'home') {
        world.camera.setViewOffset(width, height, 0, Math.round(height * 0.075), width, height)
      } else if (mobile && variant === 'draw') {
        world.camera.setViewOffset(width, height, 0, -Math.round(height * 0.035), width, height)
      } else {
        world.camera.clearViewOffset()
      }
      world.camera.updateProjectionMatrix()
    }
    resize()
    window.addEventListener('resize', resize)

    const onPointer = (event: PointerEvent) => {
      if (!cylinderRef.current) return
      const rect = canvas.getBoundingClientRect()
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, world.camera)
      const hits = raycaster.intersectObject(world.cylinderHit, false)
      if (hits.length > 0) cylinderRef.current()
    }
    canvas.addEventListener('pointerup', onPointer)

    const renderFrame = () => {
      if (disposed) return
      updateTemple(world, {
        variant,
        phase: phaseRef.current,
        stickNumber: stickRef.current,
        time: clock.getElapsedTime(),
        reduceMotion: reduceRef.current,
        mobile: window.innerWidth < 768,
      })
      renderer.render(world.scene, world.camera)
      if (!readySent) {
        readySent = true
        // Wait until the frame just drawn has actually been presented before reporting ready.
        const notifyReady = () => {
          if (disposed) return
          reportHallLoad('frame')
          readyRef.current?.()
        }
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => requestAnimationFrame(notifyReady))
        } else {
          notifyReady()
        }
      }
    }

    let running = false
    const tick = () => {
      if (disposed) return
      if (pausedRef.current) {
        // Hero is off screen: stop scheduling frames until it comes back.
        running = false
        frame = 0
        return
      }
      if (!document.hidden) renderFrame()
      frame = requestAnimationFrame(tick)
    }
    const start = () => {
      if (disposed || running || pausedRef.current) return
      running = true
      frame = requestAnimationFrame(tick)
    }
    resumeRef.current = start

    const onContextLost = (event: Event) => {
      event.preventDefault()
      failRef.current()
    }
    canvas.addEventListener('webglcontextlost', onContextLost)

    renderFrame()
    start()

    return () => {
      disposed = true
      resumeRef.current = null
      stopFace()
      stopGender()
      if (world.billboard) disposePriestBillboardFace(world.billboard)
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      canvas.removeEventListener('pointerup', onPointer)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      disposeTemple(world.scene)
      renderer.dispose()
    }
  }, [variant])

  const stage = (
    <div className="temple-stage" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  )
  const host = typeof document === 'undefined' ? null : document.getElementById('temple-root')
  return host ? createPortal(stage, host) : stage
}

function disposePriest(root: THREE.Object3D) {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose()
      const material = object.material
      const list = Array.isArray(material) ? material : [material]
      list.forEach((item) => {
        const map = (item as THREE.MeshStandardMaterial).map
        if (map) map.dispose()
        item.dispose()
      })
    }
  })
}
