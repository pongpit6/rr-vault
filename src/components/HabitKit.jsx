import { Emo } from './px'
import { Suspense, useEffect, useRef, useState } from 'react'
import { Check, Plus, Moon, Sun, Play, Pause, RotateCcw, BookOpen, Trash2, Utensils, X } from './px'
import { Sheet, Button } from './ui'
import { useStore } from '../store'
import { useRpg } from '../lib/rpg'
import { LANG_TH } from '../lib/course'
import { learnOf, setOf as learnSetOf, started as learnStarted } from '../lib/learn/state'
import { HABITS, HABIT_BY_ID, MOVES, SETS, REPS, SLEEP_TARGET, BACKFILL_DAYS, useHabits, fastingOf, addDays, doneOf, mealsOf, EX_STREAK_MIN, dayDetail } from '../lib/habits'
import { lazyPage } from '../lib/lazyPage'
import { habitLight } from '../lib/lifeFx'
import { whenClear, moment } from '../lib/moments'
import { Actor } from './GameScene'
import { sfx, bell } from '../lib/sfx'
import { todayISO } from '../lib/format'
import { bkNow, bkkDayOf, bkkHour, BKK } from '../lib/bkkDate'
const Learn = lazyPage(() => import('./learn/Learn'))

const tTime = (iso) => new Date(iso).toLocaleTimeString('th-TH', { timeZone: BKK, hour: '2-digit', minute: '2-digit' })
const tDate = (iso) => new Date(iso + (iso.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })
const hrs = (h) => { const m = Math.max(0, Math.round(h * 60)); return `${Math.floor(m / 60)} ชม. ${m % 60} นาที` }

/** Opens a habit sheet from anywhere (home grid, habits screen, FAB). */
export const openHabit = (id) => useStore.getState().setUi({ habitOpen: id })

