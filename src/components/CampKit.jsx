/* ตั้งแคมป์: the camp scene (drawn over the current map's backdrop, by time of day) and the camp card (rest / routines /
 * life skills). Rules: lib/camp.js. Art: PixelLab tent, fire, routine props and sit-down poses (camp_* in /sprites). */
import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { SHEETS } from '../lib/spriteSheets'
import { heroSheet } from '../lib/heroStage'
import { todOf, phaseArt } from '../lib/timeOfDay'
import { ROUTINES, ROUTINE_BY_ID, perkAt, LS_MAX, CAMP_SUP_DAYS, LS_XP } from '../lib/camp'
import { MATS } from '../lib/farmData'
import { Portrait } from './RpgBits'

const W = 400, H = 180, GY = 168
const MAP_GROUND = { meadow: 93, forest: 82, mine: 88, swamp: 95, desert: 95, snow: 112, volcano: 100, shadow: 102, core: 88 }
/** frames of the PixelLab sit-down loops (64×64 strips) */
const SIT = { hero: 5, healer: 5, mage: 5, ranger: 5 }
const useNow = (ms) => { const [t, setT] = useState(Date.now()); useEffect(() => { const iv = setInterval(() => setT(Date.now()), ms); return () => clearInterval(iv) }, [ms]); return t }

/** an animated 64px-strip sprite, sized to h (px of the 400×180 scene, scaled with the scene) */
function Strip({ src, n, seq, fps = 6, x, h = 46, flip = false, now }) {
  const order = seq || Array.from({ length: n }, (_, i) => i), f = order[Math.floor((now / 1000) * fps) % order.length]
  return (
    <div className="absolute pointer-events-none" style={{ left: `${(x / W) * 100}%`, bottom: `${((H - GY) / H) * 100}%`, width: `${(h / W) * 100}%`, aspectRatio: '1', transform: `translateX(-50%)${flip ? ' scaleX(-1)' : ''}`,
      backgroundImage: `url(./sprites/${src}.png)`, backgroundSize: `${n * 100}% 100%`, backgroundPosition: `${(f / Math.max(1, n - 1)) * 100}% 0`, imageRendering: 'pixelated' }} />
  )
}
const Prop = ({ k, x, h = 34, now, anim }) => anim
  ? <Strip src={`camp_${k}`} n={anim} x={x} h={h} now={now} fps={8} />
  : <img src={`./sprites/camp_${k}.png`} alt="" className="absolute -translate-x-1/2 pointer-events-none" style={{ left: `${(x / W) * 100}%`, bottom: `${((H - GY) / H) * 100}%`, width: `${(h / W) * 100}%`, imageRendering: 'pixelated' }} />

/** which sheet a member uses (the hero follows the worn outfit or skin) */
const sheetOf = (sprite, kind) => { const nm = heroSheet(`${sprite}_${kind}`); return SHEETS[nm] ? nm : `${sprite}_${kind}` }

