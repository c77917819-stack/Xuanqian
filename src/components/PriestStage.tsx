import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import type { TongPhase } from './QianTong'
import { applyPriestLikeness, applyPriestPose, buildPriest, easePose, PRIEST_POSES, type PriestPose } from '../scene/priest'
import { faceCanvasFromDataUrl, loadPriestFace, subscribePriestFace } from '../lib/faceLikeness'
import { loadPriestGender, subscribePriestGender } from '../lib/priestGender'
import { useLocale } from '../context/Locale'

const PRIEST_CAPTIONS: Partial<Record<TongPhase, string>> = {
  idle: '道士 · 静候 / The priest waits',
  ready: '道士 · 准备摇籤 / The priest prepares the cylinder',
  incense: '道士 · 上香 / The priest offers incense',
  meditating: '道士 · 打坐 / The priest sits in stillness',
  shaking: '道士 · 摇籤 / The priest shakes the cylinder',
  anticipating: '道士 · 籤将落 / A stick is rising',
  drawing: '道士 · 取籤 / The priest draws the stick',
  fallen: '道士 · 呈上此籤 / The priest presents the stick',
  reading: '道士 · 解籤 / The priest reads the scroll',
}

const PRIESTESS_CAPTIONS: Partial<Record<TongPhase, string>> = {
  idle: '女道士 · 静候 / The priestess waits',
  ready: '女道士 · 准备摇籤 / The priestess prepares the cylinder',
  incense: '女道士 · 上香 / The priestess offers incense',
  meditating: '女道士 · 打坐 / The priestess sits in stillness',
  shaking: '女道士 · 摇籤 / The priestess shakes the cylinder',
  anticipating: '女道士 · 籤将落 / A stick is rising',
  drawing: '女道士 · 取籤 / The priestess draws the stick',
  fallen: '女道士 · 呈上此籤 / The priestess presents the stick',
  reading: '女道士 · 解籤 / The priestess reads the scroll',
}

interface PriestStageProps {
  phase: TongPhase
  stickNumber?: number
  reduceMotion: boolean
}