/* ---------------- the one-line row used on Home and on the Habits screen ---------------- */
export function HabitRow({ h, H, rpg, big = false }) {
  const s = H.by[h.id]
  const showToast = useStore((st) => st.showToast)
  const done = s.today >= 1, partial = s.today > 0 && s.today < 1, ico = useRef(null), was = useRef(done), [stamp, setStamp] = useState(0)
  // done just now (not on opening the page): the stamp lands and its light goes to the hero
  useEffect(() => { const b = was.current; was.current = done; if (!done || b) return; let live = true; whenClear(() => { if (!live) return; setStamp((n) => n + 1); habitLight(ico.current, h.color) }); return () => { live = false } }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  let status = '', action = null
  const quick = (fn, msg) => (e) => { e.stopPropagation(); fn(); sfx('coin'); if (msg) showToast(msg) }
  switch (h.id) {
    case 'read': {
      const b = H.reading[0]
      status = b ? `${b.title} · ${b.pages ? Math.round(((b.page || 0) / b.pages) * 100) : 0}%` : 'เพิ่มหนังสือที่กำลังอ่าน'
      if (H.dayOf().read?.pages) status = `วันนี้ ${H.dayOf().read.pages} หน้า · ${status}`
      break
    }
    case 'exercise': {
      const ex = H.dayOf().exercise || {}
      const sets = MOVES.reduce((a, m) => a + Math.min(SETS, ex[m.id] || 0), 0)
      const exPct = Math.round((sets / (SETS * MOVES.length)) * 100)
      status = ex.rest ? 'วันพัก (ไม่มีรางวัล)' : ex.done ? `จบวันนี้แล้ว · ${exPct}%${exPct < EX_STREAK_MIN * 100 ? ' (ไม่นับ streak)' : ''}` : sets ? `${sets}/${SETS * MOVES.length} เซ็ต` : `วิดพื้น · สควอท · ซิทอัพ ${SETS}×${REPS}`
      if (!done && !ex.rest && !ex.done) action = <MiniBtn onClick={quick(() => H.allSets(), '💪 ทำครบทุกท่าแล้ว!')} label="ทำครบ" testid="q-exercise" />
      break
    }
    case 'meditate': status = H.dayOf().meditate ? `วันนี้ ${H.dayOf().meditate} นาที` : 'อย่างน้อย 5 นาที'; break
    case 'sleep': {
      const sl = H.dayOf().sleep
      if (H.sleeping) { status = `เข้านอน ${tTime(H.sleeping)} · กดเมื่อตื่น`; action = <MiniBtn onClick={quick(() => { const r = H.wakeUp(); if (r) showToast(`☀️ นอนไป ${hrs(r.hours)}${r.onTime ? ' · เข้านอนตรงเวลา' : ''}`) })} label="ตื่นแล้ว" icon={<Sun size={13} />} testid="q-wake" /> }
      else {
        status = sl ? `นอน ${hrs(sl.hours)}${sl.onTime ? ' · ตรงเวลา' : ''}` : `เป้า ≥6 ชม. · เข้านอนก่อน ${SLEEP_TARGET}`
        const hour = bkkHour()
        if (hour >= 18 || hour < 4) action = <MiniBtn onClick={quick(() => H.goToBed(), '🌙 ราตรีสวัสดิ์ กดตื่นแล้วตอนเช้านะ')} label="เข้านอน" icon={<Moon size={13} />} testid="q-bed" />
      }
      break
    }
    case 'nocarb': {
      const f = fastingOf(H.lastMeal, H.fastHours)
      status = H.eating ? `กำลังกิน · เริ่ม ${tTime(H.eating)}` : f ? `อดมาแล้ว ${Math.floor(f.since)} ชม.${f.done ? ' · ครบแล้ว' : ` · กินได้ ${tTime(f.next.toISOString())}`}` : 'กดเมื่อวันนี้ไม่กินแป้งเลย'
      if (!done) action = <MiniBtn onClick={quick(() => H.toggleNoCarb(), '🥗 ไม่กินแป้ง/น้ำตาล สุดยอด!')} label="ไม่กิน" testid="q-nocarb" />
      break
    }
    case 'vocab': { const set = learnSetOf(H.vocab), min = Math.round(learnOf(H.vocab, set.lang).days?.[todayISO()]?.m || 0); status = H.dayOf().vocab?.rounds ? `วันนี้${min ? ` ${min} นาที` : 'เรียนแล้ว'} · จำได้ ${H.learnt} คำ` : learnStarted(H.vocab, set.lang) ? `${LANG_TH[set.lang]} · ชุดวันนี้ราว ${set.min} นาที` : 'อังกฤษ ญี่ปุ่น จีน เกาหลี · เริ่มจาก 0 ได้'; break }
    case 'nospend': {
      status = rpg.spentToday ? 'วันนี้มีรายจ่ายแล้ว' : done ? 'วันนี้ไม่ใช้เงิน' : `+${rpg.noSpendReward.fiat} FIAT${rpg.noSpendReward.gold ? ` +${rpg.noSpendReward.gold} GOLD (วันเลขเบิ้ล ${rpg.noSpendReward.sale})` : ''} ถ้าวันนี้ไม่ใช้เงิน`
      if (!done && !rpg.spentToday) action = <MiniBtn onClick={quick(() => { const r = rpg.markNoSpend(); if (r) showToast(`✨ วันไม่ใช้เงิน · +${r.fiat} FIAT${r.gold ? ` +${r.gold} GOLD 🛍️` : ''}`) })} label="ยืนยัน" testid="q-nospend" />
      break
    }
  }
  const tappable = h.id !== 'nospend'
  return (
    <div role={tappable ? 'button' : undefined} tabIndex={tappable ? 0 : undefined} onClick={tappable ? () => openHabit(h.id) : undefined}
      className={`habit-row flex items-center gap-3 ${big ? 'py-3' : 'py-2.5'} px-3 ${tappable ? 'cursor-pointer hover:bg-slate-900/[.025]' : ''}`} data-testid={`habit-${h.id}`}>
      <span key={stamp} ref={ico} className={`habit-ico ${stamp ? 'stamped' : ''} grid place-items-center shrink-0 ${big ? 'w-11 h-11 text-xl' : 'w-9 h-9 text-lg'}`} style={{ background: `${h.color}1a`, color: h.color }}>
        {done ? <Check size={big ? 20 : 17} strokeWidth={3} /> : <Emo k={`hb_${h.id}`} e={h.emoji} size={big ? 26 : 22} />}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="truncate">{h.name}</span>
          {s.streak > 0 && <span className="text-[10px] font-bold px-1.5 rounded" style={{ background: `${h.color}1a`, color: h.color }}><Emo e="🔥" size={11} />{s.streak}</span>}
        </div>
        <div className="text-[11px] text-slate-500 truncate">{status}</div>
        {partial && <div className="h-1 mt-1 rounded-full bg-slate-900/[.06] overflow-hidden"><div className="h-full" style={{ width: `${s.today * 100}%`, background: h.color }} /></div>}
      </div>
      {action}
    </div>
  )
}
function MiniBtn({ onClick, label, color = '#16803d', icon, testid }) {
  return <button onClick={onClick} data-testid={testid} className="habit-btn shrink-0 flex items-center gap-1 text-[13px] font-bold px-3.5 min-h-10 text-white" style={{ background: color }}>{icon}{label}</button>
}

/** Today's habits as one card. */
export function HabitsToday({ compact = false }) {
  const H = useHabits()
  const rpg = useRpg()
  const doneN = HABITS.filter((h) => H.by[h.id].today >= 1).length, before = useRef(doneN)
  useEffect(() => { const b = before.current; before.current = doneN; if (doneN === HABITS.length && b < doneN) { const t = setTimeout(() => moment({ kind: 'day', key: `day:${todayISO()}`, sub: `+${H.todayFiat} FIAT วันนี้ · พรุ่งนี้เจอกันใหม่` }), 1100); return () => clearTimeout(t) } }, [doneN]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="card overflow-hidden" data-testid="habits-today">
      <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
        <div>
          <div className="font-semibold text-sm">นิสัยวันนี้</div>
          <div className="text-[11px] text-slate-500">ทำแล้ว {doneN}/{HABITS.length} · +{H.todayFiat} FIAT วันนี้{H.mult > 1.01 ? ` · streak ×${H.mult.toFixed(1)}` : ''}</div>
        </div>
        <div className="flex items-end gap-0.5" aria-hidden="true"><span className="hab-hero mr-1.5" data-hab-hero><Actor who="hero" size={42} /></span>{HABITS.map((h) => <span key={h.id} className="w-2 h-5 rounded-sm" style={{ background: H.by[h.id].today >= 1 ? h.color : H.by[h.id].today > 0 ? `${h.color}66` : 'rgba(15,23,42,.08)' }} />)}</div>
      </div>
      <div className="divide-y divide-slate-900/[.06]">
        {HABITS.map((h) => <HabitRow key={h.id} h={h} H={H} rpg={rpg} big={!compact} />)}
      </div>
    </section>
  )
}

/* ---------------- month calendar shared by every habit sheet: hover or tap a day for what was done; the last 7 days can be fixed ---------------- */
const WD = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.']
const TH_MONTH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
function MonthDots({ id, H }) {
  const today = todayISO()
  const rpg = useRpg()
  const [pick, setPick] = useState(null)
  const [ym, setYm] = useState(today.slice(0, 7))
  const h = HABIT_BY_ID[id]
  const noSpend = useStore((s) => s.items.rpg?.data?.noSpend) || {}
  const valOf = (d) => (id === 'nospend' ? (noSpend[d] ? 1 : 0) : doneOf(id, { date: d, ...(H.days[d] || {}) }))
  const editable = (d) => d >= addDays(today, -BACKFILL_DAYS) && d <= today
  const detail = (d) => dayDetail(id, d, { date: d, ...(H.days[d] || {}) }, { noSpend })
  const [y, m] = ym.split('-').map(Number)
  const first = `${ym}-01`, lead = (new Date(y, m - 1, 1).getDay() + 6) % 7, len = new Date(y, m, 0).getDate()
  const cells = [...Array(lead).fill(null), ...Array.from({ length: len }, (_, i) => addDays(first, i))]
  const shift = (n) => { const d = new Date(y, m - 1 + n, 1); setYm(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); setPick(null) }
  const doneN = cells.filter((d) => d && d <= today && valOf(d) > 0).length
  const meals = pick && id === 'nocarb' ? mealsOf(H.days).filter((x) => x.date === pick) : []
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5">
        <span>ต่อเนื่อง <b className="text-slate-800">{H.by[id].streak}</b> · ดีที่สุด <b className="text-slate-800">{H.by[id].best}</b> · รวม {H.by[id].total} วัน</span>
      </div>
      <div className="max-w-[320px]" data-testid="month-dots">
        <div className="flex items-center justify-between mb-1">
          <button type="button" className="px-2 py-0.5 text-sm" onClick={() => shift(-1)} aria-label="เดือนก่อน" data-testid="cal-prev">◀</button>
          <b className="text-[12px]" data-testid="cal-title">{TH_MONTH[m - 1]} {y + 543} · ทำได้ {doneN} วัน</b>
          <button type="button" className="px-2 py-0.5 text-sm disabled:opacity-30" disabled={ym >= today.slice(0, 7)} onClick={() => shift(1)} aria-label="เดือนถัดไป" data-testid="cal-next">▶</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[9px] text-slate-500 mb-0.5">{WD.map((w) => <span key={w}>{w}</span>)}</div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, k) => {
            if (!d) return <span key={`e${k}`} />
            const future = d > today, v = future ? 0 : valOf(d), ed = editable(d)
            const style = { background: v >= 1 ? h.color : v > 0 ? `${h.color}66` : 'rgba(15,23,42,.06)', color: v >= 1 ? '#fff' : undefined }
            const ring = d === pick ? 'ring-2 ring-amber-500' : d === today ? 'ring-2 ring-slate-800/50' : ed ? 'ring-1 ring-slate-400/60' : ''
            return (
              <button key={d} type="button" disabled={future} title={future ? '' : `${tDate(d)} · ${detail(d)}${ed ? ' · แตะเพื่อแก้' : ''}`} onClick={() => setPick(pick === d ? null : d)}
                className={`aspect-square rounded-[3px] text-[10px] font-semibold num grid place-items-center disabled:opacity-40 ${ring}`} style={style} data-testid={`dot-${d}`}>{Number(d.slice(8))}</button>
            )
          })}
        </div>
      </div>
      {pick && (
        <div className="mt-2 px-inner p-2.5 text-[12px] space-y-1" data-testid="cal-day">
          <div className="flex items-center"><b className="flex-1">{pick === today ? 'วันนี้' : tDate(pick)}</b><button onClick={() => setPick(null)} aria-label="ปิด"><X size={14} /></button></div>
          <div className="text-slate-600" data-testid="cal-detail">{detail(pick)}</div>
          {meals.map((x) => <div key={`${x.date}-${x.i}`} className="flex items-center gap-2 text-[11px] text-slate-600" data-testid="cal-meal">
            <span className="flex-1">{x.start ? `${tTime(x.start)}–${tTime(x.end)} (${x.mins} นาที)` : `เสร็จ ${tTime(x.end)}`}{x.fastBefore != null && <> · อดมาก่อน <b className="num">{hrs(x.fastBefore)}</b></>}</span>
            {editable(pick) && <button className="px-1 text-slate-400 hover:text-rose-600" onClick={() => H.removeMeal(x.date, x.i)} aria-label="ลบมื้อนี้">×</button>}
          </div>)}
          {editable(pick) ? <DayFix id={id} d={pick} H={H} rpg={rpg} on={valOf(pick) >= 1} close={() => setPick(null)} /> : <div className="text-[10px] text-slate-400">แก้ย้อนหลังได้เฉพาะ {BACKFILL_DAYS} วันล่าสุด</div>}
        </div>
      )}
      <div className="text-[10px] text-slate-500 mt-1.5">ชี้หรือแตะวันที่เพื่อดูรายละเอียด · ลืมกด? แตะวันใน {BACKFILL_DAYS} วันล่าสุด (มีกรอบ) เพื่อลงย้อนหลัง</div>
      <div className="text-[10px] text-slate-500 mt-1">ทำต่อเนื่องได้ GOLD: 7 วัน = 1 · 30 วัน = 3 · 100 วัน = 10 (ได้ขั้นละครั้งเดียว) · ได้แล้ว {H.by[id].gold} GOLD</div>
    </div>
  )
}
function DayFix({ id, d, H, rpg, on, close }) {
  const [pages, setPages] = useState(10)
  const [min, setMin] = useState(10)
  const [bed, setBed] = useState('21:30')
  const [wake, setWake] = useState('05:30')
  const label = d === todayISO() ? 'วันนี้' : tDate(d)
  const done = (v) => { H.setDone(id, d, true, v); sfx('coin'); close() }
  const undo = () => { H.setDone(id, d, false); sfx('click'); close() }
  const box = (children) => <div className="mt-2 px-inner p-3 space-y-2 text-sm" data-testid="day-fix"><div className="flex items-center"><b className="flex-1">{label}</b><button onClick={close} aria-label="ปิด"><X size={15} /></button></div>{children}</div>
  if (id === 'nospend') {
    if (on) return box(<div className="text-xs text-slate-500">วันนี้บันทึกเป็นวันไม่ใช้เงินแล้ว</div>)
    if (d === todayISO()) return box(<div className="text-xs text-slate-500">วันนี้ใช้ปุ่ม “วันนี้ไม่ใช้เงิน” ด้านบน</div>)
    return box(rpg.canNoSpendOn(d)
      ? <Button className="w-full !py-2" onClick={() => { rpg.markNoSpendOn(d); sfx('coin'); close() }} data-testid="fix-nospend">✨ วันนี้ไม่ได้ใช้เงินเลย (+30 FIAT)</Button>
      : <div className="text-xs text-slate-500">{rpg.spentOn(d) ? 'วันนั้นมีรายการใช้จ่ายอยู่ จึงนับเป็นวันไม่ใช้เงินไม่ได้' : 'ลงย้อนหลังได้ไม่เกิน 7 วัน'}</div>)
  }
  const inp = 'field !py-1.5 !w-24 text-center num'
  return box(<>
    {id === 'read' && <div className="flex items-center gap-2">อ่านไป <input className={inp} inputMode="numeric" value={pages} onChange={(e) => setPages(+e.target.value.replace(/\D/g, '') || 0)} /> หน้า</div>}
    {id === 'meditate' && <div className="flex items-center gap-2">นั่งสมาธิ <input className={inp} inputMode="numeric" value={min} onChange={(e) => setMin(+e.target.value.replace(/\D/g, '') || 0)} /> นาที</div>}
    {id === 'sleep' && <div className="flex flex-wrap items-center gap-2">เข้านอน <input type="time" className="field !py-1.5 !w-auto" value={bed} onChange={(e) => setBed(e.target.value)} /> ตื่น <input type="time" className="field !py-1.5 !w-auto" value={wake} onChange={(e) => setWake(e.target.value)} /></div>}
    <div className="flex gap-2">
      <Button className="flex-1 !py-2" onClick={() => done({ pages, min, bed, wake })} data-testid="fix-done">{on ? 'บันทึกใหม่' : { exercise: '💪 ออกกำลังกายครบแล้ว', nocarb: '🥗 ไม่กินแป้งวันนั้น', vocab: '🔤 เรียนภาษาแล้ว' }[id] || '✓ ทำแล้ว'}</Button>
      {on && <Button variant="ghost" className="!py-2" onClick={undo} data-testid="fix-undo">ยกเลิกวันนั้น</Button>}
    </div>
  </>)
}

