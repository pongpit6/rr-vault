import { useContext, useEffect, useRef, useState } from 'react'
import { PxIcon } from '../px'
import { useStore } from '../../store'
import { sfx } from '../../lib/sfx'
import { todayISO } from '../../lib/format'
import { grade } from '../../lib/vocab'
import { BLOCK } from '../../lib/learn/day'
import { finishCheck, finishPart, logDay, noteAnswer, week, withLearn, learnOf } from '../../lib/learn/state'
import { hush } from '../../lib/learn/voice'
import { Ctx, KeyOf, LetterStep, NoEar, Question, Rule, Story, Talk, Tx, WordStep } from './Steps'

/* One sitting: step after step, the answer told at once, what was wrong asked again at the end. Every answer is saved as it is given. */

const V = () => useStore.getState().items.vocab?.data || {}
const KEY = 'lq-learn-sitting'
/** a short mark of what a thing was made from: lessons or an exam that were corrected meanwhile do not go on with old questions */
export const sigOf = (x) => { let h = 5381; const s = JSON.stringify(x) || ''; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) | 0; return `${s.length}.${h >>> 0}` }
/** a sitting that was left in the middle waits on this device until the end of the day; it is gone when he begins at another step or the lessons changed (sig) */
export const keepSitting = (x) => { try { if (x) localStorage.setItem(KEY, JSON.stringify(x)); else localStorage.removeItem(KEY) } catch { /* private window */ } }
export const keptSitting = (lang, sig) => { try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); return x && x.lang === lang && x.sig === sig && x.d === todayISO() && x.steps?.length > x.i ? x : null } catch { return null } }

