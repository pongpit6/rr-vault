/** แผนที่ฝันร้าย: pick a map whose boss has fallen, choose its stars, read the pages won, wear a hero light (rules: lib/nightmare.js). */
import { useState } from 'react'
import { MAPS, MAP_BY_ID, bossOf, eliteOf } from '../lib/farmData'
import { NM_STARS, NM_LEVEL, NM_BOSS_AFTER, NM_PAGES, NM_TITLE, AURAS, auraOf, nmOf, nmOpen, nmTop, nmStar, nmTotal, nmTitles, nmChance, nmMapRate, nmCardBonus, nmPower, NM_LAWS, nmLaw, lawPts } from '../lib/nightmare'
import { STANCE_BY_ID, STAT_TH } from '../lib/combatStats'
import { routePatch } from '../lib/gameRoutes'
import { useStore } from '../store'
import { strip } from '../lib/fx'
import { Emo, PxIcon } from './px'
import { Sheet } from './ui'
import { sfx } from '../lib/sfx'
import { NM_PARTS } from '../lib/bench'

const pct = (x) => `${Math.round(x * 100)}%`, pm = (x) => `${x >= 0 ? '+' : '−'}${Math.abs(x)}`
/** the law of the chosen star: what it asks, how he stands now, and one button that puts it right */
function Law({ rpg, map, star, fx }) {
  const id = nmLaw(star, map), L = NM_LAWS[id], p = lawPts(id, star, fx), cur = STANCE_BY_ID[rpg.farm.stance || 'balanced'], right = cur.id === L.stance, good = p.stat >= 1
  const party = () => { const st = useStore.getState(); st.setUi(routePatch('party', 'members', st.ui.rpgSub || {})) }
  return <div className="nm-law" data-law={id} data-testid="nm-law">
    <div className="nm-law-top"><Emo e={L.e} size={34} /><span><b>{L.en}</b><small>{L.th}{star >= NM_STARS ? ' · กฎเปลี่ยนทุกวัน' : ''}</small></span><em data-testid="nm-law-pts" data-good={p.all > 0 ? 1 : 0}>{pm(p.all)}<small>โอกาสชนะ</small></em></div>
    <p>{L.d}</p>
    <div className="nm-law-row" data-ok={right ? 1 : 0}><i>{right ? '✓' : '✗'}</i><span>ท่าที <b>{STANCE_BY_ID[L.stance].name}</b>{!right && <small> ตอนนี้{cur.name}</small>}</span><b className="num">{pm(p.stance)}</b>{!right && <button type="button" onClick={() => { rpg.setFarm({ stance: L.stance }); sfx('shield'); strip('.nm-law', L.fx, { size: 150, life: 480 }) }} data-testid="nm-law-stance">CHANGE</button>}</div>
    <div className="nm-law-row" data-ok={good ? 1 : 0}><i>{good ? '✓' : '✗'}</i><span>{STAT_TH[L.stat]}ของทีม <small>{good ? 'สูงพอแล้ว' : 'ยังไม่เด่นกว่าค่าอื่น'}</small></span><b className="num">{pm(p.stat)}</b>{!good && <button type="button" onClick={party} data-testid="nm-law-party">PARTY</button>}</div>
  </div>
}
export const Stars = ({ n, of = NM_STARS, size = 14 }) => <span className="inline-flex" aria-label={`${n} จาก ${of} ดาว`}>{Array.from({ length: of }, (_, i) => <span key={i} style={{ opacity: i < n ? 1 : 0.22 }}><PxIcon name="Star" size={size} /></span>)}</span>