/** the camp scene: tent, fire, members resting (pose by time of day) or working at their station; view = a routine to look at */
export function CampScene({ rpg, mapId, view = null, onView }) {
  const now = useNow(120), tod = todOf().id, camp = rpg.camp
  const members = rpg.party.filter((p) => p.joined)
  const R = view && ROUTINE_BY_ID[camp.work?.[view]]
  const bg = R?.scene || mapId
  const ground = MAP_GROUND[bg] || 100, top = GY - 2 * ground
  const pose = (p) => {
    const rid = camp.work?.[p.id]
    if (rid) return 'work'
    if (tod === 'night') return 'sleep'
    if (tod === 'morning') return 'idle'
    // sitting poses exist for the four base looks; another outfit or skin stands by the fire instead
    return SIT[p.sprite] && heroSheet(`${p.sprite}_idle`) === `${p.sprite}_idle` ? 'sit' : 'idle'
  }
  const Member = ({ p, x, flip }) => {
    const ps = pose(p)
    if (ps === 'sleep') return null
    if (ps === 'sit') return <Strip src={`camp_sit_${p.sprite}`} n={SIT[p.sprite]} fps={3} x={x} now={now} flip={flip} />
    const nm = sheetOf(p.sprite, ps === 'work' ? 'atk' : 'idle'), sp = SHEETS[nm] || SHEETS[`${p.sprite}_idle`]
    return <Strip src={nm} n={sp?.n || 5} seq={sp?.seq} fps={ps === 'work' ? 5 : 4} x={x} now={now} flip={flip} />
  }
  const sleepers = members.filter((p) => pose(p) === 'sleep').length
  return (
    <div className="relative w-full overflow-hidden" style={{ aspectRatio: `${W} / ${H}`, background: '#bae6fd' }} data-testid="camp-scene" data-tod={tod}>
      <img src={`./sprites/${phaseArt(`map_${bg}`, tod)}.png`} alt="" className="absolute left-0 w-full" style={{ top: `${(top / H) * 100}%`, height: `${(240 / H) * 100}%`, imageRendering: 'pixelated' }} />
      {tod === 'night' && <div className="absolute inset-0 bg-indigo-950/25 pointer-events-none" />}
      {R ? (
        <>
          <Prop k={R.prop} x={150} h={50} now={now} />
          <Member p={members.find((p) => p.id === view)} x={230} flip />
          <div className="absolute left-2 bottom-2 text-[10px] bg-white/85 px-1.5 py-0.5">{members.find((p) => p.id === view)?.name} · {R.name}</div>
          <button className="absolute right-2 bottom-2 text-[10px] bg-slate-900/80 text-white px-1.5 py-0.5" onClick={() => onView?.(null)} data-testid="camp-back">← กลับแคมป์</button>
        </>
      ) : (
        <>
          <Prop k="tent" x={70} h={70} now={now} />
          {sleepers > 0 && <div className="absolute text-[11px] font-bold text-white drop-shadow animate-pulse" style={{ left: '22%', bottom: '58%' }}>Z z z</div>}
          <Prop k="bench" x={150} h={40} now={now} />
          <Prop k="fire" x={200} h={26} now={now} anim={7} />
          {tod !== 'day' && <div className="absolute rounded-full pointer-events-none" style={{ left: '42%', bottom: '2%', width: '16%', aspectRatio: '1', background: 'radial-gradient(circle, rgba(251,191,36,.35), transparent 70%)' }} />}
          {members.map((p, i) => {
            const rid = camp.work?.[p.id], x = rid ? 270 + i * 34 : [140, 168, 235, 258][i]
            return (
              <div key={p.id}>
                {rid && <Prop k={ROUTINE_BY_ID[rid].prop} x={x + 16} h={24} now={now} />}
                <Member p={p} x={x} flip={!rid && x > 200} />
                {rid && <button className="absolute -translate-x-1/2 text-[9px] bg-white/85 px-1 leading-tight" style={{ left: `${(x / W) * 100}%`, bottom: '30%' }} onClick={() => onView?.(p.id)} data-testid={`camp-view-${p.id}`}>{ROUTINE_BY_ID[rid].name.split(' ')[0]}</button>}
              </div>
            )
          })}
        </>
      )}
      <div className="absolute left-2 top-2 px-font text-[10px] bg-white/85 px-1.5 py-0.5">ตั้งแคมป์ · {{ morning: 'เช้า', day: 'กลางวัน', evening: 'เย็น', night: 'กลางคืน' }[tod]}</div>
    </div>
  )
}

