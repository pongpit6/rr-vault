/**
 * The screen of the three arcade games (giant fish, sky shooter, pinball): a short card → (first time) a hands-on lesson → 3-2-1 → play → grade. Rules come from
 * lib/arcade/<game>.js, looks from scenes.js, the thumb from hands.js. Fingers, mouse and keys all feed the same input.
 * Skipping or leaving = onDone(null): the activity goes on with today's plain result, so playing can only help.
 * practice = unlimited, nothing is paid. The lesson runs in a state of its own and never touches the real round.
 * Language lens on: twice a run a word pops up; the right meaning gives the game's boost (a real review of that word).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { GAMES } from '../../lib/arcade'
import { DT, gradeOf, NOINPUT, rng } from '../../lib/arcade/kit'
import { SCENES, preload } from './scenes'
import { freshShow } from '../play/show'
import { HANDS } from './hands'
import { makeGesture } from '../../lib/arcade/touch'
import { makeFx, text, hand } from './paint'
import { warmFx } from './paint'
import { overlay, finale, begin as opening, countUp, grey, starsIn } from '../play/juice'
import { useLens } from '../LangLens'
import { lensQuestion, lensGrade } from '../../lib/langLens'
import { calmNow, BEFORE } from '../../lib/arcade/calm'
import { useStore } from '../../store'
import { useMotionPref } from '../activity/motion'
import { Emo } from '../px'
import '../play/play.css'
import SoundBtns from '../SoundBtns'
import { sfx } from '../../lib/sfx'
import { pushTheme, setHeat } from '../../lib/music'
import { Dots } from '../Dots'

const vocabNow = () => useStore.getState().items.vocab?.data || {}
const saveVocab = (v) => v !== vocabNow() && useStore.getState().put('vocab', { ...vocabNow(), ...v, id: 'vocab' })
const AT = [0.3, 0.62], WINDOW = 0.2 // a word may come from these points of the run on, within WINDOW of it, and only while the game rests (lib/arcade/calm.js)
const TAUGHT = 'arc:taught:'
const taught = (g) => { try { return !!localStorage.getItem(TAUGHT + g) } catch { return false } }
const setTaught = (g) => { try { localStorage.setItem(TAUGHT + g, '1') } catch { /* private window */ } }
const mouse = () => !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches
const TONE = { S: '#fde047', A: '#86efac', B: '#7dd3fc', C: '#fdba74', D: '#cbd5e1' }

/** three meanings to choose from, the right one placed by the seed */
function wordAt(pool, seen, seed) {
  const q = lensQuestion(pool, vocabNow(), { recent: seen }); if (!q || q.options.length < 2) return null
  const wrong = [...new Set((q.options || pool.map((p) => p.ans)).filter((a) => a && a !== q.ans))].slice(0, 2), opts = [q.ans, ...wrong], k = rng(seed).int(opts.length)
  return { ...q, opts: [...opts.slice(k), ...opts.slice(0, k)] }
}

