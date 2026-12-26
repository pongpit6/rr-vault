/** คลังช่าง: what the games gave and what to do with it. Four small pages: things and potions · weapons · gear from parts · upgrades. */
import { En } from '../EnTitle'
import { useState } from 'react'
import { Emo } from '../px'
import ArcadePlay from '../arcade/Play'
import { MAP_BY_ID } from '../../lib/farmData'
import { EQ_ITEMS, EQ_KINDS, KIND_NAME, RARITY } from '../../lib/equip'
import { FLOWERS, flowerTh } from '../../lib/aqua'
import { V2_CAP } from '../../lib/services'
import { todayBkk } from '../../lib/bkkDate'
import * as B from '../../lib/bench'
import { rewardPop } from '../../lib/juice'
import { sfx } from '../../lib/sfx'
import { gradeOf } from '../../lib/arcade/kit'

const TABS = [['items', '🎒', 'Items'], ['weapon', 'gr_weapon1', 'Weapons'], ['gear', 'gr_armor1', 'Gear'], ['ups', 'it_hammer', 'Upgrades']]
const pop = (title, g) => rewardPop({ title, items: B.gainRows(g).map(([e, v]) => ({ e, v })) })
const Need = ({ b, cost }) => <span className="bn-need">{Object.entries(cost).map(([k, n]) => <i key={k} data-ok={(b.it[k] || 0) >= n ? 1 : 0}><Emo e={B.ITEMS[k].e} size={18} />{b.it[k] || 0}/{n}</i>)}</span>

