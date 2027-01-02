import { create } from 'zustand'
import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval'
import { supabase } from './lib/supabase'
import { DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES, DEFAULT_SETTINGS, DEFAULT_PROFILE, DEFAULT_NAME } from './lib/defaults'
import { uid, setPrivacyFlag } from './lib/format'

/**
 * Local-first store. Everything is an "item": { id, kind, data, rev, deleted }.
 * Items live in IndexedDB and sync to Supabase table vault_items (last write wins by rev).
 */
const K_ITEMS = 'vault:items', K_DIRTY = 'vault:dirty', K_CURSOR = 'vault:cursor', K_UI = 'vault:ui'
const K_RESYNC = 'vault:resync-2026-11-23', K_BACKUP = 'vault:rpg-backup', K_BASE = 'vault:rpg-base' // K_BASE: the game copy last agreed with the server (gameMerge.js)
/** what the lessons keep on this device only: an unfinished sitting and exam */
const dropKept = () => { try { localStorage.removeItem('lq-learn-sitting'); localStorage.removeItem('lq-learn-exam') } catch { /* private window */ } }
let epoch = 0 // counts who is signed in: a sync that began for somebody else ends without writing
const K_VREV = 'vault:vocab-rev' // the last copy of the lessons this device and the server agreed on

/** how "played" a game document is: a built town outweighs everything else */
const played = (d = {}) => (d.town?.plots?.some(Boolean) || d.town?.hall ? 1e6 : 0) + (d.econLog?.length || 0) * 10 + Object.keys(d.owned || {}).length * 50 + Object.keys(d.noSpend || {}).length * 20 + Object.keys(d).length
/**
 * Merge the game document: the more-played copy wins as a whole (a fresh install can never erase a town),
 * keys only the other copy has are kept, and chest progress takes the furthest of the two.
 * Ties fall back to last-write-wins by rev.
 */
import { firstWalkBooks, mergeGame3, withWalkBooks } from './lib/gameMerge'
import { behind, mergeVocab } from './lib/learn/merge'
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
export function mergeGame(local, remote) {
  const pl = played(local.data), pr = played(remote.data)
  const localWins = pl > pr + 100 || (Math.abs(pl - pr) <= 100 && local.rev > remote.rev)
  const [base, other] = localWins ? [local.data, remote.data] : [remote.data, local.data]
  const data = firstWalkBooks({ ...other, ...base }, other)
  const cc = Math.max(local.data.chestCount || 0, remote.data.chestCount || 0)
  if (cc) data.chestCount = cc
  const cl = [local.data.chestLast, remote.data.chestLast].filter(Boolean).sort().pop()
  if (cl) data.chestLast = cl
  const same = JSON.stringify(data) === JSON.stringify(remote.data)
  return {
    item: { id: 'rpg', kind: 'rpg', data, rev: same ? remote.rev : Math.max(local.rev, remote.rev) + 1, deleted: false },
    push: !same, backup: !localWins && pl > 1e5,
  }
}

const now = () => Date.now()
let saveTimer = null, syncTimer = null
let toastTimer = null; const toastLine = [] // notices that wait their turn

