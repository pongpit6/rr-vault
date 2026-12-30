/**
 * Background music (juice round 4, owner 18 Dec 2026): small chiptune loops made with Web Audio, no files.
 * Plays softly from the start in game screens (owner 23 Dec 2026); the 🎵 button of any game turns it off for good; volume ui.musicVol.
 * Themes: field (hunting and the game screens), town, battle (siege, boss, tourney), duel (Crystal Duel, eight bars), chill (fishing,
 * garden), work (craft, trail, card puzzle, merchant, guild board). setTheme(null) stops the music.
 */
import { useStore } from '../store'

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12)
const MAJ = [0, 4, 7, 12], MIN = [0, 3, 7, 12], MAJ7 = [0, 4, 7, 11], MIN7 = [0, 3, 7, 10]
// each theme: bpm, 4 chords (root midi + shape), 16-step bass / arp / drum patterns (chord-tone index, -1 = rest)
const THEMES = {
  field: { bpm: 100, wave: 'square', chords: [[60, MAJ], [55, MAJ], [57, MIN], [53, MAJ]],
    bass: [0, -1, -1, -1, 2, -1, -1, -1, 0, -1, -1, -1, 2, -1, 1, -1], arp: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 2, 3, 2], kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], arpVol: 0.022, bassVol: 0.05 },
  town: { bpm: 104, wave: 'triangle', chords: [[65, MAJ], [60, MAJ], [62, MIN], [58, MAJ]],
    bass: [0, -1, 2, -1, 0, -1, 2, -1, 0, -1, 2, -1, 0, -1, 1, -1], arp: [2, -1, 1, -1, 0, -1, 1, 2, 3, -1, 2, -1, 1, -1, 0, -1], kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], hat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], arpVol: 0.03, bassVol: 0.05 },
  battle: { bpm: 138, wave: 'square', chords: [[57, MIN], [53, MAJ], [55, MAJ], [52, MAJ]],
    bass: [0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 2, 1, 2], arp: [3, -1, 2, -1, 1, -1, 2, -1, 3, 2, 1, 0, 1, -1, 2, -1], kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0], hat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], arpVol: 0.022, bassVol: 0.055 },
  duel: { bpm: 96, wave: 'triangle', chords: [[57, MIN], [57, MIN7], [53, MAJ7], [55, MAJ], [57, MIN], [60, MAJ], [62, MIN7], [52, MAJ]],
    bass: [0, -1, -1, 0, -1, -1, 2, -1, 0, -1, -1, 0, -1, 1, 2, -1], arp: [0, -1, 2, -1, 3, -1, 2, 1, -1, 2, -1, 3, -1, 1, 2, -1], arp2: [3, 2, -1, 1, -1, 2, 3, -1, 2, -1, 1, 0, -1, 2, -1, 1], kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], hat: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1], arpVol: 0.032, bassVol: 0.06 },
  chill: { bpm: 80, wave: 'triangle', chords: [[65, MAJ7], [64, MIN7], [62, MIN7], [60, MAJ7]],
    bass: [0, -1, -1, -1, -1, -1, -1, -1, 2, -1, -1, -1, -1, -1, -1, -1], arp: [0, -1, 1, -1, 2, -1, 3, -1, 2, -1, 1, -1, 3, -1, 2, -1], kick: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], hat: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], arpVol: 0.03, bassVol: 0.045 },
  forest: { bpm: 88, wave: 'triangle', chords: [[57, MIN7], [53, MAJ7], [60, MAJ], [55, MAJ]],
    bass: [0, -1, -1, -1, -1, -1, 2, -1, 0, -1, -1, -1, -1, -1, 1, -1], arp: [0, -1, 2, -1, 1, -1, 3, -1, -1, 2, -1, 1, 0, -1, 2, -1], kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], hat: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0], arpVol: 0.03, bassVol: 0.05 },
  // the lands one walks through (30 Dec 2026): eight bars each, a tune of its own in arp and arp2
  meadow: { bpm: 108, wave: 'triangle', chords: [[67, MAJ], [62, MAJ], [64, MIN], [60, MAJ], [67, MAJ], [59, MIN], [60, MAJ], [62, MAJ]],
    bass: [0, -1, -1, 2, -1, -1, 0, -1, 2, -1, -1, 0, -1, -1, 2, -1], arp: [0, -1, 1, 2, -1, 3, -1, 2, 1, -1, 2, -1, 0, -1, 1, -1], arp2: [3, -1, 2, 3, -1, 1, -1, 2, 0, 1, 2, -1, 3, -1, -1, -1], kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0], hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], arpVol: 0.03, bassVol: 0.045 },
  mine: { bpm: 84, wave: 'triangle', chords: [[50, MIN7], [50, MIN7], [46, MAJ7], [48, MAJ], [50, MIN7], [55, MIN7], [46, MAJ7], [45, MAJ]],
    bass: [0, -1, -1, -1, -1, -1, 0, -1, -1, -1, 2, -1, -1, -1, -1, -1], arp: [3, -1, -1, 2, -1, -1, 3, -1, -1, -1, 1, -1, -1, 2, -1, -1], arp2: [2, -1, 3, -1, -1, 1, -1, -1, 0, -1, 2, -1, 3, -1, -1, -1], kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], hat: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0], arpVol: 0.03, bassVol: 0.055 },
  swamp: { bpm: 76, wave: 'square', chords: [[52, MIN], [53, MAJ], [52, MIN], [50, MIN], [52, MIN], [55, MAJ], [53, MAJ], [51, MAJ]],
    bass: [0, -1, -1, 1, -1, -1, 0, -1, -1, -1, 2, -1, 1, -1, -1, -1], arp: [0, -1, 1, -1, -1, 2, -1, -1, 1, -1, 0, -1, -1, -1, 2, -1], arp2: [2, -1, -1, 1, -1, 0, -1, -1, 3, -1, -1, 2, -1, 1, -1, -1], kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], hat: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0], arpVol: 0.017, bassVol: 0.055 },
  desert: { bpm: 96, wave: 'triangle', chords: [[57, MIN], [58, MAJ], [57, MIN], [55, MIN], [57, MIN], [53, MAJ], [58, MAJ], [57, MAJ]],
    bass: [0, -1, -1, 0, -1, -1, 2, -1, 0, -1, -1, 0, -1, 2, 1, -1], arp: [2, 1, 2, -1, 3, -1, 2, 1, 0, -1, 1, -1, 2, -1, -1, -1], arp2: [3, -1, 2, 3, -1, 2, 1, -1, 2, 1, 0, -1, 1, -1, -1, -1], kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], hat: [0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0], arpVol: 0.028, bassVol: 0.05 },
  snow: { bpm: 72, wave: 'triangle', chords: [[69, MAJ7], [66, MIN7], [62, MAJ7], [64, MAJ], [69, MAJ7], [61, MIN7], [62, MAJ7], [64, MAJ]],
    bass: [0, -1, -1, -1, -1, -1, -1, -1, 2, -1, -1, -1, -1, -1, -1, -1], arp: [3, -1, 2, -1, 1, -1, 2, -1, 3, -1, -1, -1, 2, -1, 1, -1], arp2: [2, -1, 3, -1, -1, 2, -1, 1, 0, -1, 1, -1, 2, -1, -1, -1], kick: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], hat: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], arpVol: 0.032, bassVol: 0.045 },
  volcano: { bpm: 104, wave: 'square', chords: [[48, MIN], [48, MIN], [51, MAJ], [46, MAJ], [48, MIN], [53, MIN], [44, MAJ], [43, MAJ]],
    bass: [0, 0, -1, 0, -1, 0, 0, -1, 0, 0, -1, 0, -1, 2, 1, -1], arp: [0, -1, -1, 2, -1, -1, 1, -1, -1, -1, 3, -1, 2, -1, -1, -1], arp2: [3, -1, 2, -1, -1, 1, -1, -1, 2, -1, 0, -1, -1, -1, 1, -1], kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0], hat: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1], arpVol: 0.02, bassVol: 0.055 },
  shadow: { bpm: 80, wave: 'square', chords: [[54, MIN], [50, MAJ], [47, MIN], [49, MAJ], [54, MIN], [57, MAJ], [52, MAJ], [49, MAJ]],
    bass: [0, -1, -1, -1, 2, -1, -1, -1, 0, -1, -1, -1, 1, -1, 2, -1], arp: [0, 1, 2, 3, 2, 1, 0, -1, 0, 1, 2, 3, 2, 1, 0, -1], arp2: [3, 2, 1, 2, 3, -1, 2, 1, 0, 1, 2, -1, 1, 0, -1, -1], kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], hat: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0], arpVol: 0.018, bassVol: 0.055 },
  boss: { bpm: 152, wave: 'square', chords: [[52, MIN], [52, MIN], [48, MAJ], [50, MAJ], [52, MIN], [55, MAJ], [48, MAJ], [47, MAJ]],
    bass: [0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 0, 2, 0, 1, 2, 3], arp: [3, -1, 3, 2, -1, 1, 2, -1, 3, 2, 1, -1, 0, 1, 2, -1], arp2: [0, 1, 2, 3, 2, 1, 2, 3, 3, 2, 3, 1, 2, 1, 0, -1], kick: [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0], hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1], arpVol: 0.023, bassVol: 0.058 },
  work: { bpm: 112, wave: 'square', chords: [[62, MIN], [67, MAJ], [60, MAJ], [57, MIN]],
    bass: [0, -1, 0, -1, 2, -1, 0, -1, 0, -1, 0, -1, 2, -1, 1, -1], arp: [0, 2, -1, 1, 3, -1, 2, -1, 0, 2, -1, 1, 2, -1, 1, -1], kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0], hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1], arpVol: 0.02, bassVol: 0.045 },
}
export const MUSIC_THEMES = Object.keys(THEMES)

