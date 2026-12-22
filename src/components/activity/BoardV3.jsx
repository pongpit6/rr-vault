/**
 * Adventure Guild V3 board (spec §10, §18.10). The guild hall with 3–5 route lanes; each lane's avatar sits at the
 * mission's real progress (persisted times, never animation time). Urgent events and finished trips are listed at the
 * top so an answer is ≤2 taps away even at 320 px. New missions go through one drawer: contract → plan → agent or
 * cargo → kits → review (paid or training shown before dispatch). Keys: 1–5 open a slot · Enter confirms the focused step.
 */
import { actFx } from '../../lib/juice'
import { useEffect, useState } from 'react'
import * as GB from '../../lib/activities/board'
import { progOf } from '../../lib/activities/progress'
import { TERRAIN, PET_TALENT, endsAt as v1End, isBack as v1Back, KINDS as V1_KINDS } from '../../lib/missions'
import { SHADOW_BY_ID, itemName } from '../../lib/farm'
import { weekKey } from '../../lib/town'
import { todayBkk, bkkWhen, leftText } from '../../lib/bkkDate'
import { Actor } from '../GameScene'
import { EmoText } from '../px'
import { ActivityShell, HudChip, ActBtn, ResultSheet } from './ActivityShell'
import { UpgradeTree } from './MasteryKit'
import ArcadePlay, { PracticeBtn } from '../arcade/Play'

const fx2 = (x) => [x.f ? `เสี่ยง ${x.f > 0 ? '+' : ''}${Math.round(x.f * 100)}%` : null, x.d ? `เวลา ${x.d > 0 ? '+' : ''}${x.d * 24} ชม.` : null, x.m && x.m !== 1 ? `ของ ×${x.m}` : null].filter(Boolean).join(' · ') || 'ไม่เปลี่ยนอะไร'
const OPT_TH = { safe: '🛡️ ระวัง', fast: '⚡ เร่ง', kit: '🎒 ใช้อุปกรณ์' }

