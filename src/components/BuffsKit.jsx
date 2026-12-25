/**
 * "บัฟตอนนี้" (owner 14 Dec 2026): every bonus the party has right now, from every source, with where it came from
 * and when it ends. Numbers come from the same functions the fights use (power.js, cards.js, farm.js, equip.js,
 * camp.js, services.js, weekly.js, tarot.js); nothing is estimated here. Totals are shown only where the game itself
 * adds them up (team power after the soft cap, win points before a fight's own match-ups).
 */
import { En } from './EnTitle'
import { useState, useEffect } from 'react'
import { todayBkk, addDaysISO, bkkDayEnd, leftText, bkkWhen } from '../lib/bkkDate'
import { TRAIN, trainActive } from '../lib/services'
import { Sheet } from './ui'
import { PxIcon, Emo } from './px'
import { ABILITY, cardFx } from '../lib/cards'
import { RELIC_BY_ID, SHADOW_BY_ID, ENH_FX, MON_BY_ID } from '../lib/farm'
import { OPT_BY } from '../lib/equip'
import { lifeFx } from '../lib/camp'
import { STANCE_BY_ID } from '../lib/combatStats'
import { SPECIALS } from '../lib/specials'
import { routeName, ROUTE_XP } from '../lib/weekly'
import { winParts, SOFT_FULL } from '../lib/power'
import { POWER_PCT } from './PowerKit'

const r1 = (x) => Math.round(x * 10) / 10
const SLOT_TH = { weapon: 'อาวุธ', armor: 'เกราะ', boots: 'รองเท้า', satchel: 'กระเป๋า', ring: 'แหวน' }
const ECON = {
  econPower: ['พลังทีม', '%'], econWin: ['โอกาสชนะ', ' แต้ม'], econFast: ['รับมือมอนว่องไว', ' แต้ม'], econTough: ['รับมือมอนตัวอึด', ' แต้ม'],
  econMagic: ['รับมือมอนเวท', ' แต้ม'], econBoss: ['ชนะหัวหน้า/บอส', ' แต้ม'], econProc: ['สกิลสุ่มทำงาน', '%'], econMat: ['ดรอปวัสดุ', '%'],
  econRare: ['ของหายาก', '%'], econMana: ['มานา', ' ต่อวัน'], econXp: ['EXP การล่า', '%'], econStamina: ['พลังกาย', ' ต่อวัน'], econFree: ['ชนะแล้วไม่เสียพลังกาย', '%'],
}
/** which group a bonus belongs to (icon chips on top) */
const GROUPS = [
  ['power', '⚔️', 'Power'], ['loot', '🎁', 'Loot'], ['money', '💰', 'Sell'], ['xp', '⭐', 'EXP'], ['mana', '🔮', 'Mana'], ['stam', '⚡', 'Stamina'], ['other', '✨', 'Other'],
]
const GROUP_OF = { power: 'power', weaken: 'power', second: 'power', elite: 'loot', mat: 'loot', rare: 'loot', crystal: 'loot', trophyDrop: 'loot', night: 'loot', glow: 'loot', sell: 'money', trophy: 'money', mana: 'mana', proc: 'mana', win: 'power', xp: 'xp' }
const groupOfText = (t) => (/พลัง|ชนะ|แพ้|ยา/.test(t) ? 'power' : /ดรอป|หายาก|วัสดุ|คริสตัล|หัวหน้า|เรืองแสง|ถ้วย/.test(t) ? 'loot' : /ขาย|FIAT|รายได้/.test(t) ? 'money' : /EXP/.test(t) ? 'xp' : /มานา|สกิล/.test(t) ? 'mana' : /พลังกาย/.test(t) ? 'stam' : 'other')

