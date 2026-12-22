/**
 * The Digital Gate game (owner 22 Dec 2026), LifeQuest style over V42's story, enemies and formulas. Starts empty: a
 * Digimon must be plugged in from the book first. Chapters, bosses and secrets are shown only once reached.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Mon, Bar, Loot, itemIcon, USE_TH } from './shared'
import { Emo } from '../px'
import { Portrait } from '../RpgBits'
import { useGame } from './useGame'
import GateSheet from './GateSheet'
import FieldScene from './FieldScene'
import Battle from './Battle'
import AreaTask from './AreaTask'
import Town from './Town'
import Power from './Power'
import * as G from '../../lib/dg/game'
import { timeline } from '../../lib/dg/book'
import { sfx } from '../../lib/sfx'
import { pushTheme } from '../../lib/music'
import { floatText, rewardPop, banner } from '../../lib/juice'
import * as fx from '../../lib/fx'

const VIEWS = [['road', '🧭 เดินทาง'], ['power', '⚔️ พลัง'], ['town', '🏘️ เมือง'], ['ask', '📮 คำขอ'], ['bag', '🎒 กระเป๋า']]
const ATTR = { Vaccine: 'Vaccine', Data: 'Data', Virus: 'Virus', Free: 'Free' }
const CYCLE_TH = ['ปกติ', 'ท้าทาย I', 'ท้าทาย II', 'ท้าทาย III']

export default function GameTab({ ctx, goDevices, plugDevice, clearPlug }) {
  const { book, img, mine, models } = ctx
  const { world, game: g, update, err, sync } = useGame({ mine, models })
  const [view, setView] = useState('road'), [plug, setPlug] = useState(!!plugDevice), [story, setStory] = useState(null), [result, setResult] = useState(null)
  const [run, setRun] = useState(null) // walking an area: { i, crystals, beaten, x, talk?, task?, fight? }
  const card = useRef(null)
  const byId = useMemo(() => Object.fromEntries(mine.lives.map((l) => [l.id, l])), [mine.lives])

  const fighting = !!run?.fight
  const walking = !!run
  useEffect(() => pushTheme(fighting ? 'battle' : walking ? 'field' : 'town'), [fighting, walking])
  if (err) return <div className="dg-load"><b>เปิดประตูไม่ได้</b><small>{err}</small></div>
  if (!world || !g) return <div className="dg-load" data-testid="dg-game-load"><b>กำลังต่อสัญญาณ…</b></div>

  const { prof, areas, zones, bosses, cast, items, drops } = world
  const life = byId[g.partner], cur = life && timeline(life).at(-1)?.data.key, field = life && G.fieldForm(life, prof)
  const team = life ? G.teamOf(g, mine.lives, prof) : [], lv = G.levelOf(g.xp[g.partner])
  const sha = book.art(field || cur), name = book.byKey[cur]?.name || cur

  const onPlug = (id) => {
    const had = g.partner && g.partner !== id ? book.byKey[timeline(byId[g.partner] || {}).at(-1)?.data.key]?.name : null, firstTime = !g.partner
    update((x) => G.plugIn(x, id)) // this week's requests are made by useGame once the book has refreshed
    setPlug(false); clearPlug(); sfx('levelup'); fx.rays({ x: innerWidth / 2, y: innerHeight * 0.4 }, { color: '#7ff3e0', r: 320, life: 1500 })
    banner('ประตูเปิดแล้ว', { sub: had ? `${had} ย้ายไปเดินเล่นในเมือง` : 'คู่หูก้าวเข้าสู่ Digital Gate', tone: 'blue', at: document.body, ms: 1700 })
    if (firstTime && !g.seen.includes('open')) setTimeout(() => setStory('open'), 1700)
  }
  const gateSheet = plug && <GateSheet ctx={ctx} gated={g.gated} device={plugDevice} onPlug={onPlug} onClose={() => { setPlug(false); clearPlug() }} goDevices={goDevices} />

  /* ----- walking ----- */
  const solo = !field
  const enter = (i, passed) => { if (!passed && !G.canWalk(g, i, !solo)) return; const ch = G.chapterOf(i); update((x) => G.arrive(x, i)); setRun({ i, crystals: [], beaten: [], x: null }); sfx('open'); if (!g.seen.includes('open')) setStory('open'); else if (i % 5 === 0 && !g.seen.includes(`ch${ch}`)) setStory(`ch${ch}`) }
  const area = run && areas[run.i], ch = run ? G.chapterOf(run.i) : 0, boss = run && bosses[ch - 1]
  const foes = run ? area.enemies.split(' ').map((id) => cast[id]).filter(Boolean) : []
  const last = run && run.i % 5 === 4
  const exit = () => {
    if (run.crystals.length < 3) return { ok: false, why: 'เก็บผลึกให้ครบก่อน', th: 'ประตูไปต่อ', boss: last }
    if (run.i % 5 === 2 && !g.quests.includes(area.questData.id)) return { ok: false, why: `ทำงาน "${area.questData.title}" ก่อน ประตูถึงจะเปิด`, th: 'ประตูไปต่อ' }
    if (solo && last) return { ok: false, why: 'บอสรออยู่หลังประตูนี้ ต้องมีคู่หูก่อนถึงจะท้าได้', th: 'ประตูบอส', boss: true }
    if (solo && run.i % 5 === 3) return { ok: true, th: 'ย่องผ่านไป' }
    if (run.i % 5 === 3 && run.beaten.length < foes.length) return { ok: false, why: 'ผู้เฝ้าทางยังอยู่ ต้องชนะทั้งคู่', th: 'ประตูไปต่อ' }
    return { ok: true, th: last ? `ท้าบอส ${g.clear >= ch ? 'อีกครั้ง' : ''}` : 'เดินทางต่อ', boss: last }
  }
  const leaveArea = () => {
    if (last) { setRun({ ...run, fight: { enemies: [boss] }, x: 1480 }); return }
    if (!(solo && run.i % 5 >= 3)) update((x) => G.passArea(x, run.i)) // the guardians still stand: a partner must beat them later
    enter(run.i + 1, true)
  }
  const won = (enemies) => {
    const enemy = enemies[0], c = +enemy.area.slice(1, 3)
    let w = null
    for (const e of enemies) {
      const r = G.win(w ? w.g : g, { enemy: e, ch: c, team, lives: mine.lives, prof, drop: drops[e.id] })
      if (w) { const loot = { ...w.loot }; for (const k in r.loot) loot[k] = (loot[k] || 0) + r.loot[k]; w = { ...r, loot, xp: w.xp + r.xp, coins: w.coins + r.coins, ups: [...w.ups, ...r.ups], requests: [...w.requests, ...r.requests] } } else w = r
    }
    update(() => w.g)
    setResult({ ...w, enemy, ch: c, before: lv, after: G.levelOf(w.g.xp[g.partner]) })
    if (w.ups.length) sfx('levelup')
    if (enemy.kind === 'Monster') setRun({ ...run, fight: null, beaten: [...run.beaten, ...run.fight.i] })
    else setRun(null)
  }
  const fight = run?.fight || null
  if (fight) return <Battle world={world} game={g} team={team} enemies={fight.enemies} ch={fight.ch || ch} zone={zones[(fight.ch || ch) - 1]} book={book} img={img} onTiming={(v) => update((x) => ({ ...x, timing: v }))} onWin={() => won(fight.enemies)} onExit={() => setRun(fight.solo ? null : { ...run, fight: null })} />

  const npcId = area && area.encounter.split(' ').find((x) => x.startsWith('N')), npc = npcId && cast[npcId]
  if (run) return (
    <div className="dg-fieldwrap">
      <FieldScene key={run.i} area={area} zone={zones[ch - 1]} img={img} partner={solo ? null : { sha }} npc={npc} foes={foes} beaten={run.beaten} job={area.questData.title} jobDone={g.quests.includes(area.questData.id)} exit={exit()}
        crystals={run.crystals} setCrystals={(c) => { setRun((r) => ({ ...r, crystals: c })); if (solo && c.length === 3) { const r = G.forage(g, run.i); if (r.got) { update((x) => G.forage(x, run.i).g); setTimeout(() => rewardPop({ title: 'เก็บผลึกครบ', items: [{ e: itemIcon(r.got), v: `${items[r.got]?.name || r.got} ×1` }] }), 350) } } }} startX={run.x}
        onBump={solo ? (i) => update((x) => G.mark(x, `foe:${foes[i].id}`)) : null}
        onFight={(i, x) => setRun((r) => ({ ...r, x: Math.max(90, x - 120), fight: run.i % 5 === 3 && !r.beaten.length ? { enemies: foes, i: foes.map((_, n) => n) } : { enemies: [foes[i]], i: [i] } }))} onTalk={() => { sfx('tap'); setStory(`npc:${npcId}`); update((y) => G.mark(y, npcId)) }} onJob={() => setRun({ ...run, task: true })} onExit={leaveArea} onLeave={() => setRun(null)} />
      <p className="dg-muted dg-hint">แตะพื้นเพื่อเดิน แตะที่ตัวเองหรือ ⤒ เพื่อกระโดด · คีย์บอร์ด ← → Space E · กระโดดข้ามศัตรูได้</p>
      {run.task && <AreaTask area={area} index={run.i} first={run.taskFirst} onDone={() => { const first = !g.quests.includes(area.questData.id); setRun((r) => ({ ...r, taskFirst: first })); update((x) => G.questDone(x, area.questData.id).g) }} onClose={() => setRun((r) => ({ ...r, task: false }))} />}
      <Overlays {...{ story, setStory, result, setResult, world, g, update, items, book, img, name }} />
    </div>
  )

  /* ----- hub ----- */
  const useOn = (id, el) => { const n = G.useItem(g, id, g.partner); if (!n) { sfx('error'); return } update(() => n); sfx('magic'); fx.heal(card.current); floatText(el, USE_TH[id], { size: 14 }) }
  const ready = (g.week?.list || []).filter((r) => !r.done && r.n >= r.goal).length + Object.keys(g.line).filter((m) => { const s = G.lineSteps(m, prof)[g.line[m].step]; return s && g.line[m].n >= s.goal }).length
  if (!life) return (
    <div className="dg-hub" data-testid="dg-solo">
      <section className="dg-partner dg-alone">
        <div className="dg-portal" aria-hidden="true" /><Portrait sprite="hero" size={96} />
        <div className="dg-pinfo"><small className="dg-muted">เดินทางคนเดียว</small><b>ประตูเปิดให้คุณเข้าไปเดินได้แล้ว</b>
          <span>สำรวจบทแรก คุยกับชาวเมือง เก็บผลึกและวัสดุได้เลย ส่วนการสู้และเส้นทางต่อจากนั้นรอคู่หูจากเครื่องของคุณ</span>
          <span className="dg-row"><span className="dg-lootchip" data-testid="dg-coins">◆ {g.coins}</span>{Object.entries(g.bag).filter(([k, n]) => n && /^M/.test(k)).map(([k, n]) => <span key={k} className="dg-lootchip"><Emo e={itemIcon(k)} size={16} /> {n}</span>)}</span></div>
        <div className="dg-pside"><button type="button" className="dg-btn" onClick={() => setPlug(true)} data-testid="dg-plug">🌀 เสียบคู่หู</button></div>
      </section>
      <button type="button" className="dg-btn gold big" onClick={() => enter(Math.min(G.SOLO_AREAS - 1, g.area))} data-testid="dg-go">▶ ออกเดิน · {areas[Math.min(G.SOLO_AREAS - 1, g.area)].location}</button>
      <div className="dg-areas dg-soloareas">{areas.slice(0, G.SOLO_AREAS).map((a, i) => <button key={a.area} type="button" className="dg-area" onClick={() => enter(i)} data-testid="dg-area"><b>{i + 1}. {a.location}</b><small>{g.quests.includes(a.questData.id) ? '✓ ' : '○ '}{a.questData.title}</small><small>{i === 4 ? '🚪 ประตูบอส รอคู่หู' : i === 3 ? '⚠ มีผู้เฝ้าทาง ย่องผ่านได้' : g.claims[`F${i}`] === G.day() ? '💠 วันนี้เก็บแล้ว' : '💠 มีวัสดุให้เก็บ'}</small></button>)}</div>
      <h4>ตัวที่เคยเจอในบทแรก</h4>
      <div className="dg-foebook" data-testid="dg-foebook">{[...new Set(areas.slice(0, G.SOLO_AREAS).flatMap((a) => a.enemies.split(' ')))].map((id) => cast[id]).filter(Boolean).map((f) => { const ok = g.seen.includes(`foe:${f.id}`); return <span key={f.id} data-on={ok ? 1 : 0}><Mon sha={f.sha256} img={img} size={58} still /><small>{ok ? book.byKey[f.key]?.name || f.name : '???'}</small></span> })}</div>
      <Town ctx={ctx} world={world} game={g} onSquad={() => {}} onPartner={onPlug} onTalk={() => sfx('tap')} />
      {gateSheet}
      <Overlays {...{ story, setStory, result, setResult, world, g, update, items, book, img, name: 'คุณ' }} />
    </div>
  )
  return (
    <div className="dg-hub" data-testid="dg-hub">
      <section className="dg-partner" ref={card} data-testid="dg-partner">
        <div className="dg-portal" aria-hidden="true" /><Mon sha={book.art(cur)} img={img} size={104} right />
        <div className="dg-pinfo"><small className="dg-muted">คู่หูตอนนี้</small><b data-testid="dg-partner-name">{name}</b>
          <span className="dg-pstat">Lv.{lv.L} <Bar v={lv.into} max={lv.need} color="#fde047" /> <small>{lv.need ? `${lv.into}/${lv.need}` : 'เต็ม'}</small></span>
          <span className="dg-row"><span className="dg-lootchip">❤ ผูกพัน {G.bondLevel(g.bond[g.partner])}/5</span><span className="dg-lootchip">⚾ ฝึก {g.train[g.partner] || 0}/5</span><span className="dg-lootchip">🛡 เกราะ {g.gear[g.partner] || 0}/5</span>{field && <span className="dg-lootchip">⚔️ พลัง {G.powerOf(G.statsOf(world.gate, team[0], G.teamBond(team, prof)))}</span>}{field && G.focusLeft(g, g.partner) > 0 && <button type="button" className="dg-lootchip hot" onClick={() => setView('power')} data-testid="dg-points">✦ แต้มฝึก {G.focusLeft(g, g.partner)}</button>}</span>
          {!field && <span className="dg-msg" data-testid="dg-baby">ยังเด็กเกินไปที่จะสู้ คุณเดินสำรวจบทแรกคนเดียวได้ เลี้ยงในเครื่องต่ออีกหน่อย หรือเรียกตัวอื่นจากเมืองมา</span>}
          {team.length > 1 && <small className="dg-muted">ทีม: {team.slice(1).map((u) => prof[u.key].name).join(' · ')}</small>}
        </div>
        <div className="dg-pside"><span className="dg-lootchip" data-testid="dg-coins">◆ {g.coins}</span><button type="button" className="dg-btn gold" onClick={() => setPlug(true)} data-testid="dg-plug">🌀 เสียบตัวใหม่</button><small className={sync === 'offline' ? 'dg-warn' : 'dg-muted'} data-testid="dg-sync">{{ ok: '☁️ บันทึกแล้ว', saving: '☁️ กำลังบันทึก…', offline: '📴 เก็บในเครื่องไว้ก่อน' }[sync]}</small></div>
      </section>
      <nav className="dg-tabs dg-views">{VIEWS.map(([id, th]) => <button key={id} type="button" className={`dg-tab ${view === id ? 'on' : ''}`} onClick={() => setView(id)} data-testid={`dg-view-${id}`}>{th}{id === 'ask' && ready > 0 ? ` (${ready})` : ''}</button>)}</nav>

      {view === 'road' && <Road {...{ world, g, update, enter, field, setStory, img }} onSecret={(b) => setRun({ i: g.at, crystals: [], beaten: [], fight: { enemies: [b], solo: true, ch: +b.area.slice(1, 3) } })} />}
      {view === 'power' && <Power {...{ world, g, update, team, book, img }} />}
      {view === 'town' && <Town ctx={ctx} world={world} game={g} onSquad={(id) => update((x) => G.toggleSquad(x, id))} onPartner={onPlug} onTalk={(id, el) => { const r = G.talk(g, id); if (r.up) { update(() => r.g); sfx('heal'); floatText(el, 'ผูกพัน +1', { color: '#fda4af' }); fx.heal(el) } else { sfx('tap'); floatText(el, 'วันนี้คุยกันแล้ว', { color: '#e2e8f0', size: 14 }) } }} />}
      {view === 'ask' && <Asks {...{ g, update, prof, models, items, mine, life }} />}
      {view === 'bag' && <Bag {...{ g, update, items, useOn, name, bosses }} />}
      {gateSheet}
      <Overlays {...{ story, setStory, result, setResult, world, g, update, items, book, img, name }} />
    </div>
  )
}

