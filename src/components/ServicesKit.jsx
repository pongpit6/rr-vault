import { useState } from 'react'
import { Chips, Info } from './IconChips'
import { TRAIN, TRAIN_PRICE, TRAIN_DAYS, trainActive, SCRIBE, scribeLeft, EXPEDITION, EXPEDITION_MATS, expeditionReady, EVENTS, eventHappy, V2_CAP } from '../lib/services'
import { withNpc, npcService } from '../lib/services'
import { MAPS, mapUnlocked, itemName } from '../lib/farm'
import { ItemLink } from './FarmKit'
import { weekKey } from '../lib/town'
import { todayBkk } from '../lib/bkkDate'
import { shortDate } from '../lib/format'

const Btn = ({ ok, children, ...p }) => <button type="button" className={`px-btn px-2 py-1 text-xs ${ok ? '' : 'opacity-40'}`} disabled={!ok} {...p}>{children}</button>
const Need = ({ need, bag }) => <span>{Object.entries(need).map(([k, v]) => <ItemLink key={k} k={k} className={`${(bag[k] || 0) >= v ? '' : 'text-rose-600'} mr-1`}>{itemName(k)} {bag[k] || 0}/{v}</ItemLink>)}</span>

/**
 * บริการเมือง (Economy V2 step 2, services.js): training hall, scribe room, expeditions, town celebrations.
 * Every number on this card comes from services.js; bonuses that reach the fight share one cap with all new systems.
 */
