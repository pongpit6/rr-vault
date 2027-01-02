/**
 * A place in small, painted from what really stands there: its own ground, trees, houses, the buildings of the day, his beds (owner, 31 Dec 2026:
 * the maps looked "แบบภาพวาดง่อย ๆ"). One painter for the round map, the large map, the stones and the choice at the hall. Pictures only, no rules.
 */
import { groundOf } from './ground'
import { PROP, LIT } from '../../lib/walk/lands'
import { tile } from '../../lib/walk/grid'
const { Image, document } = globalThis
const imgs = {}, img = (n) => (imgs[n] ??= new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `./sprites/${n}.png` }))
/** what else than the map itself stands there: a short text that changes when it changes */
export const sigOf = (s) => [...(s.extra || []), ...(s.ents || []).filter((e) => e.prop)].map((o) => `${o.k || o.prop}${o.img || ''}${Math.round(o.x)},${Math.round(o.y)}`).join('|') + (s.beds?.length || s.flat?.length ? `b${s.beds.map((b) => `${b.x},${b.y}${b.v.crop ? 1 : 0}`).join('')}f${s.flat.map((b) => `${b.x},${b.y}`).join('')}` : '')
/** z = pixels of a cell. things = more things in px of the map [{ k, img, x, y }] */
export async function paintMap(m, z, { things = [], beds = [], flat = [] } = {}) {
  const G = groundOf(m), q = z / 32, c = Object.assign(document.createElement('canvas'), { width: m.w * z, height: m.h * z }), g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
  const all = [...m.things, ...things].filter((o) => o.k === 'decor' || (PROP[o.k]?.img && (PROP[o.k].w > 40 || PROP[o.k].h > 90 || things.includes(o)))), names = [...new Set(all.map((o) => (o.k === 'decor' ? o.img : PROP[o.k].img)))]
  const [base, water, stone, mud, bridge, soil, path, ...pics] = await Promise.all([img(G.tile), img(G.liquid), img('dw_t_plaza'), m.bog ? img('dw_t_mud') : null, m.bridge?.length ? img(m.bridgePic || 'wk_bridge') : null, beds.length ? img('land_soil') : null, flat.length ? img('ld_path') : null, ...names.map(img)]), P = Object.fromEntries(names.map((n, i) => [n, pics[i]])); if (!base) return c
  const put = (t, i, x, y) => g.drawImage(t, (i % 4) * 32 + 0.5, (i >> 2) * 32 + 0.5, 31, 31, x * z, y * z, z + 0.4, z + 0.4)
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { put(base, tile(m.low, x, y), x, y); const a = tile(m.stone, x, y), w = tile(m.wet, x, y); if (a < 15 && stone) { put(stone, a, x, y); if (a === 0) { g.fillStyle = m.tint ? 'rgba(222,232,255,.5)' : 'rgba(214,208,226,.2)'; g.fillRect(x * z, y * z, z + 0.4, z + 0.4) } } if (mud && w === 15) { const b = tile(m.bog, x, y); if (b < 15) put(mud, b, x, y) } if (w < 15 && water) put(water, w, x, y) }
  if (bridge) for (const [x, y, a, b] of m.bridge) { g.save(); g.translate((x + a / 2) * z, (y + b / 2) * z); if (a > b) { g.rotate(Math.PI / 2); g.drawImage(bridge, (-(b * 32 + 8) / 2) * q, -a * 16 * q, (b * 32 + 8) * q, a * 32 * q) } else g.drawImage(bridge, (-bridge.width / 2) * q, (-bridge.height / 2) * q, bridge.width * q, bridge.height * q); g.restore() }
  if (m.deck) { g.fillStyle = '#8a5a34'; for (const [x, y, a] of m.deck) g.fillRect(x * z, y * z, a * z, z) }
  if (path) for (const b of flat) g.drawImage(path, b.x * z, b.y * z, z, z)
  if (soil) for (const b of beds) { g.drawImage(soil, 0, 0, 32, 32, b.x * z, b.y * z, z, z); if (b.v.crop) { g.fillStyle = b.v.ripe ? '#fde047' : '#4ade80'; g.fillRect((b.x + 0.25) * z, (b.y + 0.2) * z, z * 0.5, z * 0.5) } }
  // the edge of a wood is what one sees from above: crowns first, houses over them, both a touch larger than life so that they read
  for (const o of all.sort((a, b) => a.y - b.y)) { const p = o.k === 'decor' ? null : PROP[o.k], im = P[p ? p.img : o.img]; if (!im) continue; const w = (p ? p.w : 44) * q * 1.08, h = (im.height / im.width) * w; if (p?.a > 12) { g.fillStyle = 'rgba(10,6,30,.28)'; g.beginPath(); g.ellipse(o.x * q, (o.y - 2) * q, p.a * q * 1.2, Math.max(1.5, p.a * q * 0.45), 0, 0, 7); g.fill() } g.drawImage(im, o.x * q - w / 2, o.y * q - h + 2 * q, w, h) }
  return c
}
const kept = new Map()
/** the picture when it is ready, else null and it is on its way; the newest dozen are kept */
export function picNow(m, z, o, sig = '') {
  const key = `${m.key}:${z}:${sig}`, k = kept.get(key); if (k) return k.c || null
  const e = { c: null }; kept.set(key, e); e.p = paintMap(m, z, o).then((c) => (e.c = c)); while (kept.size > 14) kept.delete(kept.keys().next().value)
  return null
}
export const picOf = async (m, z, o, sig = '') => { const c = picNow(m, z, o, sig); return c || kept.get(`${m.key}:${z}:${sig}`)?.p }
/** things with light in them, for the map at night */
export const lights = (m, things = []) => (m.lit ??= m.things.filter((o) => LIT[o.k])).concat(things.filter((o) => LIT[o.k]))
/** pins: number in map_pins.png (6 × 4, 28 px) */
export const PIN = { npc_smith: 0, npc_alchemist: 1, npc_teacher: 2, npc_guild: 3, npc_shopgirl: 4, npc_baker: 5, npc_farmer: 6, npc_merchant: 7, fish: 8, chest: 9, warp: 10, camp: 11, ask: 12, done: 13, boss: 14, elite: 15, pack: 16, cards: 17, arena: 18, tower: 19, dungeon: 20, oldgate: 20, garage: 21, balloon: 22, tent: 23, jetty: 8, ticket: 7, bench: 0, hall: 2 }
/** what a map shows as pins: { key, i, x, y, th, e } in px of the map. s = the stage, or the same lists */
export function pinsOf(s) {
  const out = [], add = (key, i, x, y, th, o) => out.push({ key, i, x, y, th, ...o })
  for (const e of s.ents || []) { if (e.warp) add(e.key, PIN.warp, e.x, e.y, 'แท่นวาร์ป', { warp: 1 }); else if (e.camp) add(e.key, PIN.camp, e.x, e.y, e.th); else if (e.chest) { if (e.act) add(e.key, PIN.chest, e.x, e.y, 'หีบ', { found: 1 }) } else if (e.water) add(e.key, PIN.fish, e.x, e.y, 'จุดตกปลา'); else if (e.board) add(e.key, e.mark ? PIN.done : PIN.ask, e.x, e.y, 'กระดานเควสต์'); else if (e.hall) add(e.key, PIN.hall, e.x, e.y, 'ศาลากลาง', { hot: e.mark }); else if (e.place) add(e.key, PIN[e.place] ?? 12, e.x, e.y, e.th, { hot: e.mark }) }
  for (const f of s.folk || []) { const k = f.place || f.npc, i = PIN[k]; if (i != null) add(f.key, f.mark === '✓' ? PIN.done : f.mark === '!' ? PIN.ask : i, f.x, f.y, f.th, { hot: f.mark }) }
  for (const p of s.packs || []) if (p.kind === 'boss' || p.kind === 'elite') add(p.id, PIN[p.kind], p.px, p.py, p.name || (p.kind === 'boss' ? 'บอส' : 'หัวหน้า'), { foe: 1 })
  return out
}
