/**
 * Activities V3.1 — shared engine core (spec §1.2 of the V2 appendix, §3 and §18.3 of V3.1).
 * Pure and testable: no React, no store, no Math.random. Every activity engine exports the same contract:
 *   createScenario(ctx) · initialState(scenario) · legalActions(state, ctx) · step(state, action, ctx) → { ok, state, events, error }
 *   · result(state) · rewardQuote(result)
 * `step` never mutates its input. Events drive the animation layer (MotionPlayer); they never decide the outcome.
 */

import { ACT_NAME } from '../gameNames.js'

/* ---------------- seeded numbers (same FNV-1a + murmur finaliser as missions.js / campaigns.js) ---------------- */
export const hash = (s) => {
  let h = 2166136261
  for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16
  return h >>> 0
}
/** U(seed, key) in [0,1) */
export const U = (seed, key) => hash(`${seed}:${key}`) / 4294967296
/** integer in [a, b] */
export const I = (a, b, seed, key) => a + Math.floor(U(seed, key) * (b - a + 1))
/** one item of a list (sort the list by a stable id first if its order is not fixed) */
export const pick = (list, seed, key) => list[Math.floor(U(seed, key) * list.length)]
/** seeded shuffle: sort by hash(seed:id), ties by id */
export const shuffle = (list, seed, idOf = (x) => String(x)) => list.slice().sort((a, b) => hash(`${seed}:${idOf(a)}`) - hash(`${seed}:${idOf(b)}`) || (idOf(a) < idOf(b) ? -1 : 1))
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
export const round1 = (x) => Math.round(x * 10) / 10

/* ---------------- the ten activities ---------------- */
export const ACT_GAMES = [
  { id: 'siege', name: ACT_NAME.siege, token: 'ตราพิทักษ์อาณาจักร', icon: '🏰' },
  { id: 'boss', name: ACT_NAME.boss, token: 'ผลึกแก่นบอส', icon: '👹' },
  { id: 'trail', name: ACT_NAME.trail, token: 'ชิ้นส่วนโบราณวัตถุ', icon: '🗺️' },
  { id: 'cp', name: ACT_NAME.cp, token: 'เศษอักขระ', icon: '🃏' },
  { id: 'tourney', name: ACT_NAME.tourney, token: 'เหรียญนักสู้', icon: '🏆' },
  { id: 'craft', name: ACT_NAME.craft, token: 'ตราปรมาจารย์ช่าง', icon: '🔨' },
  { id: 'board', name: ACT_NAME.board, token: 'ตรากิลด์', icon: '📜' },
  { id: 'garden', name: ACT_NAME.garden, token: 'เมล็ดพันธุ์เวท', icon: '🌿' },
  { id: 'fish', name: ACT_NAME.fish, token: 'ไข่มุกแห่งสายน้ำ', icon: '🎣' },
  { id: 'merchant', name: ACT_NAME.merchant, token: 'ตราสมาคมการค้า', icon: '🏪' },
]
export const ACT_BY_ID = Object.fromEntries(ACT_GAMES.map((g) => [g.id, g]))

/* ---------------- feature flags (one per game) ----------------
 * Owner 14 Dec 2026: all ten ship together, so the release flips ACT_RELEASED to every id.
 * Until then a game is on only for a developer/tester: URL ?act=fish,garden or localStorage 'vault:act' = 'fish,garden' / 'all'.
 */
export const ACT_RELEASED = ['fish', 'garden', 'craft', 'siege', 'boss', 'tourney', 'trail', 'board', 'cp', 'merchant']
const devList = () => {
  try {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('act') : null
    if (q != null) { try { localStorage.setItem('vault:act', q) } catch { /* private mode */ } return q }
    return (typeof localStorage !== 'undefined' && localStorage.getItem('vault:act')) || ''
  } catch { return '' }
}
export function actOn(gameId, dev = devList()) {
  if (ACT_RELEASED.includes(gameId)) return true
  const ids = String(dev || '').split(',').map((s) => s.trim())
  return ids.includes('all') || ids.includes(gameId)
}

/* ---------------- runs and receipts ---------------- */
/** a run id never comes from the clock or Math.random: period + ordinal, so a refresh can't make a new seed */
export const runIdOf = (gameId, periodId, ordinal = 0) => `${gameId}:${periodId}:${ordinal}`
export const seedOf = (gameId, runId) => `${gameId}:v3:${runId}`
export function newRun({ gameId, periodId, ordinal = 0, dayKey, scenario, state, now = 0 }) {
  const runId = runIdOf(gameId, periodId, ordinal)
  return { v: 3, gameId, runId, periodId, seed: seedOf(gameId, runId), scenario, state, createdAt: now, dayKey, status: 'active', actions: [], revision: 0 }
}
/**
 * Apply one committed action to a run through an engine's step(). Idempotent: an actionId already in the run returns the
 * stored result without stepping again (double tap, retry after a failed save, two tabs).
 */
export function commit(run, engine, action, ctx = {}) {
  if (!run || run.status !== 'active') return { ok: false, run, events: [], error: 'not-active' }
  const actionId = action.actionId || `${run.runId}:${run.actions.length}`
  const done = run.actions.find((a) => a.id === actionId)
  if (done) return { ok: true, run, events: done.events || [], replay: true }
  const r = engine.step(run.state, action, { ...ctx, seed: run.seed, scenario: run.scenario })
  if (!r.ok) return { ok: false, run, events: [], error: r.error }
  const events = (r.events || []).map((e, i) => ({ eventId: `${actionId}:${i}`, sequence: i, ...e }))
  const res = engine.result ? engine.result(r.state, run.scenario) : null
  const next = {
    ...run, state: r.state, revision: run.revision + 1,
    actions: [...run.actions, { id: actionId, seq: run.actions.length, dayKey: ctx.dayKey || run.dayKey, payload: action, events }],
    ...(res?.over ? { status: 'finished', result: res } : {}),
  }
  return { ok: true, run: next, events }
}
/** paid-once keys: a reward or progress receipt is paid only if its key is new (keys are never deleted) */
export const isPaid = (paid = {}, key) => !!paid[key]
export const markPaid = (paid = {}, key) => ({ ...paid, [key]: 1 })

/* ---------------- presentation events ---------------- */
/** an event the animation layer plays: { kind, actorId?, targetId?, from?, to?, delta?, labelTh, group? } */
export const ev = (kind, labelTh, extra = {}) => ({ kind, labelTh, ...extra })
