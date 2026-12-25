import { useState } from 'react'
import { useStore } from '../store'
import { RUNE_KINDS, RUNE_OPEN, RUNE_RECARVE, socketsOf, runeNext, runeText, DRILL_V, SHADOW_TRAIN, SHADOW_TRAIN_ACTIVE, shadowCh, shadowTier, shadowNext, shadowActive, tierText, PET_TRAIN, petCh, petTier, FRONT_SLOTS, FRONT_PCT, frontFit, frontLine } from '../lib/drill'
import { V2_CAP, withNpc } from '../lib/services'
import { Help } from './IconChips'

const ROMAN = ['', 'I', 'II', 'III']

/** rune sockets of one equipment item (in the item sheet): Epic 1 / Legend 2 / Immortal 3 */
export function RuneBox({ rpg, it }) {
  const showToast = useStore((s) => s.showToast)
  const [kind, setKind] = useState(RUNE_KINDS[0])
  const n = socketsOf(it), rn = it.rn || [], n0 = runeNext(it), next = n0 && { ...n0, fiat: withNpc(n0.fiat, 'smith', rpg.town) }, rc = { ...RUNE_RECARVE, fiat: withNpc(RUNE_RECARVE.fiat, 'smith', rpg.town) }, sh = rpg.eq?.shards || 0
  if (!n) return <div className="px-inner p-2 text-[11px] text-slate-500" data-testid="rune-box">ช่องรูนมีเฉพาะอุปกรณ์ระดับ Epic ขึ้นไป (Epic 1 · Legendary 2 · Immortal 3 ช่อง)</div>
  const can = (c) => sh >= c.shards && rpg.fiat >= c.fiat
  return (
    <div className="px-inner p-2 space-y-1 text-[12px] bg-sky-50/60" data-testid="rune-box">
      <div className="text-[11px] font-semibold">💠 Rune Slots {rn.length}/{n} <span className="font-normal text-slate-500">· มีผลเมื่อใส่อยู่ · รวมกับโบนัสจากระบบเสริมอื่นแล้วพลังไม่เกิน +{V2_CAP.power}% · ถ้าขายหรือย่อยชิ้นนี้ รูนจะหายไปด้วย</span></div>
      {rn.map((k, i) => (
        <div key={i} className="flex items-center gap-2" data-testid="rune-slot">
          <span className="flex-1">ช่อง {i + 1}: <b>{runeText(k)}</b></span>
          {k !== kind && <button className="px-btn !py-0.5 !px-2 text-[11px]" disabled={!can(rc)} data-testid={`rune-recarve-${i}`}
            onClick={() => showToast(rpg.recarveRune(it.u, i, kind) ? 'สลักรูนใหม่แล้ว' : 'เศษหรือ FIAT ไม่พอ')}>เปลี่ยนเป็น{DRILL_V[kind].name} ({rc.shards} เศษ + {rc.fiat})</button>}
        </div>))}
      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="ชนิดรูน">{RUNE_KINDS.map((k) => (
        <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} data-testid={`rune-kind-${k}`}
          className={`px-1.5 py-0.5 border text-[11px] ${kind === k ? 'bg-sky-100 border-sky-500 font-bold' : 'border-slate-200'}`}>{runeText(k)}</button>))}</div>
      {next && <button className={`px-btn w-full justify-center !py-1 text-[12px] ${can(next) ? 'ready' : ''}`} disabled={!can(next)} data-testid="rune-open"
        onClick={() => showToast(rpg.openRune(it.u, kind) ? `เปิดช่องรูน ${runeText(kind)}` : 'เศษหรือ FIAT ไม่พอ')}>
        เปิดช่องที่ {rn.length + 1} · {next.fiat.toLocaleString()} FIAT + เศษอุปกรณ์ {next.shards} (มี {sh})</button>}
    </div>
  )
}