export default function Arcade({ game, seed: seedNow, opt = {}, look = {}, practice = false, record = null, plain = false, stage = null, gain, skipText = 'ข้าม', quitText = 'เลิกเล่น (ผลปกติ)', onEnd, onDone }) {
  const G = GAMES[game], S = SCENES[game], HD = HANDS[game], [seed] = useState(seedNow) // fixed for the whole run: the board under it may re-render at any time
  const [round, setRound] = useState(0), [phase, setPhase] = useState('intro'), [n, setN] = useState(3), [word, setWord] = useState(null), [res, setRes] = useState(null)
  const [pref] = useMotionPref(), calm = pref.speed === 0 || pref.reduced
  const { lens, pool } = useLens(), worded = !!(lens.lang && lens.act && pool.length > 1)
  const [step, setStep] = useState(0), [praise, setPraise] = useState(false)
  const cv = useRef(null), box = useRef(null), st = useRef(null), inp = useRef({ held: {}, press: {} }), gest = useRef(makeGesture()), mem = useRef({}), les = useRef(null), ph = useRef(phase), done = useRef(false), used = useRef([]), ease = useRef(0)
  ph.current = phase
  const endRef = useRef(onEnd); endRef.current = onEnd
  const fx = useMemo(() => makeFx(calm), [calm]), key = `${seed}:${practice ? `p${round}` : 0}`
  if (!st.current || st.current.key !== key) st.current = { key, s: G.init(key, opt), asks: 0 }
  useEffect(() => { document.activeElement?.blur?.(); preload(look); warmFx() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const pop = S.theme ? pushTheme(S.theme) : null; return () => { setHeat(0); pop?.() } }, [S])
  const best0 = useRef(record?.best || 0)

  const finish = useCallback(() => {
    if (done.current) return
    done.current = true; const r = G.result(st.current.s), grade = gradeOf(r.q)
    const out = { ...r, grade, fresh: !plain && r.score > best0.current }; best0.current = Math.max(best0.current, r.score); setRes(out); setPhase('end')
    const got = endRef.current?.({ score: r.score, grade, q: r.q, won: r.won, mission: stage ? !!stage.mission.done(st.current.s) : false }); if (got?.rows) setRes({ ...out, got })
    sfx(r.q >= 0.6 ? 'win' : 'coin')
  }, [G])

  // one loop for the whole screen: fixed steps for the rules, one picture a frame
  useEffect(() => {
    let raf = 0, last = performance.now(), acc = 0, ending = 0; const J = fx.J = { fx, calm, t: 0, w: 1, h: 1 }
    const c = cv.current, g = c.getContext('2d')
    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      const r = c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), W = Math.max(1, r.width), H = Math.max(1, r.height)
      if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d) }
      const v = { W, H, keys: mouse() }, L = ph.current === 'teach' ? les.current : null, s = L ? L.s : st.current.s, I = inp.current, auto = window.__arcAuto
      let dt = Math.min(0.05, (now - last) / 1000); last = now
      J.w = W; J.h = H; J.t += dt; J.slow = Math.max(0, (J.slow || 0) - dt); if (J.of !== s) { J.of = s; freshShow(J); J.gain = null; J.sc = s.score || 0; J.pop = 0; opening(J, false) } { const to = s.score || 0, was = Math.round(J.sc ?? to); J.sc = calm || auto?.speed > 3 || to < J.sc ? to : J.sc + (to - J.sc) * Math.min(1, dt * 9); if (to - J.sc < 1) J.sc = to; if (Math.round(J.sc) - was > 0) J.pop = 1; J.pop = Math.max(0, (J.pop || 0) - dt * 5) } if (window.__arcAuto) window.__arcJ = J; if (J.intro) { acc = 0; if (Object.keys(I.press).length && J.intro.t > 0.35) J.intro.t = Math.max(J.intro.t, J.intro.d - 0.15); I.press = {} } if (J.gain && Object.keys(I.press).length && J.gain.t > 0.5) { J.gain.t = Math.max(J.gain.t, J.gain.d - 0.2); I.press = {} }
      if ((ph.current === 'play' || L) && !J.intro && !J.gain) {
        if (fx.stop > 0) { fx.stop -= dt } else { if (ease.current > 0) ease.current -= dt; acc += dt * (L ? 0.72 : auto?.speed || (J.slow > 0 ? 0.3 : 1) * (ease.current > 0 ? 1 - 0.65 * (ease.current / 1.1) : 1)) } // back from a word or a pause: time picks up speed over a second
        let k = 0
        while (acc >= DT && k++ < 90) {
          acc -= DT; const h = I.held, dir = (a, b) => (h[b] ? 1 : 0) - (h[a] ? 1 : 0)
          let input
          if (auto && !L) input = { ...NOINPUT, ...G.bot(s, auto.skill ?? 1, st.current.rnd || (st.current.rnd = rng('auto'))) }
          else {
            const T = gest.current.read(now); if (T.tap) mem.current.hand = true; else if (Object.keys(I.press).length) mem.current.hand = false
            const m = HD.touch(T, s, v, mem.current), press = { ...m.press, ...I.press }, hold = { ...(S.auto ? { a: 1 } : {}), ...m.hold, ...h }
            if (!mem.current.hand && !S.auto) { delete hold.a; if (h.a) hold.a = 1 }
            input = { ...NOINPUT, ...m, press, hold, x: dir('left', 'right') || m.x || 0, y: dir('up', 'down') || m.y || 0, tap: m.tap || null }
          }
          s.touch = !!mem.current.hand; if (I.back) { input.back = true; I.back = false } G.step(s, input, DT); I.press = {}
          if (L && !L.wait && HD.teach[L.i]) { const Q = HD.teach[L.i]; Q.tick?.(s); if (Q.ok && s.ev.some((e) => Q.ok(e, s))) L.hit = true; if (Q.done?.(s)) L.hit = true }
          for (const e of s.ev) S.on(e, s, v, fx, look); s.ev.length = 0; if (J.intro || J.gain) break
          if (L) { lesson(L, s, DT); if (!les.current || L.fresh) { L.fresh = false; break } continue }
          if (s.over) break
          if (worded && !auto && st.current.asks < AT.length && s.t > s.dur * (AT[st.current.asks] + WINDOW)) st.current.asks++ // no quiet moment came: no word this time
          if (worded && !auto && st.current.asks < AT.length && s.t > s.dur * AT[st.current.asks] && calmNow(game, s)) { const q = wordAt(pool, used.current, `${key}:${st.current.asks}`); st.current.asks++; if (q) { used.current.push(q.id); I.held = {}; gest.current.cancel(); act.current.ask(q); break } }
        }
        if (!L && s.over) { ending += dt; if (ending > (auto ? 0.1 : 1.3) || (ending > 0.4 && Object.keys(I.press).length)) finish() } else ending = 0
      }
      setHeat(ph.current === 'play' && !s.over ? S.heat?.(s) ?? (s.combo >= 12 ? 1 : 0) : 0)
      fx.update(dt)
      g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingEnabled = false; g.clearRect(0, 0, W, H); g.save()
      if (fx.shake > 0) g.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake)
      S.draw(g, s, v, fx, look); fx.draw(g); overlay(g, J, dt, ph.current === 'play' && !s.over ? S.low?.(s) : null)
      if (L && !L.wait && ph.current === 'teach' && HD.teach[L.i]) { const Q = HD.teach[L.i], at = Q.at?.(s, v), live = !Q.hint || Q.hint(s); if (at && Q.g && live) hand(g, at[0] * W, at[1] * H, Q.g, now / 1000); if (window.__arcDebug) window.__arcHand = at && live ? { x: at[0] * W, y: at[1] * H, g: Q.g, i: L.i } : null }
      g.restore()
      grey(c, !L && !auto && s.over && !s.won, dt)
      if (fx.flash > 0) { g.globalAlpha = fx.flash; g.fillStyle = fx.fc; g.fillRect(0, 0, W, H); g.globalAlpha = 1 }
      if (ph.current !== 'intro' && !L) { const top = g.createLinearGradient(0, 0, 0, W > 860 ? 145 : 100); top.addColorStop(0, 'rgba(8,12,28,.72)'); top.addColorStop(1, 'rgba(8,12,28,0)'); g.fillStyle = top; g.fillRect(0, 0, W, W > 860 ? 145 : 100); const hk = W > 860 ? 1.45 : 1; g.save(); g.scale(hk, hk); const hv = { ...v, W: W / hk, H: H / hk }; g.save(); if (hk === 1) g.translate(0, 14); S.hud(g, s, hv, look, fx); g.restore(); text(g, Math.round(J.sc ?? s.score).toLocaleString(), hv.W / 2, 20, 22 + (J.pop || 0) * 5, (J.pop || 0) > 0.6 ? '#fff' : '#fde047'); if (!S.free) { const left = Math.max(0, Math.ceil(s.dur - s.t)); text(g, `${left}`, 14, 20, 18, left < 10 ? '#fca5a5' : '#fff', { align: 'left' }) }; g.restore() }
      // buttons: cooldown sweep and charge without a React render
      for (const b of S.btn) { const el = box.current?.querySelector(`[data-k="${b.k}"]`); if (!el) continue; const cd = b.cd?.(s), p = cd ? cd[0] / cd[1] : 0; el.style.setProperty('--cd', p.toFixed(3)); el.dataset.off = p > 0.02 || (b.n && !b.n(s)) || (b.fill && b.fill(s) < 1) ? 1 : 0; if (b.fill) el.style.setProperty('--fill', b.fill(s).toFixed(3)); if (b.show) el.style.visibility = b.show(s) ? 'visible' : 'hidden'; if (b.n) el.querySelector('i').textContent = b.n(s) }
    }
    raf = requestAnimationFrame(frame); return () => cancelAnimationFrame(raf)
  }, [G, S, fx, key, worded, pool, finish]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the lesson: each step is done once in a slowed-down round of its own ----
  function lesson(L, s, dt) {
    const Q = HD.teach[L.i]; if (!Q) return; L.t += dt
    if (L.wait) { L.wait -= dt; if (L.wait <= 0) { L.wait = 0; L.i++; L.t = 0; L.hit = false; setPraise(false); if (L.i >= HD.teach.length) { endLesson(); return } HD.teach[L.i].set?.(s); setStep(L.i) } return }
    if (L.hit) { L.wait = 0.85; setPraise(true); sfx('perfect'); return }
    if (s.over || Q.again?.(s)) { L.s = G.init('lesson', { ...opt, hard: 0 }); Q.set?.(L.s); L.fresh = true }
    if (s.hearts != null) s.hearts = Math.max(3, s.hearts); if (s.lines) s.lines = 3
  }
  const endLesson = () => { setTaught(game); les.current = null; begin(true) }
  const teach = () => { const s = G.init('lesson', { ...opt, hard: 0 }); mem.current = {}; gest.current.cancel(); inp.current = { held: {}, press: {} }; HD.teach[0].set?.(s); les.current = { s, i: 0, t: 0, wait: 0, hit: false }; setStep(0); setPraise(false); fx.l.length = 0; sfx('open'); setPhase('teach') }

  useEffect(() => { if (phase !== 'count') return; if (n <= 0) { setPhase('play'); return } sfx('tap'); const t = setTimeout(() => setN(n - 1), window.__arcAuto ? 30 : 620); return () => clearTimeout(t) }, [phase, n])
  const ask = (q) => { setWord({ ...q, at: performance.now() }); setPhase('word'); sfx('magic') }
  const begin = (known) => { if (known !== true && !window.__arcAuto && !taught(game)) { teach(); return } inp.current = { held: {}, press: {} }; gest.current.cancel(); mem.current = { hand: mem.current.hand }; fx.l.length = 0; if (worded && BEFORE.includes(game) && !window.__arcAuto) { const q = wordAt(pool, used.current, `${key}:b`); if (q) { used.current.push(q.id); ask(q); return } } sfx('open'); setN(3); setPhase('count') }
  const again = () => { done.current = false; setRes(null); fx.l.length = 0; setRound((x) => x + 1); begin(true) }
  const resume = () => { gest.current.cancel(); inp.current.back = true; ease.current = 1.1; setN(3); setPhase('count') }
  const answer = (a) => { if (!word || word.pick || performance.now() - word.at < 350) return; // a finger still busy with the game never picks an answer
     const ok = a === word.ans; saveVocab(lensGrade(vocabNow(), word, ok)); setWord({ ...word, pick: a }); sfx(ok ? 'perfect' : 'error'); if (ok) { G.boost(st.current.s); fx.light('#fde047', 0.5) } setTimeout(() => { setWord(null); resume() }, ok ? 650 : 1500) }

  // keyboard
  const act = useRef({}); act.current = { answer, begin, resume, again, ask }
  useEffect(() => {
    const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ...(S.sides ? { KeyZ: 'l', Slash: 'r', Space: 'l' } : {}), ...Object.fromEntries(S.btn.map((b) => [b.key, b.k])) }
    const down = (e) => {
      const p = ph.current
      e.stopPropagation() // the board under the game hears nothing
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); if (p === 'teach') { les.current = null; act.current.begin(true) } else if (p === 'play') { inp.current.held = {}; setPhase('pause') } else if (p === 'pause') act.current.resume(); return }
      if (p === 'intro' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); e.stopPropagation(); act.current.begin(); return }
      if (p === 'word') { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code.replace('Numpad', 'Digit')); if (i >= 0) { e.preventDefault(); e.stopPropagation(); box.current?.querySelectorAll('[data-word]')[i]?.click() } return }
      if (p !== 'play' && p !== 'teach') return
      const k = MAP[e.code]
      if (S.sides && (e.code === 'KeyN' || e.code === 'KeyM')) { e.preventDefault(); if (!e.repeat) inp.current.press.n = e.code === 'KeyN' ? -1 : 1; return }
      if (k) { if (!e.repeat) inp.current.press[k] = 1; inp.current.held[k] = 1 } else return
      e.preventDefault(); e.stopPropagation()
    }
    const up = (e) => { const k = MAP[e.code]; if (k) delete inp.current.held[k] }
    const blur = () => { inp.current.held = {}; gest.current.cancel(); if (ph.current === 'play' && !window.__arcAuto) setPhase('pause') }
    window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true); window.addEventListener('blur', blur); document.addEventListener('visibilitychange', blur)
    return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); window.removeEventListener('blur', blur); document.removeEventListener('visibilitychange', blur) }
  }, [S])
  const pt = (e) => { const r = cv.current.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r.height / r.width] }
  const live = () => ph.current === 'play' || ph.current === 'teach', only = useRef(null) // the first finger plays; a second one is ignored, except where each thumb has its own half (S.sides)
  const thumbs = useRef(new Map()), sides = () => { const h = inp.current.held, on = [...thumbs.current.values()]; for (const k of ['l', 'r']) if (on.includes(k)) h[k] = 1; else delete h[k] }
  const pad = {
    onPointerDown: (e) => { e.preventDefault(); if (S.sides && live()) { e.currentTarget.setPointerCapture?.(e.pointerId); thumbs.current.set(e.pointerId, pt(e)[0] < 0.5 ? 'l' : 'r'); sides() } if (!live() || only.current != null) return; only.current = e.pointerId; e.currentTarget.setPointerCapture?.(e.pointerId); const [x, y, ar] = pt(e); gest.current.down(x, y, performance.now(), ar) },
    onPointerMove: (e) => { if (e.pointerId === only.current) { const [x, y] = pt(e); gest.current.move(x, y, performance.now()) } },
    onPointerUp: (e) => { if (S.sides) { thumbs.current.delete(e.pointerId); sides() } if (e.pointerId === only.current) { only.current = null; gest.current.up(performance.now()) } }, onPointerCancel: (e) => { if (S.sides) { thumbs.current.delete(e.pointerId); sides() } if (e.pointerId === only.current) { only.current = null; gest.current.cancel() } }, onContextMenu: (e) => e.preventDefault(),
  }
  // a card: a tap does it
  const card = (b) => ({
    onPointerDown: (e) => { e.preventDefault(); if (!live()) return; e.currentTarget.setPointerCapture?.(e.pointerId); e.currentTarget.dataset.on = 1; inp.current.press[b.k] = 1; if (b.hold) inp.current.held[b.k] = 1 },
    onPointerUp: (e) => { delete e.currentTarget.dataset.on; if (b.hold) delete inp.current.held[b.k] },
    onPointerCancel: (e) => { delete e.currentTarget.dataset.on; if (b.hold) delete inp.current.held[b.k] }, onContextMenu: (e) => e.preventDefault(),
  })
  const cards = (HD.cards || []).map((k) => S.btn.find((b) => b.k === k)), keysOnly = S.btn.filter((b) => !cards.includes(b))
  const KEYTXT = { Space: 'Space', ShiftLeft: 'Shift', ArrowUp: '↑', ArrowDown: '↓' }, kname = (k) => KEYTXT[k] || k.replace('Key', '')
  return createPortal(
    <div ref={box} className="arc" data-testid="arcade" data-game={game} data-phase={phase} data-cards={cards.length > 1 ? 'row' : cards.length ? 'one' : 'none'}>
      <div className="arc-view">
        <canvas ref={cv} className="arc-canvas" data-testid="arc-canvas"
          {...pad} />
        {phase !== 'intro' && phase !== 'end' && phase !== 'teach' && <button type="button" className="arc-pause" onClick={() => { if (phase === 'play') { inp.current.held = {}; setPhase('pause') } }} aria-label="พัก" data-testid="arc-pause">❚❚</button>}
        {phase === 'count' && <div className="arc-count" key={n}>{n || 'GO!'}</div>}
        {phase === 'intro' && <div className="arc-card" data-testid="arc-intro">
          <div className="arc-snd"><SoundBtns id="arc-snd" className="" size={22} /></div>
          <h3>{S.th}{practice && !stage && <em>Endless</em>}</h3>
          <ul className="arc-moves">{HD.teach.map((q) => <li key={q.t}><i className={`arc-g arc-g-${q.g || 'eye'}`} aria-hidden /><span>{q.t}{q.k && <kbd>{q.k}</kbd>}</span></li>)}</ul>
          <details className="arc-tips"><summary>Tips</summary>{S.how.map((h) => <p key={h}>{h}</p>)}</details>
          {stage && <ul className="arc-stage" data-testid="arc-stage"><li><b>{stage.tx}</b></li><li>{stage.law}</li><li>★ {stage.mission.th}</li></ul>}
          <p className="arc-gain"><Dots>{stage ? 'ผ่านแล้วได้ดาว ของตามเกรด และลุ้นเศษอุปกรณ์' : practice ? 'เล่นได้ไม่จำกัด ผ่านแล้วมีโอกาสได้เศษอุปกรณ์ทุกรอบ' : gain || 'เล่นเก่งได้โบนัส · ข้ามได้ผลปกติ'}{record?.best ? ` · สถิติ ${record.best}${record.grade ? ` (${record.grade})` : ''}` : ''}</Dots></p>
          <div className="arc-row"><button type="button" className="px-btn" onClick={() => onDone(null)} data-testid="arc-skip">{practice ? 'ปิด' : skipText}</button><button type="button" className="px-btn ready" onClick={() => begin()} data-testid="arc-start">{taught(game) ? 'START' : 'START (สอนก่อนเล่น)'}</button></div>
          {taught(game) && <button type="button" className="arc-relearn" onClick={teach} data-testid="arc-relearn">ลองวิธีเล่นอีกครั้ง</button>}
        </div>}
        {phase === 'teach' && <div className="arc-teach" data-testid="arc-teach" data-step={step} data-ok={praise ? 1 : 0}><div className="arc-dots">{HD.teach.map((q, i) => <i key={q.t} data-on={i < step || (i === step && praise) ? 1 : 0} data-now={i === step ? 1 : 0} />)}</div><b key={`${step}${praise}`}>{praise ? 'เยี่ยม!' : HD.teach[step]?.t}</b>{!praise && HD.teach[step]?.k && <kbd>{HD.teach[step].k}</kbd>}<button type="button" onClick={() => { les.current = null; setTaught(game); begin(true) }} data-testid="arc-teach-skip">ข้ามการสอน</button></div>}
        {phase === 'pause' && <div className="arc-card" data-testid="arc-paused"><h3>PAUSED</h3><div className="arc-snd in"><SoundBtns id="arc-snd" className="" size={24} /></div><div className="arc-row"><button type="button" className="px-btn" onClick={() => onDone(null)} data-testid="arc-quit">{practice ? 'เลิกเล่น' : quitText}</button><button type="button" className="px-btn ready" onClick={resume} data-testid="arc-resume">CONTINUE</button></div></div>}
        {phase === 'word' && word && <div className="arc-card arc-word" data-testid="arc-word"><small>ตอบถูกได้พลังพิเศษ</small><b lang={word.rev ? undefined : word.lang}>{word.show}</b>
          <div className="arc-opts">{word.opts.map((o, i) => <button key={o} type="button" data-word data-ok={o === word.ans ? 1 : 0} className={`px-btn ${word.pick ? (o === word.ans ? 'good' : o === word.pick ? 'bad' : '') : ''}`} onClick={() => answer(o)}><kbd>{i + 1}</kbd>{o}</button>)}</div></div>}
        {phase === 'end' && res && <div className="arc-card arc-end" data-testid="arc-end" data-q={res.q.toFixed(3)} ref={(el) => { if (el && !el.dataset.fin) { el.dataset.fin = 1; const st = el.querySelector('.pl-star'); if (st) starsIn(st, 9, 0.7); const w8 = countUp(el, ':scope > p', calm); el.style.setProperty('--slam', `${w8}s`); finale(el, { wait: w8, won: res.won ?? res.q >= 0.35, calm }) } }}>
          <div className="arc-grade" style={{ color: TONE[res.grade] }}>{res.grade}</div><b className="arc-score">{res.score.toLocaleString()}{res.fresh && <em>NEW RECORD!</em>}</b>
          {res.lines.map((l) => <p key={l}>{l}</p>)}
          {stage && <p>{!(res.won ?? res.q >= 0.35) ? '★' : stage.mission.done(st.current.s) ? '✓' : '✗'} ภารกิจ: {stage.mission.th}{!(res.won ?? res.q >= 0.35) ? ' (นับเมื่อผ่านด่าน)' : ''}</p>}
          {res.got && <div className="pl-got" data-testid="pl-got">{res.got.fresh > 0 && <p className="pl-star"><span>{Array.from({ length: res.got.fresh }, (_, i) => <i key={i}>★</i>)}</span> ได้ดาวใหม่ {res.got.fresh} ดวง</p>}{res.got.shards != null && <div className={`pl-drop${res.got.shards ? ' on' : ''}`} data-testid="pl-drop" data-n={res.got.shards} data-t={res.got.shards >= 5 ? 3 : res.got.shards >= 3 ? 2 : res.got.shards ? 1 : 0}><Emo e="💠" size={40} /><div><b>{res.got.shards ? `+${res.got.shards}` : 'NO DROP'}</b><span>{res.got.shards ? `เศษอุปกรณ์ · มีทั้งหมด ${res.got.total.toLocaleString()}` : res.got.won ? 'รอบนี้เศษอุปกรณ์ไม่ดรอป เล่นอีกได้ไม่จำกัด' : 'ต้องผ่านก่อน เศษอุปกรณ์ถึงจะมีโอกาสดรอป'}</span></div></div>}<div className="pl-gots">{res.got.rows.map(([e, t]) => <span key={t}><Emo e={e} size={28} /><i>{t}</i></span>)}</div><small>{res.got.rows.length ? `ของอื่นวันนี้เก็บได้อีก ${res.got.left} รอบ · เศษอุปกรณ์ไม่จำกัด` : 'ของอื่นวันนี้เก็บครบแล้ว · เศษอุปกรณ์ยังได้ทุกรอบ'}</small></div>}
          <div className="arc-row">{practice ? <><button type="button" className="px-btn" onClick={() => onDone(res)} data-testid="arc-done">CLOSE</button><button type="button" className="px-btn ready" onClick={again} data-testid="arc-again">PLAY AGAIN</button></> : <button type="button" className="px-btn ready" onClick={() => onDone(res)} data-testid="arc-done">CLAIM</button>}</div>
        </div>}
      </div>
      {cards.length > 0 && <div className="arc-cards" data-live={phase === 'play' || phase === 'teach' ? 1 : 0} data-hint={phase === 'teach' && HD.teach[step]?.g === 'card' ? 1 : 0}>{cards.map((b) => <button key={b.k} type="button" data-k={b.k} data-testid={`arc-b-${b.k}`} {...card(b)}><Emo e={b.e} size={cards.length > 1 ? 34 : 38} /><span>{b.th}</span><kbd>{kname(b.key)}</kbd>{b.n && <i />}</button>)}</div>}
      {keysOnly.length > 0 && phase !== 'intro' && <div className="arc-legend" aria-hidden>{S.pad && <span><kbd>{{ lr: '← →', x4: '← ↑ ↓ →' }[S.pad]}</kbd> {game === 'angler' ? 'เล็ง' : 'เดิน'}</span>}{keysOnly.map((b) => <span key={b.k}><kbd>{kname(b.key)}</kbd> {b.th}</span>)}</div>}
    </div>, document.body)
}
