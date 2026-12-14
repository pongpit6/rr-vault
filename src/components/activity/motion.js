/**
 * Motion language for the activities (spec §18.3). Presentation only: the engine has already decided everything;
 * these timings never change a result, a timing window or a reward. Speed 1× / 2× / instant and reduced motion are
 * player preferences kept in localStorage.
 */
import { useCallback, useEffect, useRef, useState } from 'react'

export const MOTION = {
  ui_select: 100, ui_panel: 160, hit: 220, spell: 380, block: 220, heal: 300, result: 400, upgrade: 550,
  walk: 360, splash: 150, cast: 300, strike: 220, glow: 300, steam: 300, sheen: 250, reveal: 400, step: 250,
}
const KEY = 'vault:actMotion'
export function readMotionPref() {
  let p = { speed: 1, reduced: null }
  try { p = { ...p, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { /* default */ }
  const os = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  return { speed: p.speed, reduced: p.reduced == null ? os : !!p.reduced, userReduced: p.reduced }
}
export function writeMotionPref(patch) {
  try { const cur = JSON.parse(localStorage.getItem(KEY) || '{}'); localStorage.setItem(KEY, JSON.stringify({ ...cur, ...patch })) } catch { /* private mode */ }
}
export function useMotionPref() {
  const [p, setP] = useState(readMotionPref)
  const set = useCallback((patch) => { writeMotionPref(patch); setP(readMotionPref()) }, [])
  return [p, set]
}
/** ms for a motion id under the player's speed (0 = instant); reduced motion keeps at most a short fade */
export const dur = (id, pref) => {
  const base = MOTION[id] ?? 250
  if (!pref || pref.speed === 0) return 0
  if (pref.reduced) return Math.min(100, base)
  return Math.round(base / (pref.speed || 1))
}

/**
 * Plays committed engine events one by one. `events` = [{ eventId, kind, motion?, ... }]; each is shown for its motion
 * time, then the next. skip() drains the queue at once (Space or the skip button). The engine state is already final;
 * the HUD can read `shown` to interpolate from→to while an event plays. Never re-runs a resolver.
 */
export function useMotionQueue(pref) {
  const [queue, setQueue] = useState([])
  const [cur, setCur] = useState(null)
  const timer = useRef(null), played = useRef(new Set())
  const play = useCallback((events) => {
    const fresh = (events || []).filter((e) => !played.current.has(e.eventId))
    fresh.forEach((e) => played.current.add(e.eventId))
    if (fresh.length) setQueue((q) => [...q, ...fresh])
  }, [])
  useEffect(() => {
    if (cur || !queue.length) return
    const [head, ...rest] = queue
    setCur(head); setQueue(rest)
  }, [cur, queue])
  useEffect(() => {
    if (!cur) return
    const ms = dur(cur.motion || cur.kind, pref)
    timer.current = setTimeout(() => setCur(null), ms)
    return () => clearTimeout(timer.current)
  }, [cur, pref])
  const skip = useCallback(() => { clearTimeout(timer.current); setQueue([]); setCur(null) }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  return { cur, busy: !!cur || queue.length > 0, play, skip, left: queue.length }
}