export default function BoardV3({ rpg, onClose, title = 'กระดานภารกิจ' }) {
  const f = rpg.farm || {}, wk = weekKey(), today = todayBkk()
  const prog = progOf(f.act || {}, 'board'), wkp = f.act?.week?.board?.wk === wk ? f.act.week.board : { xp: 0, tk: 0 }
  const P = GB.paramsOf(prog.tracks)
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t) }, [])
  const missions = Object.values(f.act?.runs?.board?.missions || {}).sort((a, b) => a.startAt - b.startAt)
  const v1 = Object.values(f.missions || {}).filter((m) => V1_KINDS[m.kind]?.pool === 'board')
  const paidUsed = missions.filter((m) => !m.training).length + v1.length, trainUsed = missions.filter((m) => m.training).length
  const contracts = GB.contractsOf(today)
  const [sel, setSel] = useState(null), [draft, setDraft] = useState(null), [res, setRes] = useState(null)
  const pets = rpg.ownedPets ? rpg.ownedPets() : ['pet_fox'], busy = rpg.busyAgents ? rpg.busyAgents() : new Set()
  const shadows = Object.keys(f.shadows || {}).filter((id) => !SHADOW_BY_ID[id]?.deg && !(f.shadowWorn || []).includes(id))
  const cargoItems = Object.entries(f.bag || {}).filter(([k, v]) => k.startsWith('t:') && v > 0)
  const alerts = missions.filter((m) => GB.openEvent(m, now) || GB.isBack(m, now))
  const lanes = Array.from({ length: P.slots }, (_, i) => i < GB.PAID_SLOTS ? missions.filter((m) => !m.training)[i - v1.length] || (i < v1.length ? { v1: v1[i] } : null) : missions.filter((m) => m.training)[i - GB.PAID_SLOTS] || null)
  const startDraft = (c) => setDraft({ step: 'plan', c, plan: 'bal', who: null, kits: [], cargo: null, training: paidUsed >= GB.PAID_SLOTS })
  // the departure is driven by hand first (arcade/caravan.js); a good drive makes the trip safer, skipping changes nothing
  const [route, setRoute] = useState(false)
  const send = (q = null) => { if (q === null) { setRoute(true); return } setRoute(false); actFx('send'); const r = rpg.boardV3Start({ contract: draft.c.id, plan: draft.plan, who: draft.who, kits: draft.kits, cargo: draft.cargo, training: draft.training, q }); if (r) { setDraft(null); setSel(r.id) } }
  const claim = (id) => { const r = rpg.boardV3Claim(id); if (r) setRes(r) }
  const keys = { ...Object.fromEntries([1, 2, 3, 4, 5].map((k) => [`Digit${k}`, () => { const m = lanes[k - 1]; if (m && !m.v1) setSel(m.id) }])), Enter: () => (draft?.step === 'review' ? send() : null) }

  /* ---------------- scene: guild hall + route lanes ---------------- */
  const scene = (
    <div className="absolute inset-0 pt-8 pb-1 px-1 flex flex-col gap-1" aria-label="เส้นทางภารกิจ">
      {lanes.map((m, i) => { const ms = m && !m.v1 ? m : null, S = ms ? GB.SUBTYPES[ms.sub] : null, pr = ms ? GB.progressOf(ms, now) : m?.v1 ? 0.5 : 0, ev = ms && GB.openEvent(ms, now), back = ms && GB.isBack(ms, now)
        return <button key={i} type="button" onClick={() => ms && setSel(ms.id)} data-testid={`gb-lane-${i}`} className={`relative flex-1 min-h-[36px] rounded-md border-2 text-left ${sel && ms?.id === sel ? 'border-amber-400' : 'border-white/40'} ${i >= GB.PAID_SLOTS ? 'bg-sky-900/40' : 'bg-black/30'}`}>
          <span className="absolute left-1 top-0.5 text-[10px] font-bold text-white bg-black/60 rounded px-1 z-10">{i + 1}{i >= GB.PAID_SLOTS ? ' ฝึก' : ''}{ms ? ` · ${S.icon} ${GB.ENVS[ms.env].th}` : m?.v1 ? ' · ภารกิจแบบเดิม' : ' · ว่าง'}</span>
          {ms && ms.events.map((e) => <i key={e.k} className={`absolute top-1/2 -translate-y-1/2 w-2 h-2 rounded-full border border-white ${ms.answers[e.k] ? 'bg-emerald-400' : now >= GB.eventWindow(ms, e.k)[1] ? 'bg-slate-400' : 'bg-amber-400'}`} style={{ left: `${8 + 84 * Math.min(1, (e.k * ms.speed * GB.DAY) / (GB.plannedEnd(ms) - ms.startAt))}%` }} />)}
          <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[16px]" aria-hidden>🏁</span>
          {(ms || m?.v1) && <span className="absolute top-1/2 -translate-y-1/2 transition-all" style={{ left: `calc(${6 + 84 * pr}% - 10px)` }}>{ms?.kind === 'forage' ? <Actor who={ms.who} size={28} /> : <EmoText text={ms?.kind === 'trade' ? '🛒' : '🐪'} size={22} />}</span>}
          {ev && <span className="absolute right-8 top-0.5 text-[11px] font-black bg-amber-400 text-slate-900 rounded px-1 z-10">! เหตุการณ์</span>}
          {back && <span className="absolute right-8 top-0.5 text-[11px] font-black bg-emerald-500 text-white rounded px-1 z-10">กลับแล้ว</span>}
        </button> })}
    </div>)
  const hud = <>
    <HudChip icon="📋" title="ช่องจ่ายรางวัล" value={`${paidUsed}/${GB.PAID_SLOTS}`} tone={paidUsed >= GB.PAID_SLOTS ? 'warn' : 'good'} testid="gb-paid" />
    {P.slots > GB.PAID_SLOTS && <HudChip icon="🎓" title="ช่องฝึก" value={`${trainUsed}/${P.slots - GB.PAID_SLOTS}`} tone="mana" />}
  </>

  /* ---------------- panel ---------------- */
  const msCard = (ms) => { const S = GB.SUBTYPES[ms.sub], ev = GB.openEvent(ms, now), back = GB.isBack(ms, now), end = GB.plannedEnd(ms), r = back ? GB.resultOf(ms, now) : null
    const done = Object.keys(ms.answers).length, meterNow = 1 + ms.events.filter((e) => ms.answers[e.k] && GB.serves(ms.sub, e.hazard, ms.answers[e.k].opt, true)).length
    return <div key={ms.id} className={`px-inner p-2 text-[12px] space-y-1 ${sel === ms.id ? 'ring-2 ring-amber-400' : ''}`} data-testid={`gb-ms-${ms.id}`}>
      <div className="flex items-center gap-1"><b className="text-[14px]">{S.icon} {S.th}</b><span>· {GB.ENVS[ms.env].th} · {GB.PLAN_TH[ms.plan]}{ms.training ? ' · 🎓 ฝึก (ไม่มีของรางวัล)' : ''}</span></div>
      <div>🎯 {S.goal} · เป้าหมาย {Math.min(3, ms.events.length ? meterNow : 2)}/2 {ms.events.length ? (meterNow >= 2 ? '✓ ถึงเป้าแล้ว' : '· ยังไม่ผ่านเป้า') : '(งานสั้น ผ่านอัตโนมัติ)'}</div>
      {!back && !ms.training && <div className="text-[11px] text-slate-600" data-testid={`gb-odds-${ms.id}`}>{(ms.events.length ? meterNow >= 2 : true) ? `โอกาสสำเร็จตอนนี้ ~${Math.round((1 - GB.resultOf(ms).fail) * 100)}% (ถ้าตอบที่เหลือแบบระวัง)` : `ยังไม่ผ่านเป้า: ต้องได้อีก ${2 - meterNow} จากการตอบเหตุการณ์ (${S.goal})`}</div>}
      <div>{back ? '✅ กลับถึงกิลด์แล้ว' : `⏳ ถึง ${bkkWhen(end)} (${leftText(end, now)})`}{ms.kits.length ? ` · อุปกรณ์ ${ms.kits.map((k) => GB.KITS[k].icon).join('')}` : ''}{ms.cargo ? ` · สินค้า ${itemName(ms.cargo.k)} ×${ms.cargo.n}` : ''}</div>
      {ev && <div className="rounded border-2 border-amber-500 bg-amber-50 p-1.5 space-y-1" data-testid="gb-event"><b className="text-[13px]">{GB.HAZARDS[ev.hazard].icon} {GB.EVENT_TXT[ev.hazard][ms.env]}</b><div className="text-[11px]">ตอบก่อน {bkkWhen(GB.eventWindow(ms, ev.k)[1])} ไม่ตอบ = ระวัง (ค่าเริ่มต้น)</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1">{GB.optionsOf(ms, ev.k, now).map((o) => <button key={o.opt} type="button" className="px-btn !flex-col !gap-0 min-h-[52px]" onClick={() => { actFx('answer'); rpg.boardV3Answer(ms.id, ev.k, o.opt) }} data-testid={`gb-opt-${o.opt}`}><b className="text-[13px]">{OPT_TH[o.opt]}{o.kit ? ` ${GB.KITS[o.kit].icon}` : ''}</b><span className="text-[10px]">{fx2(o.fx)}{o.serves ? ' · 🎯 ตรงเป้า' : ''}</span></button>)}</div></div>}
      {!back && ms.emergMax > (ms.emerg || 0) && <ActBtn onClick={() => { actFx('help'); rpg.boardV3Emergency(ms.id) }} testid="gb-emerg">⛑️ ส่งหน่วยช่วยเหลือ (−5% เสี่ยง · เหลือ {ms.emergMax - (ms.emerg || 0)})</ActBtn>}
      {back && <ActBtn primary onClick={() => claim(ms.id)} testid={`gb-claim-${ms.id}`}>📦 รับผล{r && !r.ok ? ' (ไม่สำเร็จ)' : ''}</ActBtn>}
      <div className="text-[11px] text-slate-600">เหตุการณ์: {ms.events.map((e) => `${GB.HAZARDS[e.hazard].icon}${ms.answers[e.k] ? OPT_TH[ms.answers[e.k].opt].split(' ')[0] : now >= GB.eventWindow(ms, e.k)[1] ? '🛡️(อัตโนมัติ)' : '…'}`).join(' ') || 'ไม่มี'} · ตอบแล้ว {done}/{ms.events.length}</div>
    </div> }
  const alertBox = alerts.length > 0 && <div className="space-y-1" data-testid="gb-alerts"><b className="text-[13px]">ต้องทำตอนนี้</b>{alerts.map((m) => <button key={m.id} type="button" className="px-tab w-full min-h-[40px] !justify-start !text-[12px]" onClick={() => { setSel(m.id); setTimeout(() => document.querySelector(`[data-testid="gb-ms-${m.id}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60) }} data-testid={`gb-alert-${m.id}`}>{GB.isBack(m, now) ? '📦 รับผล' : '❗ ตอบเหตุการณ์'} · {GB.SUBTYPES[m.sub].th}</button>)}</div>
  const plans = draft && GB.PLANS[GB.SUBTYPES[draft.c.sub].kind]
  const agentList = draft && (GB.SUBTYPES[draft.c.sub].kind === 'forage' ? pets.map((id) => ({ id, label: TERRAIN[PET_TALENT[id]] || id, fit: PET_TALENT[id] === draft.c.terr, busy: busy.has(id) })) : GB.SUBTYPES[draft.c.sub].kind === 'caravan' ? shadows.map((id) => ({ id, label: SHADOW_BY_ID[id]?.name || id, fit: false, busy: busy.has(id) })) : [])
  const drawer = draft && <div className="px-inner p-2 space-y-2 border-amber-500" data-testid="gb-drawer">
    <div className="flex items-center gap-1"><b className="text-[14px]">{GB.SUBTYPES[draft.c.sub].icon} {GB.SUBTYPES[draft.c.sub].th} · {GB.ENVS[draft.c.env].th}</b><span className="flex-1" /><button type="button" className="px-tab min-h-[36px]" onClick={() => setDraft(null)}>✕</button></div>
    <div className="text-[12px]">🎯 {GB.SUBTYPES[draft.c.sub].goal}{GB.SUBTYPES[draft.c.sub].kind === 'forage' ? ` · พื้นที่: ${TERRAIN[draft.c.terr]}` : ''}</div>
    <b className="text-[12px]">1. แผน</b><div className="grid grid-cols-3 gap-1">{Object.entries(plans).map(([k, p]) => <button key={k} type="button" className={`px-tab !flex-col min-h-[56px] !text-[11px] ${draft.plan === k ? 'on' : ''}`} onClick={() => setDraft({ ...draft, plan: k })} data-testid={`gb-plan-${k}`}><b>{GB.PLAN_TH[k]}</b>{p.days[0]}{p.days[1] !== p.days[0] ? `–${p.days[1]}` : ''} วัน · เสี่ยง {Math.round(p.fail * 100)}%<span>{p.mats ? `ของ ~${p.mats}` : `ราคา ×${p.mult}`} · 🎟️{p.tk}</span></button>)}</div>
    {GB.SUBTYPES[draft.c.sub].kind !== 'trade' ? <><b className="text-[12px]">2. ผู้เดินทาง</b><div className="grid grid-cols-2 gap-1">{agentList.length ? agentList.map((a) => <button key={a.id} type="button" disabled={a.busy} className={`px-tab !justify-start min-h-[44px] !text-[12px] ${draft.who === a.id ? 'on' : ''}`} onClick={() => setDraft({ ...draft, who: a.id })} data-testid={`gb-agent-${a.id}`}>{GB.SUBTYPES[draft.c.sub].kind === 'forage' && <Actor who={a.id} size={24} />} {a.label}{a.fit ? ' · ✨ถนัด' : ''}{a.busy ? ' · ไม่ว่าง' : ''}</button>) : <span className="text-[12px] text-slate-500">ไม่มีทหารเงาว่างที่ไม่ได้สวมใส่</span>}</div></>
      : <><b className="text-[12px]">2. สินค้า (ล็อกราคาตอนส่ง)</b><div className="grid grid-cols-2 gap-1">{cargoItems.map(([k, v]) => <button key={k} type="button" className={`px-tab !justify-start min-h-[40px] !text-[12px] ${draft.cargo?.k === k ? 'on' : ''}`} onClick={() => setDraft({ ...draft, cargo: { k, n: Math.min(v, GB.TRADE_MAX) } })}>{itemName(k)} ×{v}</button>)}</div>
        {draft.cargo && <div className="flex items-center gap-1 text-[12px]">จำนวน <button type="button" className="px-tab min-h-[36px]" onClick={() => setDraft({ ...draft, cargo: { ...draft.cargo, n: Math.max(1, draft.cargo.n - 1) } })}>−</button><b>{draft.cargo.n}</b><button type="button" className="px-tab min-h-[36px]" onClick={() => setDraft({ ...draft, cargo: { ...draft.cargo, n: Math.min(GB.TRADE_MAX, (f.bag?.[draft.cargo.k] || 0), draft.cargo.n + 1) } })}>+</button></div>}</>}
    <b className="text-[12px]">3. อุปกรณ์ (เลือกได้ {P.kits})</b><div className="grid grid-cols-3 gap-1">{Object.entries(GB.KITS).map(([k, K]) => <button key={k} type="button" className={`px-tab min-h-[40px] !text-[11px] ${draft.kits.includes(k) ? 'on' : ''}`} onClick={() => setDraft({ ...draft, kits: draft.kits.includes(k) ? draft.kits.filter((x) => x !== k) : [...draft.kits, k].slice(-P.kits) })} data-testid={`gb-kit-${k}`}>{K.icon} {K.th}<span className="block text-[9px]">{Object.entries(GB.HAZARDS).filter(([, h]) => h.kit === k).map(([, h]) => h.th).join('')}</span></button>)}</div>
    <div className={`rounded px-2 py-1 text-[12px] font-bold ${draft.training ? 'bg-sky-100' : 'bg-emerald-100'}`} data-testid="gb-paidlabel">{draft.training ? '🎓 ช่องฝึก: ได้ความชำนาญอย่างเดียว ไม่มีของ/ตั๋ว' : '📋 ช่องจ่ายรางวัล'}</div>
  </div>
  const readyToSend = draft && (GB.SUBTYPES[draft.c.sub].kind === 'trade' ? !!draft.cargo : !!draft.who) && (draft.training ? trainUsed < P.slots - GB.PAID_SLOTS : paidUsed < GB.PAID_SLOTS)
  const contractList = !draft && <div className="space-y-1" data-testid="gb-contracts"><b className="text-[13px]">สัญญาวันนี้ (เปลี่ยนทุกวัน)</b>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">{contracts.map((c) => { const S = GB.SUBTYPES[c.sub]; return <button key={c.id} type="button" className="px-btn !flex-col !items-start !gap-0 min-h-[52px] text-left" onClick={() => startDraft(c)} data-testid={`gb-c-${c.sub}`} disabled={paidUsed >= GB.PAID_SLOTS && trainUsed >= P.slots - GB.PAID_SLOTS}><b className="text-[13px]">{S.icon} {S.th} · {GB.ENVS[c.env].th}</b><span className="text-[10px]">{S.kind === 'forage' ? '🐾 สัตว์เลี้ยง' : S.kind === 'caravan' ? '👤 ทหารเงา' : '🛒 สินค้าในกระเป๋า'} · ได้{S.kind === 'trade' ? 'เงิน' : itemName(GB.ENVS[c.env].mat)}</span></button> })}</div></div>
  const panel = <div className="space-y-2 text-[14px]">{alertBox}{drawer}{missions.map(msCard)}{v1.length > 0 && <div className="space-y-1" data-testid="gb-legacy"><b className="text-[13px]">ภารกิจรอบก่อน (กำลังเดินทาง · ใช้ช่องร่วมกัน)</b>{v1.map((m) => { const back = v1Back(m, now), end = v1End(m); return <div key={m.id} className="px-inner p-2 text-[12px] flex items-center gap-2" data-testid={`gb-v1-${m.id}`}><span className="flex-1">{m.kind === 'trade' ? '🛒 ค้าขาย' : m.kind === 'forage' ? '🐾 หาของ' : '🐪 คาราวาน'} · {GB.PLAN_TH[m.plan] || m.plan}{m.cargo ? ` · ${itemName(m.cargo.k)} ×${m.cargo.n}` : ''}<br />{back ? '✅ กลับถึงกิลด์แล้ว' : `⏳ ถึง ${bkkWhen(end)} (${leftText(end, now)})`}</span>{back && <ActBtn primary onClick={() => { const r = rpg.claimMission(m.id); if (r) setRes({ ok: !r.failed, goalOk: true, meter: 2, fail: 0, m: 1, luck: 1, items: r.items || {}, fiat: r.fiat || 0, returned: 0, added: r.added, over: r.over, ms: { sub: m.kind === 'trade' ? 'delivery' : m.kind === 'forage' ? 'gather' : 'escort' }, xp: 0 }) }} testid={`gb-v1claim-${m.id}`}>📦 รับผล</ActBtn>}</div> })}</div>}{contractList}</div>
  const primary = draft ? <ActBtn primary size="lg" disabled={!readyToSend} why={draft.training ? 'ช่องฝึกเต็ม' : paidUsed >= GB.PAID_SLOTS ? 'ช่องเต็ม' : 'เลือกผู้เดินทาง/สินค้าก่อน'} onClick={() => send()} kbd="Enter" testid="gb-send">🚩 ส่งภารกิจ</ActBtn> : null
  const tree = <UpgradeTree game="board" prog={prog} week={wkp} activeRun={false} onUpgrade={(t) => rpg.actUpgradeTrack('board', t)} />
  const book = <div className="space-y-2" data-testid="gb-book"><b>สัญญาที่สำเร็จ</b><div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">{GB.SUB_IDS.map((sub) => <div key={sub} className={`rounded border-2 p-1.5 text-[12px] ${prog.best?.[sub] ? 'bg-white border-slate-400' : 'bg-slate-100 border-slate-300 text-slate-500'}`}><b>{GB.SUBTYPES[sub].icon} {GB.SUBTYPES[sub].th}</b><span className="block">สำเร็จ {prog.best?.[sub] || 0} ครั้ง</span></div>)}</div></div>
  const howto = <div className="space-y-1.5 text-[14px]"><b>วิธีเล่น</b><ol className="list-decimal pl-5 space-y-1"><li>เลือกสัญญาของวัน → แผน → ผู้เดินทาง/สินค้า → อุปกรณ์ แล้วส่ง (ช่องจ่ายรางวัล 3 ช่อง ใช้ร่วมกับภารกิจแบบเดิม)</li><li>ระหว่างทางมีเหตุการณ์วันละครั้ง: ระวัง (เสี่ยง −5% ช้าครึ่งวัน) · เร่ง (เสี่ยง +10% เร็วครึ่งวัน) · อุปกรณ์ที่ตรง (เสี่ยง −10%)</li><li>ตอบให้ตรงเป้าของสัญญา 🎯 อย่างน้อย 1 ครั้ง ไม่ตอบ = ระวังอัตโนมัติ</li><li>ผลออกตอนเดินทางครบ ไม่มีใครบาดเจ็บถาวร · สินค้าค้าขายล้มเหลวได้คืนครึ่งหนึ่ง</li></ol></div>
  return (
    <ActivityShell practice={<PracticeBtn rpg={rpg} game="caravan" opt={{ hard: 1 }} look={{ bg: 'land2_day' }} label="ซ้อมขับคาราวาน" />} id="board" title={title} status={`${paidUsed}/${GB.PAID_SLOTS} ช่อง · ${alerts.length ? `${alerts.length} เรื่องรอคุณ` : 'ไม่มีเรื่องด่วน'}`} onClose={onClose} bg="map_meadow" hud={hud} keys={keys}
      onCancel={() => { if (draft) { setDraft(null); return true } if (sel) { setSel(null); return true } return false }}
      shortcuts={[['1–5', 'เลือกช่อง'], ['Enter', 'ส่งภารกิจ (ในหน้าสรุป)']]}
      scene={scene} panel={panel} primary={primary} tabs={{ upgrade: tree, collection: book, howto }}
      overlay={route && draft ? <ArcadePlay rpg={rpg} game="caravan" seed={`${draft.c.id}:${draft.plan}:${draft.who || draft.cargo || ""}`} opt={{ hard: { safe: 0, bal: 1, risk: 2 }[draft.plan] ?? 1 }} look={{ bg: GB.ENVS[draft.c.env]?.bg || 'land2_day', pet: String(draft.who || '').startsWith('pet_') ? draft.who : null }} gain={`ขับดี = เสี่ยงพลาดน้อยลงสูงสุด ${Math.round(GB.DRIVE_SAFE * 100)}% · ข้าม = ปกติ`} onDone={(r) => send(r?.q || 0)} /> : res && <ResultSheet outcome={res.ok ? 'win' : 'fail'} title={res.ok ? `${GB.SUBTYPES[res.ms.sub].th} สำเร็จ` : !res.goalOk ? 'ไม่ถึงเป้าของสัญญา' : 'การเดินทางล้มเหลว'}
        why={[res.goalOk ? '✓ ถึงเป้าของสัญญา' : `✗ ไม่ถึงเป้า (${res.meter}/2) · ไม่เลื่อนเวลากลับ`, res.failRoll ? `✗ สุ่มพลาด (โอกาส ${Math.round(res.fail * 100)}%) · กลับช้า 1 วัน` : `✓ ไม่สุ่มพลาด (โอกาสพลาด ${Math.round(res.fail * 100)}%)`, `ของ ×${res.m.toFixed(2)} · ดวง ×${res.luck.toFixed(2)}`]}
        reward={[...Object.entries(res.items).map(([k, v]) => ({ item: k, v: `+${v}`, tip: `${itemName(k)} +${v}`, tone: 'gain' })), ...(res.fiat ? [`💰 ขายได้ ${res.fiat}`] : []), ...(res.returned ? [`↩️ สินค้าคืน ${res.returned}`] : []), `🎟️ ตั๋ว +${res.added}${res.over ? ` (เกินเพดาน ${res.over})` : ''}`]}
        progress={res.xp ? { xp: res.xp, tk: res.tk, over: res.xpOver, levelUp: res.levelUp } : undefined} actions={[{ label: 'ตกลง', primary: true, onClick: () => setRes(null), testid: 'gb-ok' }]} />} />)
}
