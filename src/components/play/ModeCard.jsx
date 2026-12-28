/**
 * The job of the week (or the month) on its game's own page: where it stands, one button that opens the game itself, and the reward when it is
 * over. No board of its own (owner 28 Dec 2026: "I still see games inside games"). Rules: lib/activities/modes.js, saving: rpg.mode*.
 */
import { RuneEngrave } from '../LangLens'
import { useState } from 'react'
import { Emo, EmoText } from '../px'
import { Actor } from '../GameScene'
import { ModePlay, modeSay } from '../arcade/Play'
import { ResultSheet } from '../activity/ActivityShell'
import { UpgradeTree } from '../activity/MasteryKit'
import * as MD from '../../lib/activities/modes'
import * as SV from '../../lib/activities/siege'
import * as BV from '../../lib/activities/boss'
import * as TV from '../../lib/activities/tourney'
import * as XV from '../../lib/activities/trail'
import * as CV from '../../lib/activities/craft'
import { progOf, levelOf } from '../../lib/activities/progress'
import { ACT_INFO } from '../../lib/gameMap'
import { ACT_LINE, MEDAL_NAME } from '../../lib/gameNames'
import { MON_BY_ID } from '../../lib/farmData'
import { todayBkk } from '../../lib/bkkDate'
import { weekKey } from '../../lib/town'
import { sfx } from '../../lib/sfx'

/** the first picture of a strip (big/<name>: frames side by side) */
const Big = ({ n, size, frames }) => <i className="md-big" aria-hidden style={{ width: size, height: size, backgroundImage: `url(./sprites/big/${n}.png)`, backgroundSize: `${frames * 100}% 100%` }} />
const Bar = ({ v, max, c = '#15803d', marks = [], children, testid }) => <div className="md-bar" data-testid={testid}><i style={{ width: `${Math.max(0, Math.min(100, (v / max) * 100))}%`, background: c }} />{marks.map((m) => <span key={m.at} className="md-mk" style={{ left: `${m.at}%` }} data-on={m.on ? 1 : 0} title={m.th}><Emo e="🎟️" size={18} /></span>)}<b>{children}</b></div>
const Pick = ({ list, v, on, name, testid }) => <div className="md-pick" role="radiogroup" aria-label={name}>{list.map(([k, th, d]) => <button key={k} type="button" role="radio" aria-checked={v === k} onClick={() => { sfx('click'); on(k) }} data-testid={`${testid}-${k}`}><b>{th}</b>{d && <small>{d}</small>}</button>)}</div>