function Items({ rpg, b }) {
  const [from, setFrom] = useState(null), [to, setTo] = useState('ore'), have = b.it[from] || 0, lands = rpg.openLands || ['meadow']
  const [map, setMap] = useState('meadow'), [fl, setFl] = useState(''), f = rpg.farm, day = todayBkk(), d = B.drinkOn(f, day), claims = B.claimsOf(f, rpg.benchClaims()), flowers = FLOWERS.filter((k) => B.flowersLeft(f, k) > 0)
  return <>
    {claims.length > 0 && <section className="bn-box gold" data-testid="bn-claims"><h3><En t="CLAIM" th="รอรับ" /></h3>{claims.map((c) => <div key={c.id} className="bn-row"><span><b>{c.th}</b><small>{B.gainRows(c.gain(map)).slice(0, 3).map(([, t]) => t).join(' · ')}</small></span>{c.need === 'map' && <select value={map} onChange={(e) => setMap(e.target.value)} aria-label="ชุดของแผนที่">{(rpg.openLands || []).map((m) => <option key={m} value={m}>{MAP_BY_ID[m].name}</option>)}</select>}<button type="button" className="px-btn ready" onClick={() => { const r = rpg.benchClaim(c.id, map); if (r) pop('ได้รับแล้ว', r.gain) }} data-testid={`bn-claim-${c.id}`}>CLAIM</button></div>)}</section>}
    <section className="bn-box"><h3><En t="POTIONS" th="ยา" /> <small>{d ? `${B.POTIONS[d.k].th}ออกฤทธิ์อยู่ถึง${d.to > day ? 'พรุ่งนี้' : 'เที่ยงคืน'} · ${B.POTIONS[d.k].hunt}` : 'ดื่มก่อนออกล่าได้วันละ 1 ขวด'}</small></h3>
      {flowers.length > 0 && !d && <label className="bn-fl"><Emo e="🌷" size={18} />ใส่ดอกไม้ผสม ยาอยู่ 2 วัน<select value={fl} onChange={(e) => setFl(e.target.value)} data-testid="bn-flower"><option value="">ไม่ใส่</option>{flowers.map((k) => <option key={k} value={k}>{flowerTh(k)} ×{B.flowersLeft(f, k)}</option>)}</select></label>}
      <div className="bn-grid">{Object.entries(B.POTIONS).map(([k, x]) => <div key={k} className="bn-cell" data-none={b.pot[k] > 0 ? 0 : 1}><Emo e={x.e} size={34} /><b>{x.th} ×{b.pot[k] || 0}</b><small>ล่า: {x.hunt}</small><small>เกม: {x.game}</small><button type="button" className={`px-btn ${b.pot[k] > 0 && !d ? 'ready' : ''}`} disabled={!(b.pot[k] > 0) || !!d} onClick={() => { if (rpg.benchDrink(k, fl || null)) { setFl(''); rewardPop({ title: 'พร้อมออกล่า', items: [{ e: x.e, v: x.hunt }] }) } }} data-testid={`bn-drink-${k}`}>{d?.k === k ? 'กำลังออกฤทธิ์' : 'ดื่ม'}</button></div>)}</div>
      <div className="bn-brew"><h4><En t="BREW" th="ปรุงเองจากเกล็ดปลา" />  <Need b={b} cost={B.BREW_COST} /></h4><div className="bn-chips">{Object.entries(B.POTIONS).map(([k, x]) => <button key={k} type="button" disabled={!B.has(b, B.BREW_COST)} onClick={() => { if (rpg.benchDo('brew', [k], { sound: 'heal' })) rewardPop({ title: 'ปรุงเสร็จแล้ว', items: [{ e: x.e, v: `${x.th} +1` }] }) }} data-testid={`bn-cook-${k}`}><Emo e={x.e} size={24} /><b>{x.th}</b></button>)}</div></div></section>
    <section className="bn-box"><h3><En t="GAME ITEMS" th="ของที่ได้จากเกม" /></h3><div className="bn-grid">{Object.entries(B.ITEMS).map(([k, x]) => <button key={k} type="button" className="bn-cell" data-none={b.it[k] > 0 ? 0 : 1} aria-pressed={from === k} disabled={!(b.it[k] >= B.SWAP)} onClick={() => { sfx('tap'); setFrom(from === k ? null : k); if (to === k) setTo(k === 'ore' ? 'steel' : 'ore') }} data-testid={`bn-it-${k}`}><Emo e={x.e} size={32} /><b>{x.th} ×{b.it[k] || 0}</b><small>{x.use}</small></button>)}</div>
      {from ? <div className="bn-detail" data-testid="bn-swap"><p><b>แลก{B.ITEMS[from].th}ที่เหลือ {have}</b></p>
        <div className="bn-acts"><select value={to} onChange={(e) => setTo(e.target.value)} aria-label="แลกเป็น" data-testid="bn-swap-to">{Object.entries(B.ITEMS).filter(([k]) => k !== from).map(([k, x]) => <option key={k} value={k}>{x.th}</option>)}</select><button type="button" className={`px-btn ${have >= B.SWAP ? 'ready' : ''}`} disabled={have < B.SWAP} onClick={() => { const r = rpg.benchDo('swap', [from, to], { sound: 'coin' }); if (r) pop('แลกแล้ว', r.gain) }} data-testid="bn-swap-go">{B.SWAP} ชิ้น แลก 1</button></div>
        <div className="bn-acts"><select value={map} onChange={(e) => setMap(e.target.value)} aria-label="ชุดของแผนที่">{lands.map((m) => <option key={m} value={m}>ชุด{MAP_BY_ID[m].name}</option>)}</select><button type="button" className={`px-btn ${have >= B.HEAP.n ? 'ready' : ''}`} disabled={have < B.HEAP.n} onClick={() => { const r = rpg.benchDo('heap', [from, map], { sound: 'coin' }); if (r) pop('แลกแล้ว', r.gain) }} data-testid="bn-heap">{B.HEAP.n} ชิ้น เป็นชิ้นส่วน {B.HEAP.parts} + เศษ {B.HEAP.shards}</button></div></div> : <p className="bn-note">แตะของที่มี {B.SWAP} ชิ้นขึ้นไปเพื่อแลกเป็นอย่างอื่น ชอบเกมไหนก็เล่นเกมนั้นได้</p>}</section>
  </>
}

