let ctx: AudioContext | null = null
let muted = false

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    ctx = new Ctor()
  }
  return ctx
}

export function setMuted(next: boolean) {
  muted = next
}

export function isMuted() {
  return muted
}

export async function unlockAudio() {
  const audio = context()
  if (audio && audio.state === 'suspended') {
    await audio.resume()
  }
}

function clack(audio: AudioContext, when: number, pitch: number, gainValue: number) {
  const osc = audio.createOscillator()
  const filter = audio.createBiquadFilter()
  const gain = audio.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(pitch, when)
  osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, when + 0.05)
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(pitch * 1.8, when)
  filter.Q.value = 4.5
  gain.gain.setValueAtTime(0.0001, when)
  gain.gain.exponentialRampToValueAtTime(gainValue, when + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.09)
  osc.connect(filter)
  filter.connect(gain)
  gain.connect(audio.destination)
  osc.start(when)
  osc.stop(when + 0.1)

  const noiseBuffer = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.04), audio.sampleRate)
  const data = noiseBuffer.getChannelData(0)
  for (let i = 0; i < data.length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length)
  }
  const noise = audio.createBufferSource()
  const noiseFilter = audio.createBiquadFilter()
  const noiseGain = audio.createGain()
  noise.buffer = noiseBuffer
  noiseFilter.type = 'highpass'
  noiseFilter.frequency.value = 1200
  noiseGain.gain.setValueAtTime(gainValue * 0.35, when)
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.04)
  noise.connect(noiseFilter)
  noiseFilter.connect(noiseGain)
  noiseGain.connect(audio.destination)
  noise.start(when)
}

export function playBambooClacks(durationMs = 1400) {
  if (muted) return
  const audio = context()
  if (!audio) return
  const start = audio.currentTime + 0.02
  const hits = Math.max(6, Math.floor(durationMs / 90))
  for (let i = 0; i < hits; i += 1) {
    const when = start + i * (durationMs / 1000 / hits) + Math.random() * 0.03
    const pitch = 420 + Math.random() * 280
    clack(audio, when, pitch, 0.12 + Math.random() * 0.08)
  }
}

export function playStickDrop() {
  if (muted) return
  const audio = context()
  if (!audio) return
  const when = audio.currentTime + 0.01
  clack(audio, when, 310, 0.16)
  clack(audio, when + 0.12, 240, 0.1)
}

export function playAnticipate() {
  if (muted) return
  const audio = context()
  if (!audio) return
  const when = audio.currentTime + 0.01
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(220, when)
  osc.frequency.exponentialRampToValueAtTime(330, when + 0.28)
  gain.gain.setValueAtTime(0.0001, when)
  gain.gain.exponentialRampToValueAtTime(0.05, when + 0.04)
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.32)
  osc.connect(gain)
  gain.connect(audio.destination)
  osc.start(when)
  osc.stop(when + 0.34)
}

export function vibrateShake() {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate([28, 36, 28, 36, 40, 30, 48])
  }
}

export function playSealStamp() {
  if (muted) return
  const audio = context()
  if (!audio) return
  const when = audio.currentTime + 0.01
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(90, when)
  osc.frequency.exponentialRampToValueAtTime(48, when + 0.18)
  gain.gain.setValueAtTime(0.0001, when)
  gain.gain.exponentialRampToValueAtTime(0.18, when + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.22)
  osc.connect(gain)
  gain.connect(audio.destination)
  osc.start(when)
  osc.stop(when + 0.24)
}
