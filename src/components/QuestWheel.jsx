/* วงล้อนำโชคของกิลด์: spun once for every weekly quest hand-in. The prize is rolled when you hand in (rpg.turnInQuest)
 * and stored with the quest, so this only animates the wheel to where it already landed. Wheel and pointer are PixelLab art;
 * the prize icons on the slices come from the pixel icon atlas. Odds: WHEEL in lib/npcQuest.js. */
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { PxIcon } from './px'
import ItemIcon from './ItemIcon'
import { Portrait } from './RpgBits'
import { WHEEL, WHEEL_SLICES, wheelOdds, REWARD_NAME } from '../lib/npcQuest'
import { MATS, MON_BY_ID, MAP_BY_ID } from '../lib/farmData'

/** centre of slice i in degrees clockwise from the top, measured on the PixelLab wheel (slices are 36° wide, starting 3.5° right of the top) */
const SLICE_OFF = 21.5
const sliceAt = (i) => SLICE_OFF + i * (360 / WHEEL_SLICES)

/** the icon for a prize kind (mat uses the quest map's first material) */
export function PrizeIcon({ k, map, size = 18 }) {
  if (k === 'gold') return <PxIcon name="em_gold" size={size} />
  if (k === 'fiat') return <PxIcon name="em_fiat" size={size} />
  if (k === 'bigfiat') return <PxIcon name="em_moneybag" size={size} />
  if (k === 'card') return <PxIcon name="em_card" size={size} />
  if (k === 'potion') return <PxIcon name="rl_flask" size={size} />
  if (k === 'scroll') return <ItemIcon k="ink" size={size} />
  if (k === 'mat') return <ItemIcon k={MAP_BY_ID[map]?.mats?.[0] || 'herb'} size={size} />
  return <ItemIcon k={k} size={size} />
}
export const prizeName = (p) => p.name || REWARD_NAME[p.k] || MATS[p.k]?.name || p.k
/** "เศษทองคำ 1 · 150 FIAT · การ์ดสไลม์ใบไม้" */
export const givesText = (g = {}) => Object.entries(g).map(([k, v]) => (k === 'card' ? `การ์ด${MON_BY_ID[v]?.name || ''}` : k === 'fiat' ? `${v} FIAT` : `${REWARD_NAME[k] || MATS[k]?.name || k} ${v}`)).join(' · ')

/** the odds table under a weekly quest */
export function WheelOdds({ q }) {
  const odds = wheelOdds(q.slot, q.band), fiat = q.reward.fiat || 0
  const amt = (p) => (p.k === 'fiat' || p.k === 'bigfiat' ? `${Math.round(fiat * p.amt)} FIAT` : p.k === 'card' ? '1 ใบ (มอนแผนที่นี้)' : p.k === 'mat' ? `${p.amt} ชิ้น (แผนที่นี้)` : p.k === 'scroll' ? `อย่างละ ${p.amt}` : p.amt)
  return (
    <div className="px-inner p-2 space-y-1" data-testid="wheel-odds">
      <div className="flex items-center gap-1.5 font-semibold text-[11px]"><img src="./sprites/quest_wheel.png" alt="" width={18} height={18} style={{ imageRendering: 'pixelated' }} />วงล้อนำโชค · หมุน 1 ครั้งตอนส่ง</div>
      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">{odds.map((p) => (
        <div key={p.k} className={`flex items-center gap-1 text-[10px] ${p.k === 'gold' || p.k === 'shard' ? 'text-amber-700 font-semibold' : 'text-slate-600'}`} data-testid={`odds-${p.k}`}>
          <PrizeIcon k={p.k} map={q.map} size={14} /><span className="flex-1 truncate">{prizeName(p)} {amt(p)}</span><b className="num">{p.pct}%</b>
        </div>))}</div>
      {q.slot !== 'c' && <div className="text-[10px] text-slate-400">GOLD และเศษทองคำมีเฉพาะวงล้อภารกิจบอส</div>}
    </div>
  )
}