function Weapons({ rpg, b }) {
  const [mk, setMk] = useState({ k: 'sword', el: 'fire', name: '' }), [forge, setForge] = useState(null), [sel, setSel] = useState(null), can = B.has(b, B.WPN_COST) && Object.keys(b.wp).length < B.WPN_MAX, w = b.wp[sel], E = w && B.ELEMENTS[w.el]
  const done = (r) => { setForge(null); const x = rpg.benchDo('forgeWeapon', [{ ...mk, grade: r?.grade || 'C' }], { sound: 'levelup' }); if (x) { setSel(x.u); rewardPop({ title: `ได้${B.WEAPONS[mk.k].th}${B.ELEMENTS[mk.el].th}`, items: [{ e: B.WEAPONS[mk.k].e, v: B.QUAL_TH[x.w.q] }, { e: B.ELEMENTS[mk.el].e, v: B.ELEMENTS[mk.el].hunt(B.enchVal(x.w)) }] }) } }
  return <>
    <section className="bn-box"><h3><En t="MY WEAPONS" th="อาวุธของฉัน" /> <small>{Object.keys(b.wp).length}/{B.WPN_MAX} · ใช้ในดันเจี้ยน สังเวียน และตอนล่า</small></h3>
      {!Object.keys(b.wp).length && <p className="bn-note">ยังไม่มีอาวุธ ตีชิ้นแรกได้ข้างล่างนี้</p>}
      <div className="bn-grid">{Object.entries(b.wp).map(([u, x]) => <button key={u} type="button" className="bn-cell" aria-pressed={sel === u} onClick={() => { sfx('tap'); setSel(sel === u ? null : u) }} data-testid="bn-wpn"><span className="bn-wi"><Emo e={B.WEAPONS[x.k].e} size={40} /><Emo e={B.ELEMENTS[x.el].e} size={18} /></span><b>{x.name || `${B.WEAPONS[x.k].th}${B.ELEMENTS[x.el].th}`}</b><small>{B.QUAL_TH[x.q]} · อาคม {x.lv}/5</small>{b.on === u && <em>ใช้อยู่</em>}</button>)}</div>
      {w && <div className="bn-detail" data-testid="bn-detail"><p><b>{B.WEAPONS[w.k].d}</b><br />ในเกม: แรงขึ้น {Math.round(B.wpnPow(w) * 100)}% · {E.game}<br />ตอนล่า: {E.hunt(B.enchVal(w))}{w.el2 && <><br />รูนที่สอง {B.ELEMENTS[w.el2].th}: {B.ELEMENTS[w.el2].game} · ตอนล่า {B.ELEMENTS[w.el2].hunt(B.ench2Val(w))}</>}</p>
        <div className="bn-acts"><button type="button" className="px-btn ready" onClick={() => rpg.benchDo('wearWeapon', [sel], { sound: 'click' })} data-testid="bn-wear">{b.on === sel ? 'เก็บ' : 'ใช้'}</button>
          {w.lv < 5 ? <button type="button" className="px-btn" disabled={!B.has(b, { dust: B.ENCH[w.lv + 1] })} onClick={() => rpg.benchDo('enchant', [sel], { sound: 'levelup' })} data-testid="bn-ench">อัปอาคม {w.lv + 1}<Need b={b} cost={{ dust: B.ENCH[w.lv + 1] }} /></button> : <span className="bn-note">อาคมสูงสุด</span>}
          {(w.pol || 0) < B.POLISH.length ? <button type="button" className="px-btn" disabled={!B.has(b, { scale: B.POLISH[w.pol || 0] })} onClick={() => rpg.benchDo('polish', [sel], { sound: 'levelup' })} data-testid="bn-polish">ขัดเงา +3%<Need b={b} cost={{ scale: B.POLISH[w.pol || 0] }} /></button> : null}
          <select value={w.el} disabled={!B.has(b, { rune: 1 })} onChange={(e) => rpg.benchDo('rerune', [sel, e.target.value], { sound: 'magic' })} aria-label="เปลี่ยนธาตุ ใช้รูน 1">{Object.entries(B.ELEMENTS).map(([k, x]) => <option key={k} value={k}>{k === w.el ? `ธาตุ${x.th}` : `เปลี่ยนเป็น${x.th} (รูน 1)`}</option>)}</select>
          <select value={w.el2 || ''} disabled={!B.has(b, w.el2 ? { rune: 1 } : B.SLOT_COST)} onChange={(e) => e.target.value && rpg.benchDo('secondRune', [sel, e.target.value], { sound: 'magic' })} aria-label="ช่องรูนที่สอง" data-testid="bn-slot2"><option value="">{`ช่องรูนที่สอง (ตราบอส ${B.SLOT_COST.mark} รูน 1)`}</option>{Object.entries(B.ELEMENTS).filter(([k]) => k !== w.el).map(([k, x]) => <option key={k} value={k}>{k === w.el2 ? `รูนที่สอง: ${x.th}` : `ใส่${x.th}`}</option>)}</select>
          {b.on !== sel && <button type="button" className="px-btn" onClick={() => { const r = rpg.benchDo('meltWeapon', [sel], { sound: 'coin' }); if (r) { setSel(null); pop('หลอมคืน', r.gain) } }} data-testid="bn-melt">หลอมคืน</button>}</div></div>}</section>
    <section className="bn-box"><h3><En t="FORGE A WEAPON" th="ตีอาวุธใหม่" /> <Need b={b} cost={B.WPN_COST} /></h3>
      <div className="bn-chips">{Object.entries(B.WEAPONS).map(([k, x]) => <button key={k} type="button" aria-pressed={mk.k === k} onClick={() => setMk({ ...mk, k })} data-testid={`bn-k-${k}`}><Emo e={x.e} size={26} /><b>{x.th}</b></button>)}</div><p className="bn-note">{B.WEAPONS[mk.k].d}</p>
      <div className="bn-chips">{Object.entries(B.ELEMENTS).map(([k, x]) => <button key={k} type="button" aria-pressed={mk.el === k} onClick={() => setMk({ ...mk, el: k })} data-testid={`bn-el-${k}`}><Emo e={x.e} size={24} /><b>{x.th}</b></button>)}</div><p className="bn-note">ในเกม {B.ELEMENTS[mk.el].game} · ตอนล่า {B.ELEMENTS[mk.el].hunt(B.ELEMENTS[mk.el].v)} เมื่ออาคมขั้น 5</p>
      <input className="bn-name" maxLength={18} placeholder="ตั้งชื่ออาวุธ (ไม่ใส่ก็ได้)" value={mk.name} onChange={(e) => setMk({ ...mk, name: e.target.value })} aria-label="ชื่ออาวุธ" />
      <div className="bn-acts"><button type="button" className={`px-btn ${can ? 'ready' : ''}`} disabled={!can} onClick={() => setForge({ seed: Date.now() })} data-testid="bn-forge">ลงมือตีเอง</button><button type="button" className="px-btn" disabled={!can} onClick={() => done(null)} data-testid="bn-forge-skip">ให้ช่างตี (พอใช้)</button></div>{!can && <p className="bn-note">แร่เงาและรูนได้จากดันเจี้ยน เหล็กกล้าได้จาก Blade Forge</p>}</section>
    {forge && <ArcadePlay rpg={rpg} game="forge" quiet seed={`w:${forge.seed}`} opt={{ hard: 0, wp: { staff: 'spear' }[mk.k] || mk.k }} gain="เกรดที่ตีได้ คือคุณภาพของอาวุธ" quitText="ให้ช่างตีต่อ (พอใช้)" onDone={(r) => done(r && { grade: gradeOf(r.q) })} />}
  </>
}

