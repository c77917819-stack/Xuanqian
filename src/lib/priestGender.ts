import { useEffect, useState } from 'react'

export type PriestGender = 'male' | 'female'

export const PRIEST_GENDER_KEY = 'xuanqian-priest-gender'

type Listener = (gender: PriestGender) => void

const listeners = new Set<Listener>()

function normalize(value: string | null): PriestGender {
  return value === 'female' ? 'female' : 'male'
}

export function loadPriestGender(): PriestGender {
  try {
    return normalize(localStorage.getItem(PRIEST_GENDER_KEY))
  } catch {
    return 'male'
  }
}

export function savePriestGender(gender: PriestGender) {
  try {
    localStorage.setItem(PRIEST_GENDER_KEY, gender)
  } catch {
    /* ignore */
  }
  listeners.forEach((listener) => listener(gender))
}

export function subscribePriestGender(listener: Listener) {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key === PRIEST_GENDER_KEY) listener(normalize(event.newValue))
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/** Which priest receives the visitor: 'male' (default) or 'female'. Stored in this browser only. */
export function usePriestGender(): [PriestGender, (gender: PriestGender) => void] {
  const [gender, setGender] = useState<PriestGender>(() => loadPriestGender())
  useEffect(() => subscribePriestGender(setGender), [])
  return [gender, savePriestGender]
}
