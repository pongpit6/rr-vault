import { useState } from 'react'
import { useStore } from '../store'
import { CP_STAGES, CP_BASIC, CP_HAND, CP_HP, CP_ENERGY, CP_TURNS, CP_TYPE_TH, cpCard, cpPlay, cpReward, WS_ACTS, WS_STEPS, WS_DUR, WS_TOOLS, wsRun, WS_REWARD, CE_PACE, CE_HAZ, CE_FIT, ceRun, CE_REWARD, KD_LANES, KD_MEMBER, KD_MEMBER_ROLE, KD_SHADOW, KD_SUPPLY, KD_WALL, KD_TOWN, kdRun, KD_REWARD } from '../lib/games2'
import { MAP_BY_ID, MON_BY_ID, SHADOW_BY_ID, itemName } from '../lib/farm'
import { Portrait } from './RpgBits'

const MEDAL_TH = { gold: 'ทอง', silver: 'เงิน', bronze: 'ทองแดง' }
const MEDAL_IC = { gold: '🥇', silver: '🥈', bronze: '🥉' }
const rw = (r) => [r.fiat ? `${r.fiat} FIAT` : '', ...Object.entries(r.items || {}).map(([k, v]) => `${itemName(k)} ${v}`), r.mats ? `วัสดุ ${r.mats}` : ''].filter(Boolean).join(' + ')
const MEM = { knight: 'ฮีโร่', healer: 'ลูน่า', mage: 'ไพร์', ranger: 'ฟิน' }

