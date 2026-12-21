export type HallPref = 'auto' | '2d' | '3d'

let webglCache: boolean | null = null

export function webglAvailable(): boolean {
  if (webglCache !== null) return webglCache
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    webglCache = Boolean(gl)
  } catch {
    webglCache = false
  }
  return webglCache
}

export function isWeakDevice(): boolean {
  if (typeof navigator === 'undefined') return true
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  const cores = navigator.hardwareConcurrency || 4
  if (typeof memory === 'number' && memory > 0 && memory <= 2) return true
  if (cores > 0 && cores <= 2) return true
  if (isSoftwareRenderer()) return true
  return false
}

function isSoftwareRenderer(): boolean {
  if (typeof document === 'undefined') return true
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl')
    if (!gl) return true
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : ''
    return /swiftshader|llvmpipe|softpipe|software/i.test(renderer)
  } catch {
    return true
  }
}

export function resolveHall3d(options: {
  ready: boolean
  /** Kept for callers; reduced motion only calms animation and no longer forces the 2D hall. */
  reduceMotion?: boolean
  hallPref: HallPref
  failed: boolean
}): boolean {
  if (!options.ready || options.failed) return false
  if (options.hallPref === '2d') return false
  if (!webglAvailable()) return false
  // Default is 3D whenever WebGL works: reduced motion and weak-device hints no longer pick 2D.
  return true
}
