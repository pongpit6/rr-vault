/**
 * What makes the games deep (owner 24 Dec 2026), shared by all of them:
 * - the outfit he brings (opt.kit from bench.kitOf: stronger, more to lose, gifts at the start, a tool with gifts of its own),
 * - the law of the land (opt.law from stages.js),
 * - gifts that melt: two that match open a third, stronger one (BOONS[k].mix = [a, b]),
 * - another draw of gifts for a crystal shard, and forks in the road (s.phase = 'fork', s.ways).
 */
import { int, pick, emit } from './kit.js'

const NONE = { pow: 0, life: 0, first: 0, offer: 0, calm: 0, guard: 0, boons: {}, wpn: null, move: 'slash' }
/** called at the end of every init; gain(s, k) = what a game does when a gift is taken */
export function outfit(s, opt, B, gain) {
  s.kit = { ...NONE, ...(opt.kit || {}) }; s.law = opt.law || {}; s.map = opt.map || null; s.P = 1 + s.kit.pow; s.ways = null; s.rolled = 0
  for (const [k, n] of Object.entries(s.kit.boons || {})) for (let i = 0; i < n && B[k] && (s.boons[k] || 0) < (B[k].max || 99); i++) gain(s, k)
  for (let i = 0; i < s.kit.first; i++) { const l = base(s, B); if (l.length) gain(s, pick(s, l)) }
  return s
}
const base = (s, B, fit) => Object.keys(B).filter((k) => !B[k].mix && !B[k].curse && (s.boons[k] || 0) < (B[k].max || 99) && (!fit || fit(k)))
/** the melted gift he has earned but not taken yet */
export const mixOf = (s, B) => Object.keys(B).filter((k) => B[k].mix && !s.boons[k] && B[k].mix.every((q) => s.boons[q]))
/** which gifts wait for a partner he does not have: shown on the card */
export const partner = (s, B, k) => { const m = Object.keys(B).find((q) => B[q].mix?.includes(k) && !s.boons[q]); if (!m) return null; const o = B[m].mix.find((q) => q !== k); return { mix: m, other: o, ready: !!s.boons[o] } }
export function gifts(s, B, fit) {
  const l = base(s, B, fit), o = [], m = mixOf(s, B), n = 3 + (s.kit?.offer || 0); if (m.length) o.push(pick(s, m))
  const c = Object.keys(B).filter((k) => B[k].curse && !s.boons[k]); if (c.length && !o.length && s.map && int(s, 4) === 0) o.push(pick(s, c))
  while (o.length < n && l.length) o.push(l.splice(int(s, l.length), 1)[0]); return o
}
export function offerNow(s, B, fit) { s.offer = gifts(s, B, fit); s.phase = 'pick'; emit(s, 'pick') }
export function reroll(s, B, fit) { if (s.phase !== 'pick') return false; s.offer = gifts(s, B, fit); s.rolled++; emit(s, 'pick'); return true }
