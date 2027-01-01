import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { PxIcon } from '../px'
import { liveVocab, ownerOf } from '../../store'
import { sfx } from '../../lib/sfx'
import { todayISO } from '../../lib/format'
import { CAN, SKILLS, withLearn } from '../../lib/learn/state'
import { EX_N, examOf, examPaper, finishExam, freshLeft, loadExam, placeAnswer, placeBank, placeBegin, placeNext, placeResult } from '../../lib/learn/test'
import { hush } from '../../lib/learn/voice'
import { onControl, sigOf } from './Run'
import { Ctx, Ear, KeyOf, NoEar, Question, Tx } from './Steps'

/* Where to begin (short, up and down), the exam of a step (questions that stand in no lesson) and "did it stay". No answer is told before the end. */

const V = () => liveVocab()
/** sure: a choice counts only after "next", so a slip of the finger costs nothing */
function Sheet({ n, of, q, onAnswer, onClose, onStop, stop, onMute, sure = false }) {
  const born = useRef(0), [took, setTook] = useState(null), [pick, setPick] = useState(null); useEffect(() => { setTook(null); setPick(null); born.current = Date.now() }, [q.key]); const soft = sure && !!q.o
  const answer = (ok, given) => { if (took || Date.now() - born.current < 200) return; hush(); setTook({ ok, given }); sfx('tap'); setTimeout(() => onAnswer(ok, given), soft ? 60 : 240) }
  useEffect(() => { if (!pick || took) return; const f = (e) => { if (onControl(e) && !e.target.closest('.ln-opts')) return; if (e.key === 'Enter') { e.preventDefault(); answer(pick.ok, pick.given) } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="ln-run" data-testid="test-run" data-n={n}><header><button type="button" onClick={onClose} aria-label="ออก" data-testid="test-x"><PxIcon name="X" size={22} /></button><div className="ln-bar"><i style={{ width: `${(n / of) * 100}%` }} /></div><small>{n + 1}/{of}</small></header><main key={q.key}><Question q={q} done={took || pick} onAnswer={soft ? (ok, given) => { sfx('tap'); setPick({ ok, given }) } : answer} soft={soft && !took} feedback={false} /></main>
    <footer>{soft && <button type="button" className="ln-go" disabled={!pick || !!took} onClick={() => answer(pick.ok, pick.given)} data-testid="test-next">{n + 1 < of ? 'ต่อไป' : 'ส่งคำตอบ'}</button>}<div className="ln-row"><button type="button" className="ln-link" onClick={() => answer(false, null)} data-testid="dont-know">ไม่รู้ ข้ามข้อนี้</button>{onMute && <NoEar q={q} onMute={onMute} />}</div>{onStop && <button type="button" className="ln-link" onClick={onStop} data-testid="test-stop">{stop}</button>}</footer></div>
}
const Side = ({ k, n, of, warn }) => <div className="ln-side" data-warn={warn || undefined}><span>{SKILLS[k]}</span><div className="ln-bar"><i style={{ width: `${(n / of) * 100}%` }} /></div><b>{n}/{of}</b></div>

/** before anything is asked: does he hear it? Only what was heard to sound is measured */
export function Place(p) {
  const { lang, voice: may, heard, mute, muted } = useContext(Ctx), [on, setOn] = useState(null)
  if (on !== null || !may) return <Places {...p} ear={on ?? false} />
  return <div className="ln-page" data-testid="place-door"><PxIcon name="Volume2" size={56} /><h1>ได้ยินเสียงไหม</h1><p>มีบางข้อที่ต้องฟัง ถ้ายังไม่ได้ยิน ลองกดฟังอีกครั้งหรือเพิ่มเสียงเครื่อง</p><Ear lines={[HELLO[lang]]} auto big id="place-ear" /><button type="button" className="ln-go" disabled={!heard} onClick={() => setOn(true)} data-testid="place-hear">ได้ยิน เริ่มวัดเลย</button><button type="button" className="ln-link" onClick={() => { mute(); setOn(false) }} data-testid="place-mute">ไม่ได้ยิน ข้ามข้อฟัง</button><button type="button" className="ln-link" onClick={p.onClose}>{muted ? 'กลับ' : 'ไว้ก่อน'}</button></div>
}
function Places({ H, ear: voice, onClose, onPick, onSet }) {
  const { lang } = useContext(Ctx), [B] = useState(() => placeBank(H.path, lang, voice)), [P, setP] = useState(() => placeBegin(2, voice)), [stop, setStop] = useState(false), nx = useMemo(() => (stop ? null : placeNext(P, B)), [P, B, stop]), max = Object.keys(P.at).length * 5
  if (nx) return <Sheet key={nx.x.key} n={P.n} of={max} q={nx.x} onClose={onClose} onMute={() => setP((p) => { const { l, ...at } = p.at; return { ...p, at, n: p.n - (l?.n || 0) } })} onAnswer={(ok) => setP(placeAnswer(P, nx.k, nx.x.key, ok))} onStop={P.n >= 4 ? () => setStop(true) : null} stop="พอแค่นี้ ดูผล" />
  const R = placeResult(P)
  return <div className="ln-page" data-testid="place-result" data-sec={R.sec}><h1>เริ่มที่ขั้น {R.sec} น่าจะพอดี</h1><p>{CAN[R.sec].join(' · ')}</p><div className="ln-card">{Object.entries(R.prof).map(([k, n]) => <Side key={k} k={k} n={n} of={4} />)}{!P.at.l && <p className="ln-note">รอบนี้ยังไม่ได้วัดการฟัง</p>}</div><p className="ln-note">ผลนี้บอกแค่จุดเริ่มที่เหมาะ จาก {P.n} ข้อ เปลี่ยนขั้นเองได้ตลอดในหน้าตั้งค่า</p><button type="button" className="ln-go" onClick={() => onSet(R.sec, R.prof)} data-testid="place-ok">เริ่มที่ขั้น {R.sec}</button><button type="button" className="ln-link" onClick={onPick} data-testid="place-pick">ขอเลือกขั้นเอง</button></div>
}

const HELLO = { en: 'Hello. Nice to meet you.', ja: 'こんにちは。はじめまして。', zh: '你好，很高兴认识你。', ko: '안녕하세요. 만나서 반가워요.' }
const KEEP = 'lq-learn-exam'
/** the voice is gone (another device setting, a phone that refuses): the ear leaves the paper, it is never scored by reading. */
const noEar = (r) => { const on = (x) => (x.skill || x.k) !== 'l', qs = r.qs.filter(on), a = r.a.filter(on); return { ...r, qs, a } }
const kept = (lang, sec, keep, sig) => { try { const x = JSON.parse(localStorage.getItem(KEEP) || 'null'); return x && x.lang === lang && x.sec === sec && x.sig === sig && !!x.keep === keep && x.at > Date.now() - 3 * 864e5 ? x : null } catch { return null } }
const put = (x) => { try { if (x) localStorage.setItem(KEEP, JSON.stringify(x)); else localStorage.removeItem(KEEP) } catch { /* private window */ } }
export function Exam({ H, sec, keep = false, onClose, onRepair, onNext }) {
  const { lang, heard: voice, voice: may, mute, muted } = useContext(Ctx), [bank, setBank] = useState(null), [run, setRun] = useState(null), [res, setRes] = useState(null), [see, setSee] = useState(false)
  useEffect(() => { let on = true; loadExam(lang, sec).then((b) => on && setBank(b)); return () => { on = false } }, [lang, sec])
  const owner = ownerOf(), sig = useMemo(() => bank && `${owner}|${sigOf(bank)}`, [bank, owner]), kp = useMemo(() => sig && kept(lang, sec, keep, sig), [lang, sec, keep, sig]), old = kp && !voice ? noEar(kp) : kp, E = examOf(H.vocab || {}, lang, sec)
  const finish = (r) => { put(null); const { v, R } = finishExam(V(), lang, sec, r.a.map(({ k, ok: o, key }) => ({ k, ok: o, key })), { keep, path: H.path }); H.saveVocab(v); H.vocabRound(R.total, R.n); sfx(R.ok ? 'fanfare' : 'heal'); setRes({ R, run: r }) }
  const go = (r) => (r.a.length >= r.qs.length ? finish(r) : setRun(r)) // all that is left was for the ear: then it is over
  useEffect(() => { if (run && !res && !voice && run.qs.some((x) => x.skill === 'l')) go(noEar(run)) }, [run, voice, res]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!bank) return <div className="ln-page"><p>กำลังเตรียมข้อสอบ…</p></div>
  if (res) return <Result res={res} sec={sec} keep={keep} see={see} setSee={setSee} onClose={onClose} onRepair={onRepair} onNext={onNext} onAgain={() => { setRes(null); setRun({ qs: examPaper(bank, V(), lang, sec, { voice, keep }), a: [] }) }} />
  if (run) { const q = run.qs[run.a.length]
    return <Sheet key={q.key} sure n={run.a.length} of={run.qs.length} q={q} onClose={() => { put({ lang, sec, keep, sig, ...run, at: Date.now() }); onClose() }} onAnswer={(ok, given) => { const a = [...run.a, { k: q.skill, ok, key: q.key, given }], r = { ...run, a }; if (a.length < run.qs.length) { setRun(r); put({ lang, sec, keep, sig, ...r, at: Date.now() }); return } finish(r) }} /> }
  const n = keep ? 12 : voice ? 32 : 24, need = keep ? Math.ceil(n * .75) : voice ? 26 : 20
  return <div className="ln-page" data-testid="exam-door"><PxIcon name={keep ? 'Lightbulb' : 'Trophy'} size={56} /><h1>{keep ? `ยังจำขั้น ${sec} ได้ไหม` : `สอบจบขั้น ${sec}`}</h1><p>{keep ? 'ผ่านมาอย่างน้อยหนึ่งสัปดาห์แล้ว ลองอีก 12 ข้อใหม่ ถ้าลืมตรงไหนเราจะกลับไปทวนเฉพาะตรงนั้น ไม่มีอะไรถูกลดขั้น' : 'ข้อใหม่ทั้งหมด ไม่ซ้ำกับแบบฝึกในบทเรียน เพื่อดูว่าใช้ได้จริงในเรื่องที่ไม่เคยเจอ'}</p>
    <ul className="ln-card"><li>{n} ข้อ ราว {keep ? 4 : 10} นาที พักแล้วกลับมาทำต่อได้ภายใน 3 วัน</li><li>ผ่านเมื่อถูก {need} ข้อขึ้นไป{keep ? '' : ` และทุกด้านได้อย่างน้อย 6 จาก ${EX_N}`}</li>{!may && <li>{muted ? 'รอบนี้ยังไม่วัดการฟัง' : 'เครื่องนี้ไม่มีเสียงภาษานี้ จึงยังไม่วัดการฟัง'}</li>}{may && !old && <li>{voice ? 'มีข้อฟัง ลองเสียงก่อนได้' : 'ถ้าอยากวัดการฟังด้วย กดฟังก่อน ได้ยินเสียงแล้วข้อฟังจะเพิ่มเข้ามา'} <span className="ln-row"><Ear lines={[HELLO[lang]]} auto id="exam-ear" /><button type="button" className="ln-link in" onClick={mute} data-testid="exam-mute">ไม่ได้ยิน หรือตอนนี้ฟังไม่ได้</button></span></li>}{!keep && <li>{freshLeft(bank, H.vocab || {}, lang, sec) > 0 ? `ยังมีข้อใหม่ที่ไม่เคยเห็นอีก ${freshLeft(bank, H.vocab || {}, lang, sec)} ชุด` : 'เคยเห็นครบทุกชุดแล้ว รอบนี้จะเป็นชุดที่ผ่านมานานที่สุด'}</li>}{E.log?.filter((x) => !x.keep).slice(-1).map((x) => <li key="l">ครั้งล่าสุด {x.t}/{x.n}</li>)}</ul>
    {old ? <><button type="button" className="ln-go" onClick={() => go({ qs: old.qs, a: old.a })} data-testid="exam-resume">{old.a.length < old.qs.length ? `ทำต่อจากข้อ ${old.a.length + 1}` : 'ดูผล'}</button><button type="button" className="ln-link" onClick={() => { put(null); setRun({ qs: examPaper(bank, V(), lang, sec, { voice, keep }), a: [] }) }}>เริ่มใหม่</button></> : <button type="button" className="ln-go" onClick={() => setRun({ qs: examPaper(bank, V(), lang, sec, { voice, keep }), a: [] })} data-testid="exam-go">เริ่มสอบ</button>}<button type="button" className="ln-link" onClick={onClose} data-testid="exam-later">ไว้ก่อน</button></div>
}
function Result({ res: { R, run }, sec, keep, see, setSee, onClose, onRepair, onNext, onAgain }) {
  const ks = Object.keys(R.side), worst = [...ks].sort((a, b) => R.side[a].ok / R.side[a].n - R.side[b].ok / R.side[b].n)[0], bad = run.qs.map((q, i) => [q, run.a[i]]).filter(([, a]) => !a.ok), fix = R.weak[0] || worst
  return <div className="ln-page" data-testid="exam-result" data-ok={R.ok || undefined}><PxIcon name={R.ok ? 'Trophy' : 'BookOpen'} size={56} /><h1>{R.ok ? (keep ? 'ยังอยู่ครบ จำได้ดี' : sec < 4 ? `ผ่านขั้น ${sec} แล้ว` : 'จบครบทั้ง 4 ขั้นแล้ว') : R.weak.length === 1 ? `เกือบแล้ว ขาดแค่ด้าน${SKILLS[R.weak[0]]}` : 'ยังไม่ถึงเกณฑ์ แต่รู้แล้วว่าต้องซ่อมตรงไหน'}</h1><p>ถูก {R.total} จาก {R.n} ข้อ (เกณฑ์ {R.need}){!R.ear && !keep ? ' · ยังไม่ได้วัดการฟัง' : ''}</p>
    <div className="ln-card">{ks.map((k) => <Side key={k} k={k} n={R.side[k].ok} of={R.side[k].n} warn={R.weak.includes(k)} />)}</div><p className="ln-note">บอกความพร้อมในบทเรียนนี้เท่านั้น ไม่ใช่ใบรับรองระดับภาษา</p>
    {R.ok ? <button type="button" className="ln-go" onClick={onNext} data-testid="exam-next">{keep || sec >= 4 ? 'กลับหน้าเรียน' : `ไปขั้น ${sec + 1}`}</button> : <button type="button" className="ln-go" onClick={() => onRepair(sec, fix)} data-testid="exam-fix">ซ่อมด้าน{SKILLS[fix]} 10 นาที</button>}
    {bad.length > 0 && <button type="button" className="ln-link" onClick={() => setSee(!see)} data-testid="exam-see">{see ? 'ซ่อนข้อที่พลาด' : `ดูข้อที่พลาด ${bad.length} ข้อ`}</button>}{see && <div className="ln-bad">{bad.map(([q], i) => <div key={i} className="ln-card">{q.text && <div className="ln-paper"><Tx t={q.text} /></div>}{q.say && <div className="ln-paper"><Tx t={(Array.isArray(q.say) ? q.say : [q.say]).join('\n')} /></div>}<p><Tx t={q.q} /></p>{q.sub && <small>{q.sub}</small>}<p className="ok"><KeyOf q={q} /></p>{q.why && <small>{q.why}</small>}</div>)}</div>}
    {!R.ok && !keep && <button type="button" className="ln-link" onClick={onAgain} data-testid="exam-again">ลองชุดใหม่ตอนนี้เลย</button>}<button type="button" className="ln-link" onClick={onClose}>กลับหน้าเรียน</button></div>
}
export const beginAt = (v, lang, sec, how, prof) => withLearn(v, lang, { on: v?.learn?.[lang]?.on || todayISO(), how, sec, ...(prof ? { prof } : {}) })
