/**
 * 8-bit / chiptune sound effects made with Web Audio (no files, nothing to download).
 * Off unless the user turns them on (Settings, or the 🔊 button in the game header); volume in ui.sfxVol (0–1).
 * Juice round (owner 18 Dec 2026): a fuller set — taps, whooshes, slashes, hits, crits, coins, splashes,
 * fishing cues and short jingles. Every sound is synthesised: square/triangle/saw tones and filtered noise.
 */
import { useStore } from '../store'

let ctx = null, master = null, noiseBuf = null
function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null
    ctx = new C(); master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}
const vol = () => { try { const v = useStore.getState().ui.sfxVol; return v == null ? 0.8 : Math.max(0, Math.min(1, +v)) } catch { return 0.8 } }

/** one tone with a pitch slide: f → f2 over the note */
function tone(freq, start, dur, type = 'square', v = 0.06, f2 = null) {
  const a = ac(); if (!a) return
  const t0 = a.currentTime + start, o = a.createOscillator(), g = a.createGain()
  o.type = type; o.frequency.setValueAtTime(freq, t0)
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur)
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v * vol()), t0 + 0.006)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  o.connect(g).connect(master)
  o.start(t0); o.stop(t0 + dur + 0.03)
}
/** filtered white noise: swishes, impacts, splashes */
function noise(start, dur, v = 0.08, { type = 'bandpass', f = 1200, f2 = null, q = 1 } = {}) {
  const a = ac(); if (!a) return
  if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  const t0 = a.currentTime + start, src = a.createBufferSource(), flt = a.createBiquadFilter(), g = a.createGain()
  src.buffer = noiseBuf; src.loop = true
  flt.type = type; flt.Q.value = q; flt.frequency.setValueAtTime(f, t0); if (f2) flt.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + dur)
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v * vol()), t0 + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  src.connect(flt).connect(g).connect(master)
  src.start(t0); src.stop(t0 + dur + 0.03)
}
const notes = (list, type = 'square', v = 0.05, gap = 0.08, len = 0.11) => list.forEach((f, i) => tone(f, i * gap, len, type, v))

