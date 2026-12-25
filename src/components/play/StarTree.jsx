/** ผังดาว of one game: three branches, stars laid on nodes, moved for nothing. And the four who fly in the fling game, in his order. */
import { Emo } from '../px'
import { TREES, NODE_COST, spentOf } from '../../lib/starTree'
import { treeOf, starsIn, benchOf, TEAM_N } from '../../lib/bench'
import { TEAM, STYLE, ULT } from '../../lib/play/fling'
import { mine } from '../../lib/ring'
import { sfx } from '../../lib/sfx'
import TeamBoard from '../ring/TeamBoard'

export const treeLine = (f, g) => { const l = treeOf(f, g), on = TREES[g].map((b, i) => (l[i] ? `${b.th} ${l[i]}` : null)).filter(Boolean); return on.length ? on.join(' · ') : 'ยังไม่ได้วางดาว' }
export function StarTree({ rpg, game }) {
  const f = rpg.farm, stars = starsIn(f, game), l = treeOf(f, game), left = stars - spentOf(l)
  const tap = (br, i) => { const lv = l[br], to = i === lv ? lv + 1 : i === lv - 1 ? lv - 1 : null; if (to == null || !rpg.benchDo('layStar', [game, br, to], { sound: to > lv ? 'levelup' : 'click' })) sfx('error') }
  return <div className="bn-tree" data-testid="bn-tree">
    <p className="bn-note"><Emo e="⭐" size={18} /> มีดาว {stars} ใช้ไป {stars - left} <b>เหลือ {left}</b> · แตะปุ่มถัดไปเพื่อวาง แตะปุ่มล่าสุดเพื่อถอน ย้ายได้ฟรี</p>
    <div className="bn-tree-cols">{TREES[game].map((b, br) => <section key={b.th}><h4><Emo e={b.e} size={24} />{b.th}</h4>
      {b.l.map((n, i) => { const on = i < l[br], next = i === l[br], can = next && left >= NODE_COST[i]; return <button key={n.th} type="button" data-on={on ? 1 : 0} data-can={can ? 1 : 0} aria-pressed={on} disabled={!on && !can} onClick={() => tap(br, i)} data-testid={`bn-node-${br}-${i}`}><b>{n.th}</b><small>{n.d}</small><em>{on ? (i === l[br] - 1 ? 'แตะเพื่อถอน' : 'วางแล้ว') : <><Emo e="⭐" size={14} />{NODE_COST[i]}</>}</em></button> })}</section>)}</div>
  </div>
}

const kindOf = (ring, id) => { const m = mine(ring || {}, id); if (m) { const [move, friend] = STYLE[m.ar] || STYLE.B; return { id, th: m.name, spr: m.glow ? `${id}_glow` : id, move, friend, lv: m.lv } } return TEAM[id] ? { id, ...TEAM[id], spr: id } : null }
/** the team in force: his own order, or the team of the ring, or the four friends everybody has */
export const teamNow = (f) => { const t = benchOf(f).team.filter((id) => kindOf(f.ring, id)); if (t.length === TEAM_N) return t; const r = (f.ring?.team || []).filter((id) => mine(f.ring, id)); return r.length ? r.slice(0, TEAM_N) : Object.keys(TEAM) }
export const teamLine = (f) => teamNow(f).map((id) => kindOf(f.ring, id)?.th).join(' → ')
export function TeamPick({ rpg }) {
  const f = rpg.farm, now = teamNow(f), all = [...new Set([...now, ...Object.keys(f.ring?.own || {}), ...Object.keys(TEAM)])].filter((id) => kindOf(f.ring, id)), of = (id) => kindOf(f.ring, id)
  const save = (l) => { if (!rpg.benchDo('setTeam', [l.slice(0, TEAM_N)], { sound: null })) sfx('error') }
  const tap = (id) => { if (!id) return; const i = now.indexOf(id), l = i >= 0 ? [...now.filter((x) => x !== id), id] : [...now.slice(0, TEAM_N - 1), id]; for (const d of Object.keys(TEAM)) if (l.length < TEAM_N && !l.includes(d)) l.push(d); save(l) }
  return <div className="bn-tree" data-testid="bn-team">
    <p className="bn-note">เลขคือลำดับการดีด{Object.keys(f.ring?.own || {}).length < 4 ? ' · เลี้ยงมอนใน Monster Arena เพิ่ม จะมีให้เลือกมากขึ้น' : ''}</p>
    <TeamBoard team={now} pool={all} max={TEAM_N} min={TEAM_N} sprite={(id) => `mon_${of(id).spr}`} onChange={save} onTap={tap}
      tile={(id, big) => { const m = of(id); return <><img src={`./sprites/mon_${m.spr}.png`} alt="" width={big ? 64 : 52} height={big ? 64 : 52} onError={(e) => { e.currentTarget.src = `./sprites/mon_${m.id}.png` }} /><b>{m.th}{m.lv ? ` Lv ${m.lv}` : ''}</b><span>{m.move === 'pierce' ? 'พุ่งทะลุ' : 'ชนแล้วเด้ง'} · {ULT[m.friend].th}</span></> }} />
  </div>
}
