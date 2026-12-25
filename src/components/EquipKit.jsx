/* ชุดอุปกรณ์ (Ragnarok-style equipment) + พิพิธภัณฑ์อุปกรณ์อมตะ. Rules and numbers: lib/equip.js.
 * Item icons and the museum hall are PixelLab art; empty museum spots show the item's own icon as a dark silhouette. */
import { En } from './EnTitle'
import { stallExtra, merchantLv } from '../lib/merchant'
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { Sheet, Button } from './ui'
import { Portrait } from './RpgBits'
import { MUSEUM_LORE, BUYER_LORE, MERCHANT_LORE } from '../lib/eqLore'
import { RuneBox } from './DrillKit'
import { stallBonus } from '../lib/legacy'
import Forge from './Forge'
import { smithBonus } from '../lib/camp'
import { wearFx } from '../lib/lifeFx'
import Roll from './Roll'
import { originOf, BUYERS, buyerArt, EQ_BY_ID, EQ_ITEMS, EQ_SLOTS, SLOT_NAME, KIND_NAME, RARITY, WEAPON_OF, canWear, slotsFor, powerOf, POWER_PER_PT, EQ_POWER_CAP, EQ_BAG_MAX, OPT_BY, optText, optMax, rerollCost, upgradeCost, IMMORTAL, immortalP, EQ_LUCK, innateOf, setOf, SETS, shopPrice, valueOf, MUSEUM_PCT, MUSEUM_CAP, EQ_DROP, loreOf, STALL_SLOTS, STALL_FEE, PRICE_MIN, PRICE_MAX, saleHours, verdictOf, MERCHANT_WIN, MERCHANT_RARITY } from '../lib/equip'
import { MAPS, MAP_BY_ID } from '../lib/farmData'
import { Lock } from 'lucide-react'
import { Help, Info } from './IconChips'
import { Emo } from './px'
import { Dots } from './Dots'

const pct = (x) => `${+(x * 100).toFixed(1)}%`
/** an item icon in its rarity frame; dark = museum silhouette */
export function EqIcon({ b, r = 0, size = 36, dark = false, className = '' }) {
  const R = RARITY[r]
  return (
    <span className={`relative grid place-items-center shrink-0 ${className}`} style={{ width: size, height: size, background: dark ? 'transparent' : `${R.color}1f`, boxShadow: dark ? 'none' : `inset 0 0 0 2px ${R.color}`, borderRadius: 6 }}>
      <img src={`./sprites/eq/${b}.png`} alt="" width={size - 6} height={size - 6} style={{ imageRendering: 'pixelated', filter: dark ? 'brightness(0) opacity(.55)' : r === 4 ? 'drop-shadow(0 0 4px #fca5a5)' : undefined }} />
    </span>
  )
}
const RarityTag = ({ r }) => <span className="text-[10px] font-bold px-1 rounded" style={{ color: RARITY[r].color, boxShadow: `inset 0 0 0 1px ${RARITY[r].color}` }}>{RARITY[r].name}</span>

