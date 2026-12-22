import { Emo } from '../components/px'
import { useEffect } from 'react'
import { useStore } from '../store'
import { useHabits, HABITS, addDays, doneOf, dayDetail } from '../lib/habits'
import { HabitsToday, openHabit } from '../components/HabitKit'
import { todayISO } from '../lib/format'

/** "นิสัย": today's checklist, the week's quest, the life rank and a 12-week heatmap per habit. */
export default function Habits() {
  const H = useHabits()
  const quick = useStore((s) => s.ui.habitQuick)
  // the + button on this tab opens a quick log; it must not reopen every time the page is visited (ui is persisted)
  useEffect(() => {
    if (!quick) return
    if (Date.now() - quick < 3000) openHabit(H.by.exercise.today >= 1 ? 'read' : 'exercise')
    useStore.getState().setUi({ habitQuick: null })
  }, [quick]) // eslint-disable-line
  const today = todayISO()
  const weeks = typeof window !== 'undefined' && window.innerWidth < 640 ? 8 : 16
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(today, i - (weeks * 7 - 1)))
  const noSpend = useStore((s) => s.items.rpg?.data?.noSpend) || {}
  return (
    <div className="space-y-4" data-testid="habits-screen">
      <section className="hero p-5 relative overflow-hidden" data-testid="life-card">
        <div className="text-xs text-white/75">ยศแห่งวินัย เฉลี่ย 30 วัน</div>
        <div className="flex items-end gap-3 mt-1">
          <span className="text-4xl"><Emo e={H.lifeRank.emoji} size={18} /></span>
          <div><div className="text-2xl font-bold leading-tight">{H.lifeRank.name}</div><div className="text-sm text-white/80 num">{Math.round(H.life * 100)}% ของวันทำครบ</div></div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
          <div className="rounded-2xl bg-white/15 px-3 py-2"><div className="text-white/70">เควสต์สัปดาห์</div><b className="text-sm num">{Math.min(H.thisWeekGoal, H.thisWeek)}/{H.thisWeekGoal} วัน</b> <span className="text-white/70">→ 1 <Emo e="🪙" size={13} /></span></div>
          <div className="rounded-2xl bg-white/15 px-3 py-2"><div className="text-white/70">FIAT วันนี้</div><b className="text-sm num">+{H.todayFiat}</b>{H.mult > 1.01 && <span className="text-white/70"> ×{H.mult.toFixed(1)}</span>}</div>
          <div className="rounded-2xl bg-white/15 px-3 py-2"><div className="text-white/70">GOLD จากนิสัย</div><b className="text-sm num">{H.gold} <Emo e="🪙" size={14} /></b></div>
        </div>
      </section>

      <HabitsToday />

      <button onClick={() => H.togglePause()} className={`w-full px-inner px-3 py-2.5 flex items-center gap-2 text-left text-xs ${H.paused ? 'bg-sky-50' : ''}`} data-testid="habit-pause">
        <Emo e={H.paused ? '🛌' : '☕'} size={20} />
        <span className="flex-1 min-w-0">{H.paused ? <><b>วันนี้เป็นวันพัก</b> · ทุก streak หยุดนิ่ง ไม่ขาด · แตะเพื่อยกเลิก</> : <><b>พักวันนี้</b> · ป่วยหรือติดธุระ ตั้งเป็นวันพักได้ streak จะไม่ขาด</>}</span>
      </button>

      <section className="card p-4" data-testid="habit-heatmap">
        <div className="flex items-baseline justify-between mb-3"><div className="font-semibold text-sm">{weeks} สัปดาห์ล่าสุด</div><div className="text-[11px] text-slate-500">แตะแถวเพื่อดูปฏิทิน</div></div>
        <div className="space-y-2.5">
          {HABITS.map((h) => (
            <button type="button" key={h.id} disabled={h.id === 'nospend'} onClick={() => openHabit(h.id)} className="hab-row" data-testid={`heat-${h.id}`}>
              <Emo k={`hb_${h.id}`} e={h.emoji} size={24} /><span className="nm">{h.short}</span>
              <span className="heat" style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0,1fr))` }} role="img" aria-label={`${h.name} ทำครบ ${cells.filter((d) => (h.id === 'nospend' ? noSpend[d] : doneOf(h.id, { date: d, ...(H.days[d] || {}) }) >= 1)).length} จาก ${cells.length} วัน`}>
                {cells.map((d) => { const v = h.id === 'nospend' ? (noSpend[d] ? 1 : 0) : doneOf(h.id, { date: d, ...(H.days[d] || {}) }); return <i key={d} title={`${new Date(d + 'T12:00:00').toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' })} · ${dayDetail(h.id, d, { date: d, ...(H.days[d] || {}) }, { noSpend })}`} style={{ background: v >= 1 ? h.color : v > 0 ? `${h.color}66` : undefined }} /> })}
              </span>
              <span className="st num"><Emo e="🔥" size={15} />{H.by[h.id].streak}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card p-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-center" data-testid="habit-totals">
        <Total emoji={<Emo k="hb_read" size={24} />} v={`${H.finished.length} เล่ม`} sub={`${H.pagesTotal.toLocaleString()} หน้า`} onClick={() => openHabit('read')} />
        <Total emoji={<Emo k="hb_exercise" size={24} />} v={`${(H.reps.push + H.reps.squat + H.reps.sit).toLocaleString()} ครั้ง`} sub={`วิดพื้น ${H.reps.push.toLocaleString()}`} onClick={() => openHabit('exercise')} />
        <Total emoji={<Emo k="hb_meditate" size={24} />} v={`${Math.floor(H.medMin / 60)} ชม. ${H.medMin % 60} น.`} sub="สมาธิสะสม" onClick={() => openHabit('meditate')} />
        <Total emoji={<Emo k="hb_vocab" size={24} />} v={`${H.learnt} คำ`} sub="จำได้แล้ว" onClick={() => openHabit('vocab')} />
      </section>
    </div>
  )
}
function Total({ emoji, v, sub, onClick }) {
  return <button onClick={onClick} className="px-inner p-3 hover:bg-slate-900/[.02]"><div className="text-xl">{emoji}</div><div className="font-semibold text-sm num mt-1">{v}</div><div className="text-[11px] text-slate-500">{sub}</div></button>
}
