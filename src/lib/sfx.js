/**
 * 8-bit / chiptune sound effects made with Web Audio (no files, nothing to download).
 * On from the start inside the game (owner 23 Dec 2026: every action should be heard); the 🔊 button of any game turns it
 * off. The money pages stay silent until he turns sound on himself. Volume in ui.sfxVol (0–1).
 * Juice round (owner 18 Dec 2026): a fuller set — taps, whooshes, slashes, hits, crits, coins, splashes,
 * fishing cues and short jingles. Every sound is synthesised: square/triangle/saw tones and filtered noise.
 */
import { buzz } from './haptic'
import { useStore } from '../store'
import { inGame } from './music'

/** the switch: untouched (undefined) = on inside the game only */
export const sfxOn = (ui) => ui?.sfx ?? true

let ctx = null, master = null, noiseBuf = null
function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null
    ctx = new C(); master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}
const vol = () => { try { const v = useStore.getState().ui.sfxVol; return v == null ? 0.7 : Math.max(0, Math.min(1, +v)) } catch { return 0.8 } }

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
  gong: () => { tone(392, 0, 1.1, 'sine', 0.07); tone(587, 0.01, 0.8, 'sine', 0.04); tone(988, 0.02, 0.4, 'sine', 0.025) },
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
  heart: () => { tone(58, 0, 0.1, 'sine', 0.16, 44); tone(52, 0.17, 0.12, 'sine', 0.11, 40) },
  stamp: () => { tone(120, 0, 0.12, 'square', 0.09, 60); noise(0, 0.1, 0.1, { type: 'lowpass', f: 900, f2: 200 }); notes([784, 1047], 'triangle', 0.05, 0.05, 0.2) },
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
  // one voice for each element (Crystal Duel spells and hits)
  el_fire: () => { noise(0, 0.45, 0.1, { type: 'lowpass', f: 500, f2: 2600 }); noise(0.12, 0.4, 0.07, { type: 'bandpass', f: 900, f2: 200, q: 0.7 }); tone(110, 0.05, 0.3, 'sawtooth', 0.04, 55) },
  el_ice: () => { [2637, 3136, 2093, 3520].forEach((f, i) => tone(f, i * 0.05, 0.18, 'triangle', 0.022)); noise(0.16, 0.12, 0.06, { type: 'highpass', f: 5000 }) },
  el_thunder: () => { noise(0, 0.06, 0.14, { type: 'highpass', f: 2500 }); noise(0.05, 0.5, 0.09, { type: 'lowpass', f: 700, f2: 90 }); tone(1600, 0, 0.07, 'sawtooth', 0.04, 120) },
  el_poison: () => { [0, 0.09, 0.2, 0.27].forEach((t, i) => tone(240 + i * 55, t, 0.09, 'sine', 0.06, 420 + i * 60)); noise(0.05, 0.35, 0.03, { f: 1500, q: 2 }) },
  el_nature: () => { noise(0, 0.35, 0.045, { type: 'highpass', f: 3000, f2: 5200 }); notes([659, 784, 988], 'triangle', 0.035, 0.07, 0.14) },
  el_shadow: () => { tone(220, 0, 0.5, 'sawtooth', 0.04, 70); tone(233, 0, 0.5, 'sawtooth', 0.03, 74); noise(0.05, 0.4, 0.04, { type: 'lowpass', f: 600, f2: 120 }) },
  el_light: () => { notes([1047, 1319, 1568, 2093, 2637], 'triangle', 0.035, 0.045, 0.2); tone(523, 0, 0.5, 'sine', 0.03) },
  el_water: () => { noise(0, 0.35, 0.08, { type: 'lowpass', f: 2200, f2: 350 }); tone(520, 0.05, 0.12, 'sine', 0.05, 220); tone(640, 0.17, 0.12, 'sine', 0.04, 260) },
  el_gold: () => { [1319, 1760, 1568, 2093].forEach((f, i) => tone(f, i * 0.055, 0.1, 'square', 0.022)) },
  el_earth: () => { tone(90, 0, 0.35, 'square', 0.07, 38); noise(0, 0.4, 0.1, { type: 'lowpass', f: 420, f2: 80 }) },
  el_arcane: () => { [784, 1175, 988, 1480].forEach((f, i) => tone(f, i * 0.05, 0.16, 'triangle', 0.032, f * 1.12)); noise(0.05, 0.25, 0.025, { type: 'highpass', f: 4200 }) },
  // walking and the land behind the Gate
  step_grass: () => noise(0, 0.05, 0.022, { type: 'highpass', f: 2600, f2: 4200 }),
  step_dirt: () => noise(0, 0.05, 0.03, { type: 'lowpass', f: 900, f2: 300 }),
  step_sand: () => noise(0, 0.08, 0.024, { type: 'bandpass', f: 3200, f2: 1700, q: 0.6 }),
  step_stone: () => { noise(0, 0.025, 0.03, { f: 2100, q: 2 }); tone(210, 0, 0.03, 'triangle', 0.018, 150) },
  step_wood: () => { tone(170, 0, 0.05, 'triangle', 0.04, 110); noise(0, 0.03, 0.02, { f: 900, q: 1 }) },
  step_snow: () => { noise(0, 0.07, 0.05, { type: 'bandpass', f: 1500, f2: 700, q: 0.9 }); noise(0.03, 0.05, 0.03, { type: 'highpass', f: 3800, f2: 2600 }) },
  step_ice: () => tone(1500, 0, 0.02, 'triangle', 0.014, 1200),
  wind: () => { noise(0, 0.9, 0.035, { type: 'bandpass', f: 500, f2: 1300, q: 0.7 }); noise(0.25, 0.8, 0.028, { type: 'bandpass', f: 1200, f2: 420, q: 0.8 }) },
  sink: () => { noise(0, 0.42, 0.045, { f: 1500, f2: 260, q: 0.7 }); tone(520, 0, 0.36, 'triangle', 0.035, 150) },
  slide: () => { noise(0, 0.5, 0.05, { type: 'bandpass', f: 2600, f2: 5200, q: 1.4 }); tone(320, 0, 0.35, 'sine', 0.02, 620) },
  bump: () => { tone(150, 0, 0.09, 'triangle', 0.09, 70); noise(0, 0.05, 0.05, { type: 'lowpass', f: 900, f2: 300 }) },
  rustle: () => { noise(0, 0.12, 0.03, { type: 'highpass', f: 3400, f2: 5600 }); noise(0.07, 0.1, 0.02, { type: 'highpass', f: 4200, f2: 3000 }) },
  alert: () => { tone(880, 0, 0.06, 'square', 0.045); tone(1320, 0.06, 0.14, 'square', 0.045) },
  blip: () => tone(520 + Math.random() * 90, 0, 0.022, 'square', 0.012),
  dash: () => noise(0, 0.13, 0.055, { f: 900, f2: 3200, q: 0.7 }),
  ult: () => { tone(98, 0, 0.7, 'sawtooth', 0.05, 392); noise(0.1, 0.6, 0.06, { type: 'bandpass', f: 300, f2: 3600, q: 0.8 }); notes([784, 988, 1175, 1568], 'square', 0.035, 0.09, 0.16) },
  // weight and small feedback
  boom: () => { tone(120, 0, 0.42, 'sine', 0.16, 32); noise(0, 0.3, 0.13, { type: 'lowpass', f: 900, f2: 90 }) },
  pew: () => tone(1250, 0, 0.05, 'square', 0.011, 620),
  eshot: () => tone(420, 0, 0.08, 'triangle', 0.018, 240),
  tick: () => { noise(0, 0.03, 0.035, { f: 2600, q: 2 }); tone(330, 0, 0.03, 'square', 0.014, 220) },
  graze: () => tone(1900, 0, 0.07, 'triangle', 0.03, 2700),
  turn: () => notes([659, 988], 'triangle', 0.05, 0.09, 0.16),
  turnfoe: () => notes([392, 294], 'triangle', 0.05, 0.1, 0.18),
  point: () => notes([784, 988, 1319, 1568], 'square', 0.045, 0.08, 0.16),
  lost: () => notes([440, 349, 277], 'triangle', 0.055, 0.12, 0.22),
  deal: () => [0, 0.09, 0.18, 0.27, 0.36].forEach((t) => noise(t, 0.05, 0.05, { type: 'highpass', f: 2600, f2: 5200 })),
  page: () => noise(0, 0.14, 0.05, { type: 'highpass', f: 1800, f2: 4200 }),
}

