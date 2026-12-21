/**
 * What a card affects, at a glance: ⚔ the hunt, 🏘 the town / money rewards, ✨ looks or story only.
 * Usage: <EffectTags hunt town look /> or <EffectTags none note="ไม่มีผลกับเกม" />
 */
const TAG = {
  hunt: ['ส่งผลการล่า', 'border-rose-400 bg-rose-50 text-rose-700', 'Swords'],
  town: ['ส่งผลเมือง/รางวัล', 'border-amber-400 bg-amber-50 text-amber-800', 'Castle'],
  look: ['ความสวยงาม/เนื้อเรื่อง', 'border-violet-300 bg-violet-50 text-violet-700', 'Sparkles'],
}
import { PxIcon } from './px'
import { Info } from './IconChips'
export default function EffectTags({ hunt, town, look, note, className = '' }) {
  const on = [hunt && 'hunt', town && 'town', look && 'look'].filter(Boolean)
  return (
    <div className={`flex flex-wrap items-center gap-1 mb-2 ${className}`} data-testid="effect-tags">
      {on.map((k) => <span key={k} className={`inline-flex items-center gap-0.5 text-[9px] font-bold border px-1 py-px ${TAG[k][1]}`}><PxIcon name={TAG[k][2]} size={10} />{TAG[k][0]}</span>)}
      {note && (String(note).length <= 40 ? <span className="text-[10px] text-slate-500">{note}</span> : <Info label="ผลของการ์ดนี้" testid="effect-note">{note}</Info>)}
    </div>
  )
}
