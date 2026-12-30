/**
 * The sounds of the life around the game (owner 30 Dec 2026: "ทำ Sound ขึ้นมาใช้ในหลาย ๆ Action ของแอป").
 * One place listens, no screen has to know: what he records, ticks, pays, trades, saves or removes has a small sound of
 * its own. Three rules keep it calm: only right after his own touch or key (a sync, an automatic record or a timer stays
 * silent), one sound for one act (the weightiest wins), and nothing here plays while a game has the ear. The 🔊 switch
 * in Settings turns everything off. Reads only: it never changes a record.
 */
import { useStore } from '../store'
import { inGame } from './music'
import { sfx } from './sfx'

export const RANK = ['a_note', 'a_save', 'a_uncheck', 'a_check', 'a_move', 'a_out', 'a_in', 'a_trade', 'a_paid', 'a_drop', 'a_sleep', 'a_wake', 'a_goal', 'a_undo', 'a_deny']
const TXN = { income: 'a_in', expense: 'a_out', transfer: 'a_move', payment: 'a_paid', trade: 'a_trade', repay: 'a_in', lend: 'a_out', dividend: 'a_in' }

/** how much of a day is done: more = a tick, less = a tick taken back */
const weight = (d) => { let n = 0; const go = (v) => { if (v === true) n += 1; else if (typeof v === 'number') n += v; else if (Array.isArray(v)) n += v.length; else if (v && typeof v === 'object') Object.values(v).forEach(go) }; for (const [k, v] of Object.entries(d || {})) if (!['id', 'date', 'meals'].includes(k)) go(v); return n + (d?.meals?.length || 0) }

/** which sound belongs to one changed record (null = none) */
export function soundOf(prev, next) {
  if (!next) return null; const a = prev?.data, b = next.data || {}, gone = !!next.deleted, was = !!prev && !prev.deleted
  if (gone) return was ? 'a_drop' : null
  if (prev?.deleted) return 'a_undo' // taken back from the bin
  if (next.kind === 'rpg') return null // the game speaks for itself
  if (next.kind === 'txn') return was ? 'a_save' : TXN[b.kind] || 'a_save'
  if (next.kind === 'habitday') { if (b.sleep?.wake && b.sleep.wake !== a?.sleep?.wake) return 'a_wake'; const d = weight(b) - weight(a); return d > 0 ? 'a_check' : d < 0 ? 'a_uncheck' : null }
  if (next.kind === 'habit-state') return b.sleeping && !a?.sleeping ? 'a_sleep' : b.eating && !a?.eating ? 'a_check' : null
  if (next.kind === 'goal') return b.done && !a?.done ? 'a_goal' : 'a_save'
  if (next.kind === 'book' || next.kind === 'vocab') return was ? 'a_check' : 'a_save'
  return 'a_save'
}
/** the one sound of a whole change; many records at once (an import, a pull) count as one saving */
export function soundOfChange(old, now, dirty = {}) {
  if (old === now) return null; const hit = []
  for (const id in now) if (now[id] !== old[id] && dirty[id]) { const s = soundOf(old[id], now[id]); if (s) hit.push(s); if (hit.length > 12) return 'a_save' }
  return hit.length ? hit.sort((x, y) => RANK.indexOf(y) - RANK.indexOf(x))[0] : null
}
export const DENY = /ไม่สำเร็จ|ไม่ได้|ผิดพลาด|ไม่พอ|ไม่ถูกต้อง|ไม่ตรง|เต็มแล้ว|(ใส่|เลือก|กรอก).*ก่อน/

let on = false, touched = -1e9, last = -1e9, queued = null, timer = 0, light = null, muted = false
/** what the app writes down by itself (the day's snapshot, a due bill, a price reached) has no sound, whatever he touched just before */
export const quietly = (fn) => { muted = true; try { return fn() } finally { muted = false } }
const mine = () => performance.now() - touched < 1600
/** acts are gathered for a breath, so saving a bill with its notice is one sound */
function say(name) {
  if (!name || inGame()) return; if (!queued || RANK.indexOf(name) > RANK.indexOf(queued)) queued = name
  if (!timer) timer = setTimeout(() => { const s = queued; queued = null; timer = 0; if (inGame()) return; last = performance.now(); sfx(s) }, 40)
}
/** the light touches: a page, a sheet, a switch. They wait a moment and stay out of the way of a real sound */
const LIGHT = ['a_key', 'a_switch', 'a_nav', 'a_sheet'] // a button that opens a sheet is one touch: the later one says more
function touch(name) {
  if (light) { if (LIGHT.indexOf(name) > LIGHT.indexOf(light.name)) light.name = name; return }
  light = { name, at: performance.now() }; setTimeout(() => { const l = light; light = null; if (inGame() || queued || last > l.at - 60) return; last = performance.now(); sfx(l.name) }, 70)
}

/** a sheet that slides up (components/ui.jsx) */
export const sheetSound = () => { if (on && mine()) touch('a_sheet') }

export function startAppSounds() {
  if (on || typeof document === 'undefined') return; on = true
  document.addEventListener('pointerdown', () => { touched = performance.now() }, { capture: true, passive: true })
  document.addEventListener('keydown', () => { touched = performance.now() }, { capture: true, passive: true })
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('button,[role=button],[role=tab],[role=switch],summary,a[href],input[type=checkbox],input[type=radio]'); if (!b || b.disabled || inGame() || b.closest('[data-quiet]')) return
    if (b.dataset.nav || b.closest('.ui-nav')) touch('a_nav')
    else if (b.matches('[role=switch],[aria-pressed],[role=tab],input[type=checkbox],input[type=radio]') || b.closest('.ui-seg,[role=tablist]')) touch('a_switch')
    else touch('a_key')
  }, { passive: true })
  useStore.subscribe((s, p) => {
    if (s.items !== p.items && p.ready && !muted && mine()) say(soundOfChange(p.items, s.items, s.dirty))
    if (s.toast && s.toast !== p.toast && !s.toast.auto && mine()) say(DENY.test(s.toast.text) ? 'a_deny' : 'a_note')
  })
}
