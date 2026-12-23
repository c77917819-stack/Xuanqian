import { useEffect } from 'react'
import { beginHallLoad, endHallLoad, reportHallLoad } from './hallLoadProgress'

type TempleSceneModule = typeof import('../components/TempleScene')

let cached: Promise<{ module: TempleSceneModule; failed: boolean }> | null = null

function HallSceneLoadFailed({ onFail }: { onFail: () => void }) {
  useEffect(() => {
    endHallLoad()
    onFail()
  }, [onFail])
  return null
}

/**
 * Loads the lazy 3D scene chunk and reports the download / loaded stages to the progress bar.
 * If the chunk cannot be fetched (offline, stale deploy), resolves to a component that calls
 * onFail, so the page falls back to the 2.5D hall instead of crashing, and the bar goes away.
 */
export function loadTempleScene(): Promise<TempleSceneModule> {
  beginHallLoad()
  if (!cached) {
    cached = import('../components/TempleScene').then(
      (module) => ({ module, failed: false }),
      (error: unknown) => {
        cached = null
        console.warn('3D hall could not be loaded, falling back to the 2.5D hall.', error)
        const module = { TempleScene: HallSceneLoadFailed } as unknown as TempleSceneModule
        return { module, failed: true }
      },
    )
  }
  return cached.then((result) => {
    if (!result.failed) reportHallLoad('code')
    return result.module
  })
}
