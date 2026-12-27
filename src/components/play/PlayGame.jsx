/**
 * The new games inside the app (owner 24 Dec 2026). Two ways in: an activity gives a goal and gets one result back, the game hall
 * and practice play without an end and keep a personal record. The game itself is run.js; React only opens and closes it.
 */
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { play } from './run'
import ride from './viewKart'
import delve from './viewDelve'
import fort from './viewFort'
import keep from './viewKeep'
import brawl from './viewBrawl'
import blade from './viewBlade'
import fling from './viewFling'
import pot from './viewPot'
import swarm from './viewSwarm'
import raid from './viewRaid'
import sneak from './viewSneak'
import { gradeRun } from '../../lib/play'
import { gradeOf, rng } from '../../lib/arcade/kit'
import { useLens } from '../LangLens'
import { lensQuestion, lensGrade } from '../../lib/langLens'
import { useStore } from '../../store'

const VIEW = { ride, delve, fort, brawl, blade, fling, pot, swarm, raid, sneak }, STAGE_VIEW = { fort: keep }
const vocabNow = () => useStore.getState().items.vocab?.data || {}

/** settle(run) → what the run gave (Play.jsx) · onRoll() pays a crystal shard · opt may be a function: asked again for every new run
 * goal { tx, quit } = a run for an activity: onDone(result | null) · without it onDone() when he leaves, onRecord after every run */
export default function PlayGame({ game, seed = null, opt = {}, goal = null, look = {}, best = 0, onRecord, onDone, settle, onRoll, brought = null }) {
  const box = useRef(null), cb = useRef({}); cb.current = { onDone, onRecord, settle, onRoll, opt, brought }
  const { lens, pool } = useLens(), wordy = useRef(null); wordy.current = lens.lang && lens.act && pool.length > 1 ? pool : null
  useEffect(() => {
    const seen = [], over = document.body.style.overflow; document.body.style.overflow = 'hidden'
    const word = () => { const p = wordy.current; if (!p) return null; const q = lensQuestion(p, vocabNow(), { recent: seen }); if (!q || q.options.length < 2) return null; seen.push(q.id); const wrong = [...new Set(q.options.filter((a) => a && a !== q.ans))].slice(0, 2), l = [q.ans, ...wrong], k = rng(`${Date.now()}`).int(l.length); return { ...q, opts: [...l.slice(k), ...l.slice(0, k)] } }
    const told = (q, ok) => { const v = lensGrade(vocabNow(), q, ok); if (v !== vocabNow()) useStore.getState().put('vocab', { ...vocabNow(), ...v, id: 'vocab' }) }
    const stop = play(box.current, (goal && STAGE_VIEW[game]) || VIEW[game], {
      best, opt: () => (typeof cb.current.opt === 'function' ? cb.current.opt() : cb.current.opt), look, brought: () => cb.current.brought?.() || [], roll: () => !!cb.current.onRoll?.(), settle: (s, r) => cb.current.settle?.(s, r), seed: goal && !goal.again ? seed : null, word, told, pause: true, onHome: () => cb.current.onDone?.(null),
      goal: goal && { ...goal, grade: (s) => { const r = gradeRun(game, s); return { ...r, q: Math.max(0, Math.min(1, r.q)), grade: gradeOf(r.q) } } },
      onEnd: (r) => (goal ? cb.current.onDone?.(r) : cb.current.onRecord?.({ score: r.main, grade: '' })),
    })
    // the board under the game hears no keys; Esc pauses
    const esc = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); box.current?.querySelector('.pl-top .pl-ib:last-child')?.click() } }; window.addEventListener('keydown', esc, true)
    return () => { stop(); window.removeEventListener('keydown', esc, true); document.body.style.overflow = over }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(<div ref={box} className="pl-app" data-testid="play" data-game={game} />, document.body)
}