/* ---------- story and result sheets ---------- */
function Overlays({ story, setStory, result, setResult, world, g, update, items, book, img, name }) {
  if (result && !story) {
    const r = result, next = () => { setResult(null); if (r.enemy.kind !== 'Monster') setStory(`end:${r.enemy.id}`) }
    return <div className="dg-sheet" role="dialog" aria-label="ผลการต่อสู้" data-testid="dg-result"><div className="dg-sheet-in dg-center">
      <b className="dg-big">ชนะ {book.byKey[r.enemy.key]?.name || r.enemy.name}!</b>
      <p>{name} EXP +{r.xp}</p><span className="dg-pstat">Lv.{r.after.L} <Bar v={r.after.into} max={r.after.need} color="#fde047" h={12} /></span>
      {r.after.L > r.before.L && <p className="dg-ok" data-testid="dg-levelup">เลเวลอัป! Lv.{r.before.L} → Lv.{r.after.L}</p>}
      <Loot got={{ ...(r.coins ? { coins: r.coins } : {}), ...r.loot }} items={items} />
      {!Object.keys(r.loot).length && <p className="dg-muted">ของจากตัวนี้รับไปแล้ววันนี้ พรุ่งนี้มีใหม่ · EXP ได้ทุกครั้ง</p>}
      {r.requests.length > 0 && <p className="dg-ok">📮 มีคำขอที่ทำครบแล้ว ไปรับรางวัลได้</p>}
      <button type="button" className="dg-btn gold big" onClick={next} data-testid="dg-result-ok">ไปต่อ</button>
    </div></div>
  }
  if (!story) return null
  const S = scene(story, world), close = () => { setStory(null); if (story === 'open') { update((x) => G.mark(x, 'open')) } else if (!story.startsWith('npc:')) update((x) => G.mark(x, story)) }
  if (!S) return null
  return <div className="dg-sheet" role="dialog" aria-label={S.title} data-testid="dg-story"><div className="dg-sheet-in">
    <div className="dg-sheet-head">{S.sha && <Mon sha={S.sha} img={img} size={76} />}<div><b>{S.title}</b>{S.sub && <small className="dg-muted">{S.sub}</small>}</div></div>
    {S.body.map((x, i) => (x.say ? <p key={i} className="dg-say">{x.say}</p> : <p key={i}>{x.p}</p>))}
    <div className="dg-actions"><button type="button" className="dg-btn gold" onClick={close} data-testid="dg-story-ok">{story === 'open' ? 'ก้าวเข้าไป' : 'ต่อไป'}</button></div>
  </div></div>
}
/** a story moment by id: open · ch<n> · end:<bossId> · npc:<id> */
function scene(id, w) {
  if (id === 'open') return { title: 'ตั๋วสองใบ', body: w.opening }
  if (id.startsWith('ch')) { const n = +id.slice(2), b = w.bosses[n - 1]; return { title: `บทที่ ${n} · ${b.title}`, sub: w.zones[n - 1].ambient, body: [{ p: b.story }] } }
  if (id.startsWith('npc:')) { const c = w.cast[id.slice(4)]; return c && { title: c.name, sub: c.job, sha: c.sha256, body: [{ say: c.talk }, { p: c.act }] } }
  if (id.startsWith('end:')) { const b = w.bosses.find((x) => x.id === id.slice(4)); return b && { title: b.title, sub: b.ending, sha: b.sha256, body: [{ p: b.kind === 'Secret' ? 'ความทรงจำลับถูกเก็บลงสมุดเดินทางแล้ว' : b.after }] } }
  return null
}