export const useStore = create((set, get) => ({
  ready: false,
  items: {},
  dirty: {},
  cursor: null,
  pulled: false,
  session: null,
  sync: { state: 'idle', at: null, error: null }, // idle | syncing | ok | error | offline
  ui: { privacy: false, offlineMode: false },
  toast: null,

  // ---------- boot ----------
  async init() {
    if (get().__inited) return
    set({ __inited: true })
    const [items, dirty, cursor, ui] = await Promise.all([idbGet(K_ITEMS), idbGet(K_DIRTY), idbGet(K_CURSOR), idbGet(K_UI)])
    set({ items: items || {}, dirty: dirty || {}, cursor: cursor || null, ui: { ...get().ui, ...(ui || {}) } })
    setPrivacyFlag(get().ui.privacy)
    get().seedDefaults()
    const { data } = await supabase.auth.getSession()
    set({ session: data.session, ready: true })
    supabase.auth.onAuthStateChange((_e, session) => {
      const had = get().session?.user?.id
      if (session?.user?.id !== had) { epoch++; set({ sync: { ...get().sync, state: 'idle' } }) }
      set({ session })
      if (session && session.user.id !== had) get().syncNow()
    })
    if (data.session) get().syncNow()
    window.addEventListener('online', () => get().syncNow())
    window.addEventListener('pagehide', get().flushPending)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') get().flushPending()
      if (document.visibilityState === 'visible') get().syncNow()
    })
    setInterval(() => get().syncNow(), 60_000)
  },

  seedDefaults() {
    const items = get().items
    const alive = Object.values(items).filter((i) => !i.deleted)
    const has = (id) => items[id] && !items[id].deleted
    const put = []
    if (!alive.some((i) => i.kind === 'account')) DEFAULT_ACCOUNTS.forEach((a) => put.push(['account', a]))
    if (!alive.some((i) => i.kind === 'category')) DEFAULT_CATEGORIES.forEach((c) => put.push(['category', c]))
    if (alive.some((i) => i.kind === 'category') && !has('cat-uncat')) put.push(['category', DEFAULT_CATEGORIES.find((c) => c.id === 'cat-uncat')])
    if (!has('settings')) put.push(['settings', DEFAULT_SETTINGS])
    if (!has('profile')) put.push(['profile', DEFAULT_PROFILE])
    // fresh seeds get rev 1 so any real edit from another device always wins;
    // re-seeding over a deleted item needs a newer rev than the tombstone.
    if (put.length) {
      const next = { ...items }, dirty = { ...get().dirty }
      put.forEach(([kind, data]) => {
        const old = next[data.id]
        next[data.id] = { id: data.id, kind, data, rev: old ? old.rev + 1 : 1, deleted: false }; dirty[data.id] = true
      })
      set({ items: next, dirty })
      get().persist()
    }
  },

  persist() {
    clearTimeout(saveTimer)
    saveTimer = setTimeout(get().flushPending, 150)
  },

  // A phone can freeze the page before the debounce timer runs.
  flushPending() {
    if (saveTimer == null) return
    clearTimeout(saveTimer)
    saveTimer = null
    const { items, dirty, cursor } = get()
    idbSet(K_ITEMS, items); idbSet(K_DIRTY, dirty); idbSet(K_CURSOR, cursor)
  },

  setUi(patch) {
    const ui = { ...get().ui, ...patch }
    setPrivacyFlag(ui.privacy)
    set({ ui }); idbSet(K_UI, ui)
  },

  // ---------- CRUD ----------
  put(kind, data) {
    const id = data.id || uid(kind.slice(0, 3) + '-')
    const prev = get().items[id]
    const item = { id, kind, data: { ...data, id }, rev: Math.max(now(), (prev?.rev || 0) + 1), deleted: false }
    set({ items: { ...get().items, [id]: item }, dirty: { ...get().dirty, [id]: true } })
    get().persist(); get().scheduleSync()
    return id
  },
  remove(id, { undo = true, label = 'ลบรายการแล้ว' } = {}) {
    const prev = get().items[id]
    if (!prev) return
    const item = { ...prev, deleted: true, rev: Math.max(now(), prev.rev + 1) }
    set({ items: { ...get().items, [id]: item }, dirty: { ...get().dirty, [id]: true } })
    get().persist(); get().scheduleSync()
    if (undo) get().showToast(label, () => get().put(prev.kind, prev.data))
  },
  restoreMany(list) {
    const items = { ...get().items }, dirty = { ...get().dirty }
    for (const it of list) { items[it.id] = { ...it, rev: Math.max(now(), (items[it.id]?.rev || 0) + 1) }; dirty[it.id] = true }
    set({ items, dirty }); get().persist(); get().scheduleSync()
  },

  /** auto = the app says it by itself (a due bill, a price reached): no sound */
  showToast(text, onUndo, auto = false) {
    // two notices at the same moment: the second waits until the first could be read
    const last = get().toast, wait = last && last.text !== text ? 1300 - (Date.now() - last.at) : 0
    if (wait > 0) { if (toastLine.length < 4) toastLine.push([text, onUndo, auto]); clearTimeout(toastTimer); toastTimer = setTimeout(() => { const q = toastLine.shift(); if (q) get().showToast(...q) }, wait); return }
    const id = now()
    set({ toast: { id, text, onUndo, auto, at: Date.now() } })
    if (toastLine.length) { clearTimeout(toastTimer); toastTimer = setTimeout(() => { const q = toastLine.shift(); if (q) get().showToast(...q) }, 1300) }
    setTimeout(() => { if (get().toast?.id === id) set({ toast: null }) }, 5000)
  },
  hideToast() { set({ toast: null }); if (toastLine.length) { clearTimeout(toastTimer); get().showToast(...toastLine.shift()) } },

  // ---------- sync ----------
  scheduleSync() { clearTimeout(syncTimer); syncTimer = setTimeout(() => get().syncNow(), 1200) },

  async syncNow(round = 0) {
    const { session, sync } = get(), me = epoch // somebody signed out or in meanwhile: what is under way is dropped, nothing of it is written
    if (!session || sync.state === 'syncing') return
    if (!navigator.onLine) { set({ sync: { ...sync, state: 'offline' } }); return }
    set({ sync: { ...sync, state: 'syncing' } })
    try {
      const userId = session.user.id
      // 1) pull
      // one full re-read after this update, so a device still holding an older, richer game can hand it back
      const full = !(await idbGet(K_RESYNC))
      let q = supabase.from('vault_items').select('id,kind,data,rev,deleted,server_ts').order('server_ts', { ascending: true }).limit(5000)
      if (get().cursor && !full) q = q.gt('server_ts', get().cursor)
      const { data: rows, error } = await q
      if (error) throw error
      if (me !== epoch) return
      // the words this device has not yet agreed on with the server (the first time after that update): its copy is read, whatever the cursor says
      if (!(await idbGet(K_VREV)) && !rows.some((r) => r.id === 'vocab')) { const { data: w, error: e0 } = await supabase.from('vault_items').select('id,kind,data,rev,deleted,server_ts').eq('id', 'vocab'); if (e0) throw e0; rows.push(...w) }
      let vrev = (await idbGet(K_VREV)) || 0, rpgBase = (await idbGet(K_BASE)) || null // { rev, data } of the last game copy seen on the server
      if (me !== epoch) return
      const items = { ...get().items }, dirty = { ...get().dirty }; let cursor = get().cursor // taken after the last wait: an answer given meanwhile is in it
      for (const r of rows) {
        const local = items[r.id]
        if (r.id === 'rpg' && local && !local.deleted && !r.deleted && dirty.rpg && rpgBase) {
          // both devices changed the game since they last agreed: merge field by field against that shared copy (gameMerge.js)
          if (!same(local.data, r.data)) idbSet(K_BACKUP, { at: now(), item: local })
          const m = mergeGame3(rpgBase.data, local, { ...r, rev: Number(r.rev) })
          items.rpg = { id: 'rpg', kind: 'rpg', data: m.data, rev: m.push ? Math.max(local.rev, Number(r.rev)) + 1 : Number(r.rev), deleted: false }
          if (m.push) dirty.rpg = true; else delete dirty.rpg
          rpgBase = { rev: Number(r.rev), data: r.data } // this copy now holds the server's changes too
        } else if (r.id === 'rpg' && local && !local.deleted && !r.deleted && !dirty.rpg && rpgBase) {
          // Keep the server's play, repairing only permanent pages omitted by an older client.
          const data = withWalkBooks(r.data, local.data, rpgBase.data), repair = data !== r.data
          items.rpg = { id: 'rpg', kind: 'rpg', data, rev: repair ? Math.max(local.rev, Number(r.rev)) + 1 : Number(r.rev), deleted: false }
          if (repair) dirty.rpg = true
          rpgBase = { rev: Number(r.rev), data: r.data }
        } else if (r.id === 'rpg' && local && !local.deleted && !r.deleted) {
          // no shared copy yet (first sync after this update): the old rule — never let an empty/fresh copy replace a played one
          const m = mergeGame(local, { ...r, rev: Number(r.rev) })
          if (m.backup) idbSet(K_BACKUP, { at: now(), item: local })
          items.rpg = m.item
          if (m.push) dirty.rpg = true; else delete dirty.rpg
          rpgBase = { rev: Number(r.rev), data: r.data }
        } else if (r.id === 'rpg' && !r.deleted) {
          if (!local || Number(r.rev) >= local.rev) { items.rpg = { id: 'rpg', kind: 'rpg', data: r.data, rev: Number(r.rev), deleted: false }; delete dirty.rpg }
          else dirty.rpg = true
          rpgBase = { rev: Number(r.rev), data: r.data }
        } else if (r.id === 'vocab' && local && !local.deleted && !r.deleted && Number(r.rev) !== vrev && !same(local.data, r.data) && (dirty.vocab || Number(r.rev) < local.rev || behind(local.data, r.data))) {
          // both devices learned something: nothing learned is lost (learn/merge.js)
          const m = mergeVocab(local, { ...r, rev: Number(r.rev) })
          items.vocab = { id: 'vocab', kind: 'vocab', data: m.data, rev: m.push ? Math.max(local.rev, Number(r.rev)) + 1 : Number(r.rev), deleted: false }
          if (m.push) dirty.vocab = true; else delete dirty.vocab
          vrev = Number(r.rev)
        } else if (r.id === 'vocab' && local && !local.deleted && !r.deleted && dirty.vocab && Number(r.rev) === vrev) {
          if (local.rev <= vrev) items.vocab = { ...local, rev: vrev + 1 } // our own copy comes back while something newer waits here (a clock that runs behind): keep what is newer
        } else if (!local || r.rev >= local.rev) {
          items[r.id] = { id: r.id, kind: r.kind, data: r.data, rev: Number(r.rev), deleted: r.deleted }
          if (local && Number(r.rev) >= local.rev) delete dirty[r.id]
          if (r.id === 'vocab') vrev = Number(r.rev)
        } else if (Number(r.rev) < local.rev) { dirty[r.id] = true; if (r.id === 'vocab') vrev = Number(r.rev) } // this device has the newer copy: send it
        if (!cursor || r.server_ts > cursor) cursor = r.server_ts
      }
      set({ items, dirty, cursor, pulled: true })
      if (rpgBase) idbSet(K_BASE, rpgBase)
      if (vrev) idbSet(K_VREV, vrev)
      if (full) idbSet(K_RESYNC, now())
      // 2) push — the game goes first, only over the exact server copy it was merged with
      let conflict = false
      if (dirty.rpg && items.rpg && rpgBase) {
        const it = items.rpg
        const { data: done, error: e1 } = await supabase.from('vault_items').update({ data: it.data, rev: it.rev, deleted: it.deleted }).eq('user_id', userId).eq('id', 'rpg').eq('rev', rpgBase.rev).select('rev')
        if (e1) throw e1
        if (me !== epoch) return
        if (done?.length) {
          idbSet(K_BASE, { rev: Number(done[0].rev), data: it.data })
          const d = { ...get().dirty }; if (get().items.rpg?.rev === it.rev) delete d.rpg; set({ dirty: d })
        } else conflict = true // the other device saved in between: pull its copy and merge again
      }
      // the words the same way: only over the copy they were merged with, and the first save of all only where nothing stands yet
      if (dirty.vocab && items.vocab) {
        const it = items.vocab, T = supabase.from('vault_items'), { data: done, error: e1 } = await (vrev ? T.update({ data: it.data, rev: it.rev, deleted: it.deleted }).eq('user_id', userId).eq('id', 'vocab').eq('rev', vrev) : T.upsert([{ user_id: userId, id: 'vocab', kind: 'vocab', data: it.data, rev: it.rev, deleted: it.deleted }], { onConflict: 'user_id,id', ignoreDuplicates: true })).select('rev')
        if (e1) throw e1
        if (me !== epoch) return
        if (done?.length) { idbSet(K_VREV, Number(done[0].rev)); const d = { ...get().dirty }; if (get().items.vocab?.rev === it.rev) delete d.vocab; set({ dirty: d }) } else { conflict = true; await idbSet(K_VREV, 0) } // saved in between: read that copy and merge again
      }
      const ids = Object.keys(dirty).filter((id) => !(id === 'rpg' && rpgBase) && id !== 'vocab') // these two were handled above
      for (let i = 0; i < ids.length; i += 200) {
        const chunk = ids.slice(i, i + 200).map((id) => items[id]).filter(Boolean)
        const payload = chunk.map((it) => ({ user_id: userId, id: it.id, kind: it.kind, data: it.data, rev: it.rev, deleted: it.deleted }))
        const { error: e2 } = await supabase.from('vault_items').upsert(payload, { onConflict: 'user_id,id' })
        if (e2) throw e2
        if (me !== epoch) return
        const d = { ...get().dirty }
        chunk.forEach((it) => { if (get().items[it.id]?.rev === it.rev) delete d[it.id] })
        const g = chunk.find((it) => it.id === 'rpg' && !it.deleted)
        if (g) idbSet(K_BASE, { rev: g.rev, data: g.data }) // first game save from this device: the shared copy for the next merge
        set({ dirty: d })
      }
      set({ sync: { state: 'ok', at: now(), error: null } })
      get().persist()
      if (conflict && round < 3) return get().syncNow(round + 1)
    } catch (e) {
      if (me !== epoch) return
      console.error(e)
      set({ sync: { state: 'error', at: get().sync.at, error: e.message || String(e) } })
    }
  },

  async signOut() {
    epoch++; await supabase.auth.signOut(); epoch++; dropKept()
    await Promise.all([idbDel(K_ITEMS), idbDel(K_DIRTY), idbDel(K_CURSOR), idbDel(K_BASE), idbDel(K_VREV)])
    set({ items: {}, dirty: {}, cursor: null, session: null, pulled: false, sync: { state: 'idle', at: null, error: null } })
    get().seedDefaults()
  },

  async resetAll() {
    dropKept()
    const all = Object.values(get().items).filter((i) => !i.deleted)
    const items = { ...get().items }, dirty = { ...get().dirty }
    all.forEach((i) => { items[i.id] = { ...i, deleted: true, rev: Math.max(now(), i.rev + 1) }; dirty[i.id] = true })
    set({ items, dirty })
    get().seedDefaults()
    get().persist(); get().scheduleSync()
  },
}))