/** the equipment tab: member tabs, the 10 slots around the portrait, the bag */
export function EquipPage({ rpg, part = 'all' }) {
  const eq = rpg.eq, members = rpg.party.filter((p) => p.joined)
  const [mem, setMem] = useState(members[0]?.id || 'knight'), [sel, setSel] = useState(null), [pick, setPick] = useState(null), [auto, setAuto] = useState(false)
  const [filter, setFilter] = useState('all'), [showWorn, setShowWorn] = useState(false)
  const bagBy = useMemo(() => Object.fromEntries(eq.bag.map((x) => [x.u, x])), [eq.bag])
  const worn = eq.worn[mem] || {}
  const wornSet = useMemo(() => new Set(Object.values(eq.worn).flatMap((s) => Object.values(s || {})).filter(Boolean)), [eq.worn])
  const M = rpg.party.find((p) => p.id === mem)
  // owner 14 Dec 2026: pieces someone is wearing leave the bag (they show in that member's slots); a toggle brings them back
  const list = eq.bag.filter((x) => showWorn || !wornSet.has(x.u)).filter((x) => (filter === 'all' ? true : filter === 'mine' ? canWear(mem, EQ_BY_ID[x.b].kind) : x.r === +filter)).sort((a, b) => b.r - a.r || powerOf(b) - powerOf(a))
  const memPts = Object.values(worn).reduce((t, u) => t + (bagBy[u] ? powerOf(bagBy[u]) : 0), 0)
  const set = setOf(Object.values(worn).map((u) => bagBy[u]).filter(Boolean))
  const Slot = ({ slot }) => {
    const it = bagBy[worn[slot]]
    return (
      <button type="button" onClick={() => (it ? setSel(it.u) : setPick(slot))} className="flex items-center gap-1.5 w-full px-1.5 py-1 border border-slate-200 bg-white/70 hover:bg-slate-50 text-left" data-testid={`eq-slot-${slot}`}>
        {it ? <EqIcon b={it.b} r={it.r} size={30} /> : <span className="w-[30px] h-[30px] grid place-items-center border border-dashed border-slate-300 text-slate-300 text-[10px] rounded">+</span>}
        <span className="min-w-0 leading-tight"><span className="block text-[9px] text-slate-400">{SLOT_NAME[slot]}</span><span className="block text-[11px] line-clamp-2">{it ? EQ_BY_ID[it.b].name : '—'}</span></span>
      </button>
    )
  }
  return (
    <div className="space-y-3" data-testid="equip-page">
      {part !== 'bag' && <div className="px-card p-3">
        <div className="lq-faces">{members.map((p) => <button key={p.id} onClick={() => setMem(p.id)} aria-pressed={mem === p.id} data-testid={`eq-mem-${p.id}`}><Portrait sprite={p.sprite} size={34} /><small>{p.name}</small></button>)}</div>
        <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-center">
          <div className="space-y-1">{EQ_SLOTS.slice(0, 5).map((s) => <Slot key={s} slot={s} />)}</div>
          <div className="flex flex-col items-center gap-1 px-1">
            <span data-eq-face className="relative"><Portrait sprite={M?.sprite || 'hero'} size={84} /></span>
            <div className="text-[11px] font-semibold">{M?.name}</div>
            <div className="text-[10px] text-slate-500 text-center">อาวุธ: {KIND_NAME[WEAPON_OF[mem]]}<br />พลังจากชุด <b className="num"><Roll v={Math.round(memPts * (1 + set.bonus))} /></b></div>
          </div>
          <div className="space-y-1">{EQ_SLOTS.slice(5).map((s) => <Slot key={s} slot={s} />)}</div>
        </div>
        <div className="eq-set" data-step={set.step} data-testid="eq-set">{set.count > 0 ? <><Emo e={MAP_BY_ID[set.map].emoji} size={22} /><span><b>ชุด{MAP_BY_ID[set.map].name}</b><i>{SETS.map(([k], i) => <u key={k} data-on={set.step > i ? 1 : 0}>{k} ชิ้น +{SETS[i][1] * 100}%</u>)}</i></span><em>{set.count}/10</em></> : <span>ใส่ของจากแผนที่เดียวกัน 3 ชิ้นขึ้นไป พลังของทั้งชุดเพิ่ม</span>}</div>
        <div className="mt-2 text-[11px] text-slate-600 px-inner p-2" data-testid="eq-total">
          ทั้งปาร์ตี้: พลัง {eq.points} แต้ม → พลังทีม <b>+{Math.min(EQ_POWER_CAP, eq.points * POWER_PER_PT).toFixed(2)}%</b> (เพดาน {EQ_POWER_CAP}%)
          {['eqWin', 'eqMat', 'eqRare', 'eqCrystal', 'eqXp', 'eqProc', 'eqMana'].filter((k) => eq.fx[k]).map((k) => { const o = OPT_BY[k.slice(2).toLowerCase()]; return <span key={k}> · {o.name} +{+eq.fx[k].toFixed(1)}{o.unit}</span> })}
          {Object.keys(eq.museum).length > 0 && <span> · พิพิธภัณฑ์ +{Math.min(MUSEUM_CAP, Object.keys(eq.museum).length * MUSEUM_PCT).toFixed(1)}%</span>}
        </div>
      </div>}

      <div className="px-card p-3" data-testid="eq-bag">
        <div className="flex items-center gap-2 mb-2">
          <b className="text-sm flex-1">Gear Bag <span className="text-[12px] font-normal">ไม่ได้สวม <span className="num font-bold" data-testid="eq-free-count">{eq.bag.length - wornSet.size}</span> • สวมอยู่ {wornSet.size} • ช่องเหลือ <span className={EQ_BAG_MAX - eq.bag.length <= 5 ? 'text-rose-600 font-bold' : ''}>{EQ_BAG_MAX - eq.bag.length}</span></span></b>
          <span className="text-[11px]">เศษอุปกรณ์ <b className="num" data-testid="eq-shards">{eq.shards}</b></span>
          <button className="px-chip text-[11px]" onClick={() => setAuto(true)} data-testid="eq-auto-open" title="Auto Manage · จัดการอุปกรณ์ที่ดรอป">Auto</button>
        </div>
        <div className="flex gap-1 mb-2 flex-wrap text-[11px]">
          <select className="field !w-auto text-[13px]" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="กรองอุปกรณ์" data-testid="eq-filter">{[['all', 'All'], ['mine', `ใส่ได้ (${M?.name})`], ...RARITY.map((R, i) => [String(i), R.name])].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <button onClick={() => setShowWorn(!showWorn)} className={`px-tab !text-[11px] ${showWorn ? 'on' : ''}`} data-testid="eq-show-worn">{showWorn ? '✓ ' : ''}รวมชิ้นที่ใส่อยู่</button>
        </div>
        {list.length ? (
          <div className="grid grid-cols-[repeat(auto-fill,44px)] justify-start gap-1.5" data-testid="eq-grid">{list.map((x) => (
            <button key={x.u} onClick={() => setSel(x.u)} className="relative w-[44px] h-[44px] grid place-items-center" title={`${EQ_BY_ID[x.b].name} · ${RARITY[x.r].name} · พลัง ${powerOf(x)}`} data-testid="eq-item">
              <EqIcon b={x.b} r={x.r} size={40} />
              {wornSet.has(x.u) && <span className="absolute -top-1 -right-1 text-[9px] bg-emerald-600 text-white px-0.5 rounded">E</span>}
              {x.lock && <span className="absolute -bottom-1 -right-1 bg-white rounded"><Lock size={10} /></span>}
            </button>))}</div>
        ) : <div className="text-xs text-slate-400">ยังไม่มีอุปกรณ์ · มอนธรรมดาดรอป {pct(EQ_DROP.normal)} หัวหน้า {pct(EQ_DROP.elite)} บอส {pct(EQ_DROP.boss)}</div>}
        <BulkBar rpg={rpg} wornSet={wornSet} />
      </div>

      {sel && bagBy[sel] && <ItemSheet rpg={rpg} it={bagBy[sel]} mem={mem} worn={wornSet.has(sel)} onClose={() => setSel(null)} />}
      {pick && <PickSheet rpg={rpg} slot={pick} mem={mem} wornSet={wornSet} onPick={(u) => { const x = bagBy[u]; if (rpg.equip(mem, u, pick) !== false && x) wearFx(<EqIcon b={x.b} r={x.r} size={46} />, RARITY[x.r].color, pick); setPick(null) }} onClose={() => setPick(null)} />}
      {auto && <AutoSheet rpg={rpg} onClose={() => setAuto(false)} />}
    </div>
  )
}

/** sell or salvage every Common/Rare you don't wear and didn't lock */
function BulkBar({ rpg, wornSet }) {
  const showToast = useStore((s) => s.showToast)
  const [r, setR] = useState(0)
  const list = rpg.eq.bag.filter((x) => x.r === r && !x.lock && !wornSet.has(x.u))
  if (!rpg.eq.bag.length) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[11px]" data-testid="eq-bulk">
      <span>จัดการทีเดียว:</span>
      <select className="field !py-0.5 !w-auto text-[11px]" value={r} onChange={(e) => setR(+e.target.value)}>{RARITY.slice(0, 4).map((R, i) => <option key={i} value={i}>{R.name}</option>)}</select>
      <span className="text-slate-500">{list.length} ชิ้น (ไม่รวมที่ใส่/ล็อก)</span>
      <button className="px-chip" disabled={!list.length} onClick={() => { const x = rpg.eqSalvage(list.map((y) => y.u)); if (x) showToast(`ย่อย ${x.count} ชิ้น · ได้เศษอุปกรณ์ ${x.n}`) }} data-testid="eq-bulk-salvage">ย่อยทั้งหมด</button>
      <button className="px-chip" disabled={!list.length} onClick={() => { const x = rpg.eqSell(list.map((y) => y.u)); if (x) showToast(`ขายคืนร้าน ${x.count} ชิ้น · ได้ ${x.fiat} FIAT`) }} data-testid="eq-bulk-sell">ขายคืนร้านทั้งหมด</button>
    </div>
  )
}

