let audioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!audioContext) audioContext = new Ctor()
  return audioContext
}

/**
 * Synthesize a short wooden-fish "tok" entirely in the browser.
 * No audio asset is required; the sound is built from a filtered noise
 * transient plus two fast-decaying resonances.
 */
export function playWoodfishSound(): void {
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }
    const now = ctx.currentTime + 0.002
    const master = ctx.createGain()
    master.gain.setValueAtTime(0.0001, now)
    master.gain.exponentialRampToValueAtTime(0.7, now + 0.004)
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.22)
    master.connect(ctx.destination)

    const body = ctx.createOscillator()
    body.type = 'sine'
    body.frequency.setValueAtTime(560 + Math.random() * 24, now)
    body.frequency.exponentialRampToValueAtTime(250, now + 0.12)
    const bodyGain = ctx.createGain()
    bodyGain.gain.setValueAtTime(0.17, now)
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
    body.connect(bodyGain).connect(master)

    const overtone = ctx.createOscillator()
    overtone.type = 'sine'
    overtone.frequency.setValueAtTime(1180 + Math.random() * 50, now)
    const overtoneGain = ctx.createGain()
    overtoneGain.gain.setValueAtTime(0.09, now)
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065)
    overtone.connect(overtoneGain).connect(master)

    const low = ctx.createOscillator()
    low.type = 'sine'
    low.frequency.setValueAtTime(145, now)
    const lowGain = ctx.createGain()
    lowGain.gain.setValueAtTime(0.12, now)
    lowGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12)
    low.connect(lowGain).connect(master)

    const noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.055), ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.2)
    }
    const noise = ctx.createBufferSource()
    noise.buffer = noiseBuffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(1500 + Math.random() * 250, now)
    filter.Q.setValueAtTime(1.1, now)
    const noiseGain = ctx.createGain()
    noiseGain.gain.setValueAtTime(0.12, now)
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06)
    noise.connect(filter).connect(noiseGain).connect(master)

    body.start(now)
    overtone.start(now)
    low.start(now)
    noise.start(now)
    body.stop(now + 0.24)
    overtone.stop(now + 0.1)
    low.stop(now + 0.16)
    noise.stop(now + 0.07)
  } catch {
    // Audio is a progressive enhancement; keep the interaction usable if blocked.
  }
}

export function hapticTap(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(14)
    }
  } catch {
    // ignore unsupported vibration
  }
}