/** the spinning wheel shown right after a weekly hand-in */
export default function QuestWheel({ q, spin, onClose }) {
  const list = WHEEL[q.slot], slices = Array.from({ length: WHEEL_SLICES }, (_, i) => list.find((p) => p.at.includes(i)))
  const [turn, setTurn] = useState(0), [done, setDone] = useState(false)
  const target = 360 * 6 - sliceAt(spin.slice) + ((spin.slice * 37) % 13) - 6 // turn the landing slice under the pointer (a little off-centre, like a real wheel)
  useEffect(() => { const t = setTimeout(() => setTurn(target), 60); const e = setTimeout(() => setDone(true), 4400); return () => { clearTimeout(t); clearTimeout(e) } }, [target])
  const big = spin.k === 'gold' || spin.k === 'shard'
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center" data-testid="quest-wheel" data-prize={spin.k}>
      <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm anim-fade" onClick={done ? onClose : undefined} />
      <div className="ui-sheet relative w-[min(92vw,360px)] bg-white border border-slate-200 rounded-[28px] shadow-2xl p-4 flex flex-col items-center gap-3 anim-pop">
        <div className="flex items-center gap-2 self-stretch"><Portrait sprite={q.giver} size={34} /><div className="text-xs leading-tight"><b>วงล้อนำโชคของกิลด์</b><div className="text-slate-500">{q.name}</div></div></div>
        <div className="relative" style={{ width: 256, height: 268 }}>
          <img src="./sprites/quest_pointer.png" alt="" width={40} height={40} className={`absolute left-1/2 -translate-x-1/2 top-0 z-10 ${done ? '' : 'wheel-tick'}`} style={{ imageRendering: 'pixelated' }} />
          <div className="absolute left-0 top-3" style={{ width: 256, height: 256, transform: `rotate(${turn}deg)`, transition: 'transform 4.2s cubic-bezier(.12,.72,.14,1)' }} data-testid="wheel-disc">
            <img src="./sprites/quest_wheel.png" alt="" width={256} height={256} style={{ imageRendering: 'pixelated' }} />
            {slices.map((p, i) => p && (
              <span key={i} className="absolute" style={{ left: 128, top: 128, transform: `rotate(${sliceAt(i)}deg) translate(0,-84px) rotate(${-sliceAt(i)}deg) translate(-50%,-50%)` }}>
                <span className={`grid place-items-center rounded-full bg-white/80 ${done && i === spin.slice ? 'ring-4 ring-amber-300 wheel-glow' : ''}`} style={{ width: 30, height: 30 }}><PrizeIcon k={p.k} map={q.map} size={22} /></span>
              </span>))}
          </div>
          {done && big && <div className="absolute inset-0 pointer-events-none">{Array.from({ length: 14 }, (_, i) => <span key={i} className="wheel-spark" style={{ left: `${10 + ((i * 53) % 80)}%`, top: `${8 + ((i * 31) % 70)}%`, animationDelay: `${(i % 7) * 0.12}s` }} />)}</div>}
        </div>
        <div className={`self-stretch text-center rounded-xl px-3 py-2 text-sm transition-opacity ${done ? 'opacity-100' : 'opacity-0'} ${big ? 'bg-amber-50 border border-amber-300 text-amber-900' : 'bg-emerald-50 border border-emerald-300 text-emerald-900'}`} data-testid="wheel-result">
          {spin.k === 'gold' ? <b>แจ็กพอต! </b> : big ? <b>โชคดี! </b> : null}ได้ {givesText(spin.gives)}
          <div className="text-[11px] opacity-80">รางวัลหลัก: {givesText(q.reward)}</div>
        </div>
        <button type="button" className="px-btn w-full justify-center" disabled={!done} onClick={onClose} data-testid="wheel-close">{done ? 'รับรางวัล' : 'กำลังหมุน…'}</button>
      </div>
    </div>,
    document.body,
  )
}