// ---------- selectors ----------
/** whose lessons these are, and since which reset: a sitting or an exam kept on the device belongs to nobody else */
export const ownerOf = () => { const s = useStore.getState(); return `${s.session?.user?.id || 'here'}:${liveVocab().born || 0}` }
/** the lessons and words as they stand (nothing after a reset) */
export const liveVocab = () => { const i = useStore.getState().items.vocab; return i && !i.deleted ? i.data || {} : {} }
const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0)
export function selectList(items, kind) {
  return Object.values(items).filter((i) => i.kind === kind && !i.deleted).map((i) => i.data)
}
export const useAccounts = () => {
  const items = useStore((s) => s.items)
  return selectList(items, 'account').sort(byOrder)
}
export const useCategories = () => selectList(useStore((s) => s.items), 'category').sort(byOrder)
export const useTxns = () => selectList(useStore((s) => s.items), 'txn').sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')))
export const useSettings = () => {
  const it = useStore((s) => s.items.settings)
  const d = it && !it.deleted ? it.data : DEFAULT_SETTINGS
  return { ...DEFAULT_SETTINGS, ...d, allocation: { ...DEFAULT_SETTINGS.allocation, ...(d.allocation || {}) } }
}
export const useProfile = () => {
  const it = useStore((s) => s.items.profile)
  const p = { ...DEFAULT_PROFILE, ...(it && !it.deleted ? it.data : {}) }
  return { ...p, name: (p.name || '').trim() || DEFAULT_NAME }
}