function ItemSheet({ rpg, it, mem, worn, onClose }) {
  const showToast = useStore((s) => s.showToast)
  const base = EQ_BY_ID[it.b], R = RARITY[it.r], lines = R.lines, opts = it.o || []
  const rc = rerollCost(it), uc = upgradeCost(it), sh = rpg.eq.shards, [forge, setForge] = useState(null), smith = smithBonus(rpg.farm.life), I = innateOf(it)
  const can = (c) => sh >= c.shards && rpg.fiat >= c.fiat
  const allLocked = opts.length >= lines && opts.every((o) => o.lock)
  const wearers = rpg.party.filter((p) => p.joined && canWear(p.id, base.kind))
  const target = canWear(mem, base.kind) ? mem : wearers[0]?.id
  return (
    <Sheet open onClose={onClose} title={base.name}>
      <div className="space-y-3 text-sm" data-testid="eq-sheet">
        <div className="flex items-center gap-3">
          <EqIcon b={it.b} r={it.r} size={64} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap"><RarityTag r={it.r} /><span className="text-[11px] text-slate-500">{KIND_NAME[base.kind]} · {MAP_BY_ID[base.map].name}</span></div>
            <div className="mt-1">พลัง <b className="num">+{powerOf(it)}</b> <span className="text-[11px] text-slate-500">(= พลังทีม +{(powerOf(it) * POWER_PER_PT).toFixed(2)}%)</span></div>
            {I && <div className="text-[13px] font-semibold text-emerald-700" data-testid="eq-innate">จุดเด่นของ{KIND_NAME[base.kind]}: {optText(I)}</div>}
            <div className="text-[11px] text-slate-500">ราคาประเมิน {valueOf(it).toLocaleString()} FIAT · ขายคืนร้าน {shopPrice(it).toLocaleString()}</div>
          </div>
        </div>
        <div className="px-inner p-2 text-[12px] text-slate-600 space-y-1" data-testid="eq-lore">
          <div>{loreOf(it.b)}</div>
          <div className="text-[11px] text-slate-500">{originOf(it.b)}</div>
          <div className="text-[11px]">ใส่ได้: {rpg.party.filter((p) => canWear(p.id, base.kind)).map((p) => p.name).join(', ') || '-'} · ช่อง {slotsFor(base.kind).map((x) => SLOT_NAME[x]).join(' / ')}</div>
          <div className="text-[11px]">ดรอปจากมอนทุกตัวใน{MAP_BY_ID[base.map].name}: ธรรมดา {pct(EQ_DROP.normal)} · หัวหน้า {pct(EQ_DROP.elite)} · บอส {pct(EQ_DROP.boss)}{it.at ? ` · ได้มาเมื่อ ${new Date(it.at).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short' })}` : ''}</div>
          <div className="text-[11px]">ใช้ทำอะไรได้: ใส่เพิ่มพลัง · สุ่มออปชัน · ตีขึ้นขั้น{it.r === 3 ? ' · พิธี Immortal' : ''}{it.r === 4 ? ' · ตั้งพิพิธภัณฑ์' : ''} · ย่อยเป็นเศษ · ขายคืนร้าน · วางขายที่แผงตลาด</div>
        </div>
        <div className="px-inner p-2 space-y-1" data-testid="eq-opts">
          <div className="text-[11px] font-semibold">Options {opts.length}/{lines} บรรทัด <span className="font-normal text-slate-500">· แตะ 🔒 เพื่อเก็บบรรทัดที่ชอบไว้ตอนสุ่มใหม่</span></div>
          {Array.from({ length: lines }, (_, i) => opts[i]).map((o, i) => (
            <div key={i} className="flex items-center gap-2 text-[12px]" data-testid="eq-opt">
              {o ? <>
                <span className="flex-1">{optText(o)} <span className="text-[10px] text-slate-400">(สูงสุด {optMax(o.k, base.tier)})</span></span>
                <button className={`px-1.5 border text-[11px] ${o.lock ? 'bg-amber-100 border-amber-400' : 'border-slate-200'}`} onClick={() => rpg.eqLockLine(it.u, i)} data-testid="eq-opt-lock">{o.lock ? 'ล็อกอยู่' : 'ล็อก'}</button>
              </> : <span className="text-slate-400 text-[11px]">— ว่าง (สุ่มเพื่อเติม)</span>}
            </div>))}
          <Button className="w-full !py-1.5 mt-1" disabled={allLocked || !can(rc)} onClick={() => { if (rpg.eqReroll(it.u)) showToast('สุ่มออปชันใหม่แล้ว') }} data-testid="eq-reroll">
            สุ่มออปชัน · เศษ {rc.shards} + {rc.fiat} FIAT
          </Button>
        </div>
        {!worn && target && (() => { // W21: compare with what the wearer has in that slot now
          const cur = slotsFor(base.kind).map((sl) => rpg.eq.worn?.[target]?.[sl]).map((u) => rpg.eq.bag.find((x) => x.u === u)).find(Boolean)
          if (!cur) return <div className="px-inner p-2 text-[11px] text-emerald-700" data-testid="eq-compare">ช่องนี้ของ{rpg.party.find((p) => p.id === target)?.name}ยังว่าง ใส่แล้วพลัง +{powerOf(it)}</div>
          const d = powerOf(it) - powerOf(cur), opt = (x) => (x.o || []).map(optText).join(' · ') || 'ไม่มีออปชัน'
          return <div className="px-inner p-2 text-[11px] space-y-0.5" data-testid="eq-compare">
            <div className="font-semibold">เทียบกับที่{rpg.party.find((p) => p.id === target)?.name}ใส่อยู่: {EQ_BY_ID[cur.b].name} <RarityTag r={cur.r} /></div>
            <div>พลัง {powerOf(cur)} → {powerOf(it)} <b className={d > 0 ? 'text-emerald-700' : d < 0 ? 'text-rose-700' : ''}>({d > 0 ? '+' : ''}{d})</b> · พลังจากอุปกรณ์รวมไม่เกิน +{EQ_POWER_CAP}%</div>
            <div className="text-slate-500">ตอนนี้: {opt(cur)} · ชิ้นนี้: {opt(it)}{(cur.rn || []).length ? ` · ชิ้นเดิมมีรูน ${cur.rn.length} ช่อง` : ''}</div>
          </div>
        })()}
        <RuneBox rpg={rpg} it={it} />
        {uc && (
          <div className="px-inner p-2 text-[12px] space-y-1">
            <div>ตีขึ้นขั้นเป็น <RarityTag r={it.r + 1} /> · โอกาส <b>{pct(Math.min(1, uc.p + smith))}</b>{it.luck ? ` (แรงสะสม +${it.luck * 10}%)` : ''} · ไม่สำเร็จ ของยังอยู่และครั้งหน้าโอกาส +10%</div>
            <Button variant="ghost" className="w-full !py-1.5" disabled={!can(uc)} onClick={() => setForge('up')} data-testid="eq-upgrade">ตีขึ้นขั้น · เศษ {uc.shards} + {uc.fiat} FIAT</Button>
          </div>
        )}
        {it.r === 3 && (
          <div className="px-inner p-2 text-[12px] space-y-1 bg-rose-50">
            <div>พิธี Immortal: ลุ้นเป็น <RarityTag r={4} /> (ออปชัน 5 บรรทัด พลัง ×{RARITY[4].mult}) · โอกาส <b>{pct(immortalP(it))}</b>{it.luck ? ` (แรงสะสม +${it.luck * 5}%)` : ''} · ไม่สำเร็จก็ยังเป็นระดับ Legendary และครั้งหน้าโอกาสเพิ่ม 5%</div>
            <Button variant="ghost" className="w-full !py-1.5" disabled={!can(IMMORTAL)} onClick={() => setForge('imm')} data-testid="eq-immortal">ทำพิธี · เศษ {IMMORTAL.shards} + {IMMORTAL.fiat.toLocaleString()} FIAT</Button>
          </div>
        )}
        {forge === 'up' && (uc || forge) && <Forge art={<EqIcon b={it.b} r={it.r} size={104} />} title={`Upgrade Tier · ตีขึ้นขั้น ${base.name}`} color={RARITY[Math.min(4, it.r + 1)].color} step={EQ_LUCK.up * 100} luck={it.luck || 0} p={(uc?.p || 0) + smith}
          goal={uc ? <>เป้าหมาย <RarityTag r={it.r + 1} /> พลัง {powerOf(it)} → <b>{powerOf({ ...it, r: it.r + 1 })}</b></> : ''} cost={uc ? `เศษ ${uc.shards} + ${uc.fiat} FIAT` : ''} can={!!uc && can(uc)} onClose={() => setForge(null)}
          onTry={(pts) => { const x = rpg.eqUpgrade(it.u, pts); return x && { ok: x.ok, more: x.ok && x.r < 3, text: x.ok ? `${base.name} เป็น ${RARITY[x.r].name} แล้ว` : 'ของยังอยู่ครบ' } }} />}
        {forge === 'imm' && <Forge art={<EqIcon b={it.b} r={it.r} size={104} />} title="Immortal Rite · พิธีเลื่อนเป็นขั้นสูงสุด" color={RARITY[4].color} step={EQ_LUCK.imm * 100} luck={it.luck || 0} p={immortalP(it)} goal={<>เป้าหมาย <RarityTag r={4} /> พลัง {powerOf(it)} → <b>{powerOf({ ...it, r: 4 })}</b></>}
          cost={`เศษ ${IMMORTAL.shards} + ${IMMORTAL.fiat.toLocaleString()} FIAT`} can={can(IMMORTAL) && it.r === 3} onClose={() => setForge(null)} onTry={(pts) => { const x = rpg.eqImmortal(it.u, pts); return x && { ok: x.ok, text: x.ok ? `${base.name} กลายเป็นของ Immortal แล้ว` : 'ยังเป็นระดับ Legendary อยู่' } }} />}
        {it.r === 4 && (
          <Button variant="ghost" className="w-full" disabled={!!rpg.eq.museum[it.b]} onClick={() => { if (rpg.eqMuseum(it.u)) { showToast('นำเข้าพิพิธภัณฑ์แล้ว'); onClose() } }} data-testid="eq-museum">
            {rpg.eq.museum[it.b] ? 'มีชิ้นนี้ในพิพิธภัณฑ์แล้ว' : `ตั้งในพิพิธภัณฑ์ (พลังทีม +${MUSEUM_PCT}% ถาวร · ออกจากกระเป๋า)`}
          </Button>
        )}
        <div className="grid grid-cols-2 gap-2">
          {worn ? <Button onClick={() => { rpg.unequip(it.u); onClose() }} data-testid="eq-unequip">ถอด</Button>
            : target ? <Button onClick={() => { if (rpg.equip(target, it.u) !== false) wearFx(<EqIcon b={it.b} r={it.r} size={46} />, RARITY[it.r].color); onClose() }} data-testid="eq-equip">ใส่ให้{rpg.party.find((p) => p.id === target)?.name}</Button>
            : <Button disabled>ยังไม่มีคนใช้{KIND_NAME[base.kind]}</Button>}
          <Button variant="ghost" onClick={() => rpg.eqLock(it.u)} data-testid="eq-lock">{it.lock ? 'ปลดล็อกไอเทม' : 'ล็อกไอเทม'}</Button>
          <Button variant="ghost" disabled={worn || it.lock} onClick={() => { const x = rpg.eqSalvage(it.u); if (x) { showToast(`ย่อยได้เศษ ${x.n}`); onClose() } }} data-testid="eq-salvage">ย่อย (+{RARITY[it.r].salvage} เศษ)</Button>
          <Button variant="ghost" disabled={worn || it.lock} onClick={() => { const x = rpg.eqSell(it.u); if (x) { showToast(`ขายได้ ${x.fiat} FIAT`); onClose() } }} data-testid="eq-sell">ขายคืนร้าน ({shopPrice(it)})</Button>
        </div>
        {!worn && !it.lock && <ListForm rpg={rpg} it={it} onDone={onClose} />}
      </div>
    </Sheet>
  )
}

