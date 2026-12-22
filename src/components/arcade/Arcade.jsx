/**
 * The screen every arcade game plays in: 30-second lesson → 3-2-1 → play → grade. Rules come from lib/arcade/<game>.js,
 * looks from scenes.js. Keys, touch buttons and dragging all feed the same input. Skipping or leaving = onDone(null):
 * the activity goes on with today's plain result, so playing can only help. practice = unlimited, nothing is paid.
 * Language lens on: twice a run a word pops up; the right meaning gives the game's boost (a real review of that word).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { GAMES } from '../../lib/arcade'
import { DT, gradeOf, NOINPUT, rng } from '../../lib/arcade/kit'
import { SCENES, preload } from './scenes'
import { makeFx, text } from './paint'
import { useLens } from '../LangLens'
import { lensQuestion, lensGrade } from '../../lib/langLens'
import { useStore } from '../../store'
import { useMotionPref } from '../activity/motion'
import { Emo } from '../px'
import { sfx } from '../../lib/sfx'

const vocabNow = () => useStore.getState().items.vocab?.data || {}
const saveVocab = (v) => useStore.getState().put('vocab', { ...vocabNow(), ...v, id: 'vocab' })
const AT = [0.32, 0.68]
const TONE = { S: '#fde047', A: '#86efac', B: '#7dd3fc', C: '#fdba74', D: '#cbd5e1' }

/** three meanings to choose from, the right one placed by the seed */
function wordAt(pool, seen, seed) {
  const q = lensQuestion(pool, vocabNow(), { recent: seen }) || pool[seen.length % pool.length]; if (!q) return null
  const wrong = [...new Set((q.options || pool.map((p) => p.ans)).filter((a) => a && a !== q.ans))].slice(0, 2), opts = [q.ans, ...wrong], k = rng(seed).int(opts.length)
  return { ...q, opts: [...opts.slice(k), ...opts.slice(0, k)] }
}

