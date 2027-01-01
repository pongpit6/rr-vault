import { createContext, lazy, Suspense, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { PxIcon } from '../px'
import { rubyParts, rubyPlain, isRight, keyOf } from '../../lib/course'
import { hush, readAloud } from '../../lib/learn/voice'
import { laid, sound } from '../../lib/learn/ask'
import { sfx } from '../../lib/sfx'
const WritePad = lazy(() => import('../WriteKit').then((m) => ({ default: m.WritePad })))

/* The single steps of a sitting. One job on each screen, the large button under the thumb. */

/** set = the learner's switches, lang, voice = is there a voice, rules = open the grammar of a lesson */
export const Ctx = createContext({ set: {}, lang: 'en', voice: true })
/** a marked line with its small reading above it, when the switch is on */
export function Tx({ t, plain = false }) {
  const { set } = useContext(Ctx); const s = String(t ?? '')
  if (!s.includes('{')) return s
  if (plain || set.ro === false) return rubyPlain(s)
  return rubyParts(s).map(([b, r], i) => (r ? <ruby key={i}>{b}<rt>{r}</rt></ruby> : <span key={i}>{b}</span>))
}
const isTh = (s) => /[\u0e00-\u0e7f]/.test(String(s))
const Face = ({ t, lang }) => <span lang={isTh(t) ? 'th' : lang}><Tx t={t} /></span>

export function Ear({ lines, who = null, auto = false, big = false, at = null, id = 'ear' }) {
  const { lang, voice, muted } = useContext(Ctx), [on, setOn] = useState(false), key = JSON.stringify(lines)
  const play = (slow) => { setOn(true); readAloud(lines, lang, { slow, who, at }).then(() => setOn(false)) }
  useEffect(() => { if (auto && voice) { const t = setTimeout(() => play(false), 260); return () => { clearTimeout(t); hush() } } return () => hush() }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!voice) return <p className="ln-note" data-testid="ear-none">{muted ? 'ตอนนี้อ่านแทนการฟังอยู่' : 'เครื่องนี้ไม่มีเสียงภาษานี้ อ่านแทนได้เลย'}</p>
  return <div className={`ln-ear ${big ? 'big' : ''}`}><button type="button" className={on ? 'on' : ''} onClick={() => play(false)} data-testid={id}><PxIcon name="Volume2" size={big ? 34 : 22} /><b>ฟัง</b></button><button type="button" onClick={() => play(true)} data-testid={`${id}-slow`}><b>ฟังช้า</b></button></div>
}
/** on a train, or the sound does not come: what is to be heard is shown instead, until he says that he can listen again */
export const NoEar = ({ q, onMute }) => { const { voice, mute } = useContext(Ctx); return voice && mute && q && (q.k === 'listen' || (q.k === 'order' && q.say)) ? <button type="button" className="ln-link" onClick={() => { mute(); onMute?.() }} data-testid="no-ear">ตอนนี้ฟังไม่ได้</button> : null }
/** a meaning he can keep covered until he wants it */
function Mean({ children, k }) { const { set } = useContext(Ctx), [open, setOpen] = useState(false); useEffect(() => setOpen(false), [k]); return set.tr !== false || open ? <div className="ln-mean" data-testid="mean">{children}</div> : <button type="button" className="ln-cover" onClick={() => setOpen(true)} data-testid="mean-show">แตะดูคำแปล</button> }

export function WordStep({ w }) {
  const { set, lang } = useContext(Ctx), face = w.alt ? `{${w.w}|${w.alt}}` : w.w
  return <div className="ln-center" data-testid="step-word"><span className="ln-tag">คำใหม่</span><div className="ln-face" lang={lang}><Tx t={face} /></div>{set.th !== false && w.read && <div className="ln-read" data-testid="thai-read">{w.read}</div>}
    <Ear lines={[w.sayAs || sound(w)]} auto /><Mean k={w.wid}>{w.th}</Mean>
    {w.ex && <div className="ln-ex"><Line t={w.ex} th={w.exTh} /></div>}{w.col && !isTh(w.col) && <p className="ln-note">มักใช้: {w.col}</p>}</div>
}
/** a line to read and hear; its meaning under it */
export function Line({ t, th, on = false, who = 0, side = '' }) { const { lang, set, voice } = useContext(Ctx), [open, setOpen] = useState(false), show = set.tr !== false || open
  return <div className={`ln-line ${on ? 'on' : ''} ${side}`}><button type="button" disabled={!voice} onClick={() => readAloud([t], lang, { who: [who] })} aria-label="ฟังประโยคนี้"><PxIcon name="Volume2" size={18} /></button><div><span lang={lang}><Tx t={t} /></span>{th && (show ? <small>{th}</small> : <small><button type="button" className="ln-cover sm" onClick={() => setOpen(true)}>ดูคำแปล</button></small>)}</div></div> }
export function LetterStep({ it }) {
  const { set, lang } = useContext(Ctx), [w, setW] = useState(false), one = [...it.ch].length === 1 && lang !== 'en'; useEffect(() => setW(false), [it.ch])
  return <div className="ln-center" data-testid="step-letter"><span className="ln-tag">ตัวอักษร</span>{w ? <div className="ln-write keep-day"><Suspense fallback={null}><WritePad lang={lang} it={it} /></Suspense></div> : <div className="ln-face xl" lang={lang}>{it.ch}</div>}
    <div className="ln-read">{it.read}{it.ro && set.ro !== false ? ` · ${it.ro}` : ''}</div><Ear lines={[it.say || it.ch]} auto />{it.hook && <p className="ln-hook">{it.hook}</p>}{set.wr && one && <button type="button" className="ln-link" onClick={() => setW(!w)} data-testid="letter-write">{w ? 'กลับไปดูตัวอักษร' : 'ลองเขียนตาม'}</button>}</div>
}
export function Rule({ g }) { const { lang } = useContext(Ctx); return <div data-testid="step-rule"><span className="ln-tag">รูปประโยค</span><h2 className="ln-h"><Tx t={g.h} /></h2><p className="ln-body"><Tx t={g.body} /></p><div className="ln-lines" lang={lang}>{g.ex.map(([t, th], i) => <Line key={i} t={t} th={th} />)}</div></div> }
/** who speaks: two people get two voices */
export const voicesFor = (lines) => { const names = [...new Set(lines.map((l) => l[0]))]; return lines.map((l) => names.indexOf(l[0]) % 2) }
export function Talk({ lines, quiet = false }) {
  const [at, setAt] = useState(-1), who = useMemo(() => voicesFor(lines), [lines])
  return <div data-testid="step-talk"><span className="ln-tag">บทสนทนา</span><Ear lines={lines.map((l) => l[1])} who={who} auto={!quiet} at={setAt} id="talk-play" /><div className="ln-talk">{lines.map(([p, t, th], i) => <div key={i} className={`ln-say ${who[i] ? 'b' : 'a'}`}><i>{p}</i><Line t={t} th={th} on={at === i} who={who[i]} /></div>)}</div></div>
}

/* ---------- a question ---------- */
const Ctxt = ({ q, voice }) => <>{q.brief && <p className="ln-brief">{q.brief}</p>}{q.data && <div className="ln-paper" data-testid="q-data"><Tx t={q.data} /></div>}{q.text && <div className="ln-paper" data-testid="q-text"><Tx t={q.text} /></div>}{(q.show || !voice) && q.lines && <div className="ln-talk small">{q.lines.map(([p, t], i) => <div key={i} className="ln-say a"><i>{p}</i><span><Tx t={t} /></span></div>)}</div>}</>
const many = (say) => (Array.isArray(say) ? say : [say])
/**
 * onAnswer(ok, given) is told once; done = { ok, given } draws the answer (feedback off: only that it was taken).
 * Keys: 1 to 4 choose, Enter checks, Space hears again.
 */
export function Question({ q, done, onAnswer, feedback = true, soft = false }) {
  const { lang, voice } = useContext(Ctx), listen = q.k === 'listen' || (q.k === 'order' && q.say), says = q.say ? many(q.say) : q.show || !q.lines ? null : q.lines.map((l) => l[1]), who = q.say ? (Array.isArray(q.say) ? q.say.map((_, i) => i % 2) : null) : q.lines ? voicesFor(q.lines) : null
  const open = done && feedback, [lay, setLay] = useState(false); useEffect(() => setLay(q.k === 'type' && lang !== 'en' && !!q.toks), [q, lang])
  return <div className="ln-q" data-testid="step-q" data-k={q.k} data-key={q.key} data-t={q.toks?.length}>
    <Ctxt q={q} voice={voice} />{says && (listen || q.lines) && <Ear lines={says} who={who} auto={!done} big={listen} id="q-play" />}
    <h2 className={`ln-h ${q.big === 2 ? 'huge' : q.big || !isTh(q.q) ? 'big' : ''}`}><Face t={lay && q.qt ? q.qt : q.q} lang={lang} /></h2>{q.sub && <p className="ln-sub"><Face t={Array.isArray(q.sub) ? q.sub.join(' / ') : q.sub} lang={lang} /></p>}
    {q.k === 'order' ? <Tiles q={q} done={done} open={open} onAnswer={onAnswer} say={feedback ? 'ตรวจ' : 'ใช้คำตอบนี้'} /> : q.k === 'type' ? <Typed q={q} done={done} open={open} onAnswer={onAnswer} lay={lay} setLay={setLay} say={feedback ? 'ตรวจ' : 'ใช้คำตอบนี้'} /> : <Options q={q} done={done} open={open} onAnswer={onAnswer} lang={lang} soft={soft} />}
    {says && done && !listen && !q.lines && <Ear lines={says} who={who} id="q-play" />}
    {!voice && listen && !done && <p className="ln-paper"><Tx t={many(q.say).join('\n')} /></p>}
  </div>
}
/** soft: the choice may still be changed (an exam asks "next" before it counts) */
function Options({ q, done, open, onAnswer, lang, soft }) {
  useEffect(() => { if (done && !soft) return; const f = (e) => { const i = +e.key - 1; if (i >= 0 && i < q.o.length) { e.preventDefault(); onAnswer(i === q.a, i) } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [q, done]) // eslint-disable-line react-hooks/exhaustive-deps
  const wide = q.o.some((o) => rubyPlain(o).length > 15)
  return <div className={`ln-opts ${wide ? '' : 'two'}`}>{q.o.map((o, i) => <button key={i} type="button" disabled={!!done && !soft} aria-pressed={soft ? done?.given === i : undefined} data-r={open ? (i === q.a ? 'yes' : done.given === i ? 'no' : 'x') : done?.given === i ? 'took' : undefined} onClick={() => onAnswer(i === q.a, i)} data-testid={`opt-${i}`} data-right={import.meta.env.DEV ? i === q.a || undefined : undefined}><kbd>{i + 1}</kbd><Face t={o} lang={lang} /></button>)}</div>
}
function Tiles({ q, done, open, onAnswer, say = 'ตรวจ' }) {
  const { lang } = useContext(Ctx), bank = useMemo(() => { const t = [...q.toks, ...(q.more || [])].map((w, i) => ({ w, i })); let s = [...q.key || 'x'].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 99991, 7); for (let i = t.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [t[i], t[j]] = [t[j], t[i]] } if (t.length > 1 && t.every((x, i) => x.i === i)) t.push(t.shift()); return t }, [q]), [put, setPut] = useState([]); useEffect(() => setPut([]), [q])
  const full = q.more?.length ? put.length > 0 : put.length === q.toks.length, check = () => onAnswer(isRight({ ...q, k: 'order' }, laid(put.map((x) => x.w))), laid(put.map((x) => x.w)))
  useEffect(() => { if (done || !full) return; const f = (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); check() } }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true) }) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="ln-tiles" lang={lang}><div className="row" data-r={open ? (done.ok ? 'yes' : 'no') : undefined} data-testid="tiles-row">{put.map((x) => <button key={x.i} type="button" disabled={!!done} onClick={() => { sfx('tap'); setPut(put.filter((y) => y !== x)) }}><Tx t={x.w} /></button>)}{!put.length && <span>แตะคำด้านล่างเรียงตามลำดับ</span>}</div>
    {!done && <div className="bank">{bank.map((x) => <button key={x.i} type="button" disabled={put.includes(x)} data-i={x.i} onClick={() => { sfx('tap'); setPut([...put, x]) }} data-testid="tile"><Tx t={x.w} /></button>)}</div>}
    {!done && <button type="button" className="ln-go" disabled={!full} onClick={check} data-testid="tiles-check">{say}</button>}</div>
}
function Typed({ q, done, open, onAnswer, lay, setLay, say = 'ตรวจ' }) {
  const { lang } = useContext(Ctx), [t, setT] = useState(''), ref = useRef(null)
  useEffect(() => setT(''), [q])
  if (lay && q.toks) return <><Tiles q={q} done={done} open={open} onAnswer={onAnswer} say={say} />{!done && <button type="button" className="ln-link" onClick={() => setLay(false)} data-testid="type-self">อยากพิมพ์เอง</button>}</>
  const go = () => t.trim() && onAnswer(isRight(q, t), t)
  return <div className="ln-type"><input ref={ref} value={done ? String(done.given ?? t) : t} disabled={!!done} data-r={open ? (done.ok ? 'yes' : 'no') : undefined} lang={lang} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go() } }} placeholder={q.hint || (lang === 'en' ? 'พิมพ์ภาษาอังกฤษ' : 'พิมพ์เป็นตัวอักษรโรมันก็ได้')} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck="false" data-testid="type-in" />
    {!done && <button type="button" className="ln-go" disabled={!t.trim()} onClick={go} data-testid="type-check">{say}</button>}{!done && q.toks && <button type="button" className="ln-link" onClick={() => setLay(true)} data-testid="type-lay">ไม่ถนัดพิมพ์ เรียงคำแทน</button>}</div>
}
/** the right answer as it is shown after a question */
export const KeyOf = ({ q }) => <b><Tx t={keyOf(q)} /></b>
export function Story({ st, onEnd }) {
  const [at, setAt] = useState(-1)
  return <div data-testid="step-story"><span className="ln-tag">เรื่องสั้น</span><h2 className="ln-h"><Tx t={st.title} /></h2><p className="ln-sub">{st.tt}</p>{st.new?.length > 0 && <div className="ln-new">{st.new.map(([w, r, th]) => <span key={w}><b><Tx t={w} /></b> {r} · {th}</span>)}</div>}<Ear lines={st.lines.map((l) => l[0])} at={setAt} id="story-play" /><div className="ln-lines">{st.lines.map(([t, th], i) => <StoryLine key={i} t={t} th={th} on={at === i} />)}</div>{onEnd}</div>
}
function StoryLine({ t, th, on }) { const { lang, voice } = useContext(Ctx), [open, setOpen] = useState(false); return <div className={`ln-line ${on ? 'on' : ''}`}><button type="button" disabled={!voice} onClick={() => readAloud([t], lang)} aria-label="ฟังประโยคนี้"><PxIcon name="Volume2" size={18} /></button><button type="button" className="txt" onClick={() => setOpen(!open)} aria-expanded={open} data-testid="story-line"><span lang={lang}><Tx t={t} /></span>{open && <small>{th}</small>}</button></div> }
