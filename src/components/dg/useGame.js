/** The Digital Gate game state: loads the save, keeps it in step with the book, saves after each change. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { loadPacks, getSave, putGame, keepGame, sentGame, pendingGames } from '../../lib/dg/load'
import { createGate } from '../../lib/dg/engine'
import { prune, makeWeek, weekOf } from '../../lib/dg/game'
import { READS, normW as norm, mergeW, act, castOf, joinPack } from '../../lib/dg/world'
import { rowOf, tidy } from '../../lib/dg/ledger'

/** another device already runs a newer app: this page must not read or write what it does not know */
const NEWER = 'อีกเครื่องใช้แอปรุ่นใหม่กว่าแล้ว ปิดแล้วเปิดแอปใหม่เพื่อเล่นต่อ', tooNew = (g) => (g?.w?.app || 0) > READS
const merge = (a, b) => { if (tooNew(a) || tooNew(b)) throw Object.assign(new Error(NEWER), { newer: true }); return mergeW(a, b) }
const PACKS = ['catalog/combat.json', 'game/items.json', 'catalog/labels.th.json', 'lq/world1.json', 'lq/part3.json', 'lq/part4.json', 'lq/part5.json', 'lq/part6.json', 'lq/part7.json', 'lq/part8.json']

export function useGame({ mine, models }) {
  const [world, setWorld] = useState(null), [game, setGame] = useState(null), [err, setErr] = useState(''), [sync, setSync] = useState('ok')
  const base = useRef({ data: {}, rev: 0 }), cur = useRef(null), dirty = useRef(false), busy = useRef(false), stop = useRef(false), timer = useRef(null), me = useRef('$'), had = useRef({}), drawn = useRef(null); drawn.current = game

  const flush = useCallback(async () => {
    if (busy.current || !dirty.current || stop.current) return
    busy.current = true; dirty.current = false; setSync('saving')
    try {
      const sent = cur.current; had.current[me.current] = await keepGame(me.current, sent); const r = await putGame(sent, base.current, merge)
      base.current = r.base
      // another device had saved: take the merged game, and anything done here while it was being written
      if (r.game !== sent) { cur.current = cur.current === sent ? r.game : merge(r.game, cur.current); setGame(cur.current) }
      if (!r.ok) dirty.current = true // kept on this device (its own place, no other page can clear it) and sent again when the net is back
      else { const q = had.current; had.current = {}; await sentGame(q); if (cur.current === r.game) { cur.current = tidy(r.game, me.current); setGame(cur.current) } }
      setSync(r.ok ? 'ok' : 'offline'); if (!r.ok) return
    } catch (e) { dirty.current = true; if (e?.newer) { stop.current = true; setErr(NEWER) } setSync('offline'); return } finally { busy.current = false }
    if (dirty.current) timer.current = setTimeout(flush, 800)
  }, [])

  /** update((g) => newGame, key): key names something that happens once and does not show in the save (materials handed in) */
  const update = useCallback((fn, key) => {
    let from = cur.current, late = false
    if (!fn.length && from !== drawn.current && drawn.current) { // a button that worked out its result from what was on the screen, and another device's save has come in since
      const mine = (g) => `${g.w.led?.sh[me.current]?.n || 0}:${Object.values(g.w.led?.ev || {}).filter((e) => e.d === me.current).length}`
      if (mine(from) !== mine(drawn.current)) return from // pressed twice before the screen followed: once is enough
      from = drawn.current; late = true
    }
    const to = fn(from); if (!to || to === from) return cur.current
    const g = late ? merge(cur.current, act(from, to, me.current, key)) : act(from, to, me.current, key)
    cur.current = g; setGame(g); dirty.current = true; keepGame(me.current, g).catch(() => {}) // on this device at once, whatever the net is doing
    clearTimeout(timer.current); timer.current = setTimeout(flush, 800)
    return g
  }, [flush])

  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        const p = await loadPacks(undefined, PACKS), j = (n) => JSON.parse(p[n].replace(/^\ufeff/, ''))
        const rows = j('catalog/combat.json'), pack = joinPack(j('lq/world1.json'), ...PACKS.filter((k) => k.startsWith('lq/part')).map(j)), cast = castOf(pack)
        const w = { prof: Object.fromEntries(rows.map((r) => [r.key, r])), cast: Object.fromEntries(cast.map((c) => [c.id, c])), gate: createGate(rows, cast), items: j('game/items.json'), labels: j('catalog/labels.th.json'), pack }
        me.current = await rowOf()
        const s = await getSave(), left = Object.entries(await pendingGames())
        if (!live) return
        if (tooNew(s.data.game)) throw new Error(NEWER)
        base.current = s
        had.current = Object.fromEntries(left.map(([k, v]) => [k, v.id])); cur.current = left.reduce((g, [, v]) => merge(g, v.game), norm(s.data.game))
        if (left.length) { dirty.current = true; timer.current = setTimeout(flush, 500) }
        setWorld(w); setGame(cur.current)
      } catch (e) { if (live) setErr(e.message || String(e)) }
    })()
    const bye = () => { if (dirty.current) flush() }
    window.addEventListener('pagehide', bye); window.addEventListener('online', bye)
    const retry = setInterval(bye, 30000)
    return () => { live = false; clearInterval(retry); clearTimeout(timer.current); window.removeEventListener('pagehide', bye); window.removeEventListener('online', bye); bye() }
  }, [flush])

  // the book changed, or a new week began
  useEffect(() => {
    if (!world || !game) return
    const p = mine.lives.length ? prune(game, mine.lives) : game // an empty list may just be a bad load: never forget anyone for it
    const changed = p.partner !== game.partner || Object.keys(p.gated).length !== Object.keys(game.gated).length || p.squad.length !== game.squad.length
    const old = game.partner && game.week?.id !== weekOf()
    if (changed || old) update(() => (old && p.partner ? { ...p, week: makeWeek(p, { devices: mine.devices, lives: mine.lives, prof: world.prof, models: Object.keys(models) }) } : p))
  }, [world, game, mine, models, update])

  return { world, game, update, err, sync }
}