/* ---------- the road ---------- */
function Road({ world, g, update, enter, field, setStory, img, onSecret }) {
  const { areas, bosses, zones } = world
  const chNow = G.chapterOf(Math.min(59, g.area)), [open, setOpen] = useState(chNow)
  const secrets = bosses.slice(12).filter((b) => G.secretOpen(g, b) || g.secret.includes(b.id))
  return <div data-testid="dg-road">
    <button type="button" className="dg-btn gold big" disabled={!G.canWalk(g, Math.min(59, g.area), !!field)} onClick={() => enter(Math.min(59, g.area))} data-testid="dg-go">▶ ไปต่อ · บทที่ {chNow} {areas[Math.min(59, g.area)].location}</button>
    {g.clear >= 12 && <div className="dg-row"><small className="dg-muted">ความยากของบอส</small>{CYCLE_TH.slice(0, g.cycleMax + 1).map((t, i) => <button key={t} type="button" className={`dg-chip sm ${g.cycle === i ? 'on' : ''}`} onClick={() => update((x) => ({ ...x, cycle: i }))}>{t}</button>)}</div>}
    <div className="dg-chapters">{bosses.slice(0, 12).map((b, n) => {
      const c = n + 1, known = c <= chNow, done = g.clear >= c
      if (!known) return c === chNow + 1 ? <div key={c} className="dg-chapter locked"><b>??? บทต่อไปรออยู่</b><span>{c < 12 ? `ยังมีอีก ${12 - chNow} บท` : 'บทสุดท้าย'}</span></div> : null
      return <div key={c} className={`dg-chapter ${done ? 'done' : 'now'}`} data-testid="dg-chapter" style={{ borderColor: zones[n].colors[2] }}>
        <button type="button" className="dg-chhead" onClick={() => setOpen(open === c ? 0 : c)}><b>บทที่ {c} · {b.title}</b><span>{done ? '✓ ผ่านแล้ว' : 'กำลังเดินทาง'} · พื้นที่ Lv.{G.areaLevel(c)}</span></button>
        {open === c && <div className="dg-areas">{areas.slice(n * 5, n * 5 + 5).map((a, k) => { const i = n * 5 + k, ok = G.canEnter(g, i) || (!field && i < G.SOLO_AREAS); return <button key={a.area} type="button" className="dg-area" disabled={!G.canWalk(g, i, !!field)} onClick={() => enter(i)} data-testid="dg-area"><b>{ok ? a.location : '???'}</b><small>{ok ? `${g.quests.includes(a.questData.id) ? '✓' : '○'} ${a.questData.title}${k === 4 ? ' · BOSS' : ''}` : 'ยังไปไม่ถึง'}</small></button> })}
          <button type="button" className="dg-btn sm" onClick={() => setStory(`ch${c}`)}>อ่านเรื่องบทนี้</button>{done && <button type="button" className="dg-btn sm" onClick={() => setStory(`end:${b.id}`)}>ตอนจบบท</button>}</div>}
      </div>
    })}</div>
    {secrets.length > 0 && <><h4>ความทรงจำลับ</h4><div className="dg-areas">{secrets.map((b) => <button key={b.id} type="button" className="dg-area secret" disabled={!field} onClick={() => onSecret(b)} data-testid="dg-secret"><Mon sha={b.sha256} img={img} size={52} still /><b>{b.title}</b><small>{g.secret.includes(b.id) ? '✓ เคยชนะ' : 'รอผู้กล้า'} · ใช้เลเวลจริงของคู่หู</small></button>)}</div></>}
  </div>
}