/* ---------------- sheets ---------------- */
export function HabitHost() {
  const open = useStore((s) => s.ui.habitOpen)
  const setUi = useStore((s) => s.setUi)
  const close = () => setUi({ habitOpen: null })
  const h = open && HABIT_BY_ID[open]
  if (!open) return null
  if (open === 'vocab') return <LearnHost close={close} />
  return (
    <Sheet open={!!open} onClose={close} title={h ? `${h.emoji} ${h.name}` : ''} wide={open === 'read'}>
      <HabitSheetBody id={open} />
    </Sheet>
  )
}
/** languages have a place of their own, the whole screen */
function LearnHost({ close }) { const H = useHabits(); return <Suspense fallback={null}><Learn H={H} onClose={close} /></Suspense> }
function HabitSheetBody({ id }) {
  const H = useHabits()
  return (
    <div className="space-y-5" data-testid={`sheet-${id}`}>
      {id === 'read' && <ReadSheet H={H} />}
      {id === 'exercise' && <ExerciseSheet H={H} />}
      {id === 'meditate' && <MeditateSheet H={H} />}
      {id === 'sleep' && <SleepSheet H={H} />}
      {id === 'nocarb' && <NoCarbSheet H={H} />}
      <MonthDots id={id} H={H} />
    </div>
  )
}