export default function NightmareCard({ rpg, fx }) {
  const f = rpg.farm, n = nmOf(f), total = nmTotal(f), open = MAPS.filter((m) => nmOpen(f, m, rpg.level)), now = nmStar(f, MAP_BY_ID[f.map], rpg.level)
  const [sel, setSel] = useState(null), [book, setBook] = useState(false)
  const map = MAP_BY_ID[sel] || (open.includes(MAP_BY_ID[f.map]) ? MAP_BY_ID[f.map] : open[0])
  const [pick, setPick] = useState({})
  if (!open.length) return <div className="nm-card" data-testid="nm-locked"><div className="nm-head"><Emo k="em_night" size={26} /><b>Nightmare Maps</b></div><p>เปิดที่เลเวล {NM_LEVEL} กับแผนที่ที่ปราบบอสได้แล้ว{rpg.level < NM_LEVEL ? ` (ตอนนี้เลเวล ${rpg.level})` : ''}</p></div>
  const top = nmTop(f, map), best = n.best[map.id] || 0, star = Math.min(top, pick[map.id] || now || top), here = f.map === map.id && now === star, aura = auraOf(f), law = nmLaw(star, map)
  const go = (s) => { rpg.setFarm({ map: map.id, mapMode: 'pick', nm: { ...n, on: { ...n.on, [map.id]: s } } }); sfx(s ? 'roar' : 'close') }
  return (
    <section className="nm-card" data-testid="nightmare" data-star={now}>
      <div className="nm-head"><Emo k="em_night" size={26} /><b>Nightmare Maps</b><span className="num" data-testid="nm-total">{total}/40</span><PxIcon name="Star" size={16} /><button type="button" className="px-chip" onClick={() => setBook(true)} data-testid="nm-book"><PxIcon name="BookOpen" size={16} /> บันทึก</button></div>
      <div className="nm-maps">{MAPS.map((m) => { const ok = open.includes(m); return <button key={m.id} type="button" disabled={!ok} aria-pressed={map.id === m.id} onClick={() => setSel(m.id)} data-testid={`nm-map-${m.id}`} title={ok ? m.name : 'ปราบบอสของแผนที่นี้ก่อน'}><Emo e={ok ? m.emoji : '🔒'} size={24} /><span className="num">{n.best[m.id] || 0}★</span></button> })}</div>
      <div className="nm-body">
        <b>{map.name}</b>
        <div className="nm-stars" role="radiogroup" aria-label="ระดับฝันร้าย">{Array.from({ length: NM_STARS }, (_, i) => i + 1).map((s) => <button key={s} type="button" role="radio" aria-checked={star === s} disabled={s > top} data-done={s <= best ? 1 : 0} onClick={() => setPick({ ...pick, [map.id]: s })} data-testid={`nm-star-${s}`}><PxIcon name="Star" size={24} /><span>{s}</span></button>)}</div>
        <Law rpg={rpg} map={map} star={star} fx={fx} />
        <div className="nm-odds" data-testid="nm-odds"><span>ทั่วไป <b>{pct(nmMapRate(map, rpg.power, fx, star, law))}</b></span><span>หัวหน้า <b>{pct(nmChance(rpg.power, eliteOf(map), fx, star, map.tier, law))}</b></span><span>บอส <b>{pct(nmChance(rpg.power, bossOf(map), fx, star, map.tier, law))}</b></span></div>
        <p>ชนะ 1 ตัว นับความคืบหน้าการ์ดเพิ่ม +{nmCardBonus(star)} · ของดรอป เงิน และ EXP เท่าแผนที่ปกติ</p>
        {now > 0 && f.map === map.id && <p data-testid="nm-boss">บอสฝันร้ายออกหลังชนะอีก {Math.max(0, NM_BOSS_AFTER - (n.k[map.id] || 0))} ตัว · ปราบได้ = ดาวดวงถัดไป และชิ้นส่วนชุดของแผนที่นี้ {NM_PARTS} ชิ้น (รับใน Workshop)</p>}
        {here ? <button type="button" className="px-btn w-full justify-center" onClick={() => go(0)} data-testid="nm-leave">ตื่นจากฝัน (กลับแผนที่ปกติ)</button>
          : <button type="button" className="nm-go" onClick={() => go(star)} data-testid="nm-enter">เข้าสู่ฝันร้าย {star} ดาว</button>}
      </div>
      <Sheet open={book} onClose={() => setBook(false)} title="Nightmare Log · บันทึกฝันร้าย">
        <div className="space-y-3 text-sm" data-testid="nm-pages">
          <div><b>Hero Aura</b> <span className="text-slate-500">ตกแต่งเท่านั้น ไม่เพิ่มพลัง</span><div className="grid grid-cols-2 gap-2 mt-1">{AURAS.map((a) => { const ok = total >= a.need, on = aura?.id === a.id; return <button key={a.id} type="button" disabled={!ok} aria-pressed={on} className={`px-tab !justify-start gap-2 ${on ? 'on' : ''}`} onClick={() => rpg.setFarm({ nm: { ...n, aura: on ? null : a.id } })} data-testid={`nm-aura-${a.id}`}><i className="nm-dot" style={{ '--c': a.c }} />{a.name}{!ok && <small className="num">{a.need}★</small>}</button> })}</div></div>
          {nmTitles(f).length > 0 && <div data-testid="nm-titles"><b>ฉายา</b> <span className="text-amber-700">{nmTitles(f).join(' · ')}</span></div>}
          {MAPS.map((m) => { const b = n.best[m.id] || 0; return <details key={m.id} className="px-inner p-2" open={m.id === map.id && b > 0}><summary className="flex items-center gap-2 min-h-[40px] cursor-pointer"><Emo e={m.emoji} size={20} /><b className="flex-1">{m.name}</b><Stars n={b} /></summary>
            <ol className="list-decimal pl-5 space-y-1.5 mt-1">{NM_PAGES[m.id].map((t, i) => <li key={i} className={i < b ? '' : 'text-slate-400'}>{i < b ? t : `ปราบบอสฝันร้าย ${i + 1} ดาวเพื่ออ่านหน้านี้`}</li>)}</ol>
            {b >= NM_STARS && <div className="text-amber-700 font-bold mt-1">ฉายา “{NM_TITLE[m.id]}”</div>}</details> })}
        </div>
      </Sheet>
    </section>)
}
export { nmPower }