/* ---------- what each one shows ---------- */
function Siege({ m, run, opt, setOpt }) {
  const st = m?.st, C = SV.CAMP_BY[run.camp], A = SV.ARMY_LAW[run.camp]
  return <><p className="md-say"><b>{C.th}</b>{A.say}</p>
    <Bar v={st ? st.town : 1} max={st ? st.max : 1} c={st && st.town < st.max * 0.5 ? '#b91c1c' : '#15803d'} testid="md-hp">{st ? `เมือง ${Math.max(0, st.town)}/${st.max}` : `เมือง ${SV.paramsOf(run).city} HP`}</Bar>
    <div className="md-steps">{[0, 1, 2].map((d) => { const x = st?.subs.filter((q) => q.day === d), done = x?.length > 0 && (st.day > d || st.over), n = done ? x.reduce((a, q) => a + q.lost, 0) : 0; return <span key={d} data-st={done ? (n ? 'hurt' : 'good') : st && st.day === d && !st.over ? 'now' : ''}><Emo e="pl_moon" size={26} /><b>คืนที่ {d + 1}</b><small>{done ? (n ? `−${n}` : 'ไม่เสียเลย') : `${SV.NIGHT.waves[d]} ระลอก`}</small></span> })}</div>
    {!st && <><Pick name="ความยาก" testid="sg-diff" v={opt.diff} on={(diff) => setOpt({ ...opt, diff })} list={Object.entries(SV.DIFF).map(([k, D]) => [k, D.th])} /><small className="md-note">รางวัลเท่ากันทุกระดับ ระดับเชี่ยวชาญมีธงให้เก็บเพิ่ม</small></>}</>
}
function Boss({ m, run, opt, setOpt }) {
  const st = m?.st, b = MON_BY_ID[run.boss], N = BV.natureOf(run, st || BV.startState()), hp = st ? st.hp : 100, paid = m?.r?.paid || [], left = BV.raidsLeft(todayBkk().slice(0, 7), todayBkk(), m?.phase === 'wait')
  return <><div className="md-boss"><Big n={run.boss} size={108} frames={5} /><div><b>{b?.name}</b><small>ฉายา {BV.PROF_BY[run.profile].th}</small><small className="md-gold">{N.say}</small></div></div>
    <Bar v={hp} max={100} c="#b91c1c" marks={BV.MILESTONES.map((x) => ({ at: 100 - x.at, on: paid.includes(x.at), th: `ลดครบ ${x.at}% ได้ตั๋ว ${x.tickets}` }))} testid="md-hp">HP {hp}/100</Bar>
    <small className="md-note">ทุก 25% ที่ลดได้ รับตั๋ว · เดือนนี้เหลืออีก {left} วัน{st ? ` · สู้ไปแล้ว ${st.raids} ครั้ง` : ''}</small>
    {!st && <Pick name="โหมด" testid="bs-mode" v={opt.mode} on={(mode) => setOpt({ ...opt, mode })} list={Object.entries(BV.MODES).map(([k, M]) => [k, M.th, k === 'standard' ? 'ทีมพลังน้อยก็ตีได้พอสมควร' : 'ตามพลังจริง ปราบได้มีตราให้เก็บ'])} />}</>
}
function Tourney({ m, run, opt, setOpt, prog }) {
  const st = m?.st, slots = TV.passiveSlots(levelOf(prog.xp)), pas = opt.pas
  return <><div className="md-ladder">{run.roster.map((id, k) => { const x = st?.matches[k]; return <span key={k} data-st={x?.over ? (x.result === 'loss' ? 'hurt' : 'good') : m && !st.over && m.d === k ? 'now' : ''}><span className="md-who"><Actor who={TV.NPCS[id].sprite} size={52} face="left" /></span><b>{TV.NPCS[id].th}</b><small>{x?.over ? (x.result === 'win' ? 'ชนะ' : x.result === 'draw' ? 'เสมอ' : 'แพ้') : `แมตช์ ${k + 1}`}</small></span> })}</div>
    {st ? <small className="md-note">รุ่น{TV.BRACKETS[run.bracket].th} · {TV.STYLES[run.style].th} · แพ้แล้วจบรายการ</small> : <>
      <Pick name="รุ่น" testid="tn-br" v={opt.bracket} on={(bracket) => setOpt({ ...opt, bracket })} list={Object.entries(TV.BRACKETS).map(([k, B], i) => [k, B.th, ['คู่ต่อสู้ออกท่าช้า', 'ไวขึ้นนิดหน่อย', 'ไวและแรง', 'เร็วและแรงที่สุด'][i]])} />
      <Pick name="สไตล์" testid="tn-st" v={opt.style} on={(style) => setOpt({ ...opt, style })} list={Object.entries(TV.STYLES).map(([k, S]) => [k, S.th, TV.STYLE_RING[k]])} />
      {slots > 0 && <div className="md-pick" data-testid="tn-passives">{TV.PASSIVE_IDS.map((id) => <button key={id} type="button" aria-pressed={pas.includes(id)} onClick={() => setOpt({ ...opt, pas: pas.includes(id) ? pas.filter((x) => x !== id) : [...pas, id].slice(-slots) })} data-testid={`tn-p-${id}`}><b>{TV.PASSIVES[id].th}</b><small>{TV.PASSIVE_RING[id]}</small></button>)}</div>}
      <small className="md-note">รางวัลเท่ากันทุกรุ่น รุ่นสูงมีธงให้เก็บ{slots ? ` · เลือกท่าติดตัวได้ ${slots}` : ''}</small></>}</>
}
function Trail({ m, run, door, setDoor }) {
  const st = m?.st, M = XV.MAP_BY[run.map], O = XV.OBJECTIVES[run.obj], D = XV.doorsOf(run), open = XV.openDoors(run, st || {}), may = m?.phase === 'play' && XV.mayOpen(st), clues = XV.cluesOf(run, st || {})
  return <><p className="md-say"><b>{M.th}</b>{O.icon} ตามหา{O.th}</p>
    <div className="md-doors">{D.l.map((x) => { const is = st?.done && x === D.right, shut = !open.includes(x) && !is; return <button key={x} type="button" disabled={!may || shut} aria-pressed={door === x} data-st={is ? 'open' : shut ? 'shut' : ''} onClick={() => { sfx('click'); setDoor(door === x ? null : x) }} data-testid={`tr-door-${x}`}><i style={{ backgroundImage: 'url(./sprites/big/doors.png)', backgroundPositionX: `${is ? 66.66 : shut ? 33.33 : door === x ? 100 : 0}%` }} /><b>{M.names[x]}</b></button> })}</div>
    <ul className="md-clues" data-testid="tr-clues">{[0, 1, 2].map((i) => <li key={i} data-on={clues[i] ? 1 : 0}><Emo k="Search" size={18} />{clues[i] || 'ยังไม่มีเบาะแส'}</li>)}</ul>
    <small className="md-note">{!st ? 'ลงดันเจี้ยนวันละรอบเพื่อหาเบาะแส แต่ละข้อปิดประตูผิดหนึ่งบาน' : st.done ? 'พบแล้ว!' : may ? `แตะประตูที่คิดว่าใช่ หรือลงหาเบาะแสเพิ่ม · วันที่ ${Math.min(5, m.d + 1)}/5` : m.phase === 'play' ? `ต้องมีเบาะแสอย่างน้อย 1 ข้อก่อนเปิดประตู · วันที่ ${m.d + 1}/5` : `วันที่ ${Math.min(5, m.d + 1)}/5`}</small></>
}
function Craft({ m, run }) {
  const st = m?.st, l = st?.l || [], face = [...run.order].reduce((a, c) => a + c.charCodeAt(0), 0) % 8
  return <><div className="md-boss"><Big n={`face_buyer_${face}`} size={84} frames={4} /><div><b>{CV.BLADE_TH[run.order]} 3 เล่ม</b><small>{CV.CLIENTS[run.client].th}</small><small className="md-gold">“{CV.WISH[run.client].th}”</small></div></div>
    <div className="md-steps">{[0, 1, 2].map((i) => { const x = l[i]; return <span key={i} data-st={x ? (x.please ? 'good' : 'hurt') : i === l.length && m?.phase === 'play' ? 'now' : ''}><Emo e={{ hammer: '🔨', spear: 'gv/i_spear', twin: 'gv/i_twin', sword: 'gr_weapon1' }[CV.wpOf(run)]} size={30} /><b>{x ? (x.please ? 'ถูกใจ' : x.won === false ? 'ไม่ผ่าน' : 'ส่งได้') : `เล่มที่ ${i + 1}`}</b><small>{x ? (x.carried ? 'จากงานเดิม' : `เกรด ${x.grade}`) : '—'}</small></span> })}</div>
    <small className="md-note">ถูกใจ 3 เล่มได้ Gold{run.client === 'rush' ? ' (ครบใน 3 วัน)' : ''} · 2 เล่มได้ Silver · มีเวลา {st ? Math.max(0, 4 - m.d) : 4} วัน ตีได้วันละ {CV.perDay(run)} เล่ม</small></>
}

