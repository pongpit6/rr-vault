import { useState } from 'react'
import { Chips, Info } from './IconChips'
import { TRAIN, TRAIN_PRICE, TRAIN_DAYS, trainActive, SCRIBE, scribeLeft, EXPEDITION, EXPEDITION_MATS, expeditionReady, EVENTS, eventHappy, V2_CAP } from '../lib/services'
import { withNpc, npcService } from '../lib/services'
import { MAPS, mapUnlocked, itemName } from '../lib/farm'
import { ItemLink } from './FarmKit'
import { Emo } from './px'
import { weekKey } from '../lib/town'
import { todayBkk } from '../lib/bkkDate'
import { shortDate } from '../lib/format'

const Btn = ({ ok, children, price, ...p }) => <button type="button" className={`px-btn svc-btn ${ok ? '' : 'opacity-40'}`} disabled={!ok} {...p}>{children}{price != null && <small><Emo k="em_fiat" size={14} /> {price.toLocaleString()}</small>}</button>
/** one service per card: a picture, what it is in one line, then its choices */
const Svc = ({ e, name, text, testid, children }) => <section className="px-card p-3 svc" data-testid={testid}><header><span><Emo e={e} size={30} /></span><div><b>{name}</b><small>{text}</small></div></header>{children}</section>
const STAT_ICON = { str: '⚔️', vit: '🛡️', int: '🔮', dex: '🏹', luk: '🍀', wis: '💧' }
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
  const [mat, setMat] = useState(''), [stat, setStat] = useState(train?.stat || Object.keys(TRAIN)[0])
  const pickMat = mats.includes(mat) ? mat : mats[0]
  const ev = eventHappy(rpg.town?.town || {}, today), events = rpg.town?.town?.events || {}
  const [msg, setMsg] = useState('')
  const act = (ok, text) => { setMsg(ok ? text : 'ทำไม่ได้ตอนนี้ (FIAT หรือวัสดุไม่พอ หรือยังมีรายการเดิมอยู่)') }
  const guard = npcService('guard', rpg.town), bard = npcService('bard', rpg.town), expFiat = withNpc(EXPEDITION.fiat, 'guard', rpg.town)
  const T = TRAIN[stat]
  return (
    <div className="space-y-3" data-testid="services">
      <Svc e="🥋" name="Training Hall" text={`เรียน ${TRAIN_DAYS} วัน ทีละวิชา`} testid="svc-train">
        {train ? <p className="svc-on" data-testid="svc-train-on">กำลังฝึก {TRAIN[train.stat].name}{train.adv ? ' ขั้นสูง' : ''}: {TRAIN[train.stat].text(TRAIN[train.stat].v[train.adv ? 1 : 0])} · ถึง {shortDate(train.until)} (เรียนวิชาใหม่จะแทนวิชานี้)</p> : null}
        <div className="svc-pick" role="tablist">{Object.entries(TRAIN).map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={stat === k} className={`px-tab ${stat === k ? 'on' : ''}`} onClick={() => setStat(k)} data-testid={`train-pick-${k}`}><Emo e={STAT_ICON[k.toLowerCase()] || '📘'} size={20} /><span>{t.name.replace(/^ฝึก/, '').replace(/ \(.*/, '')}</span></button>)}</div>
        <div className="svc-two">
          <div><small>พื้นฐาน</small><b>{T.text(T.v[0])}</b><Btn ok={fiat >= TRAIN_PRICE.basic} price={TRAIN_PRICE.basic} onClick={() => act(rpg.buyTraining(stat, false), `เริ่มฝึก ${T.name}`)} data-testid={`train-${stat}`}>เรียน</Btn></div>
          <div><small>ขั้นสูง</small><b>{T.text(T.v[1])}</b><Btn ok={fiat >= TRAIN_PRICE.adv} price={TRAIN_PRICE.adv} onClick={() => act(rpg.buyTraining(stat, true), `เริ่มฝึก ${T.name} ขั้นสูง`)} data-testid={`train-${stat}-adv`}>เรียน</Btn></div>
        </div>
        <div className="flex items-center gap-1 flex-wrap"><Chips size={12} items={[{ e: '⚔', v: `≤+${V2_CAP.power}%`, tip: `เพดานพลังจากบริการทั้งหมด +${V2_CAP.power}%`, tone: 'warn' }, { e: '🎯', v: `≤+${V2_CAP.win}`, tip: `เพดานโอกาสชนะ +${V2_CAP.win} แต้ม`, tone: 'warn' }, { e: '💧', v: `≤+${V2_CAP.mana}`, tip: `เพดานมานา +${V2_CAP.mana}`, tone: 'warn' }]} /><Info label="เพดานโบนัส">{`ใช้ FIAT แลกโบนัสชั่วคราว ราคาไม่แพง · โบนัสต่อสู้จากระบบเสริมทั้งหมดรวมกันไม่เกิน พลัง +${V2_CAP.power}% · โอกาสชนะ +${V2_CAP.win} แต้ม · มานา +${V2_CAP.mana} · ไม่เพิ่มโอกาสได้การ์ดหรืออุปกรณ์`}</Info></div>
      </Svc>
      {msg && <div className="px-inner p-2 text-[13px] text-emerald-700" data-testid="svc-msg">{msg}</div>}

      <Svc e="📜" name="Scriptorium" text="เปลี่ยนวัสดุทั่วไปเป็นวัสดุอัปสกิล" testid="svc-scribe">
        {SCRIBE.map((r) => { const left = scribeLeft(f, r.id, wk), ok = left > 0 && fiat >= r.fiat && Object.entries(r.need).every(([k, v]) => (bag[k] || 0) >= v); return (
          <div key={r.id} className="svc-row"><span><b>{r.name}</b><small><Need need={r.need} bag={bag} /></small><small>สัปดาห์นี้ทำได้อีก {left}/{r.week}</small></span>
            <Btn ok={ok} price={r.fiat} onClick={() => act(rpg.scribe(r.id), `ได้${r.name} 1 ชิ้น`)} data-testid={`scribe-${r.id}`}>ทำ 1 ชิ้น</Btn></div>) })}
      </Svc>

      <Svc e="🧭" name="Expedition" text={`กลับใน ${EXPEDITION.days} วัน พร้อมวัสดุ ${EXPEDITION.qty} ชิ้น ไม่ใช้พลังกาย${guard ? ` · ทหารยามลด ${guard}%` : ''}`} testid="svc-exp">
        {f.expedition ? (
          <div className="svc-row"><span><b>ไป{MAPS.find((m) => m.id === f.expedition.map)?.name}</b><small>หา{itemName(f.expedition.mat)} · {expeditionReady(f, today) ? 'กลับมาแล้ว' : `กลับ ${shortDate(f.expedition.back)}`}</small></span>
            <Btn ok={expeditionReady(f, today)} onClick={() => { const r = rpg.claimExpedition(); act(!!r, r ? `ได้${itemName(r.mat)} ${r.n} ชิ้น` : '') }} data-testid="exp-claim">รับของ</Btn></div>
        ) : (
          <div className="svc-send"><label><small>ไปที่</small><select className="field" value={map} onChange={(e) => setMap(e.target.value)} data-testid="exp-map">{open.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
            <label><small>หาอะไร</small><select className="field" value={pickMat || ''} onChange={(e) => setMat(e.target.value)} data-testid="exp-mat">{mats.map((k) => <option key={k} value={k}>{itemName(k)}</option>)}</select></label>
            <Btn ok={fiat >= expFiat && !!pickMat} price={expFiat} onClick={() => act(rpg.startExpedition(map, pickMat), 'ส่งคณะสำรวจแล้ว')} data-testid="exp-go">ส่งไป</Btn></div>
        )}
      </Svc>

      <Svc e="🎉" name="Town Party" text={`ความสุขตอนนี้ ${rpg.town?.happiness ?? '-'}/100 · จัดสองงานพร้อมกันนับแค่งานที่ให้มากกว่า${bard ? ` · นักกวีลด ${bard}%` : ''}`} testid="svc-event">
        {ev && <p className="svc-on">กำลังจัด{ev.name}: ความสุข +{ev.happy} ถึง {shortDate(ev.until)}</p>}
        {Object.entries(EVENTS).map(([k, e]) => { const running = events[k]?.until >= today, cost = withNpc(e.fiat, 'bard', rpg.town); return (
          <div key={k} className="svc-row"><span><b>{e.name}</b><small>ความสุข +{e.happy} นาน {e.days} วัน</small></span>
            <Btn ok={!running && fiat >= cost} price={running ? null : cost} onClick={() => act(rpg.holdEvent(k), `จัด${e.name}แล้ว`)} data-testid={`event-${k}`}>{running ? 'กำลังจัด' : 'จัดงาน'}</Btn></div>) })}
      </Svc>
    </div>
  )
}