const lastAt = {}
/** plays a sound when sound is on; the same sound at most once per 35 ms so bursts don't stack into noise */
export function sfx(name) {
  try { buzz(name, inGame() && useStore.getState().ui.buzz !== false) } catch { /* no haptics */ }
  try {
    const on = useStore.getState().ui.sfx; if (on === false || (on == null && !inGame())) return
    const t = performance.now(); if (t - (lastAt[name] || 0) < 35) return; lastAt[name] = t
    SOUNDS[name]?.()
  } catch { /* audio blocked */ }
}
const PENTA = [0, 2, 4, 7, 9]
/** a note that climbs with a run of hits (n = 1, 2, 3 …), so a long combo can be heard */
export function rise(n, v = 0.05) {
  try { if (useStore.getState().ui.sfx === false || !inGame()) return; const k = Math.min(19, Math.max(0, n - 1)), f = 440 * 2 ** ((PENTA[k % 5] + 12 * Math.floor(k / 5) - 9) / 12); tone(f, 0, 0.13, 'triangle', v); tone(f * 2, 0.012, 0.07, 'square', v * 0.22) } catch { /* audio blocked */ }
}
/** the voice of a villager: one short syllable; each has a pitch, a colour and a way of speaking of its own */
const VOICE = { hero: [330, 'square', 0.05, 5], guard: [150, 'square', 0.07, 2], farmer: [190, 'triangle', 0.09, 3], smith: [120, 'sawtooth', 0.07, 2], fisher: [165, 'triangle', 0.1, 4], baker: [300, 'triangle', 0.07, 5], bard: [392, 'triangle', 0.09, 9], banker: [240, 'square', 0.05, 2], alchemist: [470, 'square', 0.05, 8], guild: [175, 'square', 0.06, 3], shopgirl: [520, 'triangle', 0.06, 7], teacher: [280, 'triangle', 0.08, 3], apprentice: [560, 'square', 0.045, 6], merchant: [210, 'sawtooth', 0.05, 6], healer: [440, 'triangle', 0.08, 4], mage: [260, 'sine', 0.09, 6], ranger: [230, 'square', 0.055, 4], visitor: [350, 'sine', 0.08, 7] }
export function voiceOf(who) { const k = String(who).replace(/^npc_/, '').replace(/^tailor$/, 'shopgirl').replace(/^visitor.*/, 'visitor'); if (VOICE[k]) return VOICE[k]; let h = 7; for (const c of k) h = (h * 31 + c.charCodeAt(0)) % 9973; return [180 + (h % 320), ['square', 'triangle', 'sine'][h % 3], 0.055 + (h % 4) * 0.01, 3 + (h % 5)] }
/** n syllables, i = where in the line (the tune goes on instead of starting anew) */
export function voice(who, n = 1, i = 0) {
  try { const on = useStore.getState().ui.sfx; if (on === false || (on == null && !inGame())) return; const [f, type, d, sp] = voiceOf(who); for (let q = 0; q < n; q++) { const step = ((i + q) * 7 + (i + q) * (i + q) * 3) % (sp + 1); tone(f * 2 ** (step / 12), q * (d + 0.02), d, type, type === 'square' || type === 'sawtooth' ? 0.018 : 0.034, f * 2 ** ((step - 1) / 12)) } } catch { /* audio blocked */ }
}
/** Meditation bell: always plays (the user started the timer), soft sine with a long tail. */
export function bell() {
  try { const a = ac(); if (!a) return; for (const [f, d, v] of [[528, 2.8, 0.09], [792, 2.2, 0.04], [1056, 1.6, 0.02]]) tone(f, 0, d, 'sine', v) } catch { /* */ }
}
export const previewSfx = (name) => { try { SOUNDS[name]?.() } catch { /* audio blocked */ } }