/** the camp controls: on/off, supplies, who works where, life skills */
export function CampCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const c = rpg.camp, members = rpg.party.filter((p) => p.joined)
  const itemName = (k) => (k === 'meal' ? 'อาหาร' : k === 'eqshard' ? 'เศษอุปกรณ์' : MATS[k]?.name || k)
  return (
    <section className="px-card p-3 space-y-2" data-testid="camp-card">
      <div className="flex items-center gap-2">
        <b className="flex-1 text-sm">ตั้งแคมป์</b>
        <button className={`px-btn !py-1 text-xs ${c.on ? '' : 'grad-bg text-white'}`} onClick={() => { const on = rpg.campToggle(); showToast(on ? 'ตั้งแคมป์แล้ว ทีมหยุดล่า' : 'เก็บแคมป์ ออกล่าต่อ') }} data-testid="camp-toggle">{c.on ? 'เก็บแคมป์ ออกล่า' : 'ตั้งแคมป์'}</button>
      </div>
      <div className="text-[11px] text-slate-500">ตั้งแคมป์แล้วทีมหยุดล่า พลังกายรายวันที่เหลือตอนเที่ยงคืนเก็บเป็นเสบียง (สูงสุด {CAMP_SUP_DAYS} วัน) ไว้ล่าทีหลัง · ส่งคนไปทำกิจวัตรได้ ครั้งละพลัง 1 แต้ม ได้ของเล็กน้อยและทักษะชีวิต</div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]" data-testid="camp-stats">
        <span>เสบียง <b className="num">{c.sup || 0}</b>/{c.cap}</span>
        <span>อาหาร <b className="num">{c.meals}</b> จาน (พลัง +{c.mealPct}% ต่อการล่า)</span>
      </div>
      {c.away && <div className="text-[11px] px-inner p-2">ระหว่างไม่อยู่ ทำงาน {c.away.n} ครั้ง · ได้ {Object.entries(c.away.got).map(([k, v]) => `${itemName(k)} ${v}`).join(' · ') || '-'}</div>}
      <div className="space-y-1" data-testid="camp-work">
        <div className="text-[11px] font-semibold">ใครทำอะไร {!c.on && <span className="font-normal text-slate-500">(ทำงานเฉพาะตอนตั้งแคมป์)</span>}</div>
        {members.map((p) => (
          <div key={p.id} className="flex items-center gap-2 text-[12px]">
            <Portrait sprite={p.sprite} size={22} /><span className="w-12 shrink-0">{p.name}</span>
            <select className="field !py-0.5 text-[12px] flex-1" value={c.work?.[p.id] || ''} onChange={(e) => rpg.campWork(p.id, e.target.value || null)} data-testid={`camp-work-${p.id}`}>
              <option value="">พักผ่อน</option>
              {ROUTINES.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>))}
      </div>
      <details className="px-inner p-2" data-testid="camp-skills">
        <summary className="text-[12px] font-semibold cursor-pointer">ทักษะชีวิต (เลเวล 1–{LS_MAX})</summary>
        <div className="mt-1.5 space-y-1.5">{c.skills.map((s) => (
          <div key={s.id} className="text-[11px]" data-testid={`ls-${s.id}`}>
            <div className="flex items-center gap-1"><b className="flex-1">{s.name}</b><span>Lv {s.lv}</span></div>
            <div className="px-xp"><div style={{ width: `${s.need ? (s.into / s.need) * 100 : 100}%` }} /></div>
            <div className="text-slate-500">{s.lv > 1 ? `ตอนนี้: ${s.perk(perkAt(s, s.lv))}` : 'ยังไม่มีผล'} · เลเวล {LS_MAX}: {s.perk(perkAt(s, LS_MAX))} · {rpg.traces?.[s.habit] ? <span className="text-emerald-700">วันนี้{s.habitName}แล้ว EXP ×2</span> : `${s.habitName}จริงวันนั้น EXP ×2`}</div>
          </div>))}</div>
        <div className="text-[10px] text-slate-400 mt-1">ทำงาน 1 ครั้ง = {LS_XP} EXP · ไม่มี GOLD หรือเศษทองจากแคมป์</div>
      </details>
      {(c.log || []).length > 0 && <div className="text-[11px] text-slate-500" data-testid="camp-log">ล่าสุด: {(c.log || []).slice(-4).reverse().map((w) => `${rpg.party.find((p) => p.id === w.member)?.name} ${ROUTINE_BY_ID[w.rid]?.name.split(' ')[0]}${Object.keys(w.got).length ? ` → ${Object.entries(w.got).map(([k, v]) => `${itemName(k)} ${v}`).join(', ')}` : ''}`).join(' · ')}</div>}
    </section>
  )
}
