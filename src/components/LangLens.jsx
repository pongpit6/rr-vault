/**
 * Language lens UI (see lib/langLens.js): the header chip + picker, the quiz card the games show, the hunt
 * "word spell" panel under the hunt scene, and rune engraving for the craft result. One language at a time.
 * Answers are real reviews of the vocab boxes; nothing here pays FIAT, GOLD, tickets or drops.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { LANGS, speak, canSpeak, sameWord } from '../lib/vocab'
import { lensOf, lensLabel, lensPool, lensQuestion, lensGrade, lensStats, canWrite, LENS_LANGS, LENS_NEW_PER_DAY } from '../lib/langLens'
import { Sheet } from './ui'
import { FlagImg, PxIcon } from './px'
import { WritePad } from './WriteKit'
import { sfx } from '../lib/sfx'
import { floatText, shake } from '../lib/juice'
import * as FX from '../lib/fx'

const FLAG = { en: '🇬🇧', ja: '🇯🇵', zh: '🇨🇳', ko: '🇰🇷' }
const vocabNow = () => useStore.getState().items.vocab?.data || {}
const saveVocab = (v) => useStore.getState().put('vocab', { ...vocabNow(), ...v, id: 'vocab' })

/** the chosen lens, its pool (loaded once per language and kind) and the vocab data */
export function useLens() {
  const vocab = useStore((s) => s.items.vocab?.data) || {}
  const lens = lensOf(vocab)
  const [pool, setPool] = useState([])
  const key = `${lens.lang}:${lens.kind}`, passedKey = JSON.stringify(vocab.course?.[lens.lang] || {}).length
  useEffect(() => { let on = true; setPool([]); if (lens.lang) lensPool(lens, vocabNow()).then((p) => on && setPool(p)); return () => { on = false } }, [key, passedKey]) // eslint-disable-line react-hooks/exhaustive-deps
  return { lens, pool, vocab }
}

/** header chip: which language the games practise; opens the picker */
export function LensChip() {
  const [open, setOpen] = useState(false)
  const { lens, pool, vocab } = useLens()
  const st = lensStats(pool, vocab)
  return <>
    <button type="button" onClick={() => setOpen(true)} className={`px-chip ${lens.lang ? 'text-amber-700' : 'text-slate-500'}`} title="ภาษาที่ฝึกในเกม" data-testid="lens-chip">
      {lens.lang ? <FlagImg e={FLAG[lens.lang]} size={16} /> : <PxIcon name="BookOpen" size={14} />}
      <span className="max-sm:hidden">{lens.lang ? (lens.kind === 'char' ? 'ตัวอักษร' : 'คำศัพท์') : 'ฝึกภาษา'}</span>
      {lens.lang && st.due > 0 && <b className="num text-rose-600">{st.due}</b>}
    </button>
    <LensSheet open={open} onClose={() => setOpen(false)} />
  </>
}