/* ---------- requests ---------- */
function Asks({ g, update, prof, models, items, mine, life }) {
  const model = life.model, owned = new Set(mine.devices.map((d) => d.model))
  const lines = Object.keys(models).filter((m) => owned.has(m) || g.line[m]).sort((a, b) => (b === model) - (a === model))
  const more = Object.keys(models).length - lines.length
  const want = (r) => (r.t === 'model' ? `พาตัวจากเครื่อง ${models[r.v] || r.v} มา` : r.t === 'attr' ? `ใช้คู่หูสาย ${ATTR[r.v]}` : r.t === 'stage' ? `ใช้คู่หูร่าง ${r.v}` : 'คู่หูตัวไหนก็ได้')
  const todo = (r) => `${r.kind === 'boss' ? 'ชนะบอส' : 'ชนะ'} ${r.goal} ครั้ง`
  const pay = (r, el) => { if (!r) return; update(() => r.g); rewardPop({ title: 'คำขอสำเร็จ!', items: Object.entries(r.got).map(([k, v]) => ({ e: itemIcon(k), v: `${k === 'coins' ? 'เศษแสง' : items[k]?.name || k} ×${v}` })) }); fx.sparkle(el, {}) }
  return <div data-testid="dg-asks">
    <h4>คำขอประจำสัปดาห์ <span className="dg-muted">เปลี่ยนทุกวันจันทร์ · ครบทั้งหมดได้แกนแสงเพิ่ม 1</span></h4>
    {(g.week?.list || []).map((r, i) => { const fit = life && G.fieldForm(life, prof) && G.fits(r, prof[G.fieldForm(life, prof)]); return <div key={i} className={`dg-ask ${r.done ? 'done' : ''}`} data-testid="dg-ask" data-t={r.t}><div><b>{want(r)}</b><small>{todo(r)} · <Emo e="◆" size={12} /> {r.coins} + {items[r.item]?.name}{!r.done && <span className={fit ? 'dg-ok' : 'dg-muted'}> · {fit ? 'คู่หูตอนนี้ตรงเงื่อนไข' : 'ต้องเปลี่ยนคู่หู'}</span>}</small><Bar v={r.n} max={r.goal} color="#7ff3e0" /></div>{r.done ? <span className="dg-ok">✓</span> : <button type="button" className="dg-btn gold" disabled={r.n < r.goal} onClick={(e) => pay(G.claimWeek(g, i), e.currentTarget)}>{r.n}/{r.goal}</button>}</div> })}
    <h4>สายเครื่อง <span className="dg-muted">แต่ละรุ่นมี 5 ขั้น ทำได้เฉพาะตัวที่เลี้ยงจากรุ่นนั้น</span></h4>
    {lines.map((m) => { const st = g.line[m] || { step: 0, n: 0 }, steps = G.lineSteps(m, prof), s = steps[st.step]; return <div key={m} className={`dg-ask ${s ? '' : 'done'}`} data-testid="dg-line-ask"><div><b>{models[m]} <span className="dg-pips">{steps.map((_, i) => <i key={i} className={i < st.step ? 'on' : ''} />)}</span></b>{s ? <><small>ใช้ร่าง {s.stage} ขึ้นไป · {todo(s)} · ◆ {s.coins}{s.rx ? ` + แกนแสง ${s.rx}` : ''}</small><Bar v={st.n} max={s.goal} color="#fde047" /></> : <small className="dg-ok">ครบทั้งสายแล้ว 🏅</small>}</div>{s && <button type="button" className="dg-btn gold" disabled={st.n < s.goal} onClick={(e) => pay(G.claimLine(g, m, prof), e.currentTarget)}>{st.n}/{s.goal}</button>}</div> })}
    {more > 0 && <p className="dg-muted">อีก {more} รุ่นจะขึ้นที่นี่เมื่อคุณลงทะเบียนเครื่องรุ่นนั้น</p>}
  </div>
}

