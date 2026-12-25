/* Settings → เกม: game options and สูตร (cheats). View-only cheats live on this device and never touch the save;
 * real cheats (stamina / drops / FIAT ×2) are saved with the game, show a "ใช้สูตรอยู่" badge, and never touch GOLD or gold shards. */
import { En } from './EnTitle'
import { useStore } from '../store'
import { useRpg } from '../lib/rpg'
import { LAND } from '../lib/town'
import { weatherTH } from '../lib/world'
import { useGuide } from './guideStore'
import { PxIcon } from './px'

const Seg = ({ value, options, onChange, testid }) => (
  <div className="flex flex-wrap gap-1" data-testid={testid}>
    {options.map(([v, label]) => (
      <button key={String(v)} onClick={() => onChange(v)} className={`px-2 py-1 text-xs rounded border ${value === v ? 'bg-ac text-white border-transparent' : 'border-slate-300 text-slate-600 hover:bg-slate-900/[.04]'}`} data-on={value === v || undefined}>{label}</button>
    ))}
  </div>
)
const Toggle = ({ on, onClick, title, sub, testid }) => (
  <button onClick={onClick} className="w-full flex items-center gap-3 text-left text-sm py-1.5" data-testid={testid}>
    <span className="flex-1 min-w-0"><span className="block font-medium">{title}</span>{sub && <span className="block text-[11px] text-slate-500">{sub}</span>}</span>
    <span className={`w-10 h-[22px] rounded-full p-0.5 shrink-0 ${on ? 'bg-ac' : 'bg-slate-900/10'}`}><span className={`block w-[18px] h-[18px] rounded-full bg-white transition ${on ? 'translate-x-[18px]' : ''}`} /></span>
  </button>
)

export default function GameSettings() {
  const ui = useStore((s) => s.ui), setUi = useStore((s) => s.setUi)
  const rpg = useRpg()
  const showGuide = useGuide((s) => s.show)
  const cv = ui.cheatView || {}
  const setCv = (p) => setUi({ cheatView: { ...cv, ...p } })
  const ch = rpg?.cheat || {}
  return (
    <section className="card p-4 space-y-4" data-testid="game-settings">
      <button type="button" onClick={() => showGuide()} className="w-full flex items-center gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-left hover:bg-emerald-100" data-testid="open-guide">
        <PxIcon name="BookOpen" size={28} />
        <span className="flex-1 min-w-0"><span className="block font-semibold text-sm"><En t="Guide" th="ตำราเกม" /></span><span className="block text-[11px] text-slate-600">วิธีเล่น ความหมายของค่าต่าง ๆ และตัวเลขของคุณตอนนี้</span></span>
        <span className="text-slate-400">›</span>
      </button>

      <div>
        <div className="font-semibold"><En t="Options" th="ตัวเลือกของเกม" /> </div>
        <Toggle on={!ui.noBubbles} onClick={() => setUi({ noBubbles: !ui.noBubbles })} title="กล่องคำพูดในฉากเมือง" sub="แสดงคำพูดเหนือหัวชาวเมือง" testid="opt-bubbles" />
        <Toggle on={!!ui.lowAnim} onClick={() => setUi({ lowAnim: !ui.lowAnim })} title="ประหยัดแบตเตอรี่" sub="ฉากเมืองและพื้นหลังขยับช้าลง" testid="opt-lowanim" />
      </div>

      <div className="space-y-2 border-t border-slate-100 pt-3">
        <div className="font-semibold"><En t="Preview Cheats" th="ลองดูเฉย ๆ ไม่เปลี่ยนข้อมูล" />  <span className="text-[11px] font-normal text-slate-500">ไม่เปลี่ยนข้อมูลเกม มีผลเฉพาะเครื่องนี้</span></div>
        <div className="text-xs text-slate-600">ความเร็วการล่า (ตอนเปิดดูฉากล่า · ใช้พลังกายเท่าเดิม)</div>
        <Seg value={cv.speed || 1} onChange={(v) => setCv({ speed: v })} options={[[1, 'ปกติ'], [2, '×2'], [4, '×4']]} testid="cheat-speed" />
        <div className="text-xs text-slate-600">ลองดูฉากเมือง</div>
        <Seg value={cv.land || 0} onChange={(v) => setCv({ land: v || null })} options={[[0, 'ของจริง'], ...LAND.slice(1).map((L) => [L.lv, `L${L.lv}`])]} testid="cheat-land" />
        <div className="text-xs text-slate-600">ช่วงเวลาในฉากเมือง</div>
        <Seg value={cv.tod || ''} onChange={(v) => setCv({ tod: v || null })} options={[['', 'ตามนาฬิกา'], ['morning', 'Morning'], ['day', 'Day'], ['evening', 'Evening'], ['night', 'Night']]} testid="cheat-tod" />
        <div className="text-xs text-slate-600">อากาศในฉากเมือง</div>
        <Seg value={cv.weather || ''} onChange={(v) => setCv({ weather: v || null })} options={[['', 'ตามจริง'], ...['sun', 'cloud', 'rain', 'storm', 'fog'].map((w) => [w, weatherTH(w)])]} testid="cheat-weather" />
      </div>

      <div className="space-y-1 border-t border-slate-100 pt-3">
        <div className="font-semibold"><En t="Real Cheats" th="ใช้สูตรจริง" />  {rpg?.cheatOn && <span className="ml-1 text-[11px] px-1.5 py-0.5 rounded bg-rose-500 text-white align-middle" data-testid="cheat-badge-settings">ใช้สูตรอยู่</span>}</div>
        <div className="text-[11px] text-slate-500">มีผลทุกเครื่อง · ไม่คูณ GOLD เศษทองคำ และรางวัลจากชีวิตจริง (ความสำเร็จ, ขั้นการเงิน) · ปิดเมื่อไรกลับเป็นปกติทันที</div>
        {rpg ? <>
          <Toggle on={ch.stam} onClick={() => rpg.setCheat({ stam: !ch.stam })} title="พลังกายรายวัน ×2" testid="cheat-stam" />
          <Toggle on={ch.drop} onClick={() => rpg.setCheat({ drop: !ch.drop })} title="ของดรอป ×2" sub="ทุกอย่างยกเว้นเศษทองคำ" testid="cheat-drop" />
          <Toggle on={ch.fiat} onClick={() => rpg.setCheat({ fiat: !ch.fiat })} title="FIAT ในเกม ×2" sub="รายได้เมืองที่เก็บ และเงินจากการขายของ" testid="cheat-fiat" />
        </> : <div className="text-xs text-slate-400">เปิดเกมก่อนเพื่อใช้สูตร</div>}
      </div>
    </section>
  )
}