export default function ServicesKit({ rpg }) {
  const f = rpg.farm || {}, bag = f.bag || {}, fiat = rpg.wallet.fiat, today = todayBkk(), wk = weekKey()
  const train = trainActive(f, today)
  const open = MAPS.filter((m) => mapUnlocked(m, { level: rpg.level, realmTier: rpg.realm.tier }).ok)
  const [map, setMap] = useState(open[open.length - 1]?.id || 'meadow')
  const mats = (MAPS.find((m) => m.id === map)?.mats || []).filter((k) => EXPEDITION_MATS.includes(k))
  const [mat, setMat] = useState('')
  const pickMat = mats.includes(mat) ? mat : mats[0]
  const ev = eventHappy(rpg.town?.town || {}, today), events = rpg.town?.town?.events || {}
  const [msg, setMsg] = useState('')
  const act = (ok, text) => { setMsg(ok ? text : 'ทำไม่ได้ตอนนี้ (FIAT หรือวัสดุไม่พอ หรือยังมีรายการเดิมอยู่)') }
  return (
    <section className="px-card p-3 space-y-4" data-testid="services">
      <div>
        <div className="text-sm font-bold">บริการเมือง</div>
        <div className="flex items-center gap-1 flex-wrap"><Chips size={12} items={[{ e: '⚔', v: `≤+${V2_CAP.power}%`, tip: `เพดานพลังจากบริการทั้งหมด +${V2_CAP.power}%`, tone: 'warn' }, { e: '🎯', v: `≤+${V2_CAP.win}`, tip: `เพดานโอกาสชนะ +${V2_CAP.win} แต้ม`, tone: 'warn' }, { e: '💧', v: `≤+${V2_CAP.mana}`, tip: `เพดานมานา +${V2_CAP.mana}`, tone: 'warn' }]} /><Info label="เพดานโบนัส">{`ใช้ FIAT ให้เกิดประโยชน์ ราคาไม่แพง · โบนัสต่อสู้จากระบบใหม่ทั้งหมดรวมกันไม่เกิน พลัง +${V2_CAP.power}% · โอกาสชนะ +${V2_CAP.win} แต้ม · มานา +${V2_CAP.mana} · ไม่เพิ่มเรทการ์ดหรืออุปกรณ์`}</Info></div>
        {msg && <div className="text-xs mt-1 text-emerald-700" data-testid="svc-msg">{msg}</div>}
      </div>

      <div data-testid="svc-train">
        <div className="text-xs font-semibold">โรงฝึก · {TRAIN_DAYS} วัน · พื้นฐาน {TRAIN_PRICE.basic} / ขั้นสูง {TRAIN_PRICE.adv} FIAT · ฝึกได้ทีละ 1 วิชา</div>
        {train
          ? <div className="text-xs text-emerald-700 mt-1" data-testid="svc-train-on">กำลังฝึก {TRAIN[train.stat].name}{train.adv ? ' ขั้นสูง' : ''}: {TRAIN[train.stat].text(TRAIN[train.stat].v[train.adv ? 1 : 0])} · ถึง {shortDate(train.until)} (ซื้อวิชาใหม่จะแทนวิชานี้)</div>
          : <div className="text-[11px] text-slate-500 mt-1">ยังไม่ได้ฝึก</div>}
        <div className="mt-1 space-y-1">
          {Object.entries(TRAIN).map(([k, t]) => (
            <div key={k} className="flex items-center gap-2 text-xs">
              <span className="flex-1 min-w-0">{t.name}<span className="block text-[10px] text-slate-500">{t.text(t.v[0])} · ขั้นสูง {t.text(t.v[1])}</span></span>
              <Btn ok={fiat >= TRAIN_PRICE.basic} onClick={() => act(rpg.buyTraining(k, false), `เริ่มฝึก ${t.name}`)} data-testid={`train-${k}`}>{TRAIN_PRICE.basic}</Btn>
              <Btn ok={fiat >= TRAIN_PRICE.adv} onClick={() => act(rpg.buyTraining(k, true), `เริ่มฝึก ${t.name} ขั้นสูง`)} data-testid={`train-${k}-adv`}>{TRAIN_PRICE.adv}</Btn>
            </div>
          ))}
        </div>
      </div>

      <div data-testid="svc-scribe">
        <div className="text-xs font-semibold">ห้องคัดลอกคัมภีร์ · ทำวัสดุอัปสกิลจากวัสดุทั่วไป · จำกัดต่อสัปดาห์</div>
        {SCRIBE.map((r) => { const left = scribeLeft(f, r.id, wk), ok = left > 0 && fiat >= r.fiat && Object.entries(r.need).every(([k, v]) => (bag[k] || 0) >= v); return (
          <div key={r.id} className="flex items-center gap-2 text-xs mt-1">
            <span className="flex-1 min-w-0">{r.name} 1 ชิ้น · {r.fiat} FIAT<span className="block text-[10px] text-slate-500"><Need need={r.need} bag={bag} /> · เหลือสัปดาห์นี้ {left}/{r.week}</span></span>
            <Btn ok={ok} onClick={() => act(rpg.scribe(r.id), `ได้${r.name} 1 ชิ้น`)} data-testid={`scribe-${r.id}`}>ทำ</Btn>
          </div>
        ) })}
      </div>

      <div data-testid="svc-exp">
        <div className="text-xs font-semibold">คณะสำรวจ · {withNpc(EXPEDITION.fiat, 'guard', rpg.town)} FIAT{npcService('guard', rpg.town) ? ` (ทหารยามลด ${npcService('guard', rpg.town)}%)` : ''} · กลับมาใน {EXPEDITION.days} วันพร้อมวัสดุที่เลือก {EXPEDITION.qty} ชิ้น · ไม่ใช้พลังกาย</div>
        {f.expedition ? (
          <div className="flex items-center gap-2 text-xs mt-1">
            <span className="flex-1">คณะสำรวจไป{MAPS.find((m) => m.id === f.expedition.map)?.name} หา{itemName(f.expedition.mat)} · {expeditionReady(f, today) ? 'กลับมาแล้ว' : `กลับ ${shortDate(f.expedition.back)}`}</span>
            <Btn ok={expeditionReady(f, today)} onClick={() => { const r = rpg.claimExpedition(); act(!!r, r ? `ได้${itemName(r.mat)} ${r.n} ชิ้น` : '') }} data-testid="exp-claim">รับของ</Btn>
          </div>
        ) : (
          <div className="flex items-center gap-1 text-xs mt-1 flex-wrap">
            <select className="field !w-auto !py-1 text-xs" value={map} onChange={(e) => setMap(e.target.value)} data-testid="exp-map">{open.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
            <select className="field !w-auto !py-1 text-xs" value={pickMat || ''} onChange={(e) => setMat(e.target.value)} data-testid="exp-mat">{mats.map((k) => <option key={k} value={k}>{itemName(k)}</option>)}</select>
            <Btn ok={fiat >= withNpc(EXPEDITION.fiat, 'guard', rpg.town) && !!pickMat} onClick={() => act(rpg.startExpedition(map, pickMat), 'ส่งคณะสำรวจแล้ว')} data-testid="exp-go">ส่ง</Btn>
          </div>
        )}
      </div>

      <div data-testid="svc-event">
        <div className="text-xs font-semibold">งานฉลองเมือง · ความสุขเมืองเพิ่มชั่วคราว (สองงานไม่ซ้อนกัน ใช้งานที่มากกว่า) · ความสุขเต็ม 100 แล้วจะไม่เพิ่มรายได้เมือง</div>
        {ev && <div className="text-xs text-emerald-700 mt-1">กำลังจัด{ev.name}: ความสุข +{ev.happy} ถึง {shortDate(ev.until)}</div>}
        {Object.entries(EVENTS).map(([k, e]) => { const running = events[k]?.until >= today; return (
          <div key={k} className="flex items-center gap-2 text-xs mt-1">
            <span className="flex-1">{e.name} · {withNpc(e.fiat, 'bard', rpg.town).toLocaleString()} FIAT{npcService('bard', rpg.town) ? ` (นักกวีลด ${npcService('bard', rpg.town)}%)` : ''} · ความสุข +{e.happy} {e.days} วัน · ความสุขตอนนี้ {rpg.town?.happiness ?? '-'}/100</span>
            <Btn ok={!running && fiat >= withNpc(e.fiat, 'bard', rpg.town)} onClick={() => act(rpg.holdEvent(k), `จัด${e.name}แล้ว`)} data-testid={`event-${k}`}>{running ? 'กำลังจัด' : 'จัด'}</Btn>
          </div>
        ) })}
      </div>
    </section>
  )
}