/* ---------- bag, workshop, shop ---------- */
function Bag({ g, update, items, useOn, name, bosses }) {
  const mats = Array.from({ length: 12 }, (_, i) => i + 1).filter((c) => g.bag[G.matOf(c)] > 0)
  const [ch, setCh] = useState(null), c = mats.includes(ch) ? ch : mats[0], have = c ? g.bag[G.matOf(c)] : 0
  const troph = Object.keys(g.bag).filter((k) => /^T/.test(k))
  const make = (id, el) => { const n = G.craft(g, c, id); if (!n) return; update(() => n); sfx('build'); fx.sparkle(el, {}) }
  return <div data-testid="dg-bag">
    <h4>ใช้กับ {name}</h4>
    <div className="dg-itemgrid">{['U1', 'U2', 'U4', 'U3', 'RX'].map((id) => { const need = G.itemCost(g, id, g.partner), n = g.bag[id] || 0; return <button key={id} type="button" className="dg-item" disabled={!need || n < need} onClick={(e) => useOn(id, e.currentTarget)} data-testid={`dg-use-${id}`}><Emo e={itemIcon(id)} size={26} /><b>{items[id].name} ×{n}</b><small>{need ? `${USE_TH[id]}${need > 1 ? ` (ใช้ ${need})` : ''}` : 'เต็มแล้ว'}</small></button> })}</div>
    <h4>โต๊ะประกอบ</h4>
    {!mats.length ? <p className="dg-muted">วัสดุได้จากการชนะศัตรูในแต่ละบท</p> : <><div className="dg-row">{mats.map((m) => <button key={m} type="button" className={`dg-chip sm ${m === c ? 'on' : ''}`} onClick={() => setCh(m)}><Emo e={itemIcon(G.matOf(m))} size={16} /> {items[G.matOf(m)].name} ×{g.bag[G.matOf(m)]}</button>)}</div>
      <div className="dg-itemgrid">{G.RECIPES.map((r) => { const own = r.id === 'medal' && g.medals.includes(G.medalOf(c)); return <button key={r.id} type="button" className="dg-item" disabled={own || have < r.n} onClick={(e) => make(r.id, e.currentTarget)} data-testid={`dg-craft-${r.id}`}><Emo e={r.id === 'medal' ? '🏅' : itemIcon(r.id)} size={26} /><b>{r.id === 'medal' ? `เหรียญบท ${c}` : r.id === 'coins' ? 'เศษแสง 2' : items[r.id].name}</b><small>{own ? 'มีแล้ว' : `ใช้ ${r.n} ชิ้น`}</small></button> })}</div></>}
    <h4>ร้านชุมทาง <span className="dg-muted">ของแต่งเมือง ไม่มีผลกับการต่อสู้</span></h4>
    <div className="dg-itemgrid">{G.GOODS.map((x) => { const own = g.shop.includes(x.id); return <button key={x.id} type="button" className="dg-item" disabled={own || g.coins < x.c} onClick={() => { const n = G.buy(g, x.id); if (n) { update(() => n); sfx('coin') } }}><Emo e={x.e} size={26} /><b>{x.th}</b><small>{own ? 'อยู่ในเมืองแล้ว' : `◆ ${x.c}`}</small></button> })}</div>
    {(g.medals.length > 0 || troph.length > 0) && <><h4>ของสะสม</h4><div className="dg-row">{g.medals.map((m) => <span key={m} className="dg-lootchip">🏅 บท {+m.slice(2)}</span>)}{troph.map((k) => <span key={k} className="dg-lootchip">🏆 {items[k]?.name || bosses.find((b) => `T${b.id}` === k)?.name}</span>)}</div></>}
  </div>
}