const START = { siege: (rpg, o) => rpg.siegeV3Start(o.diff), boss: (rpg, o) => rpg.bossV3Start(o.mode), tourney: (rpg, o) => rpg.tourneyV3Start(o.bracket, o.style, o.pas), trail: (rpg) => rpg.trailV3Start(), craft: (rpg) => rpg.craftV3Start() }
/** the run a new period would give, only to look at */
const peek = (id, f, o) => { const week = weekKey(), tr = progOf(f.act, id).tracks; return id === 'siege' ? SV.newCampaign({ week, diff: o.diff, tr }) : id === 'tourney' ? TV.newTourney({ week, bracket: o.bracket, style: o.style, tr }) : id === 'trail' ? XV.newExpedition({ week, tr }) : id === 'craft' ? CV.newOrder({ week, tr }) : null }
const BODY = { siege: Siege, boss: Boss, tourney: Tourney, trail: Trail, craft: Craft }
const GO = { siege: (m) => `DEFEND · NIGHT ${m.st.day + 1}`, boss: () => 'FIGHT THE BOSS', tourney: (m) => `MATCH ${m.d + 1}`, trail: () => 'DIVE FOR A CLUE', craft: (m) => `FORGE BLADE ${m.st.l.length + 1}` }
const TEAM = { siege: (m) => `ทีมเฝ้าแทน (เมืองเสีย ${SV.nightLoss(m.st, { team: true })} HP)`, boss: 'ทีมสู้แทน (ดาเมจน้อย)', tourney: 'ทีมลงแข่งแทน (เสี่ยงดวง)', trail: 'ทีมหาเบาะแสแทน (ได้ 1 ข้อ)', craft: 'ให้ลูกมือตี (ส่งได้ แต่ไม่ถูกใจ)' }

