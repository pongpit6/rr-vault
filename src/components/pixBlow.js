/**
 * The pixel blow in the hunt and the battle scene (owner 28 Dec 2026, DECISION_LOG #120): strips baked by scripts/bake-px.mjs, drawn as they are.
 * cut = the sickle of the blade, burst = where it lands, quake = ring and cracks on the ground (under the fighters), dust, nick = a small blow.
 * Looks only. The colour is that of the element in the weapon, of the one who strikes, or of the weapon tier.
 */
import { SHEETS } from '../lib/spriteSheets'
import '../lib/pxSheets'
import { still } from './BattleScene'

/** ms a frame stays */
const STEP = { cut: 32, burst: 40, quake: 78, dust: 66, nick: 40 }
const BY_EL = { fire: 'fire', ice: 'ice', bolt: 'gold', light: 'gold', poison: 'jade', wind: 'jade' }
export const blowColour = (who, wpn) => (who === 'knight' || !who ? BY_EL[wpn?.el] || 'fire' : { mage: 'fire', ranger: 'jade', healer: 'gold', shadow: 'void' }[who] || 'fire')
/** the nearest of our colours to any '#rrggbb' (weapon tiers) */
export const nearColour = (hex) => {
  const n = parseInt(String(hex || '').slice(1), 16); if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return 'fire'
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255, hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); if (d < 34) return 'ice'
  const h = ((hi === r ? ((g - b) / d) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360
  return h < 36 || h >= 335 ? 'fire' : h < 66 ? 'gold' : h < 170 ? 'jade' : h < 235 ? 'ice' : 'void'
}
/** the pictures of a colour are asked for before the first blow, not with everything else at the start */
export const warmBlow = (c) => { for (const k of ['cut', 'burst', 'quake', 'nick']) still(`px/${k}_${c}`); still('px/dust') }
const px = (k, c, x, y, z, more) => { const name = `px/${k}${c ? `_${c}` : ''}`, life = STEP[k] * SHEETS[name].n; return { kind: 'px', name, x, y, z, life, max: life, ...more } }
/** a whole blow at (x, y) over the ground at gy; h = height of the one who is hit; own = the weapon shows a picture of its own instead of the cut */
export const blow = (c, x, y, gy, h, { crit = false, own = false } = {}) => {
  const z = Math.min(1.7, Math.max(0.8, h / 64)) * (crit ? 1.2 : 1)
  return [px('quake', c, x, gy - 3, z, { under: true }), ...(own ? [] : [px('cut', c, x - 6 * z, y, z)]), px('burst', c, x, y, z), px('dust', null, x, gy - 20 * z, z)]
}
export const nick = (c, x, y, z = 1) => px('nick', c, x, y, z)
/** false for a blow that was asked to draw and has shown nothing yet, however long it has waited */
export const started = (p) => !(p.kind === 'px' && p.wait && !p.shown)
/** one frame, hard pixels; p.life runs down outside. A picture still on its way holds the first frame, but not for ever */
export function drawPx(g, p) {
  const im = still(p.name), sp = SHEETS[p.name]; if (!im && (p.wait = (p.wait || 0) + 1) < 20) p.life = p.max; if (!im || !sp || p.life <= 0) return
  p.shown = 1; const f = Math.min(sp.n - 1, Math.floor((1 - p.life / p.max) * sp.n)), w = Math.round(sp.w * p.z), h = Math.round(sp.h * p.z), was = g.imageSmoothingEnabled
  g.imageSmoothingEnabled = false; g.drawImage(im, f * sp.w, 0, sp.w, sp.h, Math.round(p.x - w / 2), Math.round(p.y - h / 2), w, h); g.imageSmoothingEnabled = was
}