function PickSheet({ rpg, slot, mem, wornSet, onPick, onClose }) {
  // free pieces first; pieces worn by someone else come after and say who wears them
  const wearer = (u) => { for (const [id, sl] of Object.entries(rpg.eq.worn || {})) if (Object.values(sl || {}).includes(u)) return rpg.party.find((p) => p.id === id)?.name || id; return null }
  const list = rpg.eq.bag.filter((x) => slotsFor(EQ_BY_ID[x.b].kind).includes(slot) && canWear(mem, EQ_BY_ID[x.b].kind)).sort((a, b) => wornSet.has(a.u) - wornSet.has(b.u) || powerOf(b) - powerOf(a))
  return (
    <Sheet open onClose={onClose} title={`Choose Gear · เลือก${SLOT_NAME[slot]}`}>
      {list.length ? <div className="space-y-1" data-testid="eq-pick">{list.map((x) => (
        <button key={x.u} onClick={() => onPick(x.u)} className="w-full flex items-center gap-2 px-2 py-1.5 border border-slate-200 hover:bg-slate-50 text-left text-sm">
          <EqIcon b={x.b} r={x.r} size={34} /><span className="flex-1 min-w-0"><span className="block truncate">{EQ_BY_ID[x.b].name}</span><span className="text-[11px] text-slate-500">พลัง +{powerOf(x)}{innateOf(x) ? ` · ${optText(innateOf(x))}` : ''} · ออปชัน {(x.o || []).length}{wornSet.has(x.u) ? ` · ${wearer(x.u)}ใส่อยู่` : ''}</span></span><RarityTag r={x.r} />
        </button>))}</div> : <div className="text-sm text-slate-500">ยังไม่มีอุปกรณ์สำหรับช่องนี้ · ล่ามอนสเตอร์เพื่อหาของ</div>}
    </Sheet>
  )
}

