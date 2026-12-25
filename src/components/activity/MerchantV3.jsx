/**
 * Merchant Tycoon V3 board (spec §13, §18.13). The market counter: today's situation banner and demand per trophy tag,
 * three buyers (from 12 profiles), the negotiation panel (budget range, patience pips, rounds, ask stepper/slider,
 * net payout vs the normal route, premium left this week) and, from merchant Lv10, the shop with 3–6 slots (≤20 pieces).
 * Keys: 1 offer · 2 explain · 3 bundle · 4 discount · 5 accept counter · 6 walk away (asks first) · arrows on the slider.
 */
import { En } from '../EnTitle'
import { actFx } from '../../lib/juice'
import * as fx from '../../lib/fx'
import { hop, windup, hurt } from '../../lib/anim'
import { useState } from 'react'
import * as MV from '../../lib/activities/tycoon'
import { progOf } from '../../lib/activities/progress'
import * as PG from '../../lib/activities/progress'
import { merchantLv, merchantNext, hasShop } from '../../lib/merchant'
import { itemName, MON_BY_ID } from '../../lib/farm'
import { weekKey } from '../../lib/town'
import { todayBkk } from '../../lib/bkkDate'
import { Actor } from '../GameScene'
import { EmoText } from '../px'
import { ActivityShell, HudChip, ActBtn, ResultSheet } from './ActivityShell'
import { UpgradeTree } from './MasteryKit'
import HaggleRead from './HaggleRead'
import ArcadePlay from '../arcade/Play'

const ACTS = [['offer', '💰 เสนอราคา'], ['explain', '🗣️ อธิบายคุณภาพ'], ['bundle', '📦 ขายยกชุด'], ['discount', '🏷️ ลดราคา'], ['acceptCounter', '🤝 รับราคาที่เขาเสนอ'], ['walkAway', '🚶 เดินออก']]

