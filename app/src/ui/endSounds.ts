import type { EndSound } from "../../../supabase/functions/_shared/engine"

// The sounds for "time's up", all made with Web Audio (no files). The host picks one when creating the room.
interface Tone { type?: OscillatorType; f: number | ((p: AudioParam) => void); at: number; dur: number; peak: number; attack?: number; hold?: number }

function tone(a: AudioContext, out: AudioNode, { type = "sine", f, at, dur, peak, attack = 0.005, hold = 0 }: Tone) {
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  if (typeof f === "number") o.frequency.value = f
  else f(o.frequency)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(peak, at + attack)
  if (hold) g.gain.setValueAtTime(peak, at + attack + hold)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  o.connect(g).connect(out)
  o.start(at)
  o.stop(at + dur + 0.05)
  return o
}

function noise(a: AudioContext, out: AudioNode, { at, dur, peak, freq, q = 1 }: { at: number; dur: number; peak: number; freq: number; q?: number }) {
  const n = a.createBufferSource()
  const b = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  n.buffer = b
  const f = a.createBiquadFilter()
  const g = a.createGain()
  f.type = "bandpass"
  f.frequency.value = freq
  f.Q.value = q
  g.gain.setValueAtTime(peak, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  n.connect(f).connect(g).connect(out)
  n.start(at)
}

function filt(a: AudioContext, out: AudioNode, type: BiquadFilterType, freq: number, q = 0.7) {
  const f = a.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  f.connect(out)
  return f
}

function lfo(a: AudioContext, param: AudioParam, rate: number, depth: number, at: number, dur: number) {
  const o = a.createOscillator()
  const g = a.createGain()
  o.frequency.value = rate
  g.gain.value = depth
  o.connect(g).connect(param)
  o.start(at)
  o.stop(at + dur)
}

export const PLAY_END_SOUND: Record<EndSound, (a: AudioContext, out: AudioNode, t: number) => void> = {
  beep(a, out, t) { for (let i = 0; i < 3; i++) tone(a, out, { type: "triangle", f: 880, at: t + i * 0.22, dur: 0.2, peak: 0.4, attack: 0.02 }) },
  horn(a, dest, t) {
    const out = a.createGain(); out.gain.value = 1.3; out.connect(dest)
    const lp = filt(a, out, "lowpass", 1900)
    ;[[0, 0.16], [0.24, 0.85]].forEach(([d, len]) => [233, 294, 349, 235].forEach((f) =>
      tone(a, lp, { type: "sawtooth", f, at: t + d, dur: len + 0.09, hold: len - 0.02, peak: 0.14, attack: 0.02 })))
  },
  whistle(a, out, t) {
    const lp = filt(a, out, "lowpass", 2600)
    ;[[0, 0.14], [0.24, 0.75]].forEach(([d, len]) => {
      [[1850, 0.26], [1951, 0.12]].forEach(([f, p]) => { const o = tone(a, lp, { f, at: t + d, dur: len + 0.06, hold: len - 0.02, peak: p, attack: 0.03 }); lfo(a, o.frequency, 26, 83, t + d, len + 0.1) })
      noise(a, lp, { at: t + d, dur: len, peak: 0.12, freq: 1850, q: 3 })
    })
  },
  marimba(a, out, t) {
    ;[[1047, 0], [784, 0.15], [659, 0.3], [523, 0.45]].forEach(([f, d], i) => {
      const L = i === 3 ? 1.6 : 1
      tone(a, out, { f, at: t + d, dur: 0.5 * L, peak: 0.5, attack: 0.004 })
      tone(a, out, { f: f * 3.93, at: t + d, dur: 0.12, peak: 0.16, attack: 0.002 })
      noise(a, out, { at: t + d, dur: 0.025, peak: 0.25, freq: 1800 })
    })
  },
  bell(a, out, t) {
    ;[0, 0.26].forEach((d, i) => {
      ;[[1, 0.3, 1], [2.32, 0.24, 0.8], [3.87, 0.14, 0.5], [5.41, 0.09, 0.3]].forEach(([r, p, len]) => tone(a, out, { f: 640 * r, at: t + d, dur: i ? len * 1.3 : len * 0.5, peak: p, attack: 0.002 }))
      noise(a, out, { at: t + d, dur: 0.02, peak: 0.4, freq: 4000 })
    })
  },
}