/** shadow training I–III in the shadow detail sheet */
export function ShadowTrainBox({ rpg, id }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, t = shadowTier(f, id), n = shadowNext(f, id), ch = shadowCh(id), active = shadowActive(f).includes(id)
  const need = n ? (n.have < n.fights ? `รบอีก ${(n.fights - n.have).toLocaleString()} ครั้ง` : rpg.fiat < n.fiat ? `ขาด ${(n.fiat - rpg.fiat).toLocaleString()} FIAT` : '') : ''
  return (
    <div className="px-inner p-2 text-[12px] space-y-1 bg-violet-50/60" data-testid={`shadow-train-${id}`}>
      <div className="text-[11px] font-semibold">🥷 Shadow Training {t ? `ขั้น ${ROMAN[t]} · ${tierText(ch, t)}` : 'ยังไม่ได้ฝึก'}{t ? (active ? <span className="text-emerald-700"> · ใช้งานอยู่</span> : <span className="text-slate-500"> · ต้องออกรบ (นับ {SHADOW_TRAIN_ACTIVE} ตัวแรกที่ฝึกแล้ว)</span>) : ''}</div>
      <Help label="ค่าฝึกแต่ละขั้น" testid="shadow-train-how">ขั้น I/II/III: {SHADOW_TRAIN.map((s, i) => `${s.fiat.toLocaleString()} FIAT + รบ ${s.fights.toLocaleString()} ครั้งตอนออกรบ (${tierText(ch, i + 1)})`).join(' · ')}</Help>
      {n && <button className={`px-btn w-full justify-center !py-1 text-[12px] ${need ? '' : 'ready'}`} disabled={!!need} data-testid={`shadow-train-up-${id}`}
        onClick={() => showToast(rpg.trainShadow(id) ? `ฝึกเงาขั้น ${ROMAN[n.tier]} แล้ว` : 'ยังฝึกไม่ได้')}>
        {need || `ฝึกขั้น ${ROMAN[n.tier]} · ${n.fiat.toLocaleString()} FIAT`} <span className="text-[10px] opacity-70">(รบแล้ว {n.have.toLocaleString()}/{n.fights.toLocaleString()})</span></button>}
    </div>
  )
}

/** pet training I–III in the pet growth card */
export function PetTrainBox({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const id = rpg.pet?.id || rpg.petId, f = rpg.farm || {}, t = petTier(f, id), ch = petCh(id), price = PET_TRAIN[t]
  if (!id) return null
  return (
    <div className="px-inner p-2 mt-2 text-[12px] space-y-1 bg-emerald-50/60" data-testid="pet-train">
      <div className="text-[11px] font-semibold">🐾 Pet Training {t ? `ขั้น ${ROMAN[t]} · ${tierText(ch, t)}` : 'ยังไม่ได้ฝึก'} <span className="font-normal text-slate-500">· นับตอนตัวนี้เดินตามปาร์ตี้</span></div>
      <Help label="ค่าฝึกแต่ละขั้น" testid="pet-train-how">ขั้น I/II/III: {PET_TRAIN.map((p, i) => `${p.toLocaleString()} FIAT (${tierText(ch, i + 1)})`).join(' · ')}</Help>
      {t < 3 && <button className={`px-btn w-full justify-center !py-1 text-[12px] ${rpg.fiat >= price ? 'ready' : ''}`} disabled={rpg.fiat < price} data-testid="pet-train-up"
        onClick={() => showToast(rpg.trainPet(id) ? `ฝึกขั้น ${ROMAN[t + 1]} แล้ว` : 'FIAT ไม่พอ')}>ฝึกขั้น {ROMAN[t + 1]} · {price.toLocaleString()} FIAT</button>}
    </div>
  )
}

export { RUNE_OPEN }

/** raid front line toggle in the shadow detail sheet */
export function FrontBox({ rpg, id }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, on = frontLine(f).includes(id), worn = (f.shadowWorn || []).includes(id)
  if (!worn) return null
  return (
    <div className="px-inner p-2 text-[12px] flex items-center gap-2" data-testid={`front-${id}`}>
      <span className="flex-1">🛡️ แนวหน้าป้องกันเมือง {frontLine(f).length}/{FRONT_SLOTS}<span className="block text-[10px] text-slate-500">{frontFit(id) ? `ตัวนี้ถนัดต่อสู้: ยืนแนวหน้าแล้วป้องกันเมืองตอนถูกบุก +${FRONT_PCT}%` : 'ตัวนี้ไม่ได้ถนัดต่อสู้ ยืนแนวหน้าแล้วไม่ช่วยป้องกันเพิ่ม'}</span></span>
      <button className="px-btn !py-0.5 !px-2 text-[11px]" data-testid={`front-toggle-${id}`} onClick={() => { if (!rpg.setFront(id)) showToast(`แนวหน้าเต็มแล้ว (${FRONT_SLOTS} ตัว)`) }}>{on ? 'ถอยไปแนวหลัง' : 'ยืนแนวหน้า'}</button>
    </div>
  )
}