/** 🃏 card puzzle with the player's own album */
export function CardPuzzleCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}
  const [sid, setSid] = useState(null), [hand, setHand] = useState([]), [turns, setTurns] = useState([[]])
  const st = CP_STAGES.find((x) => x.id === sid)
  const owned = [...Object.entries(f.cards || {}).map(([id, lv]) => ['c:' + id, cpCard(id, lv, false, st?.map)]), ...Object.keys(f.glowCards || {}).map((id) => ['g:' + id, cpCard(id, 10, true, st?.map)])].sort((a, b) => b[1].v - a[1].v)
  const handCards = hand.map((k) => owned.find(([kk]) => kk === k)?.[1]).filter(Boolean)
  const all = [...CP_BASIC, ...handCards.map((c, i) => ({ ...c, id: hand[i] }))]
  const preview = st ? cpPlay(st, handCards.map((c, i) => ({ ...c, id: hand[i] })), turns.filter((t) => t.length)) : null
  const toggleTurn = (ti, id) => setTurns((ts) => ts.map((t, j) => (j !== ti ? t : t.includes(id) ? t.filter((x) => x !== id) : [...t, id])))
  return (
    <section className="px-card p-3" data-testid="card-puzzle">
      <div className="font-semibold text-sm">🃏 ปริศนาการ์ด <span className="text-[11px] font-normal text-slate-500">ใช้การ์ดในอัลบั้มของคุณ {CP_HAND} ใบ + การ์ดพื้นฐาน 3 ใบ · HP {CP_HP} · พลัง {CP_ENERGY}/เทิร์น · ไม่เกิน {CP_TURNS} เทิร์น · ชนะใน 2/3/4 เทิร์น = ทอง/เงิน/ทองแดง</span></div>
      <div className="grid grid-cols-4 gap-1 mt-2">{CP_STAGES.map((s) => (
        <button key={s.id} type="button" onClick={() => { setSid(s.id); setHand([]); setTurns([[]]) }} data-testid={`cp-stage-${s.id}`}
          className={`px-inner p-1 text-[10px] leading-tight ${sid === s.id ? 'ring-2 ring-amber-500' : ''}`}>{MAP_BY_ID[s.map].name.slice(0, 8)} {s.n}{f.cpuz?.[s.id] ? ` ${MEDAL_IC[f.cpuz[s.id]]}` : ''}</button>))}</div>
      {st && <div className="mt-2 space-y-2" data-testid="cp-board">
        <div className="flex items-center gap-2 text-[12px]"><Portrait sprite={`mon_${st.foe}`} size={40} /><span><b>{MON_BY_ID[st.foe].name}</b> HP {st.hp} · ตีเทิร์นละ {st.hit} (เลือดต่ำกว่าครึ่ง +{st.rage})<span className="block text-[10px] text-slate-500">รางวัลครั้งแรกต่อเหรียญ: ทอง {rw(cpReward(st, 'gold'))} · เงิน {rw(cpReward(st, 'silver'))} · ทองแดง {rw(cpReward(st, 'bronze'))}</span></span></div>
        <div className="text-[11px] font-semibold">เลือกการ์ดจากอัลบั้ม ({hand.length}/{CP_HAND}) {!owned.length && <span className="font-normal text-amber-700">· ยังไม่มีการ์ด ใช้การ์ดพื้นฐานได้ (ด่านแรก ๆ ผ่านได้)</span>}</div>
        <div className="flex flex-wrap gap-1 max-h-28 overflow-auto">{owned.slice(0, 40).map(([k, c]) => (
          <button key={k} type="button" aria-pressed={hand.includes(k)} data-testid={`cp-card-${k}`} onClick={() => { setTurns([[]]); setHand((h) => (h.includes(k) ? h.filter((x) => x !== k) : h.length < CP_HAND ? [...h, k] : h)) }}
            className={`px-1.5 py-0.5 border text-[10px] ${hand.includes(k) ? 'bg-amber-100 border-amber-500 font-bold' : 'border-slate-200'}`}>{c.glow ? '✨' : ''}{c.name} · {CP_TYPE_TH[c.type]} {c.v} · ⚡{c.cost}</button>))}</div>
        {turns.map((t, ti) => (
          <div key={ti} className="px-inner p-1.5 text-[11px]" data-testid={`cp-turn-${ti}`}><b>เทิร์น {ti + 1}</b> <span className="text-slate-500">(พลัง {CP_ENERGY - t.reduce((s, id) => s + (all.find((c) => c.id === id)?.cost || 0), 0)} เหลือ)</span>
            <div className="flex flex-wrap gap-1 mt-1">{all.map((c) => (
              <button key={c.id} type="button" aria-pressed={t.includes(c.id)} onClick={() => toggleTurn(ti, c.id)} data-testid={`cp-play-${ti}-${c.id}`}
                className={`px-1 py-0.5 border text-[10px] ${t.includes(c.id) ? 'bg-sky-100 border-sky-500 font-bold' : 'border-slate-200'}`}>{c.name} {CP_TYPE_TH[c.type]} {c.v} ⚡{c.cost}</button>))}</div>
            {preview?.log?.[ti] && <div className="text-[10px] mt-0.5">ศัตรูเหลือ {preview.log[ti].foe} · คุณเหลือ {preview.log[ti].hp}{preview.log[ti].dmg != null ? ` (โดน ${preview.log[ti].dmg})` : ''}</div>}
          </div>))}
        {preview?.bad && <div className="text-[11px] text-rose-700">{preview.bad}</div>}
        <div className="flex gap-1.5">
          {turns.length < CP_TURNS && !preview?.win && <button className="px-btn !py-1 text-[12px]" onClick={() => setTurns((ts) => [...ts, []])} data-testid="cp-add-turn">+ เทิร์น</button>}
          <button className={`px-btn flex-1 justify-center !py-1 text-[12px] ${preview?.win ? 'ready' : ''}`} disabled={!preview?.win} data-testid="cp-go"
            onClick={() => { const r = rpg.cardPuzzle(st.id, hand, turns.filter((t) => t.length)); if (r?.win) showToast(`ชนะ! เหรียญ${MEDAL_TH[r.medal]}${r.newBest ? ' ได้รางวัล' : ''}`) }}>{preview?.win ? `ชนะใน ${preview.turns} เทิร์น · ยืนยัน` : preview?.lost ? 'แผนนี้แพ้' : 'วางแผนให้ชนะก่อน'}</button>
        </div>
      </div>}
    </section>
  )
}

