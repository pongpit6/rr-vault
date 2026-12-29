/** The Digital Gate game state: loads the save, keeps it in step with the book, saves after each change. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { loadPacks, getSave, putGame, keepGame, pendingGame } from '../../lib/dg/load'
import { createGate } from '../../lib/dg/engine'
import { prune, makeWeek, weekOf } from '../../lib/dg/game'
import { normW as norm, mergeW as merge, act, castOf, joinPack } from '../../lib/dg/world'
import { rowOf } from '../../lib/dg/ledger'

const PACKS = ['catalog/combat.json', 'game/items.json', 'catalog/labels.th.json', 'lq/world1.json', 'lq/part3.json']

export function useGame({ mine, models }) {
  const [world, setWorld] = useState(null), [game, setGame] = useState(null), [err, setErr] = useState(''), [sync, setSync] = useState('ok')
  const base = useRef({ data: {}, rev: 0 }), cur = useRef(null), dirty = useRef(false), busy = useRef(false), timer = useRef(null), me = useRef('$')

  const flush = useCallback(async () => {
    if (busy.current || !dirty.current) return
    busy.current = true; dirty.current = false; setSync('saving')
    try {
      const sent = cur.current; await keepGame(sent); const r = await putGame(sent, base.current, merge)
      base.current = r.base
      // another device had saved: take the merged game, and anything done here while it was being written
      if (r.game !== sent) { cur.current = cur.current === sent ? r.game : merge(r.game, cur.current); setGame(cur.current) }
      if (!r.ok) dirty.current = true // kept on this device and sent again when the net is back
      setSync(r.ok ? 'ok' : 'offline'); if (!r.ok) return
    } catch { dirty.current = true; setSync('offline'); return } finally { busy.current = false }
    if (dirty.current) timer.current = setTimeout(flush, 800)
  }, [])

  /** update((g) => newGame, key): key names something that happens once and does not show in the save (materials handed in) */
  const update = useCallback((fn, key) => {
    const to = fn(cur.current); if (!to || to === cur.current) return cur.current
    const g = act(cur.current, to, me.current, key)
    cur.current = g; setGame(g); dirty.current = true
    clearTimeout(timer.current); timer.current = setTimeout(flush, 800)
    return g
  }, [flush])

  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        const p = await loadPacks(undefined, PACKS), j = (n) => JSON.parse(p[n].replace(/^\ufeff/, ''))
        const rows = j('catalog/combat.json'), pack = joinPack(j('lq/world1.json'), j('lq/part3.json')), cast = castOf(pack)
        const w = { prof: Object.fromEntries(rows.map((r) => [r.key, r])), cast: Object.fromEntries(cast.map((c) => [c.id, c])), gate: createGate(rows, cast), items: j('game/items.json'), labels: j('catalog/labels.th.json'), pack }
        me.current = await rowOf()
        const s = await getSave(), pend = await pendingGame()
        if (!live) return
        base.current = s
        cur.current = pend ? merge(s.data.game, pend) : norm(s.data.game)
        if (pend) { dirty.current = true; timer.current = setTimeout(flush, 500) }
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
