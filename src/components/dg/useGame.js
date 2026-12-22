/** The Digital Gate game state: loads the save, keeps it in step with the book, saves after each change. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { loadPacks, getSave, putGame, pendingGame } from '../../lib/dg/load'
import { createGate } from '../../lib/dg/engine'
import { norm, merge, prune, makeWeek, weekOf } from '../../lib/dg/game'

const PACKS = ['catalog/combat.json', 'game/cast.json', 'game/drops.json', 'game/items.json', 'stage/zones.json', 'stage/world.json', 'stage/bosses.json', 'game/Story_TH.md', 'catalog/labels.th.json']

/** the opening text of the story: paragraphs and "> who — words" lines before the second heading */
export function opening(md) {
  const part = md.replace(/\r/g, '').split(/^## /m)[1] || ''
  return part.split('\n').slice(1).map((l) => l.trim()).filter(Boolean).map((l) => (l.startsWith('>') ? { say: l.replace(/^>\s*/, '') } : { p: l.replace(/\*\*/g, '') })).slice(0, 16)
}

export function useGame({ mine, models }) {
  const [world, setWorld] = useState(null), [game, setGame] = useState(null), [err, setErr] = useState(''), [sync, setSync] = useState('ok')
  const base = useRef({ data: {}, rev: 0 }), cur = useRef(null), dirty = useRef(false), busy = useRef(false), timer = useRef(null)

  const flush = useCallback(async () => {
    if (busy.current || !dirty.current) return
    busy.current = true; dirty.current = false; setSync('saving')
    try {
      const sent = cur.current, r = await putGame(sent, base.current, merge)
      base.current = r.base
      // another device had saved: take the merged game, and anything done here while it was being written
      if (r.game !== sent) { cur.current = cur.current === sent ? r.game : merge(r.game, cur.current); setGame(cur.current) }
      setSync(r.ok ? 'ok' : 'offline')
    } catch { setSync('offline') } finally { busy.current = false }
    if (dirty.current) timer.current = setTimeout(flush, 800)
  }, [])

  /** update((g) => newGame) */
  const update = useCallback((fn) => {
    const g = fn(cur.current); if (!g || g === cur.current) return cur.current
    cur.current = g; setGame(g); dirty.current = true
    clearTimeout(timer.current); timer.current = setTimeout(flush, 800)
    return g
  }, [flush])

  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        const p = await loadPacks(undefined, PACKS), j = (n) => JSON.parse(p[n].replace(/^\ufeff/, ''))
        const rows = j('catalog/combat.json'), cast = j('game/cast.json')
        const w = {
          prof: Object.fromEntries(rows.map((r) => [r.key, r])), cast: Object.fromEntries(cast.map((c) => [c.id, c])), gate: createGate(rows, cast),
          drops: Object.fromEntries(j('game/drops.json').map((d) => [d.id, d])), items: j('game/items.json'), zones: j('stage/zones.json'),
          labels: j('catalog/labels.th.json'), areas: j('stage/world.json'), bosses: j('stage/bosses.json'), opening: opening(p['game/Story_TH.md']),
        }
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
