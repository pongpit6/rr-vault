import { En } from './EnTitle'
import { useState } from 'react'
import { Sparkles, Emo, PxIcon } from './px'
import EffectTags from './EffectTags'
import { Help } from './IconChips'

/** five-axis radar, pure SVG, pixel-ish (square points) */
function Radar({ areas, size = 200 }) {
  const [hov, setHov] = useState(null)
  const c = size / 2, r = size / 2 - 28, n = areas.length
  const pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [c + Math.cos(a) * r * v, c + Math.sin(a) * r * v] }
  const ring = (v) => areas.map((_, i) => pt(i, v).join(',')).join(' ')
  const shape = areas.map((a, i) => pt(i, a.score ?? 0).join(',')).join(' ')
  return (
    <div className="relative mx-auto" style={{ maxWidth: size }} onMouseLeave={() => setHov(null)}>
    <svg viewBox={`0 0 ${size} ${size}`} width="100%" className="block" data-testid="life-radar">
      {[0.25, 0.5, 0.75, 1].map((v) => <polygon key={v} points={ring(v)} fill="none" stroke="rgba(15,23,42,.12)" strokeWidth="1" />)}
      {areas.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="rgba(15,23,42,.08)" /> })}
      <polygon points={shape} fill="rgba(20,184,166,.25)" stroke="#0d9488" strokeWidth="2" strokeLinejoin="round" />
      {areas.map((a, i) => { const [x, y] = pt(i, a.score ?? 0); return <rect key={a.id} x={x - 3} y={y - 3} width="6" height="6" fill={a.color} stroke="#1e293b" strokeWidth={hov === i ? 2 : 1} /> })}
      {/* big invisible hit areas along each axis: point or tap to read that area */}
      {areas.map((a, i) => { const [x, y] = pt(i, 1.05); return <line key={'h' + a.id} x1={c} y1={c} x2={x} y2={y} stroke="transparent" strokeWidth="26" onMouseEnter={() => setHov(i)} onClick={() => setHov(hov === i ? null : i)} style={{ cursor: 'pointer' }} /> })}
      {areas.map((a, i) => { const [x, y] = pt(i, 1.2); return <g key={a.id}><foreignObject x={x - 21} y={y - 8} width={16} height={16}><Emo e={a.emoji} size={16} /></foreignObject><text x={x + 6} y={y + 4} textAnchor="middle" fontSize="11" fill="currentColor">{a.score == null ? '—' : Math.round(a.score * 100)}</text></g> })}
    </svg>
    {hov != null && (() => { const a = areas[hov], [x, y] = pt(hov, 0.55); return (
      <div className="absolute px-2.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs pointer-events-none whitespace-nowrap z-10" style={{ left: `${(x / size) * 100}%`, top: `${(y / size) * 100}%`, transform: 'translate(-50%,-50%)' }} data-testid="radar-tip">
        <div className="font-semibold">{a.name} · {a.score == null ? 'ยังไม่ทราบ' : `${Math.round(a.score * 100)}%`}</div>
        {(a.parts || []).map((p) => <div key={p.id} className="text-white/70">{p.name} {p.pct == null ? 'ยังไม่ทราบ' : p.target ? `${p.count}/${p.target}` : `${Math.round(p.pct * 100)}%`}</div>)}
      </div>) })()}
    </div>
  )
}

/** Status: the five life areas as "share of the plan kept", last 30 days */
export function LifeStatsCard({ rpg }) {
  const L = rpg.life
  return (
    <section className="px-card p-4" data-testid="life-stats">
      <div className="flex items-center gap-2 mb-2">
        <Sparkles size={16} className="text-teal-600" />
        <h2 className="lq-h2 flex-1"><En t="LIFE STATS" th="ค่าพลัง 5 ด้านของชีวิต" /></h2>
      </div>
      <EffectTags hunt note="แต่ละด้านให้บัฟการล่าทุกวันตาม % ของด้านนั้น" />
      <Help label="คิดคะแนนยังไง" testid="growth-how" className="mb-2">คิดจากการทำตามเป้า 30 วันล่าสุด แต่ละเป้าเต็มที่ 100% ทำเกินไม่ได้คะแนนเพิ่ม{L.rest ? ` · ไม่นับวันพัก ${L.rest} วัน` : ''}</Help>
      {!L.enough ? <div className="text-sm text-slate-500 py-4 text-center">ข้อมูลยังไม่พอ ลองบันทึกนิสัยหรือรายการสักสองสามวัน</div> : (
        <div className="grid sm:grid-cols-[200px_1fr] gap-4 items-center">
          <Radar areas={L.areas} />
          <div className="space-y-2.5">
            {L.areas.map((a) => (
              <div key={a.id}>
                <div className="flex items-baseline gap-2 text-sm"><span><Emo e={a.emoji} size={16} /></span><span className="flex-1 font-semibold">{a.name}</span><span className="px-font text-[11px]">{a.score == null ? '—' : `${Math.round(a.score * 100)}%`}</span></div>
                <div className="px-seg mt-1">{Array.from({ length: 20 }, (_, i) => <span key={i} className={i < Math.round((a.score || 0) * 20) ? 'on' : ''} />)}</div>
                {(() => { const b = L.buffs?.find((x) => x.area === a.id); return b && <div className={`text-[11px] font-semibold mt-0.5 ${b.value ? 'text-emerald-700' : 'text-slate-400'}`} data-testid={`life-buff-${a.id}`}><PxIcon name="Swords" size={11} /> บัฟวันนี้: {b.text} <span className="font-normal text-slate-400">· ที่ 100%: {b.full}</span></div> })()}
                <div className="text-[10px] text-slate-500 mt-0.5 flex flex-wrap gap-x-3">
                  {a.parts.map((p) => <span key={p.id}>{p.name} {p.pct == null ? 'ยังไม่ทราบ' : p.target ? `${p.count}/${p.target}` : `${Math.round(p.pct * 100)}%`}</span>)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

const STAGE_LABEL = ['', 'ขั้น 1', 'ขั้น 2 · มีรัศมี', 'ขั้น 3 · ออร่าเต็มตัว']
/** one line under each party member: permanent growth stage and what opens the next */
export function GrowthLine({ rpg, id }) {
  const m = rpg.growth?.members?.[id]
  if (!m) return null
  return (
    <div className="mt-2 px-inner px-2.5 py-1.5 text-[11px] flex items-center gap-2" data-testid={`growth-${id}`}>
      <span className="px-font text-[8px] text-amber-600 shrink-0">{'★'.repeat(m.stage)}{'☆'.repeat(3 - m.stage)}</span>
      <span className="flex-1 min-w-0"><b>{m.title}</b> <span className="text-slate-500">{STAGE_LABEL[m.stage]}</span>{m.next && <span className="text-slate-500"> · ถัดไป: {m.next} ({m.pts}/{m.nextAt})</span>}</span>
    </div>
  )
}
