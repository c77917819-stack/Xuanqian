type MotionPermission = 'granted' | 'denied' | 'prompt' | 'unsupported'

interface DeviceMotionEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>
}

export function motionPermissionState(): MotionPermission {
  if (typeof window === 'undefined' || typeof DeviceMotionEvent === 'undefined') {
    return 'unsupported'
  }
  const ctor = DeviceMotionEvent as unknown as DeviceMotionEventWithPermission
  if (typeof ctor.requestPermission === 'function') {
    return 'prompt'
  }
  return 'granted'
}

export async function requestMotionPermission(): Promise<MotionPermission> {
  if (typeof window === 'undefined' || typeof DeviceMotionEvent === 'undefined') {
    return 'unsupported'
  }
  const ctor = DeviceMotionEvent as unknown as DeviceMotionEventWithPermission
  if (typeof ctor.requestPermission === 'function') {
    try {
      return await ctor.requestPermission()
    } catch {
      return 'denied'
    }
  }
  return 'granted'
}

export function subscribeShake(onShake: () => void): () => void {
  let last = 0
  let lastShake = 0

  const handler = (event: DeviceMotionEvent) => {
    const acc = event.accelerationIncludingGravity
    if (!acc) return
    const mag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0)
    const delta = Math.abs(mag - last)
    last = mag
    const now = Date.now()
    if (delta > 14 && now - lastShake > 900) {
      lastShake = now
      onShake()
    }
  }

  window.addEventListener('devicemotion', handler)
  return () => window.removeEventListener('devicemotion', handler)
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