/** 🔨 weekly workshop order */
export function WorkshopCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const o = rpg.weekly?.ws, f = rpg.farm || {}, [acts, setActs] = useState([])
  if (!o) return null
  const done = f.ws?.id === o.id, r = wsRun(o, acts)
  return (
    <section className="px-card p-3" data-testid="workshop-order">
      <div className="font-semibold text-sm">🔨 ใบสั่งงานโรงช่าง: {o.name} <span className="text-[11px] font-normal text-slate-500">สัปดาห์ละครั้ง · ไม่เกิน {WS_STEPS} ขั้น · ความทน {WS_DUR} · ซ่อมได้ {WS_TOOLS} ครั้ง</span></div>
      <div className="text-[11px] text-slate-600">ต้องได้ความคืบหน้า {o.p} · ทอง: คุณภาพ ≥{o.q} และเครื่องมือเหลือความทน ≥1 · เงิน: คุณภาพ ≥{o.q - 2} · ทองแดง: แค่เสร็จ · รางวัล ทอง {rw(WS_REWARD.gold)} / เงิน {rw(WS_REWARD.silver)} / ทองแดง {rw(WS_REWARD.bronze)}</div>
      {done ? <div className="text-[12px] text-emerald-700 mt-2">สัปดาห์นี้ส่งงานแล้ว ได้เหรียญ{MEDAL_TH[f.ws.medal]}</div> : <>
        <div className="flex flex-wrap gap-1 mt-2">{Object.entries(WS_ACTS).map(([k, a]) => (
          <button key={k} className="px-btn !py-0.5 !px-2 text-[11px]" disabled={acts.length >= WS_STEPS} onClick={() => setActs((x) => [...x, k])} data-testid={`ws-${k}`}>{a.name}<span className="opacity-70 text-[9px]"> {a.p ? `+${a.p}คืบ` : ''}{a.q ? ` +${a.q}คุณภาพ` : ''}{a.d ? ` ${a.d > 0 ? '+' : ''}${a.d}ทน` : ''}{a.focus ? ` ${a.focus > 0 ? '+' : ''}${a.focus}สมาธิ` : ''}</span></button>))}</div>
        <div className="text-[11px] mt-1.5" data-testid="ws-state">{acts.map((k) => WS_ACTS[k].name).join(' → ') || 'ยังไม่ได้เริ่ม'}<br />คืบหน้า <b>{r.p}/{o.p}</b> · คุณภาพ <b>{r.q}</b> · ความทน {r.d} · สมาธิ {r.focus} · ซ่อมเหลือ {r.tool} · ขั้น {acts.length}/{WS_STEPS}{r.bad ? <span className="text-rose-700"> · {r.bad}</span> : r.medal ? <b className="text-emerald-700"> · ได้เหรียญ{MEDAL_TH[r.medal]}</b> : ''}</div>
        <div className="flex gap-1.5 mt-1.5">
          <button className="px-btn !py-1 text-[12px]" disabled={!acts.length} onClick={() => setActs((x) => x.slice(0, -1))}>ย้อน</button>
          <button className={`px-btn flex-1 justify-center !py-1 text-[12px] ${r.medal && !r.bad ? 'ready' : ''}`} disabled={!r.medal || !!r.bad} data-testid="ws-submit"
            onClick={() => { const x = rpg.workshopSubmit(acts); if (x?.medal) showToast(`ส่งงานแล้ว เหรียญ${MEDAL_TH[x.medal]}`) }}>ส่งงาน</button>
        </div>
      </>}
    </section>
  )
}