export function ModeCard({ rpg, id }) {
  const f = rpg.farm || {}, A = ACT_INFO[id], ctx = { today: todayBkk(), week: weekKey() }, prog = progOf(f.act, id)
  const [opt, setOpt] = useState({ diff: 'normal', mode: 'standard', bracket: 'beginner', style: 'offensive', pas: [] }), [play, setPlay] = useState(null), [door, setDoor] = useState(null), [say, setSay] = useState(null), [won, setWon] = useState(null), [sure, setSure] = useState(false)
  const m = MD.modeOf(f, id, ctx), fresh = m.phase === 'new', next = id === 'boss' ? 'บอสตัวใหม่มาวันที่ 1 เดือนหน้า' : 'รอบใหม่มาวันจันทร์'
  const run = m.r?.run || (id === 'boss' ? rpg.bossPeek?.() : peek(id, f, opt)), B = BODY[id], locked = m.phase === 'play' && m.tries >= MD.TRIES
  const go = (d = null) => { if (fresh) { if (!START[id](rpg, opt)) { sfx('error'); return } } const r = rpg.modeLaunch(id, { door: d }); if (!r) { sfx('error'); return } setSay(null); setPlay(r) }
  const back = (x) => { setPlay(null); setDoor(null); setSay(x) }
  const team = () => { setSure(false); if (fresh && !START[id](rpg, opt)) return; const x = rpg.modeTeam(id, { door }); if (x) { sfx('coin'); back(x) } else sfx('error') }
  const claim = () => { const r = rpg.modeClaim(id); setSay(null); if (r) setWon(r) }
  const teamDoor = door == null || XV.openDoors(run, m.st || {}).length === 1
  return <section className="md" data-mode={id} data-ph={m.phase} data-testid={`mode-${id}`}>
    <header><Emo e={A.e} size={34} /><span><b>{A.th}</b><small>{ACT_LINE[id]}</small></span><small className="md-when">{A.when}<br />ได้{A.give}</small></header>
    {m.phase === 'done' ? <p className="md-say" data-testid="md-done"><b>{id === 'boss' ? `ปราบ${MON_BY_ID[run?.boss]?.name || 'บอส'}ได้แล้ว` : 'รอบนี้จบแล้ว'}</b>{next}</p> : run && <B m={fresh ? null : m} run={run} opt={opt} setOpt={setOpt} door={door} setDoor={setDoor} prog={prog} />}
    {say && <div className="md-res" data-testid="md-res"><b>{say.team ? 'ทีมกลับมาแล้ว' : say.fact?.won ? 'ทำได้ดี!' : 'จบวันนี้แล้ว'}</b>{modeSay(say).map((x) => <span key={x}>{x}</span>)}{say.xp > 0 && <small>ความชำนาญ +{say.xp} · ตราอัปเกรด +{say.tk}</small>}</div>}
    {m.phase === 'claim' && <button type="button" className="px-btn ready md-go" onClick={claim} data-testid={`md-claim-${id}`}><Emo e="🎁" size={24} /> รับรางวัล</button>}
    {(fresh || m.phase === 'play') && !locked && <button type="button" className="px-btn ready md-go" onClick={() => go(door)} data-testid={`md-play-${id}`}>{fresh ? 'START' : door != null ? 'OPEN THIS DOOR' : GO[id](m)}</button>}
    {locked && <small className="md-note" data-testid="md-locked">วันนี้ออกกลางเกมครบ {MD.TRIES} ครั้งแล้ว ให้ทีมไปแทนได้</small>}
    {m.phase === 'play' && teamDoor && <button type="button" className="md-team" onClick={() => (sure ? team() : setSure(true))} onBlur={() => setSure(false)} data-testid={`md-team-${id}`}>{sure ? 'แตะอีกครั้งเพื่อยืนยัน' : door != null ? 'ทีมเปิดประตูสุดท้ายแทน' : typeof TEAM[id] === 'function' ? TEAM[id](m) : TEAM[id]}</button>}
    {m.phase === 'wait' && <small className="md-note" data-testid="md-wait"><Emo e="⏳" size={16} /> วันนี้เล่นแล้ว พรุ่งนี้มาต่อ</small>}
    {play && <ModePlay rpg={rpg} run={play} onDone={back} />}
    {won && <ModeReward id={id} r={won} onClose={() => setWon(null)} />}
  </section>
}
const WHY = { boss: (r) => [r.down ? 'ปราบบอสของเดือนนี้ได้แล้ว!' : 'ดาเมจจากทุกเครื่องรวมกันแล้ว', `ถึงหลักชัย ${r.due.map((x) => `${x.at}%`).join(' ')}`], siege: (r) => [`เมืองเหลือ ${Math.max(0, r.st.town)}/${r.st.max}`, ...(r.flags || []).map((x) => `${SV.FLAGS[x].icon} ธงใหม่: ${SV.FLAGS[x].th}`)], tourney: (r) => [`ชนะ ${r.st.wins} จาก 4 แมตช์`, ...(r.flag ? [`ธงใหม่: แชมป์รุ่น${TV.BRACKETS[r.flag].th}`] : [])], trail: (r) => [r.st.done ? `พบสมบัติในวันที่ ${r.st.day + 1}` : 'หมดเวลาก่อนพบสมบัติ'], craft: (r) => [r.st.mode ? `ลูกค้าถูกใจ ${r.st.good} จาก 3 เล่ม${r.st.late ? ' แต่ส่งช้าไป' : ''}` : 'ส่งงานแล้ว'] }
function ModeReward({ id, r, onClose }) {
  return <div className="md-over"><ResultSheet outcome={r.medal ? 'win' : 'partial'} title={ACT_INFO[id].th} medal={r.medal && MEDAL_NAME[r.medal]} why={WHY[id](r)} reward={[`🎟️ ตั๋ว +${r.added}${r.over ? ` (เกินเพดานสัปดาห์ ${r.over})` : ''}`, `📦 วัสดุ +${r.mats}`]} progress={r.xp != null ? { xp: r.xp, tk: r.tk, over: r.xpOver, levelUp: r.levelUp } : undefined} onClose={onClose}>{id === 'craft' && r.medal && <RuneEngrave />}</ResultSheet></div>
}