function Gear({ rpg, b }) {
  const lands = rpg.openLands || [], best = [...lands].sort((x, y) => (b.part[y] || 0) - (b.part[x] || 0))[0] || 'meadow', [map, setMap] = useState(best), [kind, setKind] = useState('sword'), [forge, setForge] = useState(null), n = b.part[map] || 0, fee = B.gearFiat(map), full = (rpg.farm.eq?.bag || []).length >= 60, can = n >= B.GEAR_PARTS && rpg.wallet.fiat >= fee && !full, item = EQ_ITEMS.find((x) => x.map === map && x.kind === kind), tenth = (b.made + 1) % B.GEAR_PITY === 0
  const done = (grade) => { setForge(null); const r = rpg.benchGear(map, kind, grade); if (r) { const R = RARITY[r.it.r]; if (r.it.r < 3) rewardPop({ title: item.name, rare: r.it.r, items: [{ e: 'gr_armor1', v: R.name }, { e: '🎒', v: 'อยู่ในกระเป๋าอุปกรณ์แล้ว' }] }) } }
  return <section className="bn-box"><h3><En t="BUILD GEAR" th="ประกอบชุดเอง" /> <small>ชิ้นส่วน {B.GEAR_PARTS} ชิ้น = อุปกรณ์ 1 ชิ้นที่เลือกเอง</small></h3>
    <div className="bn-maps wide">{lands.map((m) => <button key={m} type="button" aria-pressed={map === m} onClick={() => { sfx('tap'); setMap(m) }} data-testid={`bn-gmap-${m}`}><Emo e={MAP_BY_ID[m].emoji} size={24} /><b>{b.part[m] || 0}</b></button>)}</div>
    <div className="bn-barw"><b>ชุด{MAP_BY_ID[map].name}</b><i><u style={{ width: `${Math.min(100, (n / B.GEAR_PARTS) * 100)}%` }} /></i><span>{n}/{B.GEAR_PARTS}</span></div>
    <div className="bn-chips">{EQ_KINDS.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} data-testid={`bn-kind-${k}`}><b>{KIND_NAME[k]}</b></button>)}</div>
    <p className="bn-item" data-testid="bn-item"><b>{item?.name}</b><small>ค่าประกอบ {fee.toLocaleString()} FIAT{tenth ? ' · ชิ้นนี้ครบ 10 ได้ระดับ Epic ขึ้นไปแน่นอน' : ` · อีก ${B.GEAR_PITY - (b.made % B.GEAR_PITY)} ชิ้น ได้ Epic แน่นอน`}</small></p>
    <table className="bn-odds"><thead><tr><th>ตีได้เกรด</th>{RARITY.slice(0, 4).map((r) => <th key={r.id} style={{ color: r.color }}>{r.name}</th>)}</tr></thead><tbody>{[['B–C', 'C'], ['A', 'A'], ['S', 'S']].map(([t, g]) => <tr key={g}><td>{t}</td>{B.gearOdds(g, tenth).map((x, i) => <td key={i}>{x < 0.05 ? '–' : `${x < 10 ? x.toFixed(1) : Math.round(x)}%`}</td>)}</tr>)}</tbody></table>
    <div className="bn-acts"><button type="button" className={`px-btn ${can ? 'ready' : ''}`} disabled={!can} onClick={() => setForge({ seed: Date.now() })} data-testid="bn-make">ลงมือตีเอง</button><button type="button" className="px-btn" disabled={!can} onClick={() => done('C')} data-testid="bn-make-skip">ประกอบเลย</button></div>
    {!can && <p className="bn-note">{full ? 'กระเป๋าอุปกรณ์เต็ม ขายหรือแยกชิ้นส่วนก่อน' : n < B.GEAR_PARTS ? `เล่นด่าน${MAP_BY_ID[map].name}ในเกมไหนก็ได้ เพื่อเก็บชิ้นส่วนอีก ${B.GEAR_PARTS - n}` : 'FIAT ไม่พอ'}</p>}
    {forge && <ArcadePlay rpg={rpg} game="forge" quiet seed={`g:${forge.seed}`} opt={{ hard: 0 }} gain="A = โอกาสหายาก 2 เท่า · S = ได้ Rare ขึ้นไปแน่นอน" quitText="ประกอบเลย (โอกาสปกติ)" onDone={(r) => done(r ? gradeOf(r.q) : 'C')} />}
  </section>
}