function AutoSheet({ rpg, onClose }) {
  const auto = rpg.eq.auto || {}
  return (
    <Sheet open onClose={onClose} title="Auto Manage · จัดการอุปกรณ์ที่ดรอป">
      <div className="space-y-2 text-sm" data-testid="eq-auto">
        <div className="text-[11px] text-slate-500"><Dots>เลือกแยกตามระดับความหายากว่าของที่ดรอปใหม่จะ เก็บ / ขายคืนร้าน / ย่อย ทันที · กระเป๋าเต็ม ({EQ_BAG_MAX}) ของใหม่จะถูกย่อยเป็นเศษ · ของที่ใส่หรือล็อกไว้ไม่ถูกแตะ</Dots></div>
        {RARITY.slice(0, 4).map((R, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="w-20"><RarityTag r={i} /></span>
            {[['keep', 'เก็บ'], ['sell', 'ขายคืนร้าน'], ['salvage', 'ย่อย']].map(([k, l]) => (
              <button key={k} onClick={() => rpg.eqAuto(i, k)} className={`px-tab !text-[11px] ${(auto[i] || 'keep') === k ? 'on' : ''}`} data-testid={`eq-auto-${i}-${k}`}>{l}</button>))}
          </div>))}
      </div>
    </Sheet>
  )
}