/** expiry moments (epoch ms, Bangkok clock): the game day ends at 00:00; the game week ends Monday 00:00 */
const END_TODAY = () => bkkDayEnd(todayBkk())
const END_WEEK = (rpg) => (rpg.weekly?.week ? Date.parse(`${addDaysISO(rpg.weekly.week, 7)}T00:00:00+07:00`) : null)
/** every row: { src, icon, name, text, group, until (epoch ms or null) } */
export function buffRows(rpg) {
  const f = rpg.farm || {}, rows = []
  const add = (src, icon, name, text, group, until) => rows.push({ src, icon, name, text, group: group || groupOfText(text), until })
  // team power parts (skills, debt paid today, …) as the power sheet counts them
  const pb = rpg.powerInfo?.pctBy || {}
  for (const [k, label] of POWER_PCT) if (pb[k] && !['card', 'relic', 'shadow', 'eq', 'stance', 'econ'].includes(k)) add('พลังทีม', '⚔️', label, `พลังทีม ${pb[k] > 0 ? '+' : ''}${r1(pb[k])}%`, 'power', k === 'paid' ? END_TODAY() : null)
  // stance
  const st = STANCE_BY_ID[f.stance || 'balanced']
  if (st && st.id !== 'balanced') add('ท่าทีทีม', '🧭', st.name, st.text, 'power')
  // collector cards (without today's tarot)
  for (const [k, v] of Object.entries(cardFx(f))) if (ABILITY[k] && v) add('การ์ดสะสม', '🃏', ABILITY[k].name, `${ABILITY[k].name} +${v}${k === 'mana' ? ' ต่อวัน' : '%'}`, GROUP_OF[k])
  // today's tarot card
  const t = rpg.tarot
  if (t) {
    for (const [k, v] of Object.entries(t)) if (ABILITY[k] && typeof v === 'number' && v) add('ไพ่ยิปซีวันนี้', '🔮', ABILITY[k].name, `${ABILITY[k].name} +${v}${k === 'mana' ? ' ต่อวัน' : '%'}`, GROUP_OF[k], END_TODAY())
    if (t.stam) add('ไพ่ยิปซีวันนี้', '🔮', 'สุ่มได้พลังกาย', `ทุกชั่วโมงมีโอกาสได้พลังกาย +${t.stam.min}–${t.stam.max} (${t.stam.chance}%)`, 'stam', END_TODAY())
  }
  // worn relics
  for (const id of f.worn || []) { const R = RELIC_BY_ID[id], lv = (f.relics || {})[id]; if (R && lv) add('ของติดตัว', '🧿', `${R.name} ขั้น ${lv}`, R.text(R.eff[lv - 1])) }
  // shadows in slots
  for (const id of f.shadowWorn || []) { const x = SHADOW_BY_ID[id]; if (x && !x.deg && (f.shadows || {})[id]) add('ทหารเงา', '🥷', x.name, x.text) }
  // pet
  if (rpg.petPerk?.text) add('สัตว์เลี้ยง', '🐾', rpg.petPerk.text.split(':')[0], rpg.petPerk.text.split(':').slice(1).join(':').trim() || rpg.petPerk.text)
  // special achievements
  for (const a of rpg.achievements || []) if (a.special && (a.unlockedAt || a.ready) && SPECIALS[a.special]) add('ความสำเร็จพิเศษ', '🏅', SPECIALS[a.special].name, SPECIALS[a.special].text)
  // equipment options (party set) and points
  const efx = rpg.eq?.fx || {}
  if (rpg.eq?.points) add('ชุดอุปกรณ์', '🛡️', 'พลังจากชุด', `พลังทีม +${r1(pb.eq || 0)}% (${rpg.eq.points} แต้มพลัง รวมพิพิธภัณฑ์)`, 'power')
  for (const [k, v] of Object.entries(efx)) { const o = k.startsWith('eq') && OPT_BY[k.slice(2).toLowerCase()]; if (o && v) add('ชุดอุปกรณ์', '🛡️', `ออปชัน${o.name}`, `${o.name} +${r1(v)}${o.unit}`, GROUP_OF[o.k]) }
  // life routines (camp)
  for (const [k, v] of Object.entries(lifeFx(f.life || {}))) { const o = OPT_BY[k.slice(2).toLowerCase()]; if (o && v) add('กิจวัตรชีวิต', '🏕️', o.name, `${o.name} +${r1(v)}${o.unit}`, GROUP_OF[o.k]) }
  // life gear enhancement
  for (const [slot, lv] of Object.entries(f.enh || {})) if (lv) add('ตีบวกตราชีวิต', '🔨', `${SLOT_TH[slot] || slot} +${lv}`, `${ENH_FX[slot] || ''} เพิ่มขึ้นตามขั้นตีบวก`, slot === 'weapon' || slot === 'armor' ? 'power' : 'loot')
  // economy V2 systems (training hall, mastery academy, research, runes, shadow/pet drills, town projects, study policy)
  const rf = rpg.relicFx || {}
  for (const [k, [name, unit]] of Object.entries(ECON)) if (rf[k]) add('ระบบเสริม (โรงฝึก รูน วิจัย ฝึกฝน โครงการเมือง)', '🏛️', name, `${name} +${r1(rf[k])}${unit}`, k === 'econMat' || k === 'econRare' ? 'loot' : k === 'econXp' ? 'xp' : k === 'econMana' || k === 'econProc' ? 'mana' : k === 'econStamina' || k === 'econFree' ? 'stam' : 'power')
  // monster mastery
  const ms = Object.entries(rf.mastery || {})
  if (ms.length) add('ความชำนาญมอนสเตอร์', '📖', `${ms.length} ตัว`, `พลังและ EXP เพิ่มเฉพาะตอนสู้มอนตัวที่ชำนาญ (สูงสุด +${Math.max(...ms.map(([, x]) => x.power || 0))}% พลัง)`, 'power')
  // this week: town policy and route
  const pol = rpg.weekly?.policy
  if (pol?.name) add('นโยบายเมืองสัปดาห์นี้', '🏘️', pol.name, pol.what || '', null, END_WEEK(rpg))
  if (rpg.weekly?.week) add('เส้นทางประจำสัปดาห์', '🗺️', routeName(rpg.weekly.week), `ล่าที่${routeName(rpg.weekly.week)} EXP +${ROUTE_XP}%`, 'xp', END_WEEK(rpg))
  // training hall (also counted inside the ระบบเสริม line above; shown here for its end date)
  const tr = trainActive(f)
  if (tr) { const T = TRAIN[tr.stat]; add('โรงฝึก', '🏋️', T.name, `${T.text(T.v[tr.adv ? 1 : 0])} (นับรวมในระบบเสริมแล้ว)`, null, bkkDayEnd(tr.until)) }
  // extra daily stamina
  for (const [name, v] of rpg.energy?.extra || []) add('พลังกายวันนี้', '⚡', name, `พลังกาย +${v} ต่อวัน`, 'stam')
  return rows
}

