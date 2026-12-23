/**
 * Loading progress for the optional 3D hall. Each step is reported by the code that actually
 * reaches it, and the reported progress only ever moves forward within one load.
 */
export type HallLoadStage = 'chunk' | 'code' | 'webgl' | 'scene' | 'frame'

export interface HallLoadState {
  /** True while a 3D hall is being initialised and its first frame has not been shown yet. */
  active: boolean
  stage: HallLoadStage | null
  /** 0-100, monotonic within one load. 100 only once the first frame has rendered. */
  progress: number
}

const STAGE_PROGRESS: Record<HallLoadStage, number> = {
  chunk: 6,
  code: 45,
  webgl: 62,
  scene: 86,
  frame: 100,
}

let state: HallLoadState = { active: false, stage: null, progress: 0 }
const listeners = new Set<() => void>()

function emit(next: HallLoadState) {
  state = next
  listeners.forEach((listener) => listener())
}

/** Start (or restart) tracking a 3D hall load. */
export function beginHallLoad() {
  emit({ active: true, stage: 'chunk', progress: STAGE_PROGRESS.chunk })
}

/** Report that a stage of the current load has been reached. Ignored when no load is active. */
export function reportHallLoad(stage: HallLoadStage) {
  if (!state.active) return
  const progress = Math.max(state.progress, STAGE_PROGRESS[stage])
  if (stage === 'frame') {
    emit({ active: false, stage, progress: 100 })
    return
  }
  emit({ active: true, stage, progress })
}

/** Stop tracking, e.g. the 3D hall failed and the page fell back to 2.5D, or the page unmounted. */
export function endHallLoad() {
  if (!state.active) return
  emit({ active: false, stage: state.stage, progress: state.progress })
}

export function subscribeHallLoad(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getHallLoadState() {
  return state
}