/* ---- read ---- */
function ReadSheet({ H }) {
  const [adding, setAdding] = useState(!H.reading.length)
  const [form, setForm] = useState({ title: '', author: '', pages: '' })
  const showToast = useStore((s) => s.showToast)
  const remove = useStore((s) => s.remove)
  const add = () => { if (!form.title || !+form.pages) return; H.saveBook({ title: form.title.trim(), author: form.author.trim(), pages: +form.pages, color: SPINES[Math.floor(Math.random() * SPINES.length)] }); setForm({ title: '', author: '', pages: '' }); setAdding(false); sfx('save') }
  return (
    <>
      {H.reading.map((b) => <BookCard key={b.id} b={b} H={H} onDone={(r) => showToast(r.done ? `🎉 อ่านจบ "${b.title}" แล้ว! +2 GOLD · ขึ้นชั้นหนังสือ` : `📖 +${r.delta} หน้า`)} onRemove={() => remove(b.id, { label: 'ลบหนังสือแล้ว' })} />)}
      {adding ? (
        <div className="px-inner p-3 space-y-2" data-testid="book-form">
          <div className="text-sm font-semibold">เพิ่มหนังสือที่กำลังอ่าน</div>
          <input className="field" placeholder="ชื่อหนังสือ" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} data-testid="book-title" />
          <div className="grid grid-cols-2 gap-2">
            <input className="field" placeholder="ผู้เขียน (ไม่ใส่ก็ได้)" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} />
            <input className="field num" type="number" inputMode="numeric" placeholder="จำนวนหน้า" value={form.pages} onChange={(e) => setForm({ ...form, pages: e.target.value })} data-testid="book-pages" />
          </div>
          <div className="flex gap-2">{H.reading.length > 0 && <Button variant="ghost" className="flex-1 !py-2" onClick={() => setAdding(false)}>ยกเลิก</Button>}<Button className="flex-1 !py-2" onClick={add} disabled={!form.title || !+form.pages} data-testid="book-add">เพิ่มหนังสือ</Button></div>
        </div>
      ) : <button onClick={() => setAdding(true)} className="ui-link text-sm font-semibold flex items-center gap-1"><Plus size={15} /> เพิ่มหนังสืออีกเล่ม</button>}
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="อ่านรวม" v={`${H.pagesTotal.toLocaleString()} หน้า`} />
        <Stat label="อ่านจบ" v={`${H.finished.length} เล่ม`} />
        <Stat label="เฉลี่ย 30 วัน" v={`${Math.round(Object.entries(H.days).filter(([d]) => d > addDays(todayISO(), -30)).reduce((s, [, d]) => s + (d.read?.pages || 0), 0) / 30)} หน้า/วัน`} />
      </div>
      <Shelf books={H.finished} />
    </>
  )
}
const SPINES = ['#b91c1c', '#1d4ed8', '#047857', '#7c3aed', '#b45309', '#be185d', '#0e7490', '#4d7c0f']
function BookCard({ b, H, onDone, onRemove }) {
  const [page, setPage] = useState('')
  const pct = b.pages ? Math.min(1, (b.page || 0) / b.pages) : 0
  const log = (b.log || []).slice(-14)
  const first = log[0], speed = log.length > 1 ? (log[log.length - 1].page - (first?.page || 0)) / Math.max(1, (new Date(log[log.length - 1].date) - new Date(first.date)) / 86400000 || 1) : null
  const left = b.pages - (b.page || 0)
  const eta = speed > 0 ? addDays(todayISO(), Math.ceil(left / speed)) : null
  const save = (to) => { const r = H.readTo(b, to); if (r.delta || r.done) { sfx(r.done ? 'levelup' : 'coin'); onDone(r) } setPage('') }
  return (
    <div className="px-inner p-3" data-testid="book-card">
      <div className="flex gap-3">
        <div className="w-12 h-16 shrink-0 grid place-items-center text-white" style={{ background: b.color || '#1d4ed8', boxShadow: 'inset -4px 0 0 rgba(0,0,0,.2)' }}><BookOpen size={18} /></div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-sm truncate">{b.title}</div>
          <div className="text-[11px] text-slate-500 truncate">{b.author || 'ไม่ระบุผู้เขียน'} · {b.pages} หน้า</div>
          <div className="px-hp mt-1.5"><div style={{ width: `${pct * 100}%`, background: '#4f46e5' }} /></div>
          <div className="flex justify-between text-[11px] text-slate-500 mt-1">
            <span>หน้า <b className="text-slate-800 num">{b.page || 0}</b> / {b.pages} · <b className="text-indigo-600">{Math.round(pct * 100)}%</b></span>
            <span>{eta ? `คาดว่าจบ ${tDate(eta)}` : `เหลือ ${left} หน้า`}</span>
          </div>
        </div>
      </div>
      <div className="flex gap-2 mt-3">
        <input className="field !py-2 flex-1 num" type="number" inputMode="numeric" placeholder={`อ่านถึงหน้าที่… (ตอนนี้ ${b.page || 0})`} value={page} onChange={(e) => setPage(e.target.value)} data-testid="book-page" />
        <Button className="!py-2 !px-4" disabled={!page} onClick={() => save(+page)} data-testid="book-save">บันทึก</Button>
      </div>
      <div className="flex flex-wrap gap-1.5 mt-2">
        {[5, 10, 20, 30].map((n) => <button key={n} onClick={() => save((b.page || 0) + n)} className="text-xs px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-900/[.03]">+{n} หน้า</button>)}
        <button onClick={() => save(b.pages)} className="text-xs px-2.5 py-1 rounded-lg border border-indigo-200 text-indigo-700 hover:bg-indigo-50">อ่านจบแล้ว</button>
        <button onClick={onRemove} className="ml-auto text-xs px-2 py-1 text-slate-400 hover:text-rose-600" aria-label="ลบ"><Trash2 size={14} /></button>
      </div>
    </div>
  )
}
function Shelf({ books }) {
  if (!books.length) return <div className="px-inner p-3 text-xs text-slate-500 text-center">📚 ชั้นหนังสือยังว่าง อ่านจบเล่มแรกแล้วจะขึ้นมาอยู่ที่นี่</div>
  return (
    <div data-testid="shelf">
      <div className="text-sm font-semibold mb-2">📚 ชั้นหนังสือ · อ่านจบ {books.length} เล่ม</div>
      <div className="shelf px-2 pt-3 pb-0 flex items-end gap-1 overflow-x-auto no-scrollbar">
        {books.map((b) => (
          <div key={b.id} title={`${b.title} · จบ ${tDate(b.finishedAt)}`} className="shelf-book shrink-0 flex flex-col items-center justify-end text-white text-[9px] leading-tight px-0.5 py-1"
            style={{ background: b.color || '#1d4ed8', height: 52 + Math.min(40, (b.pages || 100) / 12), width: 22 + Math.min(14, (b.pages || 100) / 60) }}>
            <span className="[writing-mode:vertical-rl] rotate-180 truncate max-h-full">{b.title}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 space-y-1">
        {books.slice(0, 5).map((b) => <div key={b.id} className="flex justify-between text-xs"><span className="truncate"><Emo e="✅" size={12} /> {b.title}</span><span className="text-slate-500 shrink-0 ml-2">{b.pages} หน้า · จบ {tDate(b.finishedAt)}</span></div>)}
      </div>
    </div>
  )
}

/* ---- exercise ---- */
function ExerciseSheet({ H }) {
  const ex = H.dayOf().exercise || {}
  const sets = MOVES.reduce((a, m) => a + Math.min(SETS, ex[m.id] || 0), 0), all = SETS * MOVES.length
  const pct = Math.round((sets / all) * 100), lock = !!ex.done
  return (
    <>
      {lock && (
        <div className={`px-inner p-3 flex items-center gap-3 ${pct >= EX_STREAK_MIN * 100 ? 'bg-emerald-50' : 'bg-amber-50'}`} data-testid="ex-finished">
          <Emo k="hb_exercise" e="💪" size={28} />
          <div className="flex-1 text-sm"><b>จบวันนี้แล้ว · {sets}/{all} เซ็ต ({pct}%)</b>
            <div className="text-[11px] text-slate-600">{pct >= 100 ? 'ครบทุกท่า ได้รางวัลเต็ม' : `ได้รางวัล ${pct}% ของเต็ม · ${pct >= EX_STREAK_MIN * 100 ? 'นับต่อ streak' : `ไม่นับ streak (ต้องทำ ${EX_STREAK_MIN * 100}% ขึ้นไป)`}`}</div></div>
          <Button variant="ghost" className="!py-1.5 text-xs" onClick={() => H.finishExercise()} data-testid="ex-edit">แก้ไข</Button>
        </div>
      )}
      <div className="text-xs text-slate-500">กดทีละเซ็ตเมื่อทำเสร็จ ({SETS} เซ็ต × {REPS} ครั้ง) ทำบางส่วนได้รางวัลบางส่วน ทำครบได้เต็ม · ไม่จำกัดเวลา</div>
      {MOVES.map((m) => (
        <div key={m.id} className="px-inner p-3 flex items-center gap-3" data-testid={`move-${m.id}`}>
          <span className="text-2xl w-9 text-center grid place-items-center"><Emo k={{ push: 'hb_exercise', squat: 'hb_squat', sit: 'sk_streak3' }[m.id]} e={m.emoji} size={28} /></span>
          <div className="flex-1">
            <div className="text-sm font-semibold">{m.name} <span className="text-[11px] font-normal text-slate-500">{(Math.min(SETS, ex[m.id] || 0)) * REPS}/{SETS * REPS} ครั้ง · สะสม {H.reps[m.id].toLocaleString()}</span></div>
            <div className="flex gap-1.5 mt-1.5">
              {Array.from({ length: SETS }, (_, i) => {
                const on = (ex[m.id] || 0) > i
                return <button key={i} disabled={lock} onClick={() => { H.setSets(m.id, on && (ex[m.id] || 0) === i + 1 ? i : i + 1); sfx('click') }} className="flex-1 h-9 text-xs font-bold border-2" style={{ background: on ? '#f97316' : 'transparent', color: on ? '#fff' : '#94a3b8', borderColor: on ? '#c2410c' : 'rgba(148,163,184,.4)' }} aria-label={`${m.name} เซ็ต ${i + 1}`}>{on ? '✓' : i + 1}</button>
              })}
            </div>
          </div>
        </div>
      ))}
      {!lock && !ex.rest && sets > 0 && sets < all && (
        <Button variant="ghost" className="w-full" onClick={() => { H.finishExercise(); sfx('coin') }} data-testid="ex-finish">
          <Check size={16} /> จบวันนี้แค่นี้ ({pct}%{pct >= EX_STREAK_MIN * 100 ? ' · นับเป็นวันต่อเนื่อง' : ' · ยังไม่นับเป็นวันต่อเนื่อง'})
        </Button>
      )}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={() => { H.allSets(); sfx('levelup') }} disabled={lock || sets >= all} data-testid="ex-all"><Check size={16} /> ทำครบทุกท่า</Button>
        <Button variant="ghost" className="flex-1" onClick={() => H.restDay()} data-testid="ex-rest">{ex.rest ? 'ยกเลิกวันพัก' : '😌 วันนี้พัก'}</Button>
      </div>
      {ex.rest && <div className="text-xs text-slate-500 text-center">วันพักไม่ได้รางวัล และไม่นับเป็นวันต่อเนื่อง แต่ร่างกายก็ต้องการพักบ้าง</div>}
    </>
  )
}

/* ---- meditate ---- */
function MeditateSheet({ H }) {
  const [goal, setGoal] = useState(5)
  const [left, setLeft] = useState(null) // seconds
  const [run, setRun] = useState(false)
  const started = useRef(null), credited = useRef(0)
  useEffect(() => {
    if (!run) return
    const iv = setInterval(() => setLeft((l) => {
      if (l <= 1) { setRun(false); bell(); const mins = goal - credited.current; if (mins > 0) H.addMeditation(mins); credited.current = goal; useStore.getState().showToast(`🧘 สมาธิครบ ${goal} นาที`); return 0 }
      return l - 1
    }), 1000)
    return () => clearInterval(iv)
  }, [run]) // eslint-disable-line
  const start = () => { if (left == null || left === 0) { setLeft(goal * 60); credited.current = 0 } started.current = Date.now(); setRun(true); bell() }
  const stop = () => { setRun(false); const doneMin = Math.floor((goal * 60 - (left || 0)) / 60) - credited.current; if (doneMin > 0) { H.addMeditation(doneMin); credited.current += doneMin } }
  const reset = () => { setRun(false); setLeft(null) }
  const sec = left ?? goal * 60, pct = 1 - sec / (goal * 60)
  return (
    <>
      <div className="flex flex-col items-center py-2">
        <div className="relative w-44 h-44">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90"><circle cx="50" cy="50" r="44" fill="none" stroke="rgba(13,148,136,.15)" strokeWidth="8" /><circle cx="50" cy="50" r="44" fill="none" stroke="#0d9488" strokeWidth="8" strokeDasharray={`${pct * 276.5} 276.5`} strokeLinecap="butt" /></svg>
          <div className="absolute inset-0 grid place-items-center text-center">
            <div><div className="num text-4xl font-bold" data-testid="med-clock">{String(Math.floor(sec / 60)).padStart(2, '0')}:{String(sec % 60).padStart(2, '0')}</div><div className="text-[11px] text-slate-500">{run ? 'หายใจช้าๆ…' : left === 0 ? 'ครบแล้ว 🙏' : 'พร้อมเมื่อไหร่ก็เริ่ม'}</div></div>
          </div>
        </div>
        <div className="flex gap-1.5 mt-3">
          {[5, 10, 15, 20, 30].map((m) => <button key={m} disabled={run} onClick={() => { setGoal(m); setLeft(null) }} className={`text-xs px-3 py-1.5 border ${goal === m ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200'}`}>{m} นาที</button>)}
        </div>
        <div className="flex gap-2 mt-3 w-full">
          {run ? <Button className="flex-1" onClick={stop}><Pause size={16} /> หยุด</Button> : <Button className="flex-1" onClick={start} data-testid="med-start"><Play size={16} /> {left ? 'ทำต่อ' : 'เริ่ม'}</Button>}
          <Button variant="ghost" onClick={reset} aria-label="เริ่มใหม่"><RotateCcw size={16} /></Button>
        </div>
      </div>
      <div className="flex items-center justify-between text-sm">
        <span>วันนี้ <b className="num">{H.dayOf().meditate || 0}</b> นาที · สะสม <b className="num">{Math.floor(H.medMin / 60)}</b> ชม. {H.medMin % 60} นาที</span>
        <button onClick={() => { H.addMeditation(5); sfx('coin') }} className="ui-link text-xs font-semibold" data-testid="med-add5">+ บันทึก 5 นาที (ทำเองแล้ว)</button>
      </div>
    </>
  )
}

/* ---- sleep ---- */
function SleepSheet({ H }) {
  const showToast = useStore((s) => s.showToast)
  const today = todayISO()
  const [bed, setBed] = useState(`${addDays(today, -1)}T21:30`)
  const [wake, setWake] = useState(`${today}T05:30`)
  const nights = H.sleeps.slice(-14)
  return (
    <>
      <div className="px-inner p-4 text-center" style={{ background: 'linear-gradient(180deg, rgba(124,58,237,.10), transparent)' }}>
        {H.sleeping ? (
          <>
            <div className="text-sm">เข้านอนเมื่อ <b>{tTime(H.sleeping)}</b> · ผ่านไป {hrs((Date.now() - new Date(H.sleeping)) / 3600000)}</div>
            <div className="flex gap-2 mt-3"><Button className="flex-1" onClick={() => { const r = H.wakeUp(); if (r) showToast(`☀️ นอนไป ${hrs(r.hours)}`) }} data-testid="sleep-wake"><Sun size={16} /> ตื่นแล้ว</Button><Button variant="ghost" onClick={H.cancelBed}>ยกเลิก</Button></div>
          </>
        ) : (
          <>
            <div className="text-sm">เป้าหมาย: เข้านอนก่อน <b>{SLEEP_TARGET}</b> · นอน ≥ 6 ชม. (8 ชม. ได้รางวัลมากกว่า)</div>
            <Button className="w-full mt-3" onClick={() => { H.goToBed(); showToast('🌙 ราตรีสวัสดิ์') }} data-testid="sleep-bed"><Moon size={16} /> เข้านอนตอนนี้</Button>
          </>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="เฉลี่ย 7 คืน" v={H.avgSleep ? `${H.avgSleep.toFixed(1)} ชม.` : '—'} />
        <Stat label="ตรงเวลา 14 คืน" v={`${nights.filter((n) => n.onTime).length} คืน`} />
        <Stat label="≥ 8 ชม." v={`${nights.filter((n) => n.hours >= 8).length} คืน`} />
      </div>
      {nights.length > 0 && (
        <div>
          <div className="text-xs font-medium mb-1.5">14 คืนล่าสุด</div>
          <div className="flex items-end gap-1 h-24 border-b border-slate-900/10 relative">
            <span className="absolute inset-x-0 border-t border-dashed border-violet-400/60" style={{ bottom: `${(6 / 10) * 100}%` }} />
            {nights.map((n) => <div key={n.date} className="flex-1 max-w-[28px] flex flex-col items-center justify-end h-full" title={`${tDate(n.date)} · ${n.hours} ชม.`}><div className="w-full" style={{ height: `${Math.min(1, n.hours / 10) * 100}%`, background: n.hours >= 8 ? '#7c3aed' : n.hours >= 6 ? '#a78bfa' : '#f43f5e', opacity: n.onTime ? 1 : 0.6 }} /></div>)}
          </div>
          <div className="flex justify-between text-[10px] text-slate-500 mt-1"><span>{tDate(nights[0].date)}</span><span>เส้นประ = 6 ชม. · สีจาง = เข้านอนเกินเวลา</span></div>
        </div>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer text-slate-500 text-xs">ลืมกด? บันทึกย้อนหลัง</summary>
        <div className="grid grid-cols-2 gap-2 mt-2">
          <label className="text-[11px] text-slate-500">เข้านอน<input type="datetime-local" className="field !py-2 mt-0.5" value={bed} onChange={(e) => setBed(e.target.value)} /></label>
          <label className="text-[11px] text-slate-500">ตื่น<input type="datetime-local" className="field !py-2 mt-0.5" value={wake} onChange={(e) => setWake(e.target.value)} /></label>
        </div>
        <Button variant="ghost" className="w-full mt-2 !py-2" onClick={() => { H.setSleep(fromLocal(bed).toISOString(), fromLocal(wake).toISOString()); showToast('บันทึกการนอนแล้ว') }}>บันทึก</Button>
      </details>
    </>
  )
}

/* ---- no carb + intermittent fasting ---- */
function NoCarbSheet({ H }) {
  const d = H.dayOf()
  const [, tick] = useState(0)
  useEffect(() => { const iv = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(iv) }, [])
  const f = fastingOf(H.lastMeal, H.fastHours)
  return (
    <>
      <button onClick={() => { H.toggleNoCarb(); sfx(d.nocarb ? 'click' : 'coin') }} className="w-full px-inner p-4 flex items-center gap-3 text-left" style={d.nocarb ? { background: 'rgba(22,163,74,.12)' } : undefined} data-testid="nocarb-toggle">
        <Emo e={d.nocarb ? '✅' : '🥗'} size={34} />
        <div className="flex-1"><div className="font-semibold">{d.nocarb ? 'วันนี้ไม่กินแป้งและน้ำตาล' : 'วันนี้ไม่กินแป้งหรือน้ำตาลเลย?'}</div><div className="text-xs text-slate-500">{d.nocarb ? 'แตะอีกครั้งเพื่อยกเลิก' : 'แตะเพื่อยืนยัน · +20 FIAT · ติดกันหลายวันยิ่งดี'}</div></div>
      </button>
      <div className="px-inner p-4 space-y-3" data-testid="fasting">
        <div className="flex items-center justify-between"><div className="font-semibold text-sm">⏱️ IF · อดอาหารเป็นช่วง</div>
          <select className="field !py-1 !w-auto text-xs" value={H.fastHours} onChange={(e) => H.setFastHours(+e.target.value)}>{[12, 14, 16, 18, 20].map((n) => <option key={n} value={n}>{n}:{24 - n}</option>)}</select>
        </div>
        {H.eating ? (
          <div className="space-y-2" data-testid="eating-now">
            <div className="text-sm"><Utensils size={14} className="inline -mt-0.5 mr-1" />กำลังกิน · เริ่ม <b>{tTime(H.eating)}</b> (ผ่านไป <b className="num">{Math.max(0, Math.round((Date.now() - new Date(H.eating)) / 60000))} นาที</b>)</div>
            {Date.now() - new Date(H.eating) > 3 * 3600000 && <div className="text-xs text-amber-700">ลืมกดกินเสร็จหรือเปล่า? ใส่เวลาที่กินเสร็จจริงด้านล่างได้</div>}
            <Button className="w-full !py-2" onClick={() => { H.finishMeal(); sfx("coin") }} data-testid="meal-finish"><Check size={15} /> กินเสร็จแล้ว</Button>
            <FinishAt H={H} />
            <button className="w-full text-xs ui-link" onClick={() => H.cancelMeal()} data-testid="meal-cancel">ยกเลิก (กดเริ่มผิด)</button>
          </div>
        ) : f ? (
          <>
            <div className="text-sm">มื้อล่าสุด <b>{tTime(H.lastMeal)}</b> ({tDate(bkkDayOf(H.lastMeal))}) · อดมาแล้ว <b className="num">{hrs(f.since)}</b></div>
            <div className="px-hp"><div style={{ width: `${f.pct * 100}%`, background: '#16a34a' }} /></div>
            <div className="text-xs text-slate-500">{f.done ? '✅ ครบช่วงอดแล้ว กินได้' : `กินมื้อถัดไปได้ตอน ${tTime(f.next.toISOString())} (อีก ${hrs((f.next - Date.now()) / 3600000)})`}</div>
          </>
        ) : <div className="text-xs text-slate-500">กด "เริ่มกิน" ตอนเริ่มมื้อ และ "กินเสร็จ" ตอนอิ่ม แอปจะนับเวลาอดและเวลากินให้</div>}
        {!H.eating && <Button className="w-full !py-2" onClick={() => { H.startMeal(); sfx('click') }} data-testid="meal-start"><Utensils size={15} /> เริ่มกิน</Button>}
        {!H.eating && <MealLater H={H} />}
        <MealLog H={H} />
      </div>
    </>
  )
}

const pad2 = (n) => String(n).padStart(2, '0')
/** datetime-local values are Bangkok wall-clock (one clock for the whole app) */
const localOf = (t) => { const dt = bkNow(t); return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}T${pad2(dt.getHours())}:${pad2(dt.getMinutes())}` }
const fromLocal = (s) => new Date(`${s}:00+07:00`)

/** forgot to tap: log a meal with its real start and end (up to 7 days back) */
function MealLater({ H }) {
  const [open, setOpen] = useState(false)
  const [st, setSt] = useState(() => localOf(Date.now() - 2.5 * 3600000))
  const [en, setEn] = useState(() => localOf(Date.now() - 2 * 3600000))
  const min = localOf(Date.now() - BACKFILL_DAYS * 86400000), max = localOf(Date.now())
  if (!open) return <button className="w-full text-xs ui-link" onClick={() => setOpen(true)} data-testid="meal-later">ลืมกด? บันทึกมื้อย้อนหลัง</button>
  const ok = st >= min && en <= max && st <= en
  return (
    <div className="space-y-1.5 text-sm" data-testid="meal-later-form">
      <div className="flex flex-wrap items-center gap-2"><span className="w-14">เริ่มกิน</span><input type="datetime-local" className="field !py-1.5 !w-auto" min={min} max={max} value={st} onChange={(e) => setSt(e.target.value)} data-testid="meal-later-start" /></div>
      <div className="flex flex-wrap items-center gap-2"><span className="w-14">กินเสร็จ</span><input type="datetime-local" className="field !py-1.5 !w-auto" min={min} max={max} value={en} onChange={(e) => setEn(e.target.value)} data-testid="meal-later-end" /></div>
      <div className="flex items-center gap-2">
        <Button className="!py-1.5" disabled={!ok} onClick={() => { H.addMeal(fromLocal(st).toISOString(), fromLocal(en).toISOString()); sfx('click'); setOpen(false) }} data-testid="meal-later-save">บันทึก</Button>
        <button className="text-xs ui-link" onClick={() => setOpen(false)}>ยกเลิก</button>
        {ok && <span className="text-[11px] text-slate-500">ใช้เวลากิน {Math.round((fromLocal(en) - fromLocal(st)) / 60000)} นาที</span>}
      </div>
      {!ok && <span className="text-[11px] text-rose-600">ย้อนหลังได้ไม่เกิน {BACKFILL_DAYS} วัน ไม่ใช่เวลาในอนาคต และเวลาเสร็จต้องไม่ก่อนเวลาเริ่ม</span>}
    </div>
  )
}

/** eating now but forgot to tap "done" right away: set when it really ended */
function FinishAt({ H }) {
  const [open, setOpen] = useState(false), [en, setEn] = useState(() => localOf(Date.now()))
  if (!open) return <button className="w-full text-xs ui-link" onClick={() => setOpen(true)} data-testid="meal-finish-at">กินเสร็จไปก่อนหน้านี้แล้ว? ใส่เวลาเสร็จ</button>
  const ok = en >= localOf(H.eating) && en <= localOf(Date.now())
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>กินเสร็จตอน</span><input type="datetime-local" className="field !py-1.5 !w-auto" value={en} onChange={(e) => setEn(e.target.value)} />
      <Button className="!py-1.5" disabled={!ok} onClick={() => { H.finishMeal(fromLocal(en).toISOString()); setOpen(false) }} data-testid="meal-finish-at-save">บันทึก</Button>
    </div>
  )
}

/** today's and yesterday's meals, one line per day (older days: tap a day in the calendar below) */
function MealLog({ H }) {
  const days = [H.today, addDays(H.today, -1)]
  const all = mealsOf(H.days).filter((m) => days.includes(m.date))
  if (!all.length) return null
  return (
    <div className="space-y-1" data-testid="meal-log">
      <div className="text-[11px] font-semibold text-slate-600">มื้อวันนี้และเมื่อวาน <span className="font-normal text-slate-400">· ย้อนหลังกว่านี้แตะวันในปฏิทินด้านล่าง</span></div>
      {days.map((d) => { const list = all.filter((m) => m.date === d); return list.length > 0 && (
        <div key={d} className="flex items-start gap-2 text-[11px] text-slate-600" data-testid="meal-row">
          <span className="w-14 shrink-0 font-semibold">{d === H.today ? 'วันนี้' : 'เมื่อวาน'}</span>
          <span className="flex-1 flex flex-wrap gap-x-2 gap-y-0.5">{list.map((m) => <span key={`${m.i}-${m.end}`} className="whitespace-nowrap">{m.start ? `${tTime(m.start)}–${tTime(m.end)}` : tTime(m.end)}{m.fastBefore != null && <> (อด <b className="num">{hrs(m.fastBefore)}</b>)</>}<button className="px-0.5 text-slate-400 hover:text-rose-600" onClick={() => H.removeMeal(m.date, m.i)} aria-label="ลบมื้อนี้" data-testid="meal-del">×</button></span>)}</span>
        </div>) })}
    </div>
  )
}

function Stat({ label, v }) {
  return <div className="px-inner px-2 py-2"><div className="text-[10px] text-slate-500">{label}</div><div className="text-sm font-semibold num">{v}</div></div>
}