export function PriestStage({ phase, stickNumber, reduceMotion }: PriestStageProps) {
  const { locale } = useLocale()
  const [gender, setGender] = useState(() => loadPriestGender())
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const phaseRef = useRef(phase)
  const stickRef = useRef(stickNumber)
  const reduceRef = useRef(reduceMotion)
  const redrawRef = useRef<(() => void) | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    phaseRef.current = phase
    stickRef.current = stickNumber
    reduceRef.current = reduceMotion
    redrawRef.current?.()
  }, [phase, stickNumber, reduceMotion])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: window.innerWidth >= 768,
        powerPreference: 'low-power',
      })
    } catch {
      setFailed(true)
      return
    }

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20)
    camera.position.set(0.28, 1.7, 3.55)
    camera.lookAt(0.02, 1.32, 0)

    scene.add(new THREE.HemisphereLight(0xffe7c8, 0x1a1410, 1.05))
    const key = new THREE.DirectionalLight(0xffe0b8, 1.45)
    key.position.set(1.6, 2.8, 2.6)
    const fill = new THREE.DirectionalLight(0xc5d0e4, 0.5)
    fill.position.set(-2.1, 1.3, 1.5)
    const rim = new THREE.DirectionalLight(0xffc98a, 0.48)
    rim.position.set(-0.4, 2.2, -2.2)
    const candle = new THREE.PointLight(0xffb15a, 1.15, 5)
    candle.position.set(0.7, 0.7, 1.1)
    scene.add(key, fill, rim, candle)

    let priest = buildPriest(loadPriestGender())
    scene.add(priest.root)

    const pose: PriestPose = { ...PRIEST_POSES.ready }
    const clock = new THREE.Clock()
    let frame = 0
    let disposed = false

    const applyFace = async () => {
      const face = loadPriestFace()
      if (!face) {
        applyPriestLikeness(priest, null)
        redrawRef.current?.()
        return
      }
      try {
        const canvas = await faceCanvasFromDataUrl(face.dataUrl)
        if (!disposed) applyPriestLikeness(priest, canvas, face.skin, face.eyes)
      } catch {
        if (!disposed) applyPriestLikeness(priest, null)
      }
      redrawRef.current?.()
    }
    const stopFace = subscribePriestFace(() => {
      void applyFace()
    })
    void applyFace()
    const stopGender = subscribePriestGender((next) => {
      setGender(next)
      if (next === priest.gender) return
      scene.remove(priest.root)
      disposePriestRoot(priest.root)
      priest = buildPriest(next)
      scene.add(priest.root)
      void applyFace()
      redrawRef.current?.()
    })

    const resize = () => {
      const width = canvas.clientWidth || 280
      const height = canvas.clientHeight || 360
      const ratio = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.25 : 1.6)
      renderer.setPixelRatio(ratio)
      renderer.setSize(width, height, false)
      camera.aspect = width / Math.max(height, 1)
      camera.position.z = camera.aspect > 1.15 ? 3.85 : 3.45
      camera.updateProjectionMatrix()
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    const renderFrame = () => {
      if (disposed) return
      const target = PRIEST_POSES[phaseRef.current] ?? PRIEST_POSES.ready
      easePose(pose, target, reduceRef.current ? 1 : 0.1)
      applyPriestPose(priest, pose, clock.getElapsedTime(), reduceRef.current, stickRef.current)
      priest.root.rotation.y = pose.turn
      priest.root.position.y = reduceRef.current ? 0 : Math.sin(clock.getElapsedTime() * 1.4) * 0.012
      renderer.render(scene, camera)
    }

    const tick = () => {
      if (disposed) return
      if (!document.hidden) renderFrame()
      if (!reduceRef.current) frame = requestAnimationFrame(tick)
    }

    redrawRef.current = () => {
      if (reduceRef.current) {
        cancelAnimationFrame(frame)
        frame = 0
        renderFrame()
        return
      }
      if (!frame) frame = requestAnimationFrame(tick)
    }

    renderFrame()
    if (!reduceRef.current) frame = requestAnimationFrame(tick)

    return () => {
      disposed = true
      stopFace()
      stopGender()
      redrawRef.current = null
      cancelAnimationFrame(frame)
      observer.disconnect()
      disposeScene(scene)
      renderer.dispose()
    }
  }, [])

  if (failed) {
    return (
      <div className="priest-stage priest-fallback" role="img" aria-label={gender === 'female' ? 'Taoist priestess of the hall' : 'Taoist priest of the hall'}>
        <span>{gender === 'female' ? '女道士' : '道士'}</span>
      </div>
    )
  }

  return (
    <figure className="priest-stage">
      <canvas ref={canvasRef} aria-label={gender === 'female' ? 'Stylized 3D Taoist priestess presenting the fortune stick' : 'Stylized 3D Taoist priest presenting the fortune stick'} />
      <figcaption>{captionFor(gender, locale, phase)}</figcaption>
    </figure>
  )
}

function disposeScene(scene: THREE.Scene) {
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose()
      const material = object.material
      if (Array.isArray(material)) material.forEach((item) => item.dispose())
      else material.dispose()
    }
  })
}

function captionFor(gender: 'male' | 'female', locale: 'en' | 'zh', phase: TongPhase) {
  const table = gender === 'female' ? PRIESTESS_CAPTIONS : PRIEST_CAPTIONS
  const fallback = gender === 'female' ? '女道士 · 准备摇籤 / The priestess prepares the cylinder' : '道士 · 准备摇籤 / The priest prepares the cylinder'
  const text = table[phase] ?? fallback
  const [zh, en] = text.split(' / ')
  return locale === 'zh' ? zh : (en ?? zh)
}

function disposePriestRoot(root: THREE.Object3D) {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose()
      const material = object.material
      if (Array.isArray(material)) material.forEach((item) => item.dispose())
      else material.dispose()
    }
  })
}
