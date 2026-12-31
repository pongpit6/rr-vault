/**
 * 8-bit / chiptune sound effects made with Web Audio (no files, nothing to download).
 * On from the start, in the game (owner 23 Dec 2026) and around it (owner 30 Dec 2026: sounds for many actions of the
 * whole app, see lib/appSounds.js); the 🔊 button of any game or the switch in Settings turns it off. Volume in ui.sfxVol (0–1).
 * Juice round (owner 18 Dec 2026): a fuller set — taps, whooshes, slashes, hits, crits, coins, splashes,
 * fishing cues and short jingles. Every sound is synthesised: square/triangle/saw tones and filtered noise.
 */
import { buzz } from './haptic'
import { useStore } from '../store'
import { inGame } from './music'

/** the switch: untouched (undefined) = on */
export const sfxOn = (ui) => ui?.sfx ?? true

let ctx = null, master = null, noiseBuf = null, room = null
function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null
    ctx = new C(); master = ctx.createGain(); master.gain.value = 1; const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -16; lim.ratio.value = 5; lim.attack.value = 0.003; lim.release.value = 0.16; master.connect(lim).connect(ctx.destination)
    // a small room for the sounds that should ring out (own noise, no file)
    const n = Math.floor(ctx.sampleRate * 1.1), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2 }
    const cv = ctx.createConvolver(), wet = ctx.createGain(); cv.buffer = ir; wet.gain.value = 0.5; room = ctx.createGain(); room.connect(cv).connect(wet).connect(master)
  }
  if (ctx.state === 'suspended') ctx.resume()?.catch?.(() => { /* the browser wants a touch first */ })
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
/** a horn: two saws a hair apart behind a filter that opens; rings in the room */
function horn(f, start, dur, v = 0.05, bright = 5) {
  const a = ac(); if (!a) return; const t0 = a.currentTime + start, g = a.createGain(), l = a.createBiquadFilter(); l.type = 'lowpass'; l.Q.value = 1.2; l.frequency.setValueAtTime(f * 1.4, t0); l.frequency.linearRampToValueAtTime(f * bright, t0 + 0.05); l.frequency.linearRampToValueAtTime(f * 2.4, t0 + dur)
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v * vol(), t0 + 0.025); g.gain.setValueAtTime(v * vol() * 0.82, t0 + Math.max(0.03, dur * 0.7)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.06)
  for (const d of [-5, 6]) { const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(l); o.start(t0); o.stop(t0 + dur + 0.1) } l.connect(g); g.connect(master); g.connect(room)
}
/** struck metal or glass: a tone shaken by another one, long tail */
function chime(f, start, dur, v = 0.05, ratio = 2.76, depth = 1.6) {
  const a = ac(); if (!a) return; const t0 = a.currentTime + start, o = a.createOscillator(), m = a.createOscillator(), mg = a.createGain(), g = a.createGain(); o.frequency.value = f; m.frequency.value = f * ratio; mg.gain.setValueAtTime(f * depth, t0); mg.gain.exponentialRampToValueAtTime(1, t0 + dur * 0.6); m.connect(mg).connect(o.frequency)
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v * vol()), t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g); g.connect(master); g.connect(room); for (const x of [o, m]) { x.start(t0); x.stop(t0 + dur + 0.05) }
}
/** a plucked string */
const pluck = (f, start, v = 0.06, dur = 0.34) => { tone(f, start, dur, 'triangle', v); tone(f * 2, start, dur * 0.4, 'square', v * 0.16); noise(start, 0.012, v * 0.7, { type: 'highpass', f: 3000 }) }
const N = (k) => 440 * 2 ** ((k - 69) / 12)
/** a line of music: [midi note, beats] one after the other; 0 = rest */
const line = (l, beat, play, at = 0) => { let t = at; for (const [k, b] of l) { if (k) play(N(k), t, b * beat); t += b * beat } return t }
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
  // three stones that wake, each a step higher
  note1: () => { tone(392, 0, 0.5, 'sine', 0.16); tone(784, 0.02, 0.3, 'triangle', 0.05) }, note2: () => { tone(494, 0, 0.5, 'sine', 0.16); tone(988, 0.02, 0.3, 'triangle', 0.05) }, note3: () => { tone(587, 0, 0.55, 'sine', 0.16); tone(1175, 0.02, 0.32, 'triangle', 0.05) },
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
  // his own land
  dig: () => { noise(0, 0.09, 0.1, { type: 'lowpass', f: 900, f2: 260 }); noise(0.07, 0.1, 0.05, { type: 'bandpass', f: 1500, f2: 700, q: 1 }) },
  pour: () => { noise(0, 0.26, 0.05, { type: 'bandpass', f: 2600, f2: 1500, q: 1.2 }); tone(880, 0.06, 0.05, 'sine', 0.02, 1200); tone(990, 0.15, 0.05, 'sine', 0.018, 1400) },
  chop: () => { noise(0, 0.05, 0.12, { type: 'lowpass', f: 1600, f2: 400 }); tone(180, 0, 0.09, 'triangle', 0.09, 90) },
  cook: () => { noise(0, 0.5, 0.05, { type: 'highpass', f: 4200, f2: 6000 }); tone(660, 0.36, 0.09, 'triangle', 0.05); tone(880, 0.46, 0.14, 'triangle', 0.05) },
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
  // the fight by hand (30 Dec 2026): wind up, tension, blow, answer
  growl: () => { tone(95, 0, 0.34, 'sawtooth', 0.05, 128); noise(0, 0.3, 0.035, { type: 'lowpass', f: 420, f2: 260 }) },
  growl_big: () => { tone(58, 0, 0.8, 'sawtooth', 0.08, 104); tone(87, 0.05, 0.7, 'square', 0.03, 130); noise(0, 0.75, 0.06, { type: 'lowpass', f: 300, f2: 700 }) },
  draw: () => { tone(170, 0, 0.6, 'triangle', 0.035, 430); noise(0, 0.5, 0.012, { f: 1800, f2: 3000, q: 6 }) },
  charge: () => { tone(260, 0, 0.6, 'triangle', 0.03, 880); tone(391, 0.05, 0.55, 'sine', 0.025, 1318) },
  hum: () => { horn(N(67), 0, 0.5, 0.018, 3); horn(N(71), 0.06, 0.5, 0.014, 3) },
  twang: () => { pluck(196, 0, 0.09, 0.16); noise(0.01, 0.12, 0.07, { type: 'highpass', f: 2400, f2: 5200 }) },
  swing: () => noise(0, 0.15, 0.1, { f: 1500, f2: 4200, q: 1.4 }),
  /* the press itself, at once: two bright notes, one note, a dull knock */
  tap_perfect: () => { tone(988, 0, 0.09, 'square', 0.07); tone(1480, 0.06, 0.22, 'square', 0.065); tone(2960, 0.06, 0.16, 'triangle', 0.03); tone(110, 0, 0.16, 'sine', 0.2, 55) },
  tap_good: () => { tone(740, 0, 0.1, 'square', 0.055); tone(1480, 0, 0.07, 'triangle', 0.025) },
  tap_miss: () => { tone(165, 0, 0.14, 'sawtooth', 0.045, 105); noise(0, 0.05, 0.05, { type: 'lowpass', f: 700 }) },
  early: () => tone(300, 0, 0.08, 'square', 0.03, 190),
  hit_good: () => { noise(0, 0.13, 0.17, { type: 'lowpass', f: 2400, f2: 200 }); tone(170, 0, 0.16, 'square', 0.09, 48); chime(1175, 0.01, 0.22, 0.03) },
  hit_perfect: () => { noise(0, 0.2, 0.24, { type: 'lowpass', f: 3600, f2: 140 }); tone(150, 0, 0.3, 'square', 0.13, 34); tone(62, 0.01, 0.42, 'sine', 0.2, 28); chime(1760, 0.015, 0.55, 0.05); chime(2637, 0.05, 0.5, 0.028) },
  parry: () => { noise(0, 0.06, 0.14, { type: 'highpass', f: 3800 }); chime(1568, 0, 0.6, 0.07, 3.4, 2.2); chime(2349, 0.03, 0.5, 0.035, 2.1); tone(110, 0, 0.16, 'square', 0.07, 60) },
  fanfare: () => { const b = 0.115; line([[67, 1], [71, 1], [74, 1], [79, 2], [78, 1], [79, 1], [81, 1], [83, 5]], b, (f, t, d) => horn(f, t, d * 0.92, 0.055)); line([[59, 3], [62, 2], [62, 3], [67, 5]], b, (f, t, d) => horn(f, t, d * 0.9, 0.032, 3)); line([[43, 3], [50, 2], [45, 3], [43, 5]], b, (f, t, d) => tone(f, t, d, 'triangle', 0.09)); for (const t of [0, 3, 8]) noise(t * b, 0.16, 0.06, { type: 'highpass', f: 5200 }); chime(1568, 8 * b, 1, 0.03); chime(2349, 8.6 * b, 0.9, 0.02) },
  fanfare_big: () => {
    const b = 0.125; for (let i = 0; i < 6; i++) { tone(98, i * 0.055, 0.09, 'sine', 0.06 + i * 0.018, 62); noise(i * 0.055, 0.05, 0.02 + i * 0.01, { type: 'lowpass', f: 500 }) } const s = 0.34
    line([[67, 1.5], [69, 0.5], [71, 1], [74, 3], [76, 1], [74, 1], [71, 1], [74, 1], [79, 3], [78, 1], [76, 1], [78, 1], [79, 2], [83, 1], [81, 1], [79, 6]], b, (f, t, d) => horn(f, t, d * 0.93, 0.06), s); line([[59, 3], [62, 3], [64, 4], [67, 3], [66, 3], [67, 4], [71, 6]], b, (f, t, d) => horn(f, t, d * 0.9, 0.034, 3), s)
    line([[43, 3], [47, 3], [48, 4], [43, 3], [50, 3], [52, 2], [50, 2], [43, 6]], b, (f, t, d) => { tone(f, t, d, 'triangle', 0.1); tone(f, t, 0.1, 'sine', 0.12, f * 0.7) }, s); for (const t of [0, 6, 10, 16, 20]) noise(s + t * b, 0.35, 0.07, { type: 'highpass', f: 4600 }); for (const [k, t] of [[91, 20], [95, 20.6], [98, 21.2]]) chime(N(k), s + t * b, 1.4, 0.026)
  },
  // the whole party in one set of costumes: a short tune of its own kind after a won fight (lib/costumes.js)
  team_brave: () => { const b = 0.13; line([[62, 1], [67, 1], [69, 1], [71, 3], [69, 1], [71, 1], [74, 5]], b, (f, t, d) => horn(f, t, d * 0.92, 0.055)); line([[50, 3], [55, 4], [57, 1], [50, 5]], b, (f, t, d) => horn(f, t, d * 0.9, 0.034, 3)); for (const t of [0, 3, 8]) { noise(t * b, 0.3, 0.06, { type: 'highpass', f: 4600 }); tone(98, t * b, 0.16, 'sine', 0.12, 60) } },
  team_toy: () => { const b = 0.115; line([[72, 1], [76, 1], [79, 1], [76, 1], [81, 2], [79, 1], [84, 2], [83, 1], [84, 3]], b, (f, t, d) => { tone(f, t, d * 0.7, 'square', 0.03); chime(f, t, 0.3, 0.02) }); line([[48, 2], [55, 2], [53, 2], [55, 2], [48, 4]], b, (f, t, d) => tone(f, t, d * 0.6, 'triangle', 0.08)); for (let i = 0; i < 12; i += 2) noise((i + 1) * b, 0.05, 0.035, { type: 'highpass', f: 6000 }) },
  team_thai: () => { const b = 0.105; line([[67, 1], [69, 1], [72, 1], [74, 1], [76, 2], [74, 1], [72, 1], [69, 1], [72, 1], [74, 1], [72, 4]], b, (f, t, d) => { pluck(f, t, 0.075, 0.2); pluck(f * 2, t, 0.028, 0.16) }); for (const t of [0, 4, 8, 12]) { chime(2093, t * b, 0.7, 0.03, 2.7); tone(92, t * b, 0.2, 'sine', 0.1, 70) } },
  team_east: () => { const b = 0.15; line([[69, 2], [70, 1], [74, 2], [76, 1], [74, 1], [70, 1], [69, 4]], b, (f, t, d) => { pluck(f, t, 0.08, 0.42); pluck(f / 2, t + 0.012, 0.04, 0.4) }); for (const [t, v] of [[0, 0.16], [3, 0.1], [6, 0.12], [7, 0.08], [8, 0.18]]) { tone(84, t * b, 0.34, 'sine', v, 48); noise(t * b, 0.07, v * 0.3, { type: 'lowpass', f: 700 }) } },
  team_dark: () => { const b = 0.13; line([[69, 1], [72, 1], [76, 2], [75, 1], [76, 1], [72, 2], [69, 1], [71, 1], [68, 1], [69, 4]], b, (f, t, d) => { tone(f, t, d * 0.8, 'triangle', 0.05); chime(f * 2, t, 0.5, 0.014) }); line([[45, 2], [52, 2], [44, 2], [52, 2], [45, 1], [40, 2], [45, 4]], b, (f, t, d) => pluck(f, t, 0.09, 0.3)); for (let i = 1; i < 11; i += 2) noise(i * b, 0.05, 0.03, { type: 'highpass', f: 5200 }) },
  team_west: () => { const b = 0.12; line([[67, 1], [71, 1], [74, 1], [71, 1], [76, 1], [74, 1], [71, 2], [69, 1], [71, 1], [67, 4]], b, (f, t, d) => { pluck(f, t, 0.075, 0.2); tone(f, t, d * 0.5, 'sawtooth', 0.012) }); for (const t of [0, 2, 4, 6, 8, 10]) { pluck(98, t * b, 0.09, 0.16); noise((t + 1) * b, 0.05, 0.05, { type: 'bandpass', f: 1500 }) } },
  // things that fall and are picked up, and the voices of the maps (30 Dec 2026): very soft, one now and then
  drop: () => { noise(0, 0.05, 0.05, { type: 'lowpass', f: 900, f2: 300 }); tone(240, 0.01, 0.06, 'triangle', 0.04, 150) }, drop_rare: () => { for (const [i, k] of [76, 83, 88].entries()) chime(N(k), i * 0.07, 0.6, 0.045) }, bag_in: () => { tone(620, 0, 0.05, 'triangle', 0.05, 930); noise(0.02, 0.05, 0.03, { type: 'highpass', f: 2600 }) }, exp_in: () => chime(1319, 0, 0.18, 0.016),
  moo: () => { tone(150, 0, 0.5, 'sawtooth', 0.03, 118); tone(300, 0.04, 0.42, 'triangle', 0.02, 236) }, purr: () => { tone(880, 0, 0.08, 'sine', 0.045, 1175); tone(1319, 0.08, 0.14, 'sine', 0.045, 1568) },
  flap: () => { for (let i = 0; i < 4; i++) noise(i * 0.075, 0.05, 0.05, { type: 'bandpass', f: 700 + i * 120, q: 0.8 }) }, cluck: () => { for (const t of [0, 0.12, 0.2]) tone(640, t, 0.05, 'sawtooth', 0.018, 430) }, cheep: () => { tone(2300, 0, 0.05, 'sine', 0.025, 3000); tone(2300, 0.1, 0.05, 'sine', 0.025, 3000) }, ribbit: () => { for (let i = 0; i < 5; i++) tone(170, i * 0.034, 0.026, 'sawtooth', 0.03, 220) }, baa: () => { for (let i = 0; i < 6; i++) tone(330 - i * 8, i * 0.07, 0.07, 'sawtooth', 0.017, 300 - i * 8) }, quack: () => { for (const t of [0, 0.16]) tone(420, t, 0.11, 'sawtooth', 0.022, 260) }, meow: () => { tone(620, 0, 0.16, 'triangle', 0.035, 860); tone(860, 0.16, 0.26, 'triangle', 0.03, 520) },
  amb_bird: () => { const f = 2300 + Math.random() * 900; for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) tone(f + Math.random() * 300, i * 0.11, 0.07, 'sine', 0.011, f + 700) }, amb_bird2: () => { const f = 1700 + Math.random() * 400; tone(f, 0, 0.22, 'sine', 0.01, f * 1.16); tone(f * 1.2, 0.26, 0.3, 'sine', 0.01, f * 0.94) }, amb_crow: () => { for (const t of [0, 0.32]) tone(560, t, 0.2, 'sawtooth', 0.007, 430) }, amb_owl: () => { tone(392, 0, 0.24, 'sine', 0.02, 370); tone(392, 0.36, 0.42, 'sine', 0.02, 350) },
  amb_cricket: () => { for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) tone(4300, j * 0.34 + i * 0.045, 0.026, 'sine', 0.007) }, amb_frog: () => { const f = 120 + Math.random() * 70; for (let i = 0; i < 6; i++) tone(f, i * 0.04, 0.03, 'sawtooth', 0.01, f * 1.25) }, amb_bubble: () => { for (let i = 0; i < 3; i++) tone(210 + i * 70, i * 0.1, 0.07, 'sine', 0.018, 420 + i * 80) }, amb_drip: () => { tone(1500, 0, 0.05, 'sine', 0.02, 900); tone(1500, 0.22, 0.05, 'sine', 0.007, 900) },
  amb_low: () => { tone(62, 0, 2.6, 'sine', 0.03, 55); noise(0, 2.4, 0.008, { type: 'lowpass', f: 240 }) }, amb_wind: () => { noise(0, 1.6, 0.016, { type: 'bandpass', f: 380, f2: 760, q: 1.4 }); noise(1.3, 1.6, 0.012, { type: 'bandpass', f: 760, f2: 330, q: 1.4 }) }, amb_rumble: () => { tone(48, 0, 1.8, 'sine', 0.05, 40); noise(0, 1.6, 0.016, { type: 'lowpass', f: 180 }) }, amb_water: () => { noise(0, 0.9, 0.009, { type: 'bandpass', f: 900, f2: 1500, q: 1.2 }); noise(0.6, 0.9, 0.007, { type: 'bandpass', f: 1300, f2: 800, q: 1.2 }) }, amb_rain: () => { noise(0, 1.9, 0.02, { type: 'highpass', f: 2400 }); noise(0, 1.9, 0.014, { type: 'bandpass', f: 900, q: 0.6 }) }, amb_rooster: () => { tone(620, 0, 0.12, 'sawtooth', 0.01, 780); tone(780, 0.14, 0.16, 'sawtooth', 0.011, 980); tone(980, 0.32, 0.6, 'sawtooth', 0.011, 560) },
  // the lands
  hiss: () => noise(0, 0.9, 0.035, { type: 'highpass', f: 2600, f2: 5200 }), flare: () => { noise(0, 0.5, 0.12, { type: 'lowpass', f: 700, f2: 2200 }); tone(80, 0, 0.4, 'sawtooth', 0.05, 40) },
  warp: () => { for (let i = 0; i < 6; i++) chime(330 * 1.26 ** i, i * 0.05, 0.4, 0.022, 1.5) }, step_mud: () => { noise(0, 0.1, 0.05, { type: 'lowpass', f: 520, f2: 180 }); tone(130, 0.03, 0.06, 'sine', 0.03, 220) },
  // conditions
  hush: () => { tone(520, 0, 0.16, 'square', 0.03, 180); noise(0.04, 0.12, 0.04, { type: 'lowpass', f: 900 }) }, curse: () => { tone(220, 0, 0.5, 'sawtooth', 0.03, 146); tone(233, 0.02, 0.5, 'sawtooth', 0.025, 155) }, answer: () => { chime(988, 0, 0.4, 0.04); chime(1319, 0.09, 0.5, 0.04) }, riddle: () => { for (const [i, k] of [62, 65, 68, 71].entries()) chime(N(k), i * 0.13, 0.9, 0.032, 1.4) },
  // the life around the game: small, soft, never twice at once (lib/appSounds.js)
  a_in: () => { chime(1047, 0, 0.3, 0.035, 2, 0.8); chime(1568, 0.07, 0.42, 0.035, 2, 0.8) }, a_out: () => { pluck(392, 0, 0.035, 0.16); noise(0.02, 0.06, 0.014, { type: 'highpass', f: 4200 }) }, a_move: () => { pluck(523, 0, 0.03, 0.14); pluck(659, 0.09, 0.03, 0.18) },
  a_check: () => { pluck(659, 0, 0.045, 0.14); pluck(988, 0.08, 0.05, 0.3) }, a_uncheck: () => pluck(494, 0, 0.03, 0.14), a_paid: () => { noise(0, 0.05, 0.03, { f: 1900 }); chime(1319, 0.05, 0.5, 0.035, 2, 0.8) }, a_goal: () => { for (const [i, k] of [72, 76, 79, 84].entries()) chime(N(k), i * 0.08, 0.5, 0.03, 2, 0.7) }, a_trade: () => { pluck(440, 0, 0.035, 0.12); pluck(554, 0.07, 0.035, 0.12); chime(1109, 0.14, 0.36, 0.028, 2, 0.7) },
  a_save: () => { pluck(587, 0, 0.03, 0.12); pluck(784, 0.07, 0.034, 0.22) }, a_drop: () => { noise(0, 0.13, 0.026, { type: 'highpass', f: 1600, f2: 700 }); tone(300, 0.02, 0.1, 'triangle', 0.02, 190) }, a_undo: () => { pluck(523, 0, 0.03, 0.1); pluck(392, 0.07, 0.03, 0.16) }, a_deny: () => { tone(247, 0, 0.1, 'triangle', 0.04, 220); tone(208, 0.1, 0.14, 'triangle', 0.04, 185) }, a_note: () => chime(880, 0, 0.32, 0.022, 2, 0.6),
  a_nav: () => { tone(560, 0, 0.035, 'triangle', 0.022, 700) }, a_sheet: () => { noise(0, 0.12, 0.014, { type: 'highpass', f: 1500, f2: 3800 }); tone(392, 0.01, 0.09, 'triangle', 0.016, 587) }, a_switch: () => tone(480, 0, 0.05, 'triangle', 0.026, 760), a_key: () => tone(720, 0, 0.022, 'triangle', 0.016, 640), a_sleep: () => { for (const [i, k] of [79, 76, 72].entries()) chime(N(k), i * 0.18, 0.9, 0.024, 2, 0.5) }, a_wake: () => { for (const [i, k] of [72, 76, 79].entries()) chime(N(k), i * 0.12, 0.6, 0.026, 2, 0.6) }, a_shot: () => { noise(0, 0.03, 0.05, { type: 'highpass', f: 3400 }); noise(0.07, 0.04, 0.04, { type: 'highpass', f: 2600 }) },
  page: () => noise(0, 0.14, 0.05, { type: 'highpass', f: 1800, f2: 4200 }),
}

const lastAt = {}
/** plays a sound when sound is on; the same sound at most once per 35 ms so bursts don't stack into noise */
export function sfx(name) {
  try { buzz(name, inGame() && useStore.getState().ui.buzz !== false) } catch { /* no haptics */ }
  try {
    if (!sfxOn(useStore.getState().ui)) return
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
  try { if (!sfxOn(useStore.getState().ui)) return; const [f, type, d, sp] = voiceOf(who); for (let q = 0; q < n; q++) { const step = ((i + q) * 7 + (i + q) * (i + q) * 3) % (sp + 1); tone(f * 2 ** (step / 12), q * (d + 0.02), d, type, type === 'square' || type === 'sawtooth' ? 0.018 : 0.034, f * 2 ** ((step - 1) / 12)) } } catch { /* audio blocked */ }
}
/** Meditation bell: always plays (the user started the timer), soft sine with a long tail. */
export function bell() {
  try { const a = ac(); if (!a) return; for (const [f, d, v] of [[528, 2.8, 0.09], [792, 2.2, 0.04], [1056, 1.6, 0.02]]) tone(f, 0, d, 'sine', v) } catch { /* */ }
}
export const previewSfx = (name) => { try { SOUNDS[name]?.() } catch { /* audio blocked */ } }
