// Activities V3 harness for Playwright: ?game=shell (Phase 0 shell demo) — fixtures only, no store, no rewards.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/themes.css'
import { ActivityShell, HudChip, ActBtn, ResultSheet } from '../src/components/activity/ActivityShell'
import { UpgradeTree } from '../src/components/activity/MasteryKit'
import { useMotionQueue, useMotionPref } from '../src/components/activity/motion'
import { useDispatcher } from '../src/components/activity/input'
import { upgrade, progOf, needXP } from '../src/lib/activities/progress'
import { Actor } from '../src/components/GameScene'

const q = new URLSearchParams(location.search)
window.__log = []
function ShellDemo() {
  const [n, setN] = useState(0), [sel, setSel] = useState(null), [res, setRes] = useState(false)
  const [act, setAct] = useState({ progress: { fish: { xp: needXP(9), tokens: 75, tracks: { rod: 2, reel: 1 } } }, week: { fish: { wk: 'w', xp: 60, tk: 12 } } })
  const [pref] = useMotionPref(), mq = useMotionQueue(pref), { dispatch, isPending } = useDispatcher()
  const doCast = () => dispatch(`cast:${n}`, async () => { setN((x) => x + 1); window.__log.push('cast'); mq.play([{ eventId: `c${n}a`, kind: 'cast', labelTh: 'เหวี่ยงเบ็ด' }, { eventId: `c${n}b`, kind: 'splash', labelTh: 'ตูม!' }]) })
  return <ActivityShell id="shell" title="ทดสอบกระดาน" status="เหลือ 5 เบ็ด" bg="stage_fish" onClose={() => { window.__closed = true }}
    onCancel={() => { if (sel) { setSel(null); return true } return false }}
    keys={{ Enter: doCast, Space: () => mq.skip(), Digit1: () => setSel('a'), Digit2: () => setSel('b') }}
    shortcuts={[['1–2', 'เลือก'], ['Enter', 'ยืนยัน'], ['Space', 'ข้ามแอนิเมชัน']]}
    hud={<><HudChip icon="🎣" label="เบ็ด" value={`${n}/5`} testid="hud-casts" /><HudChip icon="⭐" label="Lv" value="9" tone="good" /></>}
    scene={<><div className="absolute left-[8%] bottom-[8%]"><Actor who="npc_fisher" size={72} face="right" /></div>
      {mq.cur && <div className="absolute inset-0 grid place-items-center pointer-events-none"><span className="text-[28px] font-black text-white fx-pop" style={{ textShadow: '2px 2px 0 #000' }} data-testid="fx-label">{mq.cur.labelTh}</span></div>}</>}
    tray={<div className="grid grid-cols-2 gap-1.5"><ActBtn onClick={() => setSel('a')} kbd="1" testid="pick-a" primary={sel === 'a'}>ตัวเลือก A</ActBtn><ActBtn onClick={() => setSel('b')} kbd="2" testid="pick-b" primary={sel === 'b'}>ตัวเลือก B</ActBtn></div>}
    panel={<div className="space-y-2 text-[14px]"><div data-testid="state">เลือก: {sel || '-'} · เหวี่ยงแล้ว {n}</div>{Array.from({ length: 8 }, (_, i) => <div key={i} className="px-inner p-2">บันทึกเหตุการณ์ {i + 1}</div>)}<ActBtn disabled why="ต้องเลือกตัวเลือกก่อน" testid="disabled-demo">ปุ่มที่ยังกดไม่ได้</ActBtn><ActBtn onClick={() => setRes(true)} testid="show-result">ดูหน้าผลลัพธ์</ActBtn></div>}
    primary={<ActBtn primary size="lg" onClick={doCast} disabled={isPending(`cast:${n}`) || mq.busy} why={mq.busy ? 'กำลังเล่นแอนิเมชัน (Space ข้าม)' : null} kbd="Enter" testid="primary">เหวี่ยงเบ็ด</ActBtn>}
    tabs={{ upgrade: <UpgradeTree game="fish" prog={progOf(act, 'fish')} week={act.week.fish} onUpgrade={(t) => { const r = upgrade(act, 'fish', t); if (r.ok) setAct(r.act); return r }} preview={(t, r) => <span className="text-[12px]">ภาพตัวอย่างขั้น {r}</span>} />, collection: <div>สมุดสะสม (ตัวอย่าง)</div>, howto: <div>วิธีเล่นตัวอย่าง: เลือก แล้วยืนยัน</div> }}
    overlay={res && <ResultSheet outcome="win" medal="gold" why={['🐟 จับได้ปลาทองคำ', '✅ เส้นตึงอยู่ในช่วงปลอดภัย 85%']} reward={['🎣 แต้มปลา +3']} progress={{ xp: 20, tk: 4, over: { xp: 0, tk: 0 } }} actions={[{ label: 'เล่นต่อ', primary: true, onClick: () => setRes(false), testid: 'res-again' }, { label: 'กลับ', onClick: () => setRes(false) }]} />} />
}
createRoot(document.getElementById('root')).render(<ShellDemo />)