export function LensSheet({ open, onClose }) {
  const { lens, pool, vocab } = useLens()
  const st = lensStats(pool, vocab)
  const set = (lang, kind) => {
    const k = lang && kind === 'char' && canWrite(lang) ? 'char' : 'word'
    saveVocab({ prefs: { ...(vocabNow().prefs || {}), gameLang: { lang, kind: k } } }); sfx('tap')
  }
  return (
    <Sheet open={open} onClose={onClose} title="ฝึกภาษาในเกม">
      <div className="space-y-3" data-testid="lens-sheet">
        <div className="grid grid-cols-5 gap-1.5">
          <button type="button" onClick={() => set(null)} className={`px-tab !py-2 flex flex-col items-center gap-1 ${!lens.lang ? 'on' : ''}`} data-testid="lens-off"><PxIcon name="X" size={16} /><span className="text-[11px]">ไม่ฝึก</span></button>
          {LENS_LANGS.map((l) => <button key={l} type="button" onClick={() => set(l, lens.lang === l ? lens.kind : canWrite(l) ? 'char' : 'word')} className={`px-tab !py-2 flex flex-col items-center gap-1 ${lens.lang === l ? 'on' : ''}`} data-testid={`lens-lang-${l}`}><FlagImg e={FLAG[l]} size={20} /><span className="text-[11px]">{LANGS[l].name}</span></button>)}
        </div>
        {lens.lang && <div className="grid grid-cols-2 gap-1.5">
          <button type="button" disabled={!canWrite(lens.lang)} onClick={() => set(lens.lang, 'char')} className={`px-tab !py-2 disabled:opacity-40 ${lens.kind === 'char' ? 'on' : ''}`} data-testid="lens-kind-char">✍️ ตัวอักษร</button>
          <button type="button" onClick={() => set(lens.lang, 'word')} className={`px-tab !py-2 ${lens.kind === 'word' ? 'on' : ''}`} data-testid="lens-kind-word">🔤 คำศัพท์</button>
        </div>}
        {lens.lang ? <div className="flex flex-wrap gap-1 text-[12px]" data-testid="lens-stats">
          <span className="lq-chip">รอทวน <b className="num">{st.due}</b></span>
          <span className="lq-chip">ทวนวันนี้ <b className="num">{st.done}</b></span>
          <span className="lq-chip">ใหม่ได้อีก <b className="num">{st.left}</b>/{LENS_NEW_PER_DAY}</span>
          <span className="lq-chip">ทั้งหมด <b className="num">{st.total}</b></span>
        </div> : <div className="text-[12px] text-slate-500">เลือกภาษา แล้วเกมจะถามคำหรือตัวอักษรของภาษานั้นภาษาเดียว</div>}
        <div className="text-[11px] text-slate-500">ตอบในเกมนับเป็นการทวนจริงในกล่องทบทวน (หน้านิสัย › คำศัพท์) · ไม่ให้ FIAT/GOLD · Crystal Duel ไม่ใช้</div>
      </div>
    </Sheet>
  )
}

/** one question: the word/letter, a speaker, four answers; calls onAnswer(ok) after a short reveal */
export function LensQuiz({ q, onAnswer, size = 'md' }) {
  const [pick, setPick] = useState(null)
  useEffect(() => setPick(null), [q?.id])
  if (!q) return null
  const big = size === 'lg' ? 'text-[40px]' : 'text-[30px]'
  const choose = (o) => { if (pick) return; setPick(o); const ok = o === q.ans; sfx(ok ? 'coin' : 'error'); setTimeout(() => onAnswer(ok), ok ? 550 : 1300) }
  return (
    <div className="lens-quiz" data-testid="lens-quiz" data-fresh={q.fresh ? 1 : 0}>
      <div className="flex items-center justify-center gap-2">
        <b className={`${big} leading-none lens-show`} lang={q.lang} data-testid="lens-show">{q.show}</b>
        {canSpeak() && <button type="button" onClick={() => speak(q.show, q.lang)} className="px-chip !px-1.5" aria-label="ฟังเสียง" data-testid="lens-speak"><PxIcon name="Volume2" size={14} /></button>}
      </div>
      {(q.sub || pick) && <div className="text-center text-[12px] text-slate-500 min-h-[16px]">{pick ? [q.sub, q.read].filter(Boolean).join(' · ') : q.kind === 'word' ? q.sub : ''}</div>}
      <div className="grid grid-cols-2 gap-1.5 mt-1.5">{q.options.map((o) => {
        const st = !pick ? '' : o === q.ans ? 'lens-right' : o === pick ? 'lens-wrong' : 'opacity-50'
        return <button key={o} type="button" onClick={() => choose(o)} className={`lens-opt ${st}`} data-testid="lens-opt" data-ok={o === q.ans ? 1 : 0}>{o}</button>
      })}</div>
    </div>
  )
}

/**
 * Hunt "word spell": a question under the hunt scene; a right answer lets the hero cast a glowing strike on
 * the scene (presentation only) and builds a combo. Wrong shows the answer. Stops when today's reviews and
 * new items are done.
 */
