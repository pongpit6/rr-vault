/**
 * Digital Gate loader: private packs and images from Supabase (owner-only dg_* functions), cached on this
 * device by sha256 so they download once. The save lives in dg_game.saves (revisioned, cross-device).
 */
import { createStore, get as idbGet, set as idbSet, getMany, setMany, update as idbUpdate } from 'idb-keyval'
import { supabase } from '../supabase'

const files = createStore('dg-cache', 'files')
const b64bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
async function gunzip(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new TextDecoder().decode(await new Response(s).arrayBuffer())
}
async function rpc(fn, args) {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw Object.assign(new Error(error.message), { code: error.code })
  return data
}

/** every row of a list that can be long: the server answers at most 1,000 rows a call, so ask again from where it stopped */
export async function allRows(page) {
  const out = []
  for (let i = 0; i < 100; i++) { const rows = await page(out.length, out.length + 999); if (!rows?.length) break; out.push(...rows) }
  return out
}
const rpcAll = (fn) => allRows(async (a, b) => { const { data, error } = await supabase.rpc(fn).range(a, b); if (error) throw Object.assign(new Error(error.message), { code: error.code }); return data })

/** true only for the owner's signed-in account (false when signed out, offline or anyone else) */
export async function isOwner() {
  try { const { data } = await supabase.auth.getSession(); if (!data?.session) return false; return !!(await rpc('dg_is_owner')) } catch { return false }
}

/** every pack the page needs, as text; onStep(done, total, label) for the progress bar */
export async function loadPacks(onStep = () => {}, names) {
  const list = await rpc('dg_pack_list'), by = Object.fromEntries(list.map((p) => [p.name, p]))
  const missing = names.filter((n) => !by[n]); if (missing.length) throw new Error('dg: missing packs ' + missing.join(', '))
  const out = {}, keys = names.map((n) => `pack:${by[n].sha256}`), cached = await getMany(keys, files)
  let done = 0
  for (const [i, n] of names.entries()) {
    let t = cached[i]
    if (typeof t !== 'string') { t = await gunzip(b64bytes(await rpc('dg_pack', { p_name: n }))); await idbSet(keys[i], t, files) }
    out[n] = t; onStep(++done, names.length, 'ข้อมูล')
  }
  return out
}

/** { sha256: base64 GIF } for every image in the register; only missing ones are downloaded */
export async function loadImages(onStep = () => {}) {
  const index = await rpcAll('dg_sprite_index'), shas = [...new Set(index.map((x) => x.sha256))]
  const keys = shas.map((s) => `img:${s}`), cached = await getMany(keys, files), out = {}, need = []
  shas.forEach((s, i) => { if (typeof cached[i] === 'string') out[s] = cached[i]; else need.push(s) })
  onStep(shas.length - need.length, shas.length, 'ภาพ')
  for (let i = 0; i < need.length; i += 300) {
    const rows = await rpc('dg_sprites', { p_sha: need.slice(i, i + 300) })
    await setMany(rows.map((r) => [`img:${r.sha256}`, r.b64]), files)
    for (const r of rows) out[r.sha256] = r.b64
    onStep(shas.length - need.length + Math.min(need.length, i + 300), shas.length, 'ภาพ')
  }
  return out
}

/* ---------- game save (dg_game.saves.data.game), revisioned and cross-device ---------- */
const pendingKey = 'pending-game'
export async function getSave() {
  const rows = await rpc('dg_save_get'), r = rows?.[0]
  return r ? { data: r.data || {}, rev: Number(r.rev) } : { data: {}, rev: 0 }
}
/**
 * Write the game over the revision we last saw. When another device saved first, its game is merged with ours
 * (merge(theirs, mine): progress never goes back) and written again. Offline: the caller keeps it, sent next time.
 * `data` keeps whatever else is in the row (the old V42 slot is never deleted).
 */
const box = (o) => (o?.box ? o : { box: o ? { $: { id: '$', game: o } } : {} }) // before 29 Dec one save without a name
/** what is not on the server yet, one place for each open page. Returns the mark of this copy */
export async function keepGame(me, game) { const id = uuid(); await idbUpdate(pendingKey, (o) => ({ box: { ...box(o).box, [me]: { id, game } } }), files); return id }
/** the server has these copies now: { page: mark }. A newer copy, or another page's, stays */
export const sentGame = (had) => idbUpdate(pendingKey, (o) => ({ box: Object.fromEntries(Object.entries(box(o).box).filter(([k, v]) => had[k] !== v.id)) }), files)
export async function putGame(game, base, merge) {
  let cur = base
  try {
    for (let i = 0; i < 3; i++) {
      const data = { ...cur.data, game, v: 42, at: new Date().toISOString() }
      const r = await rpc('dg_save_put', { p_data: data, p_rev: cur.rev })
      if (r != null) return { ok: true, base: { data, rev: Number(r) }, game }
      const theirs = await getSave(); game = merge(theirs.data.game, game); cur = theirs // their number is ours only once their game is in ours
    }
  } catch (e) { if (e.code === '42501' || e.newer) throw e }
  return { offline: true, base: cur, game }
}
export const pendingGames = async () => box(await idbGet(pendingKey, files)).box

/* ---------- collection (dg_game.devices / lives / life_events), owner-only functions ---------- */
export const uuid = () => crypto.randomUUID()
export const models = () => rpc('dg_models')
export const devices = () => rpc('dg_devices')
export const saveDevice = (d) => rpc('dg_device_save', { p_id: d.id || null, p_model: d.model, p_version: d.version || null, p_nickname: d.nickname || null, p_color: d.color || null, p_note: d.note || null, p_archived: d.archived ?? null })
export const lives = () => rpc('dg_lives')
export const lifeBegin = (device, entry, at, note) => rpc('dg_life_begin', { p_request: uuid(), p_device: device, p_entry: entry, p_at: at || null, p_note: note || null })
export const lifeAdd = (life, entry, at, note, kind = 'form') => rpc('dg_life_add', { p_request: uuid(), p_life: life, p_kind: kind, p_entry: entry || null, p_at: at || null, p_note: note || null })
export const lifeEnd = (life, kind, at) => rpc('dg_life_end', { p_life: life, p_kind: kind, p_at: at || null })
export const eventRemove = (id) => rpc('dg_event_remove', { p_event: id })