let heat = 0 // 0 calm · 1 a run of hits: hats and an octave above · 2 a boss: faster, a kick on every beat
/** the playing game says how hot it is; the loop gets fuller, never a different song */
export const setHeat = (n) => { heat = Math.max(0, Math.min(2, n | 0)) }
let ctx = null, out = null, noiseBuf = null, timer = null, theme = null, step = 0, nextAt = 0
/** the switches: untouched (undefined) = on inside the game, softer than after a choice; false = he turned it off */
export const musicOn = (ui) => ui?.music ?? true
const vol = () => { try { const u = useStore.getState().ui; return musicOn(u) ? (u.musicVol == null ? (u.music == null ? 0.38 : 0.6) : Math.max(0, Math.min(1, +u.musicVol))) : 0 } catch { return 0 } }
function ac() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); out = ctx.createGain(); out.connect(ctx.destination) }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}
// a browser lets sound start only after a touch or a key; a hidden page is silent
if (typeof window !== 'undefined') {
  const wake = () => { if (ctx?.state === 'suspended' && timer && !document.hidden) ctx.resume() }
  for (const k of ['pointerdown', 'keydown']) window.addEventListener(k, wake, true)
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (timer) ctx.resume() })
}
function note(f, t, dur, type, v) {
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.value = f
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02)
}
function hit(t, kind) {
  if (kind === 'kick') { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14); o.connect(g).connect(out); o.start(t); o.stop(t + 0.16); return }
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 7000
  g.gain.setValueAtTime(0.025, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + 0.05)
}
function tick() {
  if (!ctx || !theme) return
  const T = THEMES[theme], spb = 60 / (T.bpm * (heat > 1 ? 1.1 : 1)) / 4 // seconds per 16th
  out.gain.setTargetAtTime(vol(), ctx.currentTime, 0.1)
  while (nextAt < ctx.currentTime + 0.12) {
    const bar = Math.floor(step / 16) % T.chords.length, s = step % 16, [root, shape] = T.chords[bar]
    const b = T.bass[s], a = (T.arp2 && Math.floor(step / 64) % 2 ? T.arp2 : T.arp)[s]
    if (b >= 0) note(midi(root - 24 + shape[b]), nextAt, spb * 1.8, 'triangle', T.bassVol)
    if (a >= 0) note(midi(root + 12 + shape[a]), nextAt, spb * 0.9, T.wave, T.arpVol)
    if (heat && a >= 0 && s % 2 === 0) note(midi(root + 24 + shape[a]), nextAt, spb * 0.7, 'triangle', T.arpVol * 0.55)
    if (T.kick[s] || (heat > 1 && s % 4 === 0)) hit(nextAt, 'kick')
    if (T.hat[s] || (heat && s % 2 === 1)) hit(nextAt, 'hat')
    nextAt += spb; step++
  }
}
/** switch the loop; null stops. Nothing plays (and no audio context is made) while music is off. */
export function setTheme(name) {
  const on = vol() > 0
  if (!name || !THEMES[name] || !on) { if (timer) { clearInterval(timer); timer = null } if (out) out.gain.setTargetAtTime(0, ctx.currentTime, 0.15); theme = name && THEMES[name] ? name : null; return }
  if (!ac()) return
  if (theme !== name || !timer) { theme = name; step = 0; nextAt = ctx.currentTime + 0.08 }
  if (!timer) timer = setInterval(tick, 30)
}
export const currentTheme = () => theme
/** re-apply the theme after the music switch or volume changes */
export const refreshMusic = () => setTheme(stack.length ? stack[stack.length - 1].name : theme)
/** screens push their theme while shown (the game screen, then a board on top); the returned function pops it */
const stack = []
/** a game screen is open (it pushed its theme), so game sounds may play */
export const inGame = () => stack.length > 0
export function pushTheme(name) {
  const e = { name }; stack.push(e); setTheme(name)
  return () => { const i = stack.indexOf(e); if (i >= 0) stack.splice(i, 1); setTheme(stack.length ? stack[stack.length - 1].name : null) }
}
