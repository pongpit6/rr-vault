import { useStore } from '../store'
import { huntClues, huntState, HUNT_BUDGET, HUNT_MEDAL, MOVES, SPAR, SPAR_BY, SPAR_PAID, sparRound, sparScore, CHAMPION } from '../lib/minigames'
import { MON_BY_ID, itemName } from '../lib/farm'
import { Portrait } from './RpgBits'

const rewardText = (r) => Object.entries(r).map(([k, v]) => `${itemName(k)} ${v}`).join(' + ')

/** ล่าสมบัติ: this week's case */
export function TreasureCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const cs = rpg.weekly?.hunt, f = rpg.farm || {}
  if (!cs) return null
  const rec = f.thunt?.id === cs.id ? f.thunt : { opened: [], wrong: [] }, st = huntState(cs, rec), clues = huntClues(cs.target)
  return (
    <section className="px-card p-3" data-testid="treasure">
      <div className="font-semibold text-sm">🗝️ ล่าสมบัติประจำสัปดาห์ <span className="text-[11px] font-normal text-slate-500">มอนสเตอร์ตัวหนึ่งในรายชื่อซ่อนหีบไว้ · เปิดเบาะแสหรือทายผิดใช้งบ 1 จาก {HUNT_BUDGET}</span></div>
      <div className="text-[11px] text-slate-600 mt-1">เหรียญ: {HUNT_MEDAL.map((m) => `${m.name} ใช้ ≤${m.max} = ${rewardText(m.reward)}`).join(' · ')}</div>
      <div className="text-[12px] mt-1.5">งบเหลือ <b className="num">{st.left}</b>/{HUNT_BUDGET}{st.solved && <b className="text-emerald-700"> · ไขคดีสำเร็จ เหรียญ{st.medal.name}!</b>}{st.failed && <b className="text-rose-700"> · งบหมด คดีปิดแล้ว ตัวการคือ{MON_BY_ID[cs.target]?.name} (สัปดาห์หน้ามีคดีใหม่)</b>}</div>
      <div className="grid grid-cols-2 gap-1.5 mt-2">{clues.map((c) => {
        const open = st.opened.includes(c.k) || st.done
        return (
          <button key={c.k} type="button" disabled={open} data-testid={`clue-${c.k}`} onClick={() => rpg.huntOpen(c.k)}
            className={`px-inner p-1.5 text-left text-[11px] ${open ? 'bg-amber-50' : ''}`}>
            <b>{c.label}</b><span className="block text-slate-600">{open ? c.text : 'แตะเพื่อเปิด (ใช้งบ 1)'}</span>
          </button>)
      })}</div>
      <div className="text-[11px] font-semibold mt-2">ผู้ต้องสงสัย</div>
      <div className="grid grid-cols-4 gap-1 mt-1">{cs.suspects.map((id) => {
        const m = MON_BY_ID[id], wrong = st.wrong.includes(id), hit = st.done && id === cs.target
        return (
          <button key={id} type="button" disabled={st.done || wrong} data-testid={`suspect-${id}`} title={m.name}
            onClick={() => { const r = rpg.huntGuess(id); if (r) showToast(r.ok ? `ถูกต้อง! เหรียญ${r.medal.name}: ${rewardText(r.medal.reward)}` : 'ยังไม่ใช่ตัวนี้') }}
            className={`px-inner p-1 flex flex-col items-center text-[9px] leading-tight ${wrong ? 'opacity-30' : ''} ${hit ? 'ring-2 ring-emerald-500' : ''}`}>
            <Portrait sprite={`mon_${id}`} size={32} />{m.name}
          </button>)
      })}</div>
    </section>
  )
}

/** ลานประลอง: best of 3 against town NPCs */
export function SparCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, wk = rpg.weekly?.week, sp = f.spar?.week === wk ? f.spar : { wins: {}, ever: f.spar?.ever || {}, cur: null }
  const c = sp.cur, sc = c ? sparScore(c.id, c.npc, c.mine) : null, live = c && !sc.over
  const hint = live ? sparRound(c.id, c.npc, c.mine.length).hint : null
  const champ = SPAR.every((x) => sp.ever?.[x.npc])
  return (
    <section className="px-card p-3" data-testid="spar">
      <div className="font-semibold text-sm">🤺 ลานประลอง <span className="text-[11px] font-normal text-slate-500">ชนะ 2 ใน 3 · บุกชนะรวมสมาธิ · ตั้งรับชนะบุก · รวมสมาธิชนะตั้งรับ · NPC ตัดสินใจก่อนและมีท่าทีให้เดา</span></div>
      {champ && <div className="text-[11px] text-amber-700 mt-1">ฉายา: {CHAMPION} ✦</div>}
      <div className="space-y-1.5 mt-2">{SPAR.map((x) => (
        <div key={x.npc} className="px-inner p-1.5 flex items-center gap-2 text-[11px]" data-testid={`spar-${x.npc}`}>
          <Portrait sprite={`npc_${x.npc}`} size={28} />
          <span className="flex-1 min-w-0"><b>ลีก {x.league} · {x.name}</b>{sp.ever?.[x.npc] ? <span className="text-amber-700"> · {x.title}</span> : ''}
            <span className="block text-slate-500">ท่าทีตรงจริง ~{Math.round(x.acc * 100)}% · ชนะได้ {x.fiat} FIAT ({Math.min(sp.wins?.[x.npc] || 0, SPAR_PAID)}/{SPAR_PAID} ครั้งต่อสัปดาห์)</span></span>
          <button className="px-btn !py-0.5 !px-2 text-[11px]" disabled={!!live} data-testid={`spar-start-${x.npc}`} onClick={() => rpg.sparStart(x.npc)}>ท้าประลอง</button>
        </div>))}</div>
      {c && (
        <div className="px-inner p-2 mt-2 text-[12px] bg-slate-50" data-testid="spar-match">
          <div>กับ <b>{SPAR_BY[c.npc].name}</b> · คุณ {sc.me} – {sc.them}{sc.over && <b className={sc.won ? 'text-emerald-700' : 'text-rose-700'}> · {sc.won ? 'ชนะ!' : 'แพ้'}</b>}</div>
          <div className="text-[10px] text-slate-500">{sc.rounds.map((r, i) => `รอบ ${i + 1}: ${MOVES[r.mine]} vs ${MOVES[r.theirs]} ${r.w > 0 ? '✓' : r.w < 0 ? '✗' : '='}`).join(' · ')}</div>
          {live && <>
            <div className="mt-1">ท่าทีของ{SPAR_BY[c.npc].name}: ดูเหมือนจะ<b>{MOVES[hint]}</b></div>
            <div className="grid grid-cols-3 gap-1.5 mt-1.5">{Object.entries(MOVES).map(([k, v]) => (
              <button key={k} className="px-btn justify-center !py-1 text-[12px]" data-testid={`spar-move-${k}`}
                onClick={() => { const r = rpg.sparMove(k); if (r?.over) showToast(r.won ? 'ชนะการประลอง!' : 'แพ้ ลองใหม่ได้') }}>{v}</button>))}</div>
          </>}
        </div>)}
    </section>
  )
}

export function MiniGamesTab({ rpg }) {
  return <div className="space-y-3" data-testid="minigames"><TreasureCard rpg={rpg} /><SparCard rpg={rpg} /></div>
}