/** 🏕️ camp expedition */
export function CampExpeditionCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const t = rpg.weekly?.ce, f = rpg.farm || {}
  const [picks, setPicks] = useState([['knight', 'std'], ['mage', 'std'], ['ranger', 'std']])
  if (!t) return null
  const done = f.cexp?.id === t.id, dup = new Set(picks.map((p) => p[0])).size < 3
  const set = (i, j, v) => setPicks((p) => p.map((x, k) => (k === i ? (j === 0 ? [v, x[1]] : [x[0], v]) : x)))
  return (
    <section className="px-card p-3" data-testid="camp-expedition">
      <div className="font-semibold text-sm">🏕️ คณะสำรวจแคมป์ <span className="text-[11px] font-normal text-slate-500">สัปดาห์ละครั้ง · 3 เหตุการณ์ เลือกคนละ 1 เหตุการณ์ (ไม่ซ้ำ) และจังหวะ · คนถนัดทางนั้นโอกาสผ่าน +{Math.round(CE_FIT * 100)}%</span></div>
      <div className="text-[11px] text-slate-600">ทอง: คืบหน้า ≥7 และสภาพคณะ ≥4 · เงิน ≥5 · ทองแดง ≥3 · รางวัล ทอง {rw(CE_REWARD.gold)} / เงิน {rw(CE_REWARD.silver)} / ทองแดง {rw(CE_REWARD.bronze)}</div>
      {done ? <div className="text-[12px] mt-2 text-emerald-700">สัปดาห์นี้คณะกลับมาแล้ว คืบหน้า {f.cexp.prog}{f.cexp.medal ? ` · เหรียญ${MEDAL_TH[f.cexp.medal]}` : ' · ไม่ได้เหรียญ'}</div> : <>
        <div className="space-y-1.5 mt-2">{t.events.map((e, i) => (
          <div key={i} className="px-inner p-1.5 text-[11px]" data-testid={`ce-event-${i}`}><b>{i + 1}. {CE_HAZ[e].name}</b> <span className="text-slate-500">(ถนัด: {MEM[CE_HAZ[e].fit]})</span>
            <div className="flex flex-wrap gap-1 mt-1">{Object.keys(MEM).map((m) => <button key={m} type="button" aria-pressed={picks[i][0] === m} onClick={() => set(i, 0, m)} className={`px-1.5 py-0.5 border text-[10px] ${picks[i][0] === m ? 'bg-amber-100 border-amber-500 font-bold' : 'border-slate-200'}`}>{MEM[m]}</button>)}
              <span className="w-2" />{Object.entries(CE_PACE).map(([k, p]) => <button key={k} type="button" aria-pressed={picks[i][1] === k} onClick={() => set(i, 1, k)} className={`px-1.5 py-0.5 border text-[10px] ${picks[i][1] === k ? 'bg-sky-100 border-sky-500 font-bold' : 'border-slate-200'}`}>{p.name} +{p.p} ({Math.round(Math.min(0.97, p.chance + (CE_HAZ[e].fit === picks[i][0] ? CE_FIT : 0)) * 100)}%)</button>)}</div>
          </div>))}</div>
        {dup && <div className="text-[11px] text-rose-700 mt-1">แต่ละคนไปได้เหตุการณ์เดียว</div>}
        <button className="px-btn w-full justify-center !py-1 mt-1.5 text-[12px]" disabled={dup} data-testid="ce-go"
          onClick={() => { const r = rpg.campExpedition(picks); if (r) showToast(`คืบหน้า ${r.prog} · ${r.medal ? `เหรียญ${MEDAL_TH[r.medal]}` : 'ไม่ได้เหรียญ'}`) }}>ออกเดินทาง</button>
      </>}
    </section>
  )
}