/** card on วันนี้: group chips; tap opens the full list */
/** time left (or ended) for a timed buff; the end moment is in Bangkok time */
function Until({ at, now }) {
  const left = leftText(at, now)
  return (
    <span className={`shrink-0 text-right text-[11px] leading-tight font-bold px-1 rounded border ${left ? 'bg-amber-100 border-amber-700' : 'bg-slate-100 border-slate-400 text-slate-500'}`} data-testid="buff-until">
      {left || 'หมดเวลาแล้ว'}<span className="block font-normal">{left ? 'หมด ' : ''}{bkkWhen(at)}</span>
    </span>
  )
}

export function BuffsCard({ rpg }) {
  const [open, setOpen] = useState(false)
  const [now, setNow] = useState(Date.now())
  useEffect(() => { if (!open) return; const id = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(id) }, [open])
  const rows = buffRows(rpg)
  const by = Object.fromEntries(GROUPS.map(([g]) => [g, rows.filter((r) => r.group === g).length]))
  const pw = rpg.powerInfo, w = winParts(rpg.power, MON_BY_ID.slime_g, rpg.relicFx || {})
  const pts = Object.entries(w.ptsBy || {}).filter(([k]) => k !== 'match' && k !== 'boss' && k !== 'stance').reduce((t, [, v]) => t + v, 0)
  return (
    <section className="px-card p-3" data-testid="buffs-card">
      <button type="button" className="w-full text-left" onClick={() => setOpen(true)} data-testid="buffs-open">
        <div className="flex items-center gap-2"><PxIcon name="Sparkles" size={18} /><b className="text-[15px] flex-1"><En t={`Buffs ${rows.length}`} th="บัฟที่ทำงานอยู่ตอนนี้" /></b>{rows.some((r) => r.until) && <span className="text-[11px] text-amber-800" title="บัฟที่มีเวลาหมด">⏳ {rows.filter((r) => r.until).length}</span>}<span className="text-[12px] text-sky-800 underline">ดูทั้งหมด</span></div>
        <div className="flex gap-1.5 flex-wrap mt-2">
          <span className="px-inner px-2 py-1 text-[13px] font-bold" title="พลังทีม % หลังเพดาน">⚔️ +{r1(pw?.pct || 0)}%</span>
          <span className="px-inner px-2 py-1 text-[13px] font-bold" title="แต้มโอกาสชนะทุกไฟต์ (ก่อนการแก้ทางรายตัว)">🎯 +{r1(pts)}</span>
          {GROUPS.filter(([g]) => by[g]).map(([g, ic, name]) => <span key={g} className="px-inner px-2 py-1 text-[13px]"><Emo e={ic} size={14} /> {name} {by[g]}</span>)}
        </div>
      </button>
      {open && <Sheet open onClose={() => setOpen(false)} title="Active Buffs · บัฟตอนนี้และได้มาจากไหน">
        <div className="space-y-3 text-[13px]" data-testid="buffs-sheet">
          <div className="px-inner p-2 text-[12px]">⚔️ พลังทีม +{r1(pw?.pctRaw ?? pw?.pct ?? 0)}%{pw?.pctRaw > pw?.pct ? ` → ใช้จริง +${r1(pw.pct)}% (ถึง ${SOFT_FULL}% นับเต็ม ส่วนที่เกินนับครึ่งเดียว)` : ''} · 🎯 โอกาสชนะ +{r1(pts)} แต้มทุกไฟต์</div>
          {GROUPS.filter(([g]) => by[g]).map(([g, ic, name]) => (
            <div key={g} data-testid={`buffs-${g}`}>
              <div className="font-bold text-[14px] mb-1"><Emo e={ic} size={16} /> {name}</div>
              <div className="space-y-1">{rows.filter((r) => r.group === g).map((r, i) => (
                <div key={i} className="px-inner p-1.5 flex items-start gap-2">
                  <Emo e={r.icon} size={18} />
                  <div className="flex-1 min-w-0"><b>{r.text}</b><span className="block text-[12px] text-slate-600">จาก {r.src} · {r.name}</span></div>
                  {r.until && <Until at={r.until} now={now} />}
                </div>))}</div>
            </div>))}
          {!rows.length && <div className="text-slate-500">ยังไม่มีบัฟ · ล่ามอน เก็บการ์ด และทำวินัยเพื่อเพิ่ม</div>}
        </div>
      </Sheet>}
    </section>
  )
}
