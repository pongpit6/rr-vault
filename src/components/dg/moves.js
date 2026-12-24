/**
 * How an attack looks in a Digital Gate fight (owner 24 Dec 2026: it must feel like a game). Each Digimon's attack style is
 * V42 data; here it becomes one of nine pixel effects, a colour and a sound. Only pictures: the numbers are the engine's.
 */
import * as fx from '../../lib/fx'
import { sfx } from '../../lib/sfx'
import { motionOn } from '../../lib/juice'

const K = {
  fire: ['fire', '#fb923c', 'el_fire'], water: ['water', '#38bdf8', 'el_water'], volt: ['volt', '#fde047', 'el_thunder'], ice: ['ice', '#a5f3fc', 'el_ice'], leaf: ['leaf', '#86efac', 'el_nature'],
  dark: ['dark', '#c084fc', 'el_shadow'], light: ['light', '#fef08a', 'el_light'], rock: ['rock', '#d6a36a', 'el_earth'], claw: ['claw', '#fca5a5', 'slash'],
}
const STYLE = { flame: 'fire', flare: 'fire', sun: 'fire', wave: 'water', mist: 'water', beam: 'light', halo: 'light', crest: 'light', spark: 'volt', gear: 'volt', clock: 'volt', frost: 'ice', moon: 'ice', petal: 'leaf', thorn: 'leaf', feather: 'leaf', note: 'leaf', eclipse: 'dark', rift: 'dark', mask: 'dark', impact: 'rock', rock: 'rock', shield: 'rock', slash: 'claw', claw: 'claw', fang: 'claw' }
/** { kind, color, sound } of a Digimon's moves */
export const moveOf = (p) => { const k = K[STYLE[p?.vfx?.style] || 'rock']; return { kind: k[0], color: k[1], sound: k[2] } }

/** one hit of a style on somebody; size in screen px */
export function burst(at, mv, size, { flip = false, dx = 0, dy = 0 } = {}) {
  if (mv.kind === 'claw') { const r = at?.getBoundingClientRect?.(); if (!r) return; const c = { x: r.left + r.width / 2 + dx, y: r.top + r.height / 2 + dy }; for (let i = 0; i < 3; i++) setTimeout(() => fx.slash({ x: c.x + (i - 1) * size * 0.13, y: c.y + (i - 1) * 6 }, { color: i === 1 ? '#ffffff' : mv.color, r: size * 0.42, ang: flip ? Math.PI : 0, tilt: flip ? 0.9 : -0.9, width: 11, life: 300 }), i * 45); fx.sheet(at, 'boom', { size: size * 0.55, life: 420, dx, dy }) } else fx.sheet(at, mv.kind, { size, flip, dx, dy })
  fx.spark(at, { n: 12, colors: [mv.color, '#ffffff'], speed: 380 })
}
const nap = (ms) => new Promise((r) => setTimeout(r, ms))
/** the big one: four hits that close in, then everything at once */
export async function barrage(at, mv, size, T, onEnd) {
  if (!motionOn().full) { onEnd(); return }
  const S = [[-0.32, -0.1], [0.3, 0.06], [-0.12, 0.14], [0.1, -0.16]]
  for (let i = 0; i < 4; i++) { sfx(mv.sound); burst(at, mv, size * (0.62 + i * 0.08), { dx: S[i][0] * size, dy: S[i][1] * size, flip: i % 2 === 1 }); at?.animate?.([{ translate: '0 0' }, { translate: `${i % 2 ? 7 : -7}px -5px` }, { translate: '0 0' }], { duration: T(110) }); await nap(T(120)) }
  await nap(T(90)); burst(at, mv, size * 1.5); fx.sheet(at, 'boom', { size: size * 1.35, life: 640 }); fx.ring(at, { color: '#ffffff', r: size, life: 520, width: 14 }); fx.ring(at, { color: mv.color, r: size * 1.4, life: 760, width: 9 }); fx.debris(at, { n: 22, speed: 520, colors: [mv.color, '#ffffff', '#57534e'], floor: size * 0.4 }); sfx('boom'); onEnd()
}