export const SOUNDS = {
  // UI
  click: () => tone(440, 0, 0.04, 'square', 0.03),
  tap: () => { tone(620, 0, 0.03, 'square', 0.025, 520) },
  open: () => { tone(330, 0, 0.06, 'triangle', 0.05, 660); tone(660, 0.05, 0.08, 'triangle', 0.04, 990) },
  close: () => tone(520, 0, 0.07, 'triangle', 0.04, 260),
  error: () => { tone(180, 0, 0.09, 'square', 0.05); tone(140, 0.09, 0.12, 'square', 0.05) },
  save: () => { tone(660, 0, 0.07); tone(990, 0.07, 0.1) },
  // money / rewards
  coin: () => { tone(988, 0, 0.06); tone(1319, 0.06, 0.18) },
  pickup: () => { tone(1175, 0, 0.05, 'square', 0.035); tone(1568, 0.045, 0.08, 'square', 0.03) },
  levelup: () => notes([523, 659, 784, 1047]),
  win: () => { notes([523, 659, 784], 'square', 0.045, 0.09, 0.1); tone(1047, 0.27, 0.32, 'square', 0.05); tone(523, 0.27, 0.32, 'triangle', 0.04) },
  fail: () => { tone(392, 0, 0.14, 'triangle', 0.05, 370); tone(330, 0.14, 0.16, 'triangle', 0.05, 300); tone(262, 0.3, 0.35, 'triangle', 0.05, 220) },
  // combat
  whoosh: () => noise(0, 0.16, 0.05, { f: 600, f2: 2600, q: 0.8 }),
  slash: () => { noise(0, 0.12, 0.07, { f: 3200, f2: 900, q: 1.2 }); tone(1400, 0, 0.05, 'sawtooth', 0.015, 500) },
  hit: () => { noise(0, 0.09, 0.09, { type: 'lowpass', f: 1600, f2: 300 }); tone(160, 0, 0.1, 'square', 0.06, 70) },
  crit: () => { noise(0, 0.14, 0.12, { type: 'lowpass', f: 2600, f2: 250 }); tone(220, 0, 0.16, 'square', 0.07, 55); tone(1760, 0.02, 0.12, 'square', 0.025, 2600) },
  hurt: () => { tone(300, 0, 0.12, 'sawtooth', 0.05, 120) },
  kill: () => { noise(0, 0.28, 0.07, { type: 'lowpass', f: 1200, f2: 120 }); tone(440, 0.02, 0.22, 'square', 0.04, 110) },
  magic: () => { [880, 1175, 1568, 2093].forEach((f, i) => tone(f, i * 0.035, 0.16, 'triangle', 0.03)); noise(0, 0.25, 0.025, { type: 'highpass', f: 4000 }) },
  clash: () => { noise(0, 0.1, 0.08, { f: 3800, q: 3 }); tone(1900, 0, 0.09, 'square', 0.025, 1700); tone(2600, 0.01, 0.07, 'triangle', 0.02) },
  block: () => { tone(1250, 0, 0.18, 'triangle', 0.05, 1180); tone(1880, 0, 0.12, 'triangle', 0.025); noise(0, 0.05, 0.04, { f: 5000, q: 4 }) },
  march: () => [0, 0.16, 0.32].forEach((t, i) => { tone(i === 2 ? 98 : 82, t, 0.1, 'triangle', 0.07, 55); noise(t, 0.05, 0.035, { type: 'lowpass', f: 400 }) }),
  build: () => { tone(220, 0, 0.06, 'square', 0.05, 180); noise(0.02, 0.06, 0.05, { type: 'lowpass', f: 900 }); tone(330, 0.09, 0.07, 'square', 0.04) },
  place: () => { tone(392, 0, 0.05, 'square', 0.035); tone(523, 0.05, 0.07, 'square', 0.03) },
  rumble: () => { noise(0, 0.5, 0.08, { type: 'lowpass', f: 220, f2: 90 }); tone(55, 0, 0.5, 'sawtooth', 0.04, 40) },
  roar: () => { noise(0, 0.55, 0.07, { type: 'bandpass', f: 500, f2: 180, q: 0.8 }); tone(110, 0, 0.5, 'sawtooth', 0.05, 70) },
  shield: () => { tone(660, 0, 0.14, 'triangle', 0.045, 880); tone(990, 0.05, 0.14, 'triangle', 0.03, 1320) },
  heal: () => notes([523, 659, 784, 1047], 'triangle', 0.04, 0.05, 0.14),
  // fishing
  cast: () => { noise(0, 0.22, 0.05, { f: 500, f2: 3000, q: 0.7 }); tone(900, 0.05, 0.2, 'triangle', 0.02, 1600) },
  splash: () => { noise(0, 0.3, 0.09, { type: 'lowpass', f: 2400, f2: 300 }); noise(0.04, 0.2, 0.04, { type: 'highpass', f: 3000 }) },
  plop: () => { tone(700, 0, 0.08, 'sine', 0.06, 220) },
  bite: () => { tone(880, 0, 0.07, 'square', 0.05); tone(1175, 0.08, 0.07, 'square', 0.05); tone(880, 0.16, 0.07, 'square', 0.05) },
  hook: () => { noise(0, 0.08, 0.06, { f: 2600, q: 2 }); tone(523, 0, 0.08, 'square', 0.05, 1047) },
  perfect: () => notes([1047, 1319, 1568, 2093], 'square', 0.035, 0.05, 0.08),
  reel: () => tone(1500 + Math.random() * 200, 0, 0.018, 'square', 0.015),
  strain: () => tone(140, 0, 0.12, 'sawtooth', 0.03, 180),
  snap: () => { noise(0, 0.12, 0.1, { type: 'highpass', f: 2500 }); tone(1200, 0, 0.12, 'square', 0.04, 150) },
  catch: () => { noise(0, 0.25, 0.08, { type: 'lowpass', f: 2200, f2: 400 }); notes([784, 988, 1175, 1568], 'square', 0.045, 0.07, 0.12) },
}

const lastAt = {}
/** plays a sound when sound is on; the same sound at most once per 35 ms so bursts don't stack into noise */
export function sfx(name) {
  try {
    if (!useStore.getState().ui.sfx) return
    const t = performance.now(); if (t - (lastAt[name] || 0) < 35) return; lastAt[name] = t
    SOUNDS[name]?.()
  } catch { /* audio blocked */ }
}
/** Meditation bell: always plays (the user started the timer), soft sine with a long tail. */
export function bell() {
  try { const a = ac(); if (!a) return; for (const [f, d, v] of [[528, 2.8, 0.09], [792, 2.2, 0.04], [1056, 1.6, 0.02]]) tone(f, 0, d, 'sine', v) } catch { /* */ }
}
export const previewSfx = (name) => { try { SOUNDS[name]?.() } catch { /* audio blocked */ } }