/** the upgrades and the records of a mode, folded on the game's page */
export function ModeExtras({ rpg, id }) {
  const [on, setOn] = useState(null), f = rpg.farm || {}, prog = progOf(f.act, id), wk = weekKey(), week = f.act?.week?.[id]?.wk === wk ? f.act.week[id] : { xp: 0, tk: 0 }, A = ACT_INFO[id], flip = (k) => { sfx('click'); setOn(on === k ? null : k) }
  return <div className="md-ex" data-testid={`md-ex-${id}`}>
    <button type="button" aria-expanded={on === 'up'} onClick={() => flip('up')} data-testid={`md-up-${id}`}><Emo e={A.e} size={26} /><span><b>{A.th} Upgrades</b><small>ความชำนาญ Lv {levelOf(prog.xp)} · ตรา {prog.tokens}</small></span></button>
    <button type="button" aria-expanded={on === 'rec'} onClick={() => flip('rec')} data-testid={`md-rec-${id}`}><Emo e="📚" size={26} /><span><b>{A.th} Records</b><small>ธง เหรียญ และสถิติที่เก็บไว้</small></span></button>
    {on === 'up' && <div className="lq md-sheet"><UpgradeTree game={id} prog={prog} week={week} activeRun={!!MD.runOf(f, id) && id !== 'boss'} onUpgrade={(t) => rpg.actUpgradeTrack(id, t)} /></div>}
    {on === 'rec' && <Records id={id} prog={prog} />}
  </div>
}
const M3 = ['', '🥉', '🥈', '🥇']
function Records({ id, prog }) {
  const l = { siege: () => SV.CAMPAIGNS.map((c) => [c.id, c.th, M3[prog.best?.[c.id] || 0], (prog.flags?.[c.id] || []).map((k) => SV.FLAGS[k]?.icon).join('')]), boss: () => BV.PROFILES.map((p) => [p.id, p.th, prog.best?.[p.id] ? '🏆' : '', prog.best?.[p.id] ? `ปราบใน ${prog.best[p.id]} วัน` : '']), tourney: () => TV.NPC_IDS.map((n) => [n, TV.NPCS[n].th, prog.best?.[n] ? '⚔️' : '', prog.best?.[n] ? `ชนะ ${prog.best[n]} ครั้ง` : '']), trail: () => XV.MAPS.map((x) => [x.id, x.th, prog.masteryByContent?.[x.id] ? '💎' : '', prog.masteryByContent?.[x.id] ? `พบ ${prog.masteryByContent[x.id]} ครั้ง` : '']), craft: () => CV.ORDERS.map((o) => [o.id, CV.BLADE_TH[o.id], M3[prog.best?.[o.id] || 0], '']) }[id]()
  return <div className="md-rec" data-testid={`md-book-${id}`}>
    {id === 'siege' && <p>{Object.values(SV.FLAGS).map((F) => <span key={F.th}><EmoText text={F.icon} size={16} /> <b>{F.th}</b> {F.how}</span>)}</p>}
    {id === 'tourney' && <p>{Object.entries(TV.BRACKETS).map(([k, B]) => <span key={k} data-off={prog.flags?.[k] ? 0 : 1}><Emo e="🏆" size={16} /> แชมป์รุ่น{B.th}</span>)}</p>}
    {id === 'boss' && Object.keys(prog.badges || {}).length > 0 && <p>{Object.entries(prog.badges).map(([mo, p]) => <span key={mo}><Emo e="🏅" size={16} /> {mo} ปราบ{BV.PROF_BY[p]?.th}ในโหมดท้าทาย</span>)}</p>}
    <div>{l.map(([k, th, e, t]) => <span key={k} data-off={e || t ? 0 : 1}><b>{th}</b><small>{e || t ? <EmoText text={`${e} ${t}`} size={16} /> : 'ยังไม่เคย'}</small></span>)}</div>
  </div>
}