export default function Arcade({ game, seed: seedNow, opt = {}, look = {}, practice = false, record = null, gain, skipText = 'ข้าม', quitText = 'เลิกเล่น (ผลปกติ)', onEnd, onDone }) {
  const G = GAMES[game], S = SCENES[game], [seed] = useState(seedNow) // fixed for the whole run: the board under it may re-render at any time
  const [round, setRound] = useState(0), [phase, setPhase] = useState('intro'), [n, setN] = useState(3), [word, setWord] = useState(null), [res, setRes] = useState(null)
  const [pref] = useMotionPref(), calm = pref.speed === 0 || pref.reduced
  const { lens, pool } = useLens(), worded = !!(lens.lang && pool.length)
  const cv = useRef(null), box = useRef(null), st = useRef(null), inp = useRef({ held: {}, press: {}, tap: null, drag: null }), ph = useRef(phase), done = useRef(false), used = useRef([])
  ph.current = phase
  const endRef = useRef(onEnd); endRef.current = onEnd
  const fx = useMemo(() => makeFx(calm), [calm]), key = `${seed}:${practice ? `p${round}` : 0}`
  if (!st.current || st.current.key !== key) st.current = { key, s: G.init(key, opt), asks: 0 }
  useEffect(() => { preload(look) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const best0 = useRef(record?.best || 0)

  const finish = useCallback(() => {
    if (done.current) return
    done.current = true; const r = G.result(st.current.s), grade = gradeOf(r.q)
    const out = { ...r, grade, fresh: r.score > best0.current }; best0.current = Math.max(best0.current, r.score); setRes(out); setPhase('end')
    endRef.current?.({ score: r.score, grade })
    sfx(r.q >= 0.6 ? 'win' : 'coin')
  }, [G])

  // one loop for the whole screen: fixed steps for the rules, one picture a frame
  useEffect(() => {
    let raf = 0, last = performance.now(), acc = 0, ending = 0
    const c = cv.current, g = c.getContext('2d')
    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      const r = c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), W = Math.max(1, r.width), H = Math.max(1, r.height)
      if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d) }
      const v = { W, H, keys: window.matchMedia?.('(hover: hover)').matches }, s = st.current.s, I = inp.current, auto = window.__arcAuto
      let dt = Math.min(0.05, (now - last) / 1000); last = now
      if (ph.current === 'play') {
        if (fx.stop > 0) { fx.stop -= dt } else acc += dt * (auto?.speed || 1)
        let k = 0
        while (acc >= DT && k++ < 90) {
          acc -= DT; const h = I.held, dir = (a, b) => (h[b] ? 1 : 0) - (h[a] ? 1 : 0)
          const input = auto ? { ...NOINPUT, ...G.bot(s, auto.skill ?? 1, st.current.rnd || (st.current.rnd = rng('auto'))) } : { x: dir('left', 'right'), y: dir('up', 'down'), hold: S.auto ? { ...h, a: 1 } : h, press: I.press, tap: I.tap, drag: I.drag, ar: H / W }
          G.step(s, input, DT); I.press = {}; I.tap = null
          for (const e of s.ev) S.on(e, s, v, fx, look); s.ev.length = 0
          if (s.over) break
          if (worded && !auto && st.current.asks < AT.length && s.t > s.dur * AT[st.current.asks]) { const q = wordAt(pool, used.current, `${key}:${st.current.asks}`); st.current.asks++; if (q) { used.current.push(q.id); I.held = {}; setWord(q); setPhase('word'); sfx('magic'); break } }
        }
        if (s.over) { ending += dt; if (ending > (auto ? 0.1 : 1.1)) finish() } else ending = 0
      }
      fx.update(dt); S.tick?.(fx, dt)
      g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingEnabled = false; g.clearRect(0, 0, W, H); g.save()
      if (fx.shake > 0) g.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake)
      S.draw(g, s, v, fx, look); fx.draw(g); g.restore()
      if (fx.flash > 0) { g.globalAlpha = fx.flash; g.fillStyle = fx.fc; g.fillRect(0, 0, W, H); g.globalAlpha = 1 }
      if (ph.current !== 'intro') { const top = g.createLinearGradient(0, 0, 0, W > 860 ? 145 : 100); top.addColorStop(0, 'rgba(8,12,28,.72)'); top.addColorStop(1, 'rgba(8,12,28,0)'); g.fillStyle = top; g.fillRect(0, 0, W, W > 860 ? 145 : 100); const hk = W > 860 ? 1.45 : 1; g.save(); g.scale(hk, hk); const hv = { ...v, W: W / hk, H: H / hk }; S.hud(g, s, hv, look); text(g, `${Math.round(s.score)}`, hv.W / 2, 20, 22, '#fde047'); const left = Math.max(0, Math.ceil(s.dur - s.t)); text(g, `${left}`, 14, 20, 18, left < 10 ? '#fca5a5' : '#fff', { align: 'left' }); g.restore() }
      // buttons: cooldown sweep and charge without a React render
      for (const b of S.btn) { const el = box.current?.querySelector(`[data-k="${b.k}"]`); if (!el) continue; const cd = b.cd?.(s), p = cd ? cd[0] / cd[1] : 0; el.style.setProperty('--cd', p.toFixed(3)); el.dataset.off = p > 0.02 || (b.n && !b.n(s)) || (b.fill && b.fill(s) < 1) ? 1 : 0; if (b.fill) el.style.setProperty('--fill', b.fill(s).toFixed(3)); if (b.show) el.style.visibility = b.show(s) ? 'visible' : 'hidden'; if (b.n) el.querySelector('i').textContent = b.n(s) }
    }
    raf = requestAnimationFrame(frame); return () => cancelAnimationFrame(raf)
  }, [G, S, fx, key, worded, pool, finish]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (phase !== 'count') return; if (n <= 0) { setPhase('play'); return } sfx('tap'); const t = setTimeout(() => setN(n - 1), window.__arcAuto ? 30 : 620); return () => clearTimeout(t) }, [phase, n])
  const begin = () => { inp.current = { held: {}, press: {}, tap: null, drag: null }; sfx('open'); setN(3); setPhase('count') }
  const again = () => { done.current = false; setRes(null); fx.l.length = 0; setRound((x) => x + 1); begin() }
  const resume = () => { setN(2); setPhase('count') }
  const answer = (a) => { if (!word || word.pick) return; const ok = a === word.ans; saveVocab(lensGrade(vocabNow(), word, ok)); setWord({ ...word, pick: a }); sfx(ok ? 'perfect' : 'error'); if (ok) { G.boost(st.current.s); fx.light('#fde047', 0.5) } setTimeout(() => { setWord(null); resume() }, ok ? 650 : 1500) }

  // keyboard
  const act = useRef({}); act.current = { answer, begin, resume, again }
  useEffect(() => {
    const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ...Object.fromEntries(S.btn.map((b) => [b.key, b.k])) }
    const down = (e) => {
      const p = ph.current
      e.stopPropagation() // the board under the game hears nothing
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); if (p === 'play') { inp.current.held = {}; setPhase('pause') } else if (p === 'pause') act.current.resume(); return }
      if (p === 'intro' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); e.stopPropagation(); act.current.begin(); return }
      if (p === 'word') { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code.replace('Numpad', 'Digit')); if (i >= 0) { e.preventDefault(); e.stopPropagation(); box.current?.querySelectorAll('[data-word]')[i]?.click() } return }
      if (p !== 'play') return
      const dg = /^(Digit|Numpad)([1-9])$/.exec(e.code), k = MAP[e.code]
      if (S.digits && dg && +dg[2] <= S.digits) inp.current.press[`n${dg[2] - 1}`] = 1
      else if (k) { if (!e.repeat) inp.current.press[k] = 1; inp.current.held[k] = 1 } else return
      e.preventDefault(); e.stopPropagation()
    }
    const up = (e) => { const k = MAP[e.code]; if (k) delete inp.current.held[k] }
    const blur = () => { inp.current.held = {}; if (ph.current === 'play' && !window.__arcAuto) setPhase('pause') }
    window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true); window.addEventListener('blur', blur); document.addEventListener('visibilitychange', blur)
    return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); window.removeEventListener('blur', blur); document.removeEventListener('visibilitychange', blur) }
  }, [S])
  const pt = (e) => { const r = cv.current.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height } }
  const hold = (k) => ({
    onPointerDown: (e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); if (ph.current !== 'play') return; inp.current.press[k] = 1; inp.current.held[k] = 1; e.currentTarget.dataset.on = 1 },
    onPointerUp: (e) => { delete inp.current.held[k]; delete e.currentTarget.dataset.on }, onPointerCancel: (e) => { delete inp.current.held[k]; delete e.currentTarget.dataset.on }, onContextMenu: (e) => e.preventDefault(),
  })
  const PAD = { lr: [['left', '◀'], ['right', '▶']], ud: [['up', '▲'], ['down', '▼']], x4: [['up', '▲'], ['left', '◀'], ['right', '▶'], ['down', '▼']] }[S.pad]
  const KEYTXT = { Space: 'Space' }, kname = (k) => KEYTXT[k] || k.replace('Key', '')
  return createPortal(
    <div ref={box} className="arc" data-testid="arcade" data-game={game} data-phase={phase} data-pad={S.pad || 'none'}>
      <div className="arc-view">
        <canvas ref={cv} className="arc-canvas" data-testid="arc-canvas"
          onPointerDown={(e) => { e.preventDefault(); if (phase !== 'play') return; e.currentTarget.setPointerCapture?.(e.pointerId); inp.current.tap = pt(e); inp.current.drag = pt(e) }}
          onPointerMove={(e) => { if (inp.current.drag) inp.current.drag = pt(e) }} onPointerUp={() => { inp.current.drag = null }} onPointerCancel={() => { inp.current.drag = null }} />
        {phase !== 'intro' && phase !== 'end' && <button type="button" className="arc-pause" onClick={() => { if (phase === 'play') { inp.current.held = {}; setPhase('pause') } }} aria-label="พัก" data-testid="arc-pause">❚❚</button>}
        {phase === 'count' && <div className="arc-count" key={n}>{n || 'ลุย!'}</div>}
        {phase === 'intro' && <div className="arc-card" data-testid="arc-intro">
          <h3>{S.th}{practice && <em>ฝึกซ้อม</em>}</h3>
          <ol>{S.how.map((h) => <li key={h}>{h}</li>)}</ol>
          <p className="arc-keys">{S.pad && <span><kbd>{{ lr: '← →', ud: '↑ ↓', x4: '← ↑ ↓ →' }[S.pad]}</kbd> เดิน</span>}{S.digits && <span><kbd>1–{S.digits}</kbd> หยิบของ</span>}{S.btn.map((b) => <span key={b.k}><kbd>{kname(b.key)}</kbd> {b.th}</span>)}</p>
          {S.tap && <p className="arc-tap">{S.tap}</p>}
          <p className="arc-gain">{practice ? 'เล่นได้ไม่จำกัด ไม่มีรางวัล ไม่ใช้สิทธิ์' : gain || 'เล่นเก่งได้โบนัส · ข้ามได้ผลปกติ'}{record?.best ? ` · สถิติ ${record.best}${record.grade ? ` (${record.grade})` : ''}` : ''}</p>
          <div className="arc-row"><button type="button" className="px-btn" onClick={() => onDone(null)} data-testid="arc-skip">{practice ? 'ปิด' : skipText}</button><button type="button" className="px-btn ready" onClick={begin} data-testid="arc-start">เริ่มเล่น</button></div>
        </div>}
        {phase === 'pause' && <div className="arc-card" data-testid="arc-paused"><h3>พักอยู่</h3><div className="arc-row"><button type="button" className="px-btn" onClick={() => onDone(null)} data-testid="arc-quit">{practice ? 'เลิกเล่น' : quitText}</button><button type="button" className="px-btn ready" onClick={resume} data-testid="arc-resume">เล่นต่อ</button></div></div>}
        {phase === 'word' && word && <div className="arc-card arc-word" data-testid="arc-word"><small>ตอบถูกได้พลังพิเศษ</small><b lang={word.lang}>{word.show}</b>
          <div className="arc-opts">{word.opts.map((o, i) => <button key={o} type="button" data-word data-ok={o === word.ans ? 1 : 0} className={`px-btn ${word.pick ? (o === word.ans ? 'good' : o === word.pick ? 'bad' : '') : ''}`} onClick={() => answer(o)}><kbd>{i + 1}</kbd>{o}</button>)}</div></div>}
        {phase === 'end' && res && <div className="arc-card arc-end" data-testid="arc-end" data-q={res.q.toFixed(3)}>
          <div className="arc-grade" style={{ color: TONE[res.grade] }}>{res.grade}</div><b className="arc-score">{res.score.toLocaleString()}{res.fresh && <em>สถิติใหม่!</em>}</b>
          {res.lines.map((l) => <p key={l}>{l}</p>)}
          <div className="arc-row">{practice ? <><button type="button" className="px-btn" onClick={() => onDone(res)} data-testid="arc-done">ปิด</button><button type="button" className="px-btn ready" onClick={again} data-testid="arc-again">เล่นอีก</button></> : <button type="button" className="px-btn ready" onClick={() => onDone(res)} data-testid="arc-done">รับผล</button>}</div>
        </div>}
      </div>
      <div className="arc-ctl" data-live={phase === 'play' ? 1 : 0}>
        {PAD ? <div className={`arc-pad arc-pad-${S.pad}`}>{PAD.map(([k, t]) => <button key={k} type="button" data-dir={k} aria-label={k} {...hold(k)}>{t}</button>)}</div> : <span />}
        <div className="arc-btns">{S.btn.map((b) => <button key={b.k} type="button" data-k={b.k} data-big={b.big ? 1 : 0} data-pc={b.pc ? 1 : 0} data-testid={`arc-b-${b.k}`} {...hold(b.k)}><Emo e={b.e} size={b.big ? 32 : 24} /><span>{b.th}</span><kbd>{kname(b.key)}</kbd>{b.n && <i />}</button>)}</div>
      </div>
    </div>, document.body)
}