/* ---------------- พิพิธภัณฑ์อุปกรณ์อมตะ ---------------- */
// spot centres on the PixelLab hall (fraction of width/height): 8 wall cases (2 rows × 4) and 4 pedestals
const CASES = [[0.24, 0.37], [0.42, 0.37], [0.6, 0.37], [0.78, 0.37], [0.24, 0.56], [0.42, 0.56], [0.6, 0.56], [0.78, 0.56]]
const PEDESTALS = [[0.225, 0.72], [0.405, 0.72], [0.59, 0.72], [0.775, 0.72]]
const SPOT_KINDS = ['headTop', 'headMid', 'headLow', 'acc', 'body', 'pants', 'cloak', 'boots']
const WEAPONS = ['sword', 'bow', 'staff2', 'staff1']
export function Museum({ rpg }) {
  const [map, setMap] = useState(MAPS[0].id), [sel, setSel] = useState(null)
  const mus = rpg.eq.museum || {}, n = Object.keys(mus).length
  const spots = [...SPOT_KINDS.map((k, i) => [k, CASES[i]]), ...WEAPONS.map((k, i) => [k, PEDESTALS[i]])]
  const it = sel && EQ_BY_ID[sel], shown = sel && mus[sel]
  return (
    <div className="space-y-2" data-testid="museum">
      <div className="px-card p-3">
        <div className="flex items-center gap-2 mb-2"><b className="flex-1 text-sm"><En t="Museum" th="ตู้โชว์อุปกรณ์ระดับ Immortal" /></b><span className="text-[11px]">สะสม <b>{n}/{EQ_ITEMS.length}</b> · พลังทีม +{Math.min(MUSEUM_CAP, n * MUSEUM_PCT).toFixed(1)}%</span></div>
        <div className="lq-mapchips mb-2">{MAPS.map((m) => { const c = EQ_ITEMS.filter((x) => x.map === m.id && mus[x.id]).length; return <button key={m.id} onClick={() => setMap(m.id)} aria-label={m.name} aria-pressed={map === m.id} className={`px-tab ${map === m.id ? 'on' : ''}`} data-testid={`museum-map-${m.id}`}><Emo e={m.emoji} size={20} /><small>{c}/12</small></button> })}</div><div className="text-[13px] font-bold mb-1">{MAP_BY_ID[map].name}</div>
        <details className="px-inner p-2 mb-2 text-[12px] text-slate-600" data-testid="museum-lore"><summary className="font-semibold cursor-pointer">เรื่องของพิพิธภัณฑ์</summary><div className="mt-1 space-y-1"><div>{MUSEUM_LORE.hall}</div><div className="italic text-center">“{MUSEUM_LORE.motto}”</div><div>{MUSEUM_LORE.rite}</div></div></details>
        <div className="relative w-full overflow-hidden rounded" style={{ aspectRatio: '320 / 192' }}>
          <img src="./sprites/museum_hall.png" alt="" className="absolute inset-0 w-full h-full" style={{ imageRendering: 'pixelated' }} />
          {spots.map(([k, [x, y]]) => { const id = `eq_${map}_${k}`, got = mus[id]; return (
            <button key={id} onClick={() => setSel(id)} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: '11%' }} title={got ? EQ_BY_ID[id].name : 'ยังไม่มี'} data-testid={`museum-spot-${k}`} data-got={got ? 1 : undefined}>
              <img src={`./sprites/eq/${id}.png`} alt="" className={`w-full ${got ? 'museum-glow' : ''}`} style={{ imageRendering: 'pixelated', filter: got ? 'drop-shadow(0 0 3px #fca5a5)' : 'brightness(0) opacity(.6)' }} />
            </button>) })}
        </div>
        <Help label="อ่านตู้โชว์" testid="museum-how" className="mt-1">เงาดำ = ชิ้นที่ยังไม่มี · ตั้งได้เฉพาะอุปกรณ์ระดับ Immortal แบบละ 1 ชิ้น · แตะเพื่อดูรายละเอียด</Help>
      </div>
      {it && (
        <Sheet open onClose={() => setSel(null)} title={shown ? it.name : 'ยังไม่มีในพิพิธภัณฑ์'}>
          <div className="flex items-center gap-3 text-sm" data-testid="museum-sheet">
            <EqIcon b={it.id} r={4} size={64} dark={!shown} />
            <div className="flex-1 space-y-0.5">
              <div><b>{shown ? it.name : '???'}</b> · {KIND_NAME[it.kind]} · {MAP_BY_ID[it.map].name}</div>
              {shown ? <>
                <div className="text-[11px] text-slate-500">ตั้งเมื่อ {new Date(shown.at).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok' })}</div>
                <div className="text-[12px] text-slate-600">{loreOf(it.id)}</div>
                {(shown.o || []).map((o, i) => <div key={i} className="text-[12px]">{optText(o)}</div>)}
              </> : <div className="text-[12px] text-slate-500">ทำพิธี Immortal ให้ชิ้นนี้สำเร็จ แล้วนำมาตั้งที่นี่ ได้พลังทีม +{MUSEUM_PCT}% ถาวร</div>}
            </div>
          </div>
        </Sheet>
      )}
    </div>
  )
}