export default function MerchantV3({ rpg, onClose, title = 'Merchant' }) {
  const f = rpg.farm || {}, today = todayBkk(), wk = weekKey()
  const prog = progOf(f.act || {}, 'merchant'), wkp = f.act?.week?.merchant?.wk === wk ? f.act.week.merchant : { xp: 0, tk: 0 }
  const P = MV.paramsOf(prog.tracks), lv = merchantLv(f.merchant?.xp), nx = merchantNext(f.merchant?.xp)
  const m = MV.marketOf(today), run = f.act?.runs?.merchant || null, d = run?.deal || null
  const premLeft = rpg.merchPremLeft ? rpg.merchPremLeft() : MV.PREMIUM_WEEK
  const trophies = Object.entries(f.bag || {}).filter(([k, v]) => v > 0 && rpg.merchQuote?.(k)?.tag)
  const [tab, setTab] = useState('market'), [bi, setBi] = useState(null), [picks, setPicks] = useState({}), [ask, setAsk] = useState(null), [quote, setQuote] = useState(null), [res, setRes] = useState(null), [walk, setWalk] = useState(false)
  const [slots, setSlots] = useState([]), usedNego = f.merchant?.negoDay === today, usedShop = f.merchant?.shopDay === today
  const buyer = bi != null ? m.buyers[bi] : null
  const askNow = d ? (ask ?? d.ask) : null
  // an offer is made by reading the buyer's face (HaggleRead.jsx); "ใช้ราคาที่ตั้งไว้" sends the slider price as before
  const [haggle, setHaggle] = useState(false)
  // the shop rush (lib/play/pot.js), once a day before the deal: a good one makes today's buyer more patient and generous
  const [rush, setRush] = useState(false), rushed = f.merchant?.rush?.d === today ? f.merchant.rush.q : null
  const doAct = (a, askIn = null, read = false) => { if (!d || d.status !== 'open') return; if (a === 'walkAway') { setWalk(true); return } if (a === 'offer' && !read) { setHaggle(true); return } const r = rpg.merchV3Act(a, askIn ?? askNow); if (r) { const k = r.deal?.status === 'accepted' || r.status === 'accepted' ? 'deal' : a === 'ask' || a === 'counter' ? 'counter' : 'offer'; actFx(k); talkFx(k); setAsk(null); if (r.quote) setQuote(r.quote) } }
  const settle = (ok) => { const r = rpg.merchV3Settle(ok); if (r) { actFx(r.sold ? 'deal' : 'walk', { text: r.sold && r.pay ? `+${r.pay}` : null }); talkFx(r.sold ? 'sold' : 'walk'); setRes({ kind: 'deal', ...r }); setQuote(null); setWalk(false); setBi(null); setPicks({}) } }
  // round 5: the two sides react — a nod and a lean for an offer, the buyer jumps on a deal, coins rain on a sale
  const talkFx = (k) => {
    const q = (x) => document.querySelector(`[data-board] [data-testid=${x}]`), me = q('mk-me'), b = q('mk-buyer'), box = q('mk-counter')
    if (k === 'offer' || k === 'counter') { windup(me, { dir: -1 }); setTimeout(() => (k === 'counter' ? hurt(b, { dir: 1, power: 0.3 }) : windup(b, { dir: 1 })), 180) }
    if (k === 'deal' || k === 'sold') { hop(b, { h: 20, n: 2 }); hop(me, { h: 14 }); fx.sparkle(box, { color: '#fde047', n: 16, spread: 60 }) }
    if (k === 'sold') { for (let i = 0; i < 4; i++) setTimeout(() => fx.debris({ x: (box?.getBoundingClientRect().left || 0) + 30 + Math.random() * 120, y: (box?.getBoundingClientRect().top || 0) - 80 }, { n: 6, colors: ['#fde047', '#f59e0b', '#fef3c7'], speed: 80, size: 5, floor: 80 }), i * 90); fx.rays(box, { color: '#fde047', r: 200, life: 1000 }) }
    if (k === 'walk') windup(b, { dir: -1 })
  }
  const pickList = Object.entries(picks).filter(([, q]) => q > 0).map(([kk, q]) => ({ k: kk, qty: q })), pickTotal = pickList.reduce((a, x) => a + x.qty, 0)
  const start = () => { const r = rpg.merchV3Start(bi, pickList); if (r) { actFx('start'); setAsk(null); setTab('market'); setPicks({}) } }
  const keys = { ...Object.fromEntries(ACTS.map(([a], i) => [`Digit${i + 1}`, () => doAct(a)])), ArrowUp: () => d && setAsk(Math.min(d.maxAsk, (askNow || 0) + d.step)), ArrowDown: () => d && setAsk(Math.max(d.minAsk, (askNow || 0) - d.step)), Enter: () => (walk ? settle(false) : quote ? settle(true) : null) }
  const nb = d ? Math.floor(d.base) : 0, proposed = askNow ? MV.capPayout(askNow, nb, MV.PREMIUM_WEEK - premLeft) : null

  /* ---------------- scene: counter ---------------- */
  const big = typeof window !== 'undefined' && window.innerWidth >= 900 && window.innerHeight >= 600, sz = big ? 120 : 68
  const who = d ? d.buyer : buyer?.id
  const scene = (
    <div className="absolute inset-0 pt-8">
      <div className="absolute inset-x-2 top-9 flex gap-1 justify-center flex-wrap z-10" data-testid="mk-board">
        <span className="bg-white/95 border-2 border-slate-900 rounded px-1.5 text-[12px] font-bold">{MV.SCENARIOS[m.scenario].icon} {MV.SCENARIOS[m.scenario].th}</span>
        {MV.TAGS.map((t) => <span key={t} className={`border-2 border-slate-900 rounded px-1.5 text-[12px] font-bold ${m.demand[t] > 1 ? 'bg-emerald-200' : m.demand[t] < 1 ? 'bg-rose-200' : 'bg-white/90'}`}>{t === 'normal' ? '🏆' : t === 'elite' ? '🥈' : '👑'} ×{m.demand[t].toFixed(2)}</span>)}
      </div>
      <div className="absolute left-[8%] bottom-[12%]" data-testid="mk-me"><Actor who="hero" size={sz} /></div>
      <div className="absolute left-[32%] right-[32%] bottom-[12%] h-[7%] min-h-[14px] bg-amber-700/90 border-t-4 border-amber-950 rounded-t" aria-hidden data-testid="mk-counter">{d && <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[22px]">📦×{d.qty}</span>}</div>
      {who && <div className={`absolute right-[8%] bottom-[12%] transition-transform ${d?.status === 'walked' ? 'translate-x-24 opacity-0' : ''}`} data-testid="mk-buyer"><Actor who={MV.BUYERS[who].sprite} size={sz} face="left" /></div>}
      {d && <div className="absolute right-[4%] top-[34%] bg-white/95 border-2 border-slate-900 rounded-lg px-2 py-1 text-[12px] max-w-[46%]" data-testid="mk-bubble">{d.status === 'accepted' ? '😊 ตกลง!' : d.status === 'failed' ? '😐 ไม่เอาแล้ว' : d.counter ? `🤔 ให้ได้ ${d.counter}` : `ต้องการ${MV.TAG_TH[run ? (MON_BY_ID[run.k.slice(2)]?.kind === 'boss' ? 'boss' : MON_BY_ID[run.k.slice(2)]?.kind === 'elite' ? 'elite' : 'normal') : 'normal']} · ${MV.AFF_TH[MV.BUYERS[d.buyer].aff]}`}</div>}
    </div>)
  const hud = <>
    <HudChip icon="⭐" title="อาชีพพ่อค้า (เปิดร้านที่ Lv10)" value={`Trade Lv${lv}`} tone="mana" testid="mk-lv" />
    <HudChip icon="🎖️" title="ความชำนาญกิจกรรม (ซื้ออัปเกรด)" value={`Mastery Lv${PG.levelOf(prog.xp || 0)}`} tone="good" testid="mk-mastery" />
    <HudChip icon="💎" title="กำไรส่วนเพิ่มที่ยังรับได้สัปดาห์นี้" value={`${premLeft}/${MV.PREMIUM_WEEK}`} tone={premLeft ? 'good' : 'warn'} testid="mk-prem" />
  </>

  /* ---------------- panel ---------------- */
  const tabs = <div className="flex gap-1" role="tablist">{[['market', 'Market'], ['shop', `ร้าน${hasShop(lv) ? '' : ' (Lv10)'}`]].map(([t, l]) => <button key={t} type="button" role="tab" aria-selected={tab === t} className={`px-tab flex-1 min-h-[40px] !text-[12px] ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)} data-testid={`mk-tab-${t}`}>{l}</button>)}</div>
  const negotiation = d && <div className="px-inner p-2 space-y-1.5 text-[12px]" data-testid="mk-deal">
    <div className="flex items-center gap-1"><b className="text-[14px]">{MV.BUYERS[d.buyer].th}</b><span>· {(run.lines || [{ k: run.k, qty: d.qty }]).map((ln) => `${itemName(ln.k)} ×${ln.qty}`).join(' + ')} · {MV.AFF_TH[MV.BUYERS[d.buyer].aff]}</span></div>
    <div>งบ: {d.exact != null ? <b>{d.exact}</b> : <b>{d.range[0]}–{d.range[1]}</b>} · ความอดทน {'❤️'.repeat(Math.max(0, d.patience))}{'🤍'.repeat(Math.max(0, MV.BUYERS[d.buyer].p + 2 - Math.max(0, d.patience)))} · รอบ {d.used}/{d.rounds} · สนใจ {d.interest}/2</div>
    <div>ขายปกติ (ไม่ต่อรอง) = <b>{nb}</b> · ราคาสูงสุดที่ขอได้ {d.maxAsk} · ต่ำสุด {d.minAsk}</div>
    {d.status === 'open' && <><div className="flex items-center gap-1"><span>ราคาที่ขอ</span><button type="button" className="px-tab min-h-[40px]" onClick={() => setAsk(Math.max(d.minAsk, askNow - d.step))} aria-label="ลดราคา">−</button>
      <input type="range" min={d.minAsk} max={d.maxAsk} step={d.step} value={askNow} onChange={(e) => setAsk(+e.target.value)} className="flex-1" aria-label="ราคาที่ขอ" data-testid="mk-slider" />
      <button type="button" className="px-tab min-h-[40px]" onClick={() => setAsk(Math.min(d.maxAsk, askNow + d.step))} aria-label="เพิ่มราคา">+</button><b className="text-[15px] w-12 text-right" data-testid="mk-ask">{askNow}</b></div>
      <div className="text-[11px]">ถ้าขายที่ {askNow}: ได้จริง <b>{proposed.pay}</b>{proposed.cut ? ` (ถูกตัด ${proposed.cut} เพราะเกินเพดานกำไรส่วนเพิ่ม)` : ''} · มากกว่าขายปกติ {Math.max(0, proposed.pay - nb)}{P.assistant >= 3 ? ` · ผู้ช่วยแนะนำ ${MV.suggestOf(d)}` : ''}</div>
      <div className="grid grid-cols-2 gap-1">{ACTS.map(([a, l], i) => { const dis = (a === 'bundle' && d.qty < 3) || (a === 'acceptCounter' && (d.counter == null || d.counter < d.minAsk)); return <button key={a} type="button" disabled={dis} className="px-btn min-h-[44px] !text-[12px]" onClick={() => doAct(a)} data-testid={`mk-act-${a}`}>{l} <kbd className="hidden md:inline text-[10px] font-mono">{i + 1}</kbd></button> })}</div></>}
    {d.log.length > 0 && <div className="text-[11px] text-slate-600">{d.log.map((x) => (x.a === 'reject' ? `ปฏิเสธ ${x.ask} (เสนอ ${x.counter})` : x.a === 'accept' ? `รับ ${x.ask}` : x.a === 'explain' ? 'อธิบาย' : x.a === 'bundle' ? 'ยกชุด' : 'เดินออก')).join(' → ')}</div>}
  </div>
  const confirmBox = (quote || (d && d.status === 'accepted')) && <div className="px-inner p-2 space-y-1 border-emerald-600" data-testid="mk-confirm" role="dialog">
    <b className="text-[14px]"><En t="Confirm Sale" th="ยืนยันการขาย" /> </b><div className="text-[12px]">ราคาที่ตกลง {d.ask} → ได้จริง <b>{(quote || MV.capPayout(d.ask, nb, MV.PREMIUM_WEEK - premLeft)).pay}</b> FIAT{(quote || {}).cut ? ` (เกินเพดานกำไรส่วนเพิ่ม ถูกตัด ${(quote || {}).cut})` : ''} · ขายปกติจะได้ {nb}</div>
    <div className="grid grid-cols-2 gap-1"><ActBtn onClick={() => settle(false)} testid="mk-cancel">ไม่ขาย (คืนของ)</ActBtn><ActBtn primary onClick={() => settle(true)} kbd="Enter" testid="mk-sell">ขายเลย</ActBtn></div></div>
  const endBox = d && (d.status === 'failed' || walk) && <div className="px-inner p-2 space-y-1" data-testid="mk-end"><b>{walk ? 'เดินออกจากการต่อรอง?' : 'ต่อรองไม่สำเร็จ'}</b><div className="text-[12px]">ของ {d.qty} ชิ้นกลับเข้ากระเป๋า ขายตามปกติได้ทุกเมื่อ</div><ActBtn primary onClick={() => { if (walk) rpg.merchV3Act('walkAway'); settle(false) }} testid="mk-return">รับของคืน</ActBtn></div>
  const pickBuyer = !d && <div className="space-y-1.5" data-testid="mk-buyers">
    <div className="text-[12px]">{MV.SCENARIOS[m.scenario].what} · ต่อรองได้วันละ 1 ครั้ง{usedNego ? ' (วันนี้ใช้แล้ว)' : ''}</div>
    {m.buyers.map((b, i) => { const B = MV.BUYERS[b.id], has = trophies.filter(([kk]) => rpg.merchQuote(kk).tag === b.tag); return <button key={b.id} type="button" disabled={usedNego} className={`px-btn !flex-row !justify-start gap-2 w-full min-h-[56px] text-left ${bi === i ? 'ring-2 ring-amber-500' : ''}`} onClick={() => { setBi(i); setPicks(has[0] ? { [has[0][0]]: 1 } : {}) }} data-testid={`mk-buyer-${i}`}>
      <Actor who={B.sprite} size={36} /><span className="text-[12px] leading-tight"><b>{B.th}</b> · {MV.AFF_TH[B.aff]} · สูงสุด {B.cap} ชิ้น<br />อยากได้{MV.TAG_TH[b.tag]} (×{m.demand[b.tag].toFixed(2)}) · มีในกระเป๋า {has.length} ชนิด</span></button> })}
    {buyer && <div className="px-inner p-2 space-y-1" data-testid="mk-picks"><b className="text-[12px]">เลือกของ (ได้ถึง {MV.MAX_LINES} ชนิด รวมไม่เกิน {MV.BUYERS[buyer.id].cap} ชิ้น · ยกชุดได้เมื่อรวม ≥3)</b>
      <div className="grid grid-cols-2 gap-1">{trophies.filter(([kk]) => rpg.merchQuote(kk).tag === buyer.tag).map(([kk, v]) => { const on = (picks[kk] || 0) > 0; return <button key={kk} type="button" disabled={!on && pickList.length >= MV.MAX_LINES} className={`px-tab !justify-start min-h-[40px] !text-[11px] ${on ? 'on' : ''}`} onClick={() => setPicks({ ...picks, [kk]: on ? 0 : (pickTotal < MV.BUYERS[buyer.id].cap ? 1 : 0) })} data-testid={`mk-pick-${kk}`}>{itemName(kk)} ×{v}</button> })}</div>
      {pickList.map((x) => <div key={x.k} className="flex items-center gap-1 text-[12px]"><span className="flex-1 truncate">{itemName(x.k)}</span><button type="button" className="px-tab min-h-[36px]" onClick={() => setPicks({ ...picks, [x.k]: Math.max(0, x.qty - 1) })}>−</button><b>{x.qty}</b><button type="button" className="px-tab min-h-[36px]" onClick={() => setPicks({ ...picks, [x.k]: Math.min(f.bag?.[x.k] || 1, x.qty + (pickTotal < MV.BUYERS[buyer.id].cap ? 1 : 0)) })} data-testid={`mk-plus-${x.k}`}>+</button></div>)}
      {pickList.length > 0 && <div className="text-[12px]">รวม {pickTotal} ชิ้น · ขายปกติ ≈ {Math.floor(pickList.reduce((a, x) => a + rpg.merchQuote(x.k).B * x.qty, 0))}</div>}
      {!trophies.some(([kk]) => rpg.merchQuote(kk).tag === buyer.tag) && <div className="text-[12px] text-slate-500">ไม่มีของหมวดนี้ในกระเป๋า</div>}</div>}
  </div>
  const shopTab = <div className="space-y-1.5" data-testid="mk-shop">{!hasShop(lv) ? <div className="text-[12px]">เปิดร้านได้ที่พ่อค้า Lv10 {nx ? `(อีก ${nx.need - (f.merchant?.xp || 0)} EXP)` : ''}</div> : <>
    <div className="text-[12px]">ช่อง {slots.length}/{P.slots} · รวม {slots.reduce((a, x) => a + x.qty, 0)}/{MV.SHOP_QTY} ชิ้น · เปิดร้านได้วันละครั้ง{usedShop ? ' (วันนี้เปิดแล้ว)' : ''}</div>
    {slots.map((s0, i) => { const q = rpg.merchQuote(s0.k), pv = MV.shopPreview(m, { ...s0, tag: q.tag, B: q.B }); return <div key={i} className="px-inner p-1.5 text-[12px] space-y-1"><div className="flex items-center gap-1"><b>{itemName(s0.k)}</b><span className="flex-1" /><button type="button" className="px-tab min-h-[36px]" onClick={() => setSlots(slots.filter((_, j) => j !== i))}>✕</button></div>
      <div className="flex items-center gap-1">จำนวน <button type="button" className="px-tab min-h-[36px]" onClick={() => setSlots(slots.map((x, j) => (j === i ? { ...x, qty: Math.max(1, x.qty - 1) } : x)))}>−</button><b>{s0.qty}</b><button type="button" className="px-tab min-h-[36px]" onClick={() => setSlots(slots.map((x, j) => (j === i ? { ...x, qty: Math.min(f.bag?.[x.k] || 1, x.qty + 1, MV.SHOP_QTY - slots.reduce((a, y) => a + y.qty, 0) + x.qty) } : x)))}>+</button></div>
      <div className="grid grid-cols-3 gap-1">{Object.entries(MV.MODES).map(([mk, M]) => <button key={mk} type="button" className={`px-tab min-h-[40px] !text-[11px] ${s0.mode === mk ? 'on' : ''}`} onClick={() => setSlots(slots.map((x, j) => (j === i ? { ...x, mode: mk } : x)))}>{M.th} ×{M.f}</button>)}</div>
      <div className="text-[11px]">คาดขายได้ {pv.lo}–{pv.hi} ชิ้น · ชิ้นละ {pv.unit}</div></div> })}
    {slots.length < P.slots && <div className="grid grid-cols-2 gap-1">{trophies.filter(([kk]) => !slots.some((x) => x.k === kk)).slice(0, 8).map(([kk, v]) => <button key={kk} type="button" className="px-tab !justify-start min-h-[36px] !text-[11px]" onClick={() => setSlots([...slots, { k: kk, qty: Math.min(v, Math.max(1, MV.SHOP_QTY - slots.reduce((a, y) => a + y.qty, 0))), mode: 'fair' }])}>+ {itemName(kk)} ×{v}</button>)}</div>}
  </>}</div>
  const panel = <div className="space-y-2 text-[14px]">{tabs}{tab === 'market' && !d && rushed == null && <button type="button" className="px-btn ready w-full justify-center min-h-[52px] font-bold" onClick={() => setRush(true)} data-testid="mk-rush">🏪 เปิดร้านช่วงคนแน่น (เล่นวันละครั้ง)</button>}{tab === 'market' && rushed != null && <div className="px-inner p-1.5 text-[12px]" data-testid="mk-rushed">{rushed >= 0.85 ? '⭐ วันนี้ร้านดัง: ลูกค้าใจเย็นขึ้น 1 รอบ ยอมจ่ายเพิ่ม 3%' : rushed >= 0.6 ? '🙂 วันนี้ร้านคึกคัก: ลูกค้าใจเย็นขึ้น 1 รอบ' : 'วันนี้ร้านเงียบ ๆ: ลูกค้าปกติ'}</div>}{tab === 'market' ? <>{endBox || confirmBox || negotiation}{pickBuyer}</> : shopTab}
    <div className="text-[11px] text-slate-600">อาชีพพ่อค้า Lv{lv} • เปิดร้านที่ 10 · ความชำนาญกิจกรรม Lv{PG.levelOf(prog.xp || 0)} • ดูอัปเกรด · EXP พ่อค้า {f.merchant?.xp || 0}{nx ? ` / ${nx.need}` : ' (สูงสุด)'} · ราคาขายปกติ +{lv}%</div></div>
  const primary = tab === 'shop' ? (hasShop(lv) ? <ActBtn primary size="lg" disabled={usedShop || !slots.length} why={usedShop ? 'วันนี้เปิดร้านแล้ว' : 'ใส่ของอย่างน้อย 1 ช่อง'} onClick={() => { const r = rpg.shopV3Open(slots); if (r) { setRes({ kind: 'shop', ...r }); setSlots([]) } }} testid="mk-open">🏪 เปิดร้านวันนี้</ActBtn> : null)
    : !d ? <ActBtn primary size="lg" disabled={usedNego || bi == null || !pickList.length} why={usedNego ? 'วันนี้ต่อรองแล้ว' : 'เลือกผู้ซื้อและของก่อน'} onClick={start} testid="mk-start">🤝 เริ่มต่อรอง (ใช้สิทธิ์วันนี้)</ActBtn> : null
  const tree = <UpgradeTree game="merchant" prog={prog} week={wkp} activeRun={!!d} onUpgrade={(t) => rpg.actUpgradeTrack('merchant', t)} />
  const book = <div className="space-y-2" data-testid="mk-book"><b><En t="Regulars" th="ลูกค้าประจำ 12 คน" /> </b><div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">{MV.BUYER_IDS.map((id) => { const n2 = prog.masteryByContent?.[id] || 0; return <div key={id} className={`rounded border-2 p-1.5 text-[12px] ${n2 ? 'bg-white border-slate-400' : 'bg-slate-100 border-slate-300 text-slate-500'}`}><b>{MV.BUYERS[id].th}</b><span className="block">ขายสำเร็จ {n2} · สนิท {MV.relRank(n2, P.relNeed)}/3</span></div> })}</div><div className="text-[12px]">ยอดขายต่อรองสูงสุด {prog.best?.top || 0} · สำเร็จ {prog.best?.sales || 0} ครั้ง</div></div>
  const howto = <div className="space-y-1.5 text-[14px]"><b>How to Play</b><ol className="list-decimal pl-5 space-y-1"><li>ทุกวันมีสถานการณ์ตลาด 1 แบบ และผู้ซื้อ 3 คน เลือกคนที่อยากได้ของที่คุณมี</li><li>ตั้งราคาแล้วเสนอ ถ้าแพงเกินงบ เขาจะต่อราคากลับมา คุณอธิบาย ขายยกชุด หรือลดราคาได้ แต่ทุกครั้งความอดทนของเขาจะลดลง</li><li>กำไรส่วนที่ได้มากกว่าขายปกติ รวมกันไม่เกิน {MV.PREMIUM_WEEK} FIAT ต่อสัปดาห์ (รวมร้านของตัวเองด้วย) และขายครั้งหนึ่งได้ไม่เกิน 1.15 เท่าของราคาปกติ</li><li>ถ้าตกลงกันไม่ได้หรือเดินออก ของกลับเข้ากระเป๋าทั้งหมด</li><li>ร้านของตัวเอง (พ่อค้า Lv10): วางได้ 3–6 ช่อง รวมไม่เกิน 20 ชิ้น เปิดวันละครั้งแล้วรู้ผลทันที ของที่ขายไม่ออกได้คืน</li></ol></div>
  return (
    <ActivityShell id="merchant" title={title} status={`${MV.SCENARIOS[m.scenario].icon} ${MV.SCENARIOS[m.scenario].th}`} onClose={onClose} bg="st_shop" hud={hud} keys={keys}
      onCancel={() => { if (walk) { setWalk(false); return true } if (bi != null && !d) { setBi(null); return true } return false }}
      shortcuts={[['1–6', 'คำสั่งต่อรอง'], ['ลูกศรขึ้น/ลง', 'ปรับราคา'], ['Enter', 'ยืนยัน']]}
      scene={scene} panel={panel} primary={primary} tabs={{ upgrade: tree, collection: book, howto }}
      overlay={rush ? <ArcadePlay rpg={rpg} game="shop" seed={`rush:${today}`} opt={{ hard: Math.min(2, Math.floor(lv / 8)) }} gain="ถ้าขายได้ดี ลูกค้าวันนี้จะอดทนขึ้นและยอมจ่ายเพิ่ม (ไม่เกินเพดานรายได้เดิม)" onDone={(r) => { setRush(false); if (r) rpg.merchV3Rush(r.q) }} /> : haggle && d?.status === 'open' ? <HaggleRead deal={d} buyer={MV.BUYERS[d.buyer]} onOffer={(p) => { setHaggle(false); setAsk(p); doAct('offer', p, true) }} onClose={() => { setHaggle(false); doAct('offer', askNow, true) }} /> : res && <ResultSheet outcome={res.kind === 'shop' ? 'win' : res.sold ? 'win' : 'partial'} title={res.kind === 'shop' ? `วันนี้ร้านขายได้ ${res.pay} FIAT` : res.sold ? `ขายได้ ${res.pay} FIAT` : 'ไม่ได้ขาย · ของคืนกระเป๋าแล้ว'}
        why={res.kind === 'shop' ? res.res.map((r) => `${itemName(r.k)}: ขาย ${r.sold}/${r.qty} · ${r.pay}${r.cut ? ` (เพดานตัด ${r.cut})` : ''}`) : res.sold ? [`กำไรมากกว่าขายปกติ ${res.premium}${res.cut ? ` · ตัดตามเพดาน ${res.cut}` : ''}`] : [`คืน ${res.returned} ชิ้น`]}
        reward={res.kind === 'shop' || res.sold ? [`💰 +${res.pay} FIAT`, `⭐ EXP พ่อค้า +${res.pay}`] : ['—']}
        progress={res.xp ? { xp: res.xp, tk: res.tk, over: res.xpOver, levelUp: res.levelUp } : undefined} actions={[{ label: 'OK', primary: true, onClick: () => setRes(null), testid: 'mk-ok' }]} />} />)
}