/** 🏰 Kingdom Defense */
export function KingdomDefenseCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const sg = rpg.weekly?.kd, f = rpg.farm || {}
  const shadows = (f.shadowWorn || []).filter((id) => !SHADOW_BY_ID[id]?.deg && (f.shadows || {})[id])
  const [place, setPlace] = useState({ knight: 1, healer: 1, mage: 0, ranger: 2 }), [walls, setWalls] = useState([[], [], [], [], []])
  if (!sg) return null
  const r = kdRun(sg, place, walls), rec = f.kdef?.id === sg.id ? f.kdef : null
  const used = walls.flat().length
  return (
    <section className="px-card p-3" data-testid="kingdom-defense">
      <div className="font-semibold text-sm">🏰 ป้องกันอาณาจักร <span className="text-[11px] font-normal text-slate-500">5 คลื่น 3 เส้นทาง · วางสมาชิกและทหารเงาที่ออกรบ (ตัวละ +{KD_SHADOW}) · เสบียง {KD_SUPPLY} สร้างกำแพง +{KD_WALL} · เมือง {KD_TOWN} HP · ลองใหม่ได้ไม่จำกัด ชนะครั้งแรกของสัปดาห์ได้รางวัล</span></div>
      <div className="text-[11px] text-slate-600">ทอง: เมืองเหลือ ≥16 {rw(KD_REWARD.gold)} · เงิน ≥10 {rw(KD_REWARD.silver)} · ทองแดง {rw(KD_REWARD.bronze)}{rec ? ` · สัปดาห์นี้ได้เหรียญ${MEDAL_TH[rec.best]}แล้ว` : ''}</div>
      <div className="overflow-x-auto mt-2"><table className="text-[10px] w-full" data-testid="kd-waves"><thead><tr><th className="text-left">คลื่น</th>{KD_LANES.map((l) => <th key={l}>{l}</th>)}<th>เสียหาย</th></tr></thead>
        <tbody>{sg.waves.map((w, wi) => <tr key={wi}><td>{wi + 1}</td>{w.map((x, l) => <td key={l} className="text-center">{x.n} ตัว พลัง {x.str}{r.log?.[wi] ? <span className={r.log[wi].lanes[l].hurt ? 'text-rose-700' : 'text-emerald-700'}> / {r.log[wi].lanes[l].def}</span> : ''}
          <button className="ml-0.5 px-0.5 border border-slate-300" title="สร้างกำแพงเลนนี้ก่อนคลื่นนี้" disabled={used >= KD_SUPPLY} onClick={() => setWalls((ws) => ws.map((a, j) => (j === wi ? [...a, l] : a)))} data-testid={`kd-wall-${wi}-${l}`}>🧱{walls[wi].filter((x) => x === l).length || ''}</button></td>)}
          <td className="text-center">{r.log?.[wi] ? r.log[wi].hurt : '-'}</td></tr>)}</tbody></table></div>
      <div className="text-[10px] text-slate-500">ตัวเลขหลัง / = แนวป้องกันของเลนนั้น · เสบียงใช้ไป {used}/{KD_SUPPLY} {used > 0 && <button className="underline" onClick={() => setWalls([[], [], [], [], []])}>ล้างกำแพง</button>}</div>
      <div className="space-y-1 mt-1.5">{[...Object.keys(KD_MEMBER), ...shadows].map((k) => (
        <div key={k} className="flex items-center gap-1.5 text-[11px]"><span className="w-28 truncate">{MEM[k] || SHADOW_BY_ID[k]?.name}<span className="block text-[9px] text-slate-500 truncate">{KD_MEMBER[k] != null ? `+${KD_MEMBER[k]} · ${KD_MEMBER_ROLE[k]}` : `+${KD_SHADOW}`}</span></span>
          {[...KD_LANES.map((l, i) => [i, l]), ...(KD_MEMBER[k] == null ? [[-1, 'ไม่ลง']] : [])].map(([i, l]) => (
            <button key={i} type="button" aria-pressed={(place[k] ?? -1) === i} onClick={() => setPlace((p) => { const n = { ...p }; if (i < 0) delete n[k]; else n[k] = i; return n })} data-testid={`kd-place-${k}-${i}`}
              className={`px-1.5 py-0.5 border text-[10px] ${(place[k] ?? -1) === i ? 'bg-amber-100 border-amber-500 font-bold' : 'border-slate-200'}`}>{l}</button>))}</div>))}</div>
      <div className="text-[12px] mt-1.5" data-testid="kd-result">{r.bad ? <span className="text-rose-700">{r.bad}</span> : r.win ? <b className="text-emerald-700">แผนนี้ป้องกันได้ เมืองเหลือ {r.town}/{KD_TOWN} · เหรียญ{MEDAL_TH[r.medal]}</b> : <span className="text-rose-700">แผนนี้เมืองแตกในคลื่น {r.log?.length}</span>}</div>
      <button className={`px-btn w-full justify-center !py-1 mt-1 text-[12px] ${r.win ? 'ready' : ''}`} disabled={!r.win} data-testid="kd-go"
        onClick={() => { const x = rpg.kingdomDefend(place, walls); if (x?.win) showToast(x.paid ? `ป้องกันสำเร็จ! เหรียญ${MEDAL_TH[x.medal]} ได้รางวัล` : `ป้องกันสำเร็จ เหรียญ${MEDAL_TH[x.medal]}`) }}>ป้องกันตามแผนนี้</button>
    </section>
  )
}