export function HuntLens({ sceneRef }) {
  const { lens, pool, vocab } = useLens()
  const [q, setQ] = useState(null), [combo, setCombo] = useState(0), [done, setDone] = useState(false)
  const recent = useRef([]), box = useRef(null)
  const next = () => { const n = lensQuestion(pool, vocabNow(), { recent: recent.current.slice(-6) }); setQ(n); setDone(!n) }
  useEffect(() => { if (pool.length) next(); else setQ(null) }, [pool]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!lens.lang) return null
  const st = lensStats(pool, vocab)
  const answer = (ok) => {
    saveVocab(lensGrade(vocabNow(), q, ok)); recent.current.push(q.id)
    const at = sceneRef?.current || box.current
    if (ok) { const c = combo + 1; setCombo(c); FX.impact(at, { power: Math.min(2, 1 + c * 0.15), color: '#c4b5fd' }); FX.sparkle(at, { color: '#ddd6fe', n: 10 }); floatText(at, c > 1 ? `คาถา ×${c}` : 'คาถา!', { color: '#ddd6fe', size: 20 }); sfx('magic') }
    else { setCombo(0); shake(box.current, 0.6) }
    next()
  }
  return (
    <div ref={box} className="lens-panel" data-testid="hunt-lens">
      <div className="flex items-center gap-1.5 text-[12px] mb-1">
        <FlagImg e={FLAG[lens.lang]} size={14} /><b className="flex-1">คาถาภาษา · {lensLabel(lens)}</b>
        {combo > 1 && <span className="lq-chip lq-chip-mana">×{combo}</span>}
        <span className="lq-chip" title="ทวนวันนี้">✓ {st.done}</span>
      </div>
      {!pool.length ? <div className="text-[12px] text-slate-500 text-center py-2">กำลังโหลด…</div>
        : done || !q ? <div className="text-[13px] text-center py-2" data-testid="lens-done">ทวนครบแล้ววันนี้ 🎉 พรุ่งนี้มาต่อ</div>
          : <LensQuiz q={q} onAnswer={answer} />}
    </div>
  )
}

/**
 * Rune engraving on a finished craft piece: write a letter of the lens language stroke by stroke (ja/zh/ko),
 * or type the word for its meaning (English / word lens). A review only; the medal and pay are already set.
 */
export function RuneEngrave() {
  const { lens, pool } = useLens()
  const [open, setOpen] = useState(false), [res, setRes] = useState(null), [typed, setTyped] = useState('')
  const q = useMemo(() => (pool.length ? lensQuestion(pool, vocabNow()) || pool[Math.floor(Math.random() * pool.length)] : null), [pool])
  const box = useRef(null)
  if (!lens.lang || !q) return null
  const finish = (ok, stars = 0) => {
    saveVocab(lensGrade(vocabNow(), { ...q, write: lens.kind === 'word' }, ok)); setRes({ ok, stars })
    if (ok) { FX.rays(box.current, { color: '#c4b5fd', r: 140, n: 12, life: 1200 }); FX.sparkle(box.current, { color: '#ddd6fe', n: 14 }); sfx('perfect') } else sfx('error')
  }
  const writeChar = lens.kind === 'char' && canWrite(lens.lang)
  return (
    <div ref={box} className="lens-panel" data-testid="rune-engrave">
      {!open ? <button type="button" className="w-full text-[13px] font-semibold py-1" onClick={() => setOpen(true)} data-testid="rune-open">✍️ สลักรูนบนชิ้นงาน ({LANGS[lens.lang].name})</button>
        : res ? <div className="text-center text-[14px] py-1" data-testid="rune-result">{res.ok ? <>รูน <b lang={q.lang}>{q.show}</b> เรืองแสง {'★'.repeat(res.stars || 1)}</> : <>รูนแตก · คำตอบคือ <b lang={q.lang}>{q.show}</b></>}</div>
          : writeChar ? <div className="space-y-1">
            <div className="text-center text-[12px]">เขียน <b>{q.read}</b>{q.ro ? ` (${q.ro})` : ''} ตามลำดับขีด</div>
            <div className="rune-pad"><WritePad lang={lens.lang} it={{ ch: q.ch || q.show, read: q.read, ro: q.ro }} onPass={(stars) => finish(true, stars)} /></div>
          </div>
            : <form className="space-y-1.5" onSubmit={(e) => { e.preventDefault(); finish(lens.lang === 'en' ? sameWord(typed, q.show) : typed.trim() === q.show || (q.sub && typed.trim() === q.sub)) }}>
              <div className="text-center text-[13px]">สลักคำว่า <b>{q.ans}</b> เป็นภาษา{LANGS[lens.lang].name}</div>
              <div className="flex gap-1.5"><input value={typed} onChange={(e) => setTyped(e.target.value)} className="field !py-1.5 flex-1" lang={q.lang} autoFocus data-testid="rune-input" /><button type="submit" className="px-btn !py-1.5" data-testid="rune-go">สลัก</button></div>
            </form>}
    </div>
  )
}