/** put an item on your stall: price 50–150% of the appraisal, with a verdict and the expected wait */
function ListForm({ rpg, it, onDone }) {
  const showToast = useStore((s) => s.showToast)
  const v = valueOf(it), [ratio, setRatio] = useState(1)
  const full = (rpg.eq.stall || []).length >= STALL_SLOTS + stallBonus(rpg.town?.town) + stallExtra(merchantLv(rpg.farm?.merchant?.xp))
  const price = Math.round(v * ratio), vd = verdictOf(ratio), h = saleHours(ratio)
  return (
    <div className="px-inner p-2 space-y-1.5 text-[12px]" data-testid="eq-listform">
      <div className="font-semibold"><En t="Sell on Stall" th="วางขายที่แผงตลาด" /> <span className="font-normal text-slate-500">(แผง {(rpg.eq.stall || []).length}/{STALL_SLOTS + stallBonus(rpg.town?.town) + stallExtra(merchantLv(rpg.farm?.merchant?.xp))} · ค่าธรรมเนียม {STALL_FEE * 100}%)</span></div>
      <input type="range" min={PRICE_MIN} max={PRICE_MAX} step={0.05} value={ratio} onChange={(e) => setRatio(+e.target.value)} className="w-full" data-testid="eq-list-ratio" />
      <div className="flex items-center gap-2">
        <b className="num text-base">{price.toLocaleString()} FIAT</b>
        <span className="text-[11px] font-bold px-1 rounded" style={{ color: vd.c, boxShadow: `inset 0 0 0 1px ${vd.c}` }} data-testid="eq-list-verdict">{vd.t}</span>
        <span className="text-[11px] text-slate-500 flex-1 text-right">{Math.round(ratio * 100)}% ของราคาประเมิน · {vd.note} · คาดว่า ~{h < 24 ? `${h} ชม.` : `${Math.round(h / 24)} วัน`}</span>
      </div>
      <div className="text-[11px] text-slate-500">ได้รับจริง {Math.round(price * (1 - STALL_FEE)).toLocaleString()} FIAT · ขายคืนร้านทันทีได้ {shopPrice(it).toLocaleString()}</div>
      <Button className="w-full !py-1.5" disabled={full} onClick={() => { if (rpg.eqList(it.u, price)) { showToast('วางขายที่แผงแล้ว'); onDone() } }} data-testid="eq-list">{full ? 'แผงเต็ม' : 'วางขาย'}</Button>
    </div>
  )
}