function Ups({ rpg, b }) {
  const raw = B.benchRaw(rpg.farm, todayBkk()), NM = { power: ['พลังทีม', '%', 'power'], win: ['โอกาสชนะ', '', 'win'], mat: ['วัสดุดรอป', '%', 'mat'], rare: ['ของหายาก', '', 'rare'], xp: ['EXP การล่า', '%', 'xp'], proc: ['สกิลทำงาน', '%', 'proc'], mana: ['มานา', '/วัน', 'mana'], stamina: ['พลังกาย', '/วัน', 'stamina'], fast: ['ชนะมอนสายเร็ว', '', 'kind'], tough: ['ชนะมอนเกราะหนา', '', 'kind'], magic: ['ชนะมอนสายเวท', '', 'kind'], boss: ['ชนะหัวหน้าและบอส', '', 'kind'] }, all = rpg.relicFx?.econRaw || {}
  return <>
    <section className="bn-box"><h3><En t="PERMANENT UPGRADES" th="อัปเกรดถาวร" /></h3>{Object.entries(B.UPS).map(([id, u]) => { const l = b.up[id] || 0, max = l >= u.cost.length, c = max ? null : { [u.it]: u.cost[l] }; return <div key={id} className="bn-row"><Emo e={u.e} size={34} /><span><b>{u.th} {l}/{u.cost.length}</b><small>{max ? u.d(l) : `${l ? `${u.d(l)} → ` : ''}${u.d(l + 1)}`}</small></span>{max ? <em>เต็ม</em> : <button type="button" className={`px-btn ${B.has(b, c) ? 'ready' : ''}`} disabled={!B.has(b, c)} onClick={() => rpg.benchDo('buyUp', [id], { sound: 'levelup' })} data-testid={`bn-up-${id}`}><Need b={b} cost={c} /></button>}</div> })}</section>
    <section className="bn-box" data-testid="bn-buffs"><h3><En t="HUNT BONUS" th="ผลตอนล่าที่ได้จากเกม" /> <small>รวมกับระบบอื่นแล้วไม่เกินเพดาน</small></h3>{!Object.keys(raw).length && <p className="bn-note">ยังไม่มี ดื่มยา ใช้อาวุธ หรือสะสมดาวครบ 8 ดวงในเกมใดก็ได้</p>}{Object.entries(raw).map(([k, v]) => { const [t, un, cap] = NM[k] || [k, '', k], top = V2_CAP[cap], sum = all[k]; return <div key={k} className="bn-row slim"><span><b>{t}</b><small>จากเกม +{v}{un}{sum != null ? ` · รวมทุกระบบ ${Math.round(sum * 10) / 10} จากเพดาน ${top}` : ''}</small></span>{sum != null && sum >= top && <em>ชนเพดานแล้ว</em>}</div> })}</section>
  </>
}
export default function Bench({ rpg, tab, onTab }) {
  const b = B.benchOf(rpg.farm)
  return <div className="bn-bench" data-testid="bench"><nav>{TABS.map(([k, e, t]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => { sfx('click'); onTab(k) }} data-testid={`bench-${k}`}><Emo e={e} size={24} />{t}</button>)}</nav>
    {tab === 'items' && <Items rpg={rpg} b={b} />}{tab === 'weapon' && <Weapons rpg={rpg} b={b} />}{tab === 'gear' && <Gear rpg={rpg} b={b} />}{tab === 'ups' && <Ups rpg={rpg} b={b} />}</div>
}