/** a button that has the focus answers Enter and Space by itself */
export const onControl = (e) => !!e.target.closest?.('button:not(:disabled), a[href], summary, select, [role=button]')
export default function Run({ H, ses, onClose, onDone }) {
  const { lang } = useContext(Ctx), [i, setI] = useState(ses.i || 0), [steps, setSteps] = useState(ses.steps), [done, setDone] = useState(null), [rules, setRules] = useState(null), score = useRef(ses.score || { right: 0, total: 0, words: [], t0: Date.now(), check: {} }), box = useRef(null)
  const s = steps[i]
  const save = (v) => H.saveVocab(v)
  useEffect(() => { const w = s?.t === 'word' ? s.w.wid : null; if (w && !score.current.words.includes(w)) score.current.words.push(w) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { box.current?.scrollTo?.(0, 0); if (ses.kind !== 'zero') keepSitting({ ...ses, sig: H.sig, steps, i, d: todayISO(), score: score.current }) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => hush(), [])
  useEffect(() => { const t = setTimeout(() => { if (document.activeElement === document.body) document.querySelector('.ln')?.focus({ preventScroll: true }) }, 30); return () => clearTimeout(t) }, [i, done]) // the button that had the focus is gone: the window keeps it
  const born = useRef(0); useEffect(() => { born.current = Date.now() }, [i, done]) // a double tap must not run into the next button, which stands in the same place
  const answer = (ok, given) => {
    if (done || Date.now() - born.current < 260) return; hush(); setDone({ ok, given }); sfx(ok ? 'note1' : 'tap_miss'); const q = s.q, c = score.current
    if (!s.again) { c.total++; if (ok) c.right++; let v = V(); if (q.wid && !q.wid.includes(':zero-')) { v = grade(v, q.wid, ok, todayISO(), q.k === 'choose' && q.big === 2 || q.k === 'listen' ? null : 'use'); if (!c.words.includes(q.wid) && !q.wid.includes(':char:')) c.words.push(q.wid) } v = noteAnswer(v, lang, q, ok)
      if (s.check) { const k = (c.check[s.check] ||= { r: 0, n: 0 }); k.n++; if (ok) k.r++; if (!steps.slice(i + 1).some((x) => x.check === s.check && !x.again)) v = finishCheck(v, lang, s.check, k.r, k.n) } save(v) }
    const all = !ok && (s.again || 0) < 2 ? [...steps, { ...s, again: (s.again || 0) + 1, ends: undefined, check: undefined }] : steps; if (all !== steps) setSteps(all)
    if (ses.kind !== 'zero' && !s.ends && i + 1 < all.length) keepSitting({ ...ses, sig: H.sig, steps: all, i: i + 1, d: todayISO(), score: score.current }) // left now: the answer given is not asked again
  }
  const next = () => {
    if (Date.now() - born.current < 260) return; hush(); setRules(null)
    if (s.ends && !s.again) { const l = H.path.LESSONS.find((x) => x.id === s.ends.id); if (l) save(finishPart(V(), lang, l, s.ends.part, score.current.total ? Math.round((score.current.right / score.current.total) * 100) : null)) }
    if (s.t === 'story') { const v = V(); save(withLearn(v, lang, { read: { ...(learnOf(v, lang).read || {}), [s.st.id]: learnOf(v, lang).read?.[s.st.id] || todayISO() } })) }
    if (i + 1 < steps.length) { sfx('tap'); setDone(null); setI(i + 1); return }
    const c = score.current, min = Math.max(1, Math.round((Date.now() - c.t0) / 60000)); keepSitting(null); let v = logDay(V(), lang, { right: c.right, total: c.total, min: Math.min(min, 90) }); if (ses.kind === 'zero') v = withLearn(v, lang, { zero: todayISO() }); save(v)
    // ten answers are a round, as the word practice always counted them
    if (c.total) { const rounds = Math.max(1, Math.round(c.total / 10)); for (let k = 0; k < rounds; k++) H.vocabRound(k ? 0 : c.right, k ? 0 : c.total) }
    sfx('levelup'); onDone({ ...c, min, ses })
  }
  // Enter goes on, Space hears again
  useEffect(() => { const f = (e) => { if (e.target.tagName === 'INPUT' && !e.target.disabled) return; if (onControl(e)) return; if (e.key === 'Enter' && (s?.t !== 'q' || done)) { e.preventDefault(); next() } else if (e.key === ' ') { const p = box.current?.querySelector('[data-testid=q-play],[data-testid=ear],[data-testid=talk-play],[data-testid=story-play]'); if (p) { e.preventDefault(); p.click() } } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }) // eslint-disable-line react-hooks/exhaustive-deps
  const src = s?.q?.src && H.path?.LESSONS.find((l) => l.id === s.q.src)
  if (!s) return null
  return <div className="ln-run" data-testid="learn-run" data-i={i} data-n={steps.length}>
    <header><button type="button" onClick={onClose} aria-label="พักไว้ก่อน" data-testid="run-x"><PxIcon name="X" size={22} /></button><div className="ln-bar"><i style={{ width: `${(i / steps.length) * 100}%` }} /></div><small>{s.again ? 'ลองอีกครั้ง' : BLOCK[s.b] || ''}</small></header>
    <main ref={box} key={i}>{s.t === 'word' ? <WordStep w={s.w} /> : s.t === 'letter' ? <LetterStep it={s.it} /> : s.t === 'rule' ? <Rule g={s.g} /> : s.t === 'talk' ? <Talk lines={s.lines} quiet={s.quiet} /> : s.t === 'story' ? <Story st={s.st} /> : <Question q={s.q} done={done} onAnswer={answer} />}</main>
    <footer data-r={done ? (done.ok ? 'yes' : 'no') : undefined}>
      {s.t === 'q' ? done ? <><div className="ln-tell" data-testid="tell" aria-live="polite"><b>{done.ok ? 'ถูกต้อง' : 'คำตอบที่ถูก'}</b>{!done.ok && <p><KeyOf q={s.q} /></p>}{(s.q.th || s.q.line) && s.q.k !== 'choose' && <p className="th">{s.q.line ? <><Tx t={s.q.line} /> · </> : null}{s.q.th}</p>}{s.q.word?.ex && <p className="th"><Tx t={s.q.word.ex} />{s.q.word.exTh ? ` · ${s.q.word.exTh}` : ''}</p>}{s.q.why && <p>{s.q.why}</p>}{!done.ok && src && <button type="button" className="ln-link" onClick={() => setRules(src)} data-testid="see-rules">ดูหลักของเรื่องนี้</button>}</div><button type="button" className="ln-go" onClick={next} data-testid="run-next">ต่อไป</button></>
        : <div className="ln-row"><button type="button" className="ln-link" onClick={() => answer(false, null)} data-testid="dont-know">ยังไม่รู้ ขอดูคำตอบ</button><NoEar q={s.q} /></div>
        : <button type="button" className="ln-go" onClick={next} data-testid="run-next">{s.t === 'talk' ? 'พร้อมตอบแล้ว' : s.t === 'story' ? 'อ่านจบแล้ว' : 'เข้าใจแล้ว'}</button>}
    </footer>
    {rules && <div className="ln-over" role="dialog" aria-modal="true" data-testid="rules"><div><header><b>{rules.title}</b><button type="button" onClick={() => setRules(null)} aria-label="ปิด"><PxIcon name="X" size={20} /></button></header>{rules.body.grammar.map((g, k) => <Rule key={k} g={g} />)}</div></div>}
  </div>
}
/** the end of a sitting: what he can do now, in words, not only in points */
export function Done({ H, res, onMore, onClose }) {
  const { lang } = useContext(Ctx), v = H.vocab || {}, { ses } = res, W = week(v, lang), ls = (ses.parts || []).map((p) => H.path.LESSONS.find((l) => l.id === p.id)).filter(Boolean), goal = ses.goal || ls[0]?.goal
  return <div className="ln-done" data-testid="learn-done"><PxIcon name={ses.kind === 'repair' ? 'Wrench' : 'GraduationCap'} size={64} /><h1>{ses.kind === 'short' ? 'วันนี้ไม่ขาดแล้ว' : 'เก่งมาก จบแล้ว'}</h1>{goal && <p>{ses.kind === 'zero' ? 'ตอนนี้คุณทำได้แล้ว: ' : 'กำลังฝึก: '}{goal}</p>}
    <div className="ln-three"><div><b>{res.right}/{res.total}</b><small>ตอบถูกครั้งแรก</small></div><div><b>{res.words.length}</b><small>คำที่ฝึก</small></div><div><b>{res.min}</b><small>นาที</small></div></div>
    <div className="ln-week" aria-label="เจ็ดวันล่าสุด">{W.map((d) => <i key={d.d} data-on={d.on || undefined} title={d.d} />)}</div>{ses.left > 0 && <p className="ln-note">คำเก่าที่เหลือ {ses.left} คำจะทยอยกลับมาเอง ไม่ต้องเร่ง</p>}
    <button type="button" className="ln-go" onClick={onClose} data-testid="done-ok">เสร็จแล้ว</button><button type="button" className="ln-link" onClick={onMore} data-testid="done-more">เรียนต่ออีกหน่อย</button></div>
}