/** the market tab: your stall, recent sales, and the Sunday equipment merchant */
export function Market({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const eq = rpg.eq, stall = eq.stall || [], shop = rpg.eqShop
  return (
    <div className="space-y-3" data-testid="market">
      <div className="px-card p-3 space-y-2">
        <div className="flex items-center gap-2"><b className="flex-1 text-sm">Your Stall {stall.length}/{STALL_SLOTS + stallBonus(rpg.town?.town) + stallExtra(merchantLv(rpg.farm?.merchant?.xp))}</b><span className="text-[11px] text-slate-500">นักผจญภัยแวะมาซื้อทุกชั่วโมง แม้ปิดแอป</span></div>
        {stall.length ? stall.map((l) => { const v = valueOf(l.item), vd = verdictOf(l.price / v); return (
          <div key={l.item.u} className="flex items-center gap-2 px-inner p-1.5" data-testid="stall-row">
            <EqIcon b={l.item.b} r={l.item.r} size={34} />
            <div className="flex-1 min-w-0 text-[12px]"><div className="truncate"><b>{EQ_BY_ID[l.item.b].name}</b> <RarityTag r={l.item.r} /></div>
              <div className="text-[11px] text-slate-500">{l.price.toLocaleString()} FIAT · <span style={{ color: vd.c }}>{vd.t}</span> · วางเมื่อ {new Date(l.at).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })} · คาดว่า ~{saleHours(l.price / v)} ชม.</div></div>
            <button className="px-chip text-[11px]" onClick={() => { if (rpg.eqUnlist(l.item.u)) showToast('เก็บคืนกระเป๋าแล้ว') }} data-testid="stall-unlist">เก็บคืน</button>
          </div>) }) : <div className="text-[12px] text-slate-500">ยังไม่มีของวางขาย · แตะอุปกรณ์ในกระเป๋า แล้วกด "วางขาย"</div>}
        {(eq.sales || []).length > 0 && <div className="text-[11px] text-slate-600 space-y-0.5" data-testid="sales">
          <div className="font-semibold"><En t="Recent Sales" th="ขายได้ล่าสุด" /></div>
          {(eq.sales || []).slice(-5).reverse().map((x, i) => <div key={i} className="flex items-start gap-1.5" data-testid="market-sale">{buyerArt(x.buyer) && <img src={buyerArt(x.buyer)} alt="" width={24} height={24} className="shrink-0" style={{ imageRendering: 'pixelated' }} />}<span className="flex-1">{x.buyer} ซื้อ{EQ_BY_ID[x.b]?.name} ({RARITY[x.r].name}) {x.price.toLocaleString()} FIAT · ได้รับ {x.net.toLocaleString()} · {new Date(x.at).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}</span></div>)}
        </div>}
      </div>
      <details className="px-card p-3 text-[12px]" data-testid="buyer-lore"><summary className="font-semibold cursor-pointer text-sm"><En t="Regular Buyers">ผู้ซื้อประจำตลาด {BUYERS.length} คน</En></summary><div className="mt-1.5 space-y-1">{BUYERS.map((b) => <div key={b} className="flex items-start gap-2" data-testid="buyer-row"><img src={buyerArt(b)} alt="" width={40} height={40} className="shrink-0 px-inner" style={{ imageRendering: 'pixelated' }} /><div><b>{b}</b> <span className="text-slate-600">{BUYER_LORE[b]}</span></div></div>)}</div></details>
      <div className="px-card p-3 space-y-2" data-testid="eq-merchant">
        <div className="flex items-center gap-2"><Portrait sprite="npc_merchant" size={34} /><div className="flex-1"><b className="text-sm"><En t="Sunday Gear Trader" th="พ่อค้าอุปกรณ์วันอาทิตย์" /></b><div className="text-[11px] text-slate-500">อาทิตย์ · 2–5 ชิ้น · สูงสุด Epic <Info label="ของมาจากไหน" testid="eq-merchant-how">มาทุกวันอาทิตย์ 2–5 ชิ้น จากแผนที่ที่ทีมชนะได้ {Math.round(MERCHANT_WIN * 100)}% ขึ้นไป · สูงสุด Epic ({MERCHANT_RARITY.map((x, i) => `${RARITY[i].name} ${x}%`).join(' · ')}) · ราคาสูงกว่าราคาประเมิน 30–80%</Info></div></div></div>
        <Help label="เรื่องของพ่อค้า" testid="merchant-lore">{MERCHANT_LORE}</Help>
        {!shop ? <div className="text-[12px] text-slate-500">ยังไม่ใช่วันอาทิตย์ พ่อค้าจะมาวันอาทิตย์นี้</div>
          : !shop.items.length ? <div className="text-[12px] text-slate-500">ยังไม่มีแผนที่ที่ชนะได้ {Math.round(MERCHANT_WIN * 100)}% พ่อค้าเลยไม่มีของมาขายสัปดาห์นี้</div>
          : shop.items.map((x) => (
            <div key={x.i} className={`flex items-center gap-2 px-inner p-1.5 ${x.sold ? 'opacity-50' : ''}`} data-testid="merchant-row">
              <EqIcon b={x.item.b} r={x.item.r} size={34} />
              <div className="flex-1 min-w-0 text-[12px]"><div className="truncate"><b>{EQ_BY_ID[x.item.b].name}</b> <RarityTag r={x.item.r} /></div><div className="text-[11px] text-slate-500">พลัง +{powerOf(x.item)} · ราคาประเมิน {valueOf(x.item).toLocaleString()}</div></div>
              <Button className="!py-1 text-xs" disabled={x.sold || rpg.fiat < x.price || rpg.eq.bag.length >= EQ_BAG_MAX} onClick={() => { if (rpg.buyEq(x.i)) showToast(`ซื้อ${EQ_BY_ID[x.item.b].name}แล้ว`) }} data-testid="merchant-buy">{x.sold ? 'ขายแล้ว' : `${x.price.toLocaleString()} FIAT`}</Button>
            </div>))}
      </div>
    </div>
  )
}

/** a dropped item seen from the hunt log: what it is, where it drops, where to manage it */
export function EqInfoSheet({ b, r = 0, onClose }) {
  const x = EQ_BY_ID[b]
  if (!x) return null
  return (
    <Sheet open onClose={onClose} title={x.name}>
      <div className="space-y-2 text-sm" data-testid="eq-info">
        <div className="flex items-center gap-3"><EqIcon b={b} r={r} size={56} /><div><RarityTag r={r} /> <span className="text-[12px] text-slate-500">{KIND_NAME[x.kind]} · {MAP_BY_ID[x.map].name}</span><div className="text-[12px]">พลัง +{powerOf({ b, r })} · ออปชันสูงสุด {RARITY[r].lines} บรรทัด</div></div></div>
        <div className="text-[12px] text-slate-600" data-testid="eq-info-lore">{loreOf(b)}</div>
        <div className="text-[11px] text-slate-500">{originOf(b)}</div>
        <div className="text-[11px] text-slate-500">ดรอปจากมอนทุกตัวใน{MAP_BY_ID[x.map].name}: ธรรมดา {pct(EQ_DROP.normal)} · หัวหน้า {pct(EQ_DROP.elite)} · บอส {pct(EQ_DROP.boss)} · จัดการได้ที่ Party › Gear › Equipment</div>
      </div>
    </Sheet>
  )
}
