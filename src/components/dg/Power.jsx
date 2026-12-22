/** Power tab: the numbers of each team member, training points, chips, inherited trait, team bond and a try-out against bosses. */
import { useMemo, useState } from 'react'
import { Mon, Bar } from './shared'
import { Emo } from '../px'
import * as G from '../../lib/dg/game'
import { ELEMENT, ROLE_TH, Rules } from './Battle'
import { sfx } from '../../lib/sfx'
import * as fx from '../../lib/fx'
import { floatText } from '../../lib/juice'

const TOP = { hp: 700, atk: 170, def: 90, spd: 160 }

export default function Power({ world, g, update, team, book, img }) {
  const { gate, prof, bosses, labels, items } = world
  const [who, setWho] = useState(0), [rules, setRules] = useState(false), [foe, setFoe] = useState(''), [lab, setLab] = useState(null)
  const u = team[Math.min(who, team.length - 1)], bond = useMemo(() => G.teamBond(team, prof), [team, prof])
  if (!u) return <div className="dg-empty"><b>คู่หูยังสู้ไม่ได้</b><span>เลี้ยงในเครื่องจริงต่อ หรือเรียกตัวอื่นจากเมือง</span></div>
  const id = u.life.id, p = prof[u.key], s = G.statsOf(gate, u, bond), left = G.focusLeft(g, id), f = g.focus[id] || {}, worn = g.worn[id] || [], slots = G.chipSlots(g)
  const val = { hp: s.max, atk: s.atk, def: s.def, spd: s.spd }
  const known = bosses.filter((b) => (b.kind === 'Boss' ? +b.id.slice(1) <= Math.min(12, g.clear + 1) : G.secretOpen(g, b) || g.secret.includes(b.id)))
  const pickFoe = known.find((b) => b.id === foe) || known.filter((b) => b.kind === 'Boss').at(-1)
  const test = () => {
    const secret = pickFoe.kind === 'Secret', ch = +pickFoe.area.slice(1, 3)
    setLab({ id: pickFoe.id, r: G.tryOut(gate, { team, ids: [pickFoe.id], chapter: ch, mode: secret ? 'secret' : 'story', cycle: g.cycle, x: G.layerOf(g, team, prof) }) })
  }
  const act = (n, el, th) => { if (!n) { sfx('error'); return } update(() => n); sfx('build'); if (el) { fx.sparkle(el, { n: 10 }); if (th) floatText(el, th, { size: 14 }) } }
  const move = (k, th) => <div className="dg-mv"><b>{th} · {p[k].name.split(' • ').pop()} <em>{p[k].pct}%</em></b><small>{p[k].effect ? labels[p[k].effect] : 'ไม่มีผลเสริม'} · ⚡{p[k].energy > 0 ? '+' : ''}{p[k].energy}</small></div>
  return <div data-testid="dg-power">
    {team.length > 1 && <div className="dg-row">{team.map((t, i) => <button key={t.key + i} type="button" className={`dg-chip ${t === u ? 'on' : ''}`} onClick={() => setWho(i)} data-testid="dg-pw-who">{i > 2 ? 'สำรอง · ' : ''}{prof[t.key].name}</button>)}</div>}
    <section className="dg-pw">
      <div className="dg-pwhead"><Mon sha={book.art(u.key)} img={img} size={92} right /><div><b>{p.name}</b><span><i style={{ color: ELEMENT[p.element] }}>{p.element}</i> · {ROLE_TH[p.role]} · ร่าง {p.stage} · Lv.{u.L}</span><span className="dg-big" data-testid="dg-powernum">พลัง {G.powerOf(s)}</span><small className="dg-muted">P {p.P} (ค่าของเกม) · ต้นทุนทีม {p.cost} จาก {G.CAP}</small></div><button type="button" className="dg-chip sm" onClick={() => setRules(true)}>📖 กลไก</button></div>
      <h4>แต้มฝึก <span className={left ? 'dg-ok' : 'dg-muted'} data-testid="dg-focus-left">เหลือ {left} แต้ม</span> <span className="dg-muted">ได้ 1 แต้มทุกเลเวล · ค่าละไม่เกิน 20</span></h4>
      {G.FOCUS.map(([k, th]) => <div key={k} className="dg-stat"><b>{th}</b><span data-testid={`dg-stat-${k}`}>{val[k]}</span><Bar v={val[k]} max={TOP[k]} color={{ hp: '#4ade80', atk: '#f87171', def: '#60a5fa', spd: '#fde047' }[k]} h={10} /><small>+{f[k] || 0}</small><button type="button" className="dg-btn sm" disabled={!left || (f[k] || 0) >= 20} onClick={(e) => act(G.addFocus(g, id, k), e.currentTarget)} data-testid={`dg-add-${k}`}>+1</button><button type="button" className="dg-btn sm" disabled={left < 2 || (f[k] || 0) >= 20} onClick={(e) => act(G.addFocus(g, id, k, 5), e.currentTarget)}>+5</button></div>)}
      {Object.values(f).some(Boolean) && <button type="button" className="dg-btn sm" onClick={() => update((x) => G.resetFocus(x, id))}>จัดแต้มใหม่ (ฟรี)</button>}
      <h4>ท่าและความสามารถ</h4>
      {move('normal', 'โจมตี')}{move('special', 'ท่าประจำ')}{move('ultimate', 'ไม้ตาย')}
      <div className="dg-row">{p.passive && labels[p.passive] && <span className="dg-trait"><b>ติดตัว</b>{labels[p.passive]}</span>}{p.rider && labels[p.rider] && <span className="dg-trait"><b>ลูกเล่น</b>{labels[p.rider]}</span>}{p.deviceTrait && <span className="dg-trait"><b>จากเครื่อง</b>{labels[p.deviceTrait === 'pierce' ? 'legacyPierce' : p.deviceTrait]}</span>}</div>
      {u.heirs && <><h4>สืบทอดจากร่างก่อน <span className="dg-muted">ยิ่งบันทึกสายเลี้ยงครบ ยิ่งมีให้เลือก</span></h4><div className="dg-row">{u.heirs.map((k) => { const t = prof[k].inherit; return <button key={k} type="button" className={`dg-trait ${u.inherit === k ? 'on' : ''}`} onClick={() => update((x) => G.setInherit(x, id, k))} data-testid="dg-heir"><b>{prof[k].name}</b>{labels[t === 'pierce' ? 'legacyPierce' : t]}</button> })}</div></>}
    </section>
    <section className="dg-pw"><h4>ชิป <span className="dg-muted">ใส่ได้ {worn.length}/{slots} ช่อง{slots < 3 ? ` · ช่องต่อไปเปิดหลังบท ${slots < 2 ? 3 : 7}` : ''} · ทำจากวัสดุของแต่ละบท</span></h4>
      <div className="dg-itemgrid">{G.CHIPS.map((c) => { const rank = g.chips[c.id] || 0, n = G.chipCost(g, c.id), m = G.matOf(c.ch), have = g.bag[m] || 0, on = worn.includes(c.id), seen = c.ch <= G.chapterOf(Math.min(59, g.area)); return seen || rank ? <div key={c.id} className={`dg-item ${on ? 'on' : ''}`} data-testid="dg-chipcard"><Emo e={c.e} size={26} /><b>{c.th} {rank ? (rank > 1 ? 'II' : 'I') : ''}</b><small>{c.d}</small>
        <span className="dg-row">{rank > 0 && <button type="button" className={`dg-btn sm ${on ? 'gold' : ''}`} disabled={!on && worn.length >= slots} onClick={(e) => act(G.wearChip(g, id, c.id), e.currentTarget)} data-testid="dg-chip-wear">{on ? 'ถอด' : 'ใส่'}</button>}{n > 0 && <button type="button" className="dg-btn sm" disabled={have < n} onClick={(e) => act(G.makeChip(g, c.id), e.currentTarget, 'สำเร็จ!')} data-testid="dg-chip-make">{rank ? 'อัปเกรด' : 'ทำ'} {have}/{n}</button>}</span><small className="dg-muted">{items[m]?.name}</small></div> : null })}</div></section>
    <section className="dg-pw"><h4>พลังทีม</h4>{bond.list.length ? <div className="dg-row">{bond.list.map((t) => <span key={t} className="dg-lootchip">✦ {t}</span>)}</div> : <p className="dg-muted">{G.squadMax(g) ? 'ชวนเพื่อนจากเมืองเข้าทีม: รุ่นเดียวกัน ครบสามสาย หรือสามบทบาท ได้โบนัส' : 'เปิดเมื่อมีผู้ช่วยคนแรก (หลังบท 2)'}</p>}
      <h4>ความยาก</h4><div className="dg-row">{G.HARD.map(([t], i) => <button key={t} type="button" className={`dg-chip ${g.hard === i ? 'on' : ''}`} onClick={() => { update((x) => ({ ...x, hard: i })); setLab(null) }} data-testid="dg-hard">{t}</button>)}</div>
      <h4>ลองทีมกับบอส <span className="dg-muted">จำลอง 40 ศึกด้วย Auto ไม่มีจังหวะและปัดป้อง เล่นเองทำได้ดีกว่านี้</span></h4>
      <div className="dg-row"><select className="dg-search" style={{ width: 'auto', margin: 0 }} value={pickFoe.id} onChange={(e) => { setFoe(e.target.value); setLab(null) }}>{known.map((b) => <option key={b.id} value={b.id}>{b.kind === 'Secret' ? 'ลับ · ' : `บท ${+b.id.slice(1)} · `}{b.title}</option>)}</select><button type="button" className="dg-btn gold" onClick={test} data-testid="dg-tryout">ลองสู้</button></div>
      {lab && lab.id === pickFoe.id && <div className="dg-lab" data-testid="dg-lab">{['อ่านสัญญาณทุกครั้ง', 'อ่านบ้างไม่อ่านบ้าง', 'บุกอย่างเดียว'].map((t, i) => <div key={t}><span>{t}</span><Bar v={lab.r[i]} max={100} color={lab.r[i] >= 60 ? '#4ade80' : lab.r[i] >= 30 ? '#fde047' : '#f87171'} h={12} /><b>{lab.r[i]}%</b></div>)}</div>}
    </section>
    {rules && <Rules onClose={() => setRules(false)} />}
  </div>
}
