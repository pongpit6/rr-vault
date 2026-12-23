/**
 * งานตีของ: the three hammer blows before any try at the anvil (upgrade, Immortal rite, enhancing). A blow is judged by where the
 * marker is when the hammer falls; good hands add up to 6 points of chance. Skipping the blows is always allowed and costs nothing.
 */
export const BLOWS = 3
export const ZONES = [{ q: 'perfect', w: 0.05, add: 2, th: 'เป๊ะ!' }, { q: 'good', w: 0.14, add: 1, th: 'ดี' }]
/** marker position 0..1 at t seconds of blow i: a swing that gets faster with each blow */
export const markerAt = (t, i) => { const p = (t * (0.75 + i * 0.22)) % 2; return p < 1 ? p : 2 - p }
export const judge = (x) => ZONES.find((z) => Math.abs(x - 0.5) <= z.w) || { q: 'miss', add: 0, th: 'พลาดจังหวะ' }
/** chance (0..1) added by the points of the three blows, never more than all three perfect */
export const focusPp = (pts = 0) => Math.max(0, Math.min(BLOWS * 2, Math.floor(Number(pts) || 0))) / 100
