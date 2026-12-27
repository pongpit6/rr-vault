import { useEffect, useState } from 'react'
import { Chips, Info } from './IconChips'
import { TRAIN, TRAIN_PRICE, TRAIN_DAYS, trainActive, SCRIBE, scribeLeft, EXPEDITION, EXPEDITION_MATS, expeditionReady, EVENTS, eventHappy, V2_CAP, withNpc, npcService } from '../lib/services'
import { MAPS, mapUnlocked, itemName } from '../lib/farm'
import { MAP_BY_ID } from '../lib/farmData'
import { RESIDENTS, NPC_BY_ID, weekKey } from '../lib/town'
import { todayBkk } from '../lib/bkkDate'
import { shortDate } from '../lib/format'
import { mail, unread, wayOf, KEEPS, KEEP_BY_ID, KEEP_LIST, LETTERS, WAYS, TEAM as FOLK } from '../lib/expedition'
import { sfx } from '../lib/sfx'
import { Emo } from './px'
import { En } from './EnTitle'
import ItemIcon from './ItemIcon'
import { Tn, Side, Scene, Sprite, Tabs, Go, Fiat, Pick, Rail, Needs, Pips, missTxt, shortOf, heroName, nowArt, spr, useSay } from './town/Stage'

const STAT = { str: ['⚔️', 'พละกำลัง'], vit: ['🛡️', 'ความอึด'], int: ['🔮', 'เวทมนตร์'], dex: ['🏹', 'ว่องไว'], luk: ['🍀', 'โชค'], wis: ['💧', 'สมาธิ'] }
const statOf = (k) => STAT[k.toLowerCase()] || ['📘', TRAIN[k].name.replace(/^ฝึก/, '').replace(/ \(.*/, '')]
const NO = 'ตอนนี้ยังทำไม่ได้ ดูว่า FIAT และวัสดุพอไหม'

/** the hero swings when a subject is tapped or bought */
function Train({ rpg, fiat, today }) {
  const f = rpg.farm || {}, train = trainActive(f, today), hero = heroName(rpg)
  const [stat, setStat] = useState(train?.stat || Object.keys(TRAIN)[0]), [hit, setHit] = useState(0), T = TRAIN[stat]
  const [say, setSay] = useSay(train ? `กำลังฝึก${statOf(train.stat)[1]} ถึง ${shortDate(train.until)}` : 'วันนี้อยากฝึกอะไรดี')
  useEffect(() => { if (!hit) return; const t = setTimeout(() => setHit(0), 900); return () => clearTimeout(t) }, [hit])
  const learn = (adv) => { const ok = rpg.buyTraining(stat, adv); if (!ok) { sfx('error'); return setSay(NO) } setHit(Date.now()); setSay(`เริ่มฝึก${statOf(stat)[1]}แล้ว ${TRAIN_DAYS} วันนับจากนี้`) }
  return <Tn split testid="svc-train">
    <Side><Scene bg={nowArt('ws_train')} say={say} sayId={train ? 'svc-train-on' : 'svc-msg'}><Sprite n={`${hero}_${hit ? 'atk' : 'idle'}`} w={116} ms={hit ? 800 : 900} className="tn-npc" /></Scene>
      <div className="tn-stats" role="group" aria-label="เลือกวิชา">{Object.keys(TRAIN).map((k) => <button key={k} type="button" aria-pressed={stat === k} onClick={() => { sfx('slash'); setStat(k); setHit(Date.now()) }} data-testid={`train-pick-${k}`}><Emo e={statOf(k)[0]} size={28} />{statOf(k)[1]}</button>)}</div></Side>
    <Side><div className="tn-two">{[['พื้นฐาน', false, TRAIN_PRICE.basic], ['ขั้นสูง', true, TRAIN_PRICE.adv]].map(([n, adv, price]) => { const now = train?.stat === stat && !!train.adv === adv; return <div key={n} className={now ? 'now' : ''}>
      <span className="tn-stars" aria-hidden>{adv ? '★★' : '★'}</span><b>{T.text(T.v[adv ? 1 : 0])}</b><small>{now ? `กำลังฝึก ถึง ${shortDate(train.until)}` : `${n} · ${TRAIN_DAYS} วัน`}</small><Go ok={fiat >= price} why={<>ขาด {(price - fiat).toLocaleString()} FIAT</>} onClick={() => learn(adv)} testid={`train-${stat}${adv ? '-adv' : ''}`}>{now ? 'เรียนซ้ำ' : 'เรียน'} <Fiat v={price} /></Go></div> })}</div>
      <div className="flex items-center gap-1 flex-wrap"><Chips size={13} items={[{ e: '⚔', v: `≤+${V2_CAP.power}%`, tip: `เพดานพลังจากบริการทั้งหมด +${V2_CAP.power}%`, tone: 'warn' }, { e: '🎯', v: `≤+${V2_CAP.win}`, tip: `เพดานโอกาสชนะ +${V2_CAP.win} แต้ม`, tone: 'warn' }, { e: '💧', v: `≤+${V2_CAP.mana}`, tip: `เพดานมานา +${V2_CAP.mana}`, tone: 'warn' }]} /><Info label="เพดานโบนัส">{`เรียนได้ทีละวิชา เรียนวิชาใหม่จะแทนวิชาเดิม · โบนัสต่อสู้จากระบบเสริมทั้งหมดรวมกันไม่เกิน พลัง +${V2_CAP.power}% · โอกาสชนะ +${V2_CAP.win} แต้ม · มานา +${V2_CAP.mana} · ไม่เพิ่มโอกาสได้การ์ดหรืออุปกรณ์`}</Info></div></Side>
  </Tn>
}

function Scribe({ rpg, fiat, wk }) {
  const f = rpg.farm || {}, bag = f.bag || {}, [say, setSay] = useSay('อยากให้คัดเล่มไหนดี'), [pop, setPop] = useState({})
  return <Tn split testid="svc-scribe">
    <Side><Scene bg={nowArt('ws_study')} npc="npc_teacher" say={say} sayId="svc-msg" /></Side>
    <Side>{SCRIBE.map((r) => { const left = scribeLeft(f, r.id, wk), short = shortOf(r.need, bag).length, poor = fiat < r.fiat; return <div key={r.id} className="tn-rc">
      <Needs need={r.need} bag={bag} pop={pop[r.id]} out={<ItemIcon k={r.id} size={54} />} />
      <div className="tn-rc-foot"><span><b>{r.name}</b><Pips n={left} max={r.week} label={`สัปดาห์นี้ทำได้อีก ${left} จาก ${r.week} ครั้ง`} /><small>มี {bag[r.id] || 0}</small></span>
        <Go ok={left > 0 && !short && !poor} why={left <= 0 ? 'ครบสัปดาห์นี้แล้ว' : short ? missTxt(r.need, bag) : `ขาด ${(r.fiat - fiat).toLocaleString()} FIAT`} onClick={() => { if (!rpg.scribe(r.id)) { sfx('error'); return setSay(NO) } sfx('page'); setPop({ ...pop, [r.id]: Date.now() }); setSay(`ได้${r.name} 1 ชิ้น หมึกยังไม่แห้งดีนะ`) }} testid={`scribe-${r.id}`}>ทำ <Fiat v={r.fiat} /></Go></div></div> })}
      <p className="tn-hint">ช่องเหลืองคือจำนวนครั้งที่ยังทำได้ในสัปดาห์นี้</p></Side>
  </Tn>
}

const TEAM = ['npc_guard', 'npc_fisher', 'npc_farmer']
/** the letters that have come: the first unanswered one open, two answers, no wrong one */
function Letters({ rpg, e, today }) {
  const l = mail(e, today), wait = l.find((m) => m.ans == null), [at, setAt] = useState(null), cur = l.find((m) => m.i === at) || wait || l.at(-1), w = wayOf(e), own = rpg.town?.decor || []
  const pick = (a) => { const i = cur.i; if (rpg.answerLetter(i, a)) setAt(i) }
  return <div className="tn-mail" data-testid="exp-letters">
    <div className="tn-mail-days" role="group" aria-label="จดหมายแต่ละวัน">{Array.from({ length: LETTERS }, (_, i) => { const m = l[i], o = m?.ans != null ? WAYS[m.letter.opts[m.ans].way] : null; return <button key={i} type="button" disabled={!m} aria-pressed={cur?.i === i} onClick={() => { sfx('page'); setAt(i) }} data-new={m && m.ans == null ? 1 : 0} data-testid={`letter-${i}`} aria-label={`จดหมายวันที่ ${i + 1}`}>{o ? <Emo e={o.e} size={22} /> : m ? <Emo e="📜" size={22} /> : i + 1}</button> })}</div>
    {cur ? <div className="tn-letter" key={`${cur.i}${cur.ans}`}><img src={spr(FOLK[cur.letter.who][0])} alt="" width="52" /><div><small>{FOLK[cur.letter.who][1]} · วันที่ {cur.i + 1}</small><p>{cur.letter.tx}</p></div>
      {cur.ans == null ? <div className="tn-letter-go">{cur.letter.opts.map((o, a) => <button key={a} type="button" style={{ '--c': WAYS[o.way].c }} onClick={() => pick(a)} data-testid={`letter-pick-${a}`}><Emo e={WAYS[o.way].e} size={24} /><span>{o.th}<small>{WAYS[o.way].th}</small></span></button>)}</div>
        : <div className="tn-letter-re" style={{ '--c': WAYS[cur.letter.opts[cur.ans].way].c }} role="status" data-testid="letter-reply"><b><Emo e={WAYS[cur.letter.opts[cur.ans].way].e} size={18} /> {cur.letter.opts[cur.ans].th}</b><p>{cur.letter.opts[cur.ans].re}</p>{wait && <button type="button" onClick={() => { sfx('page'); setAt(wait.i) }} data-testid="letter-next">อ่านฉบับต่อไป ›</button>}</div>}</div>
      : <p className="tn-hint">จดหมายฉบับแรกมาถึงพรุ่งนี้</p>}
    <div className="tn-keep" role="group" aria-label="ของฝากที่จะได้">{Object.entries(WAYS).map(([k, x]) => { const q = KEEPS[e.map]?.[k], got = q && own.includes(q.id); return q && <span key={k} data-on={w.way === k && w.n[k] > 0 ? 1 : 0} style={{ '--c': x.c }} data-testid={`keep-${k}`}><img src={spr(q.art)} alt="" width="46" height="46" style={got || (w.way === k && w.n[k] > 0) ? undefined : { filter: 'brightness(0) opacity(.55)' }} /><b>{x.th} {w.n[k]}</b>{got && <small>มีแล้ว</small>}</span> })}</div>
    <p className="tn-hint">ตอบแบบไหนมากที่สุด ได้ของฝากแบบนั้น ไม่ตอบก็ไม่เสียอะไร</p>
  </div>
}
function Expedition({ rpg, fiat, today }) {
  const f = rpg.farm || {}, open = MAPS.filter((m) => mapUnlocked(m, { level: rpg.level, realmTier: rpg.realm.tier }).ok), e = f.expedition
  const [map, setMap] = useState(open[open.length - 1]?.id || 'meadow'), [mat, setMat] = useState(''), M = MAP_BY_ID[e?.map || map]
  const mats = (MAP_BY_ID[map]?.mats || []).filter((k) => EXPEDITION_MATS.includes(k)), pick = mats.includes(mat) ? mat : mats[0]
  const cost = withNpc(EXPEDITION.fiat, 'guard', rpg.town), cut = npcService('guard', rpg.town), ready = expeditionReady(f, today)
  const left = e ? Math.max(0, Math.round((Date.parse(e.back) - Date.parse(today)) / 864e5)) : 0, day = Math.max(0, Math.min(EXPEDITION.days, EXPEDITION.days - left))
  const [got, setGot] = useState(null), K = got && KEEP_BY_ID[got.keep], own = KEEP_LIST.filter((k) => (rpg.town?.decor || []).includes(k.id)).length
  const [say, setSay] = useSay(null), line = say || (e ? (ready ? 'กลับมาแล้ว ของเต็มเกวียนเลย!' : `ออกเดินทางแล้ว อีก ${left} วันกลับ`) : 'จะให้ไปที่ไหนดี')
  const team = <Scene bg={`map_${M?.id || 'meadow'}`} pos="50% 100%" say={line} sayId="svc-msg"><div className={`tn-team ${e && !ready ? 'mv' : ''}`}>{TEAM.map((n) => <Sprite key={n} n={`${n}_idle`} w={66} />)}</div></Scene>
  if (e) return <Tn split testid="svc-exp"><Side>{team}
    <div className="tn-road" role="img" aria-label={`เดินทางมาแล้ว ${day} จาก ${EXPEDITION.days} วัน`}>{Array.from({ length: EXPEDITION.days + 1 }, (_, i) => <i key={i} className={i <= day ? 'f' : ''}>{i === day ? <img src={spr('npc_guard')} alt="" width="32" /> : i === EXPEDITION.days ? <Emo e="🏠" size={24} /> : null}</i>)}</div></Side>
    <Side><Pick art={<ItemIcon k={e.mat} size={72} />} name={`${itemName(e.mat)} ×${EXPEDITION.qty}`} sub={`จาก${M?.name || ''}`} action={<Go ok={ready} why={`กลับ ${shortDate(e.back)}`} onClick={() => { const r = rpg.claimExpedition(); if (!r) { sfx('error'); return setSay(NO) } sfx('win'); setGot(r); setSay(`ได้${itemName(r.mat)} ${r.n} ชิ้น${r.keep ? ` กับ${KEEP_BY_ID[r.keep].name}` : ''}`) }} testid="exp-claim">รับของ</Go>} /><Letters rpg={rpg} e={e} today={today} /></Side></Tn>
  return <Tn split testid="svc-exp"><Side>{team}
    {K && <Pick testid="exp-keep" c={WAYS[K.way].c} art={<img src={spr(K.art)} alt="" width="76" />} name={K.name} sub={`ของฝากแบบ${WAYS[K.way].th} · ตั้งบนถนนหน้าเมืองแล้ว`}><p>{K.d}</p></Pick>}
    <div className="tn-maps" role="group" aria-label="เลือกแผนที่" data-testid="exp-map">{open.map((m) => <button key={m.id} type="button" aria-pressed={m.id === map} style={{ backgroundImage: `url(${spr(`map_${m.id}`)})` }} onClick={() => { sfx('tap'); setMap(m.id); setSay(null) }} data-testid={`exp-map-${m.id}`}><b>{m.name}</b></button>)}</div></Side>
    <Side><Rail label="เลือกวัสดุ" testid="exp-mat" on={pick} onPick={setMat} items={mats.map((k) => ({ id: k, art: <ItemIcon k={k} size={46} />, tag: itemName(k), label: `${itemName(k)} มี ${(f.bag || {})[k] || 0}`, testid: `exp-mat-${k}` }))} />
      <Go ok={fiat >= cost && !!pick} why={pick ? `ขาด ${(cost - fiat).toLocaleString()} FIAT` : 'แผนที่นี้ไม่มีวัสดุให้หา'} onClick={() => { if (!rpg.startExpedition(map, pick)) { sfx('error'); return setSay(NO) } sfx('march') }} testid="exp-go">ส่งไปหา{pick ? itemName(pick) : ''} ×{EXPEDITION.qty} <Fiat v={cost} /></Go>
      <p className="tn-hint">กลับใน {EXPEDITION.days} วัน ไม่ใช้พลังกาย · ส่งจดหมายมาถามวันละฉบับ · ของฝากในเมือง {own}/{KEEP_LIST.length}{cut ? ` · ทหารยามลด ${cut}%` : ''}</p></Side></Tn>
}

const CONF = ['#f472b6', '#fde047', '#34d399', '#60a5fa']
function Party({ rpg, fiat, today }) {
  const town = rpg.town?.town || {}, ev = eventHappy(town, today), events = town.events || {}, hap = Math.min(100, rpg.town?.happiness ?? 0), cut = npcService('bard', rpg.town)
  const [say, setSay] = useSay(null), folk = [...RESIDENTS.map((n) => n.sprite), ...(rpg.town?.npcs || []).map((id) => NPC_BY_ID[id]?.sprite).filter(Boolean), 'npc_smith', 'npc_shopgirl', 'npc_teacher'].filter((x, i, a) => a.indexOf(x) === i).slice(0, 5)
  return <Tn split testid="svc-event"><Side><Scene bg="pg_market" h={190} say={say || (ev ? `กำลังจัด${ev.name} ถึง ${shortDate(ev.until)}` : 'จัดงานกันไหม เมืองเงียบไปหน่อย')} sayId="svc-msg"><div className={`tn-crowd ${ev ? 'joy' : ''}`}>{folk.map((n) => <Sprite key={n} n={`${n}_idle`} w={64} />)}</div>
      {ev && <div className="tn-conf" aria-hidden>{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: CONF[i % 4], animationDelay: `${(i % 9) * 0.17}s` }} />)}</div>}</Scene>
    <div className="tn-bar" title="ความสุขของเมือง"><Emo e="😊" size={24} /><div role="img" aria-label={`ความสุขของเมือง ${hap} จาก 100`}><i style={{ width: `${hap}%` }} /></div><b>{hap}/100</b></div></Side>
    <Side><div className="tn-two">{Object.entries(EVENTS).map(([k, x], i) => { const on = events[k]?.until >= today, cost = withNpc(x.fiat, 'bard', rpg.town); return <div key={k} className={on ? 'now' : ''}><img src={spr(i ? 'ps_tent_red' : 'ps_tent_blue')} alt="" width="84" /><b>{x.name}</b><small>ความสุข +{x.happy} · {x.days} วัน</small>
      <Go ok={!on && fiat >= cost} why={on ? 'กำลังจัด' : `ขาด ${(cost - fiat).toLocaleString()} FIAT`} onClick={() => { if (!rpg.holdEvent(k)) { sfx('error'); return setSay(NO) } sfx('win'); setSay('เมืองคึกคักสุด ๆ!') }} testid={`event-${k}`}>จัดงาน <Fiat v={cost} /></Go></div> })}</div>
      <p className="tn-hint">จัดสองงานพร้อมกัน นับแค่งานที่ให้มากกว่า{cut ? ` · นักกวีลด ${cut}%` : ''}</p></Side></Tn>
}

const PLACES = [['train', 'Training', 'โรงฝึก', 'npc_guard', Train], ['scribe', 'Scriptorium', 'ห้องคัดลอก', 'npc_teacher', Scribe], ['exp', 'Expedition', 'คณะสำรวจ', 'npc_fisher', Expedition], ['party', 'Party', 'งานฉลอง', 'npc_bard', Party]]
/**
 * บริการเมือง (Economy V2 step 2, services.js): training hall, scribe room, expeditions, town celebrations; one place at a time (Town look, DECISION_LOG #108).
 * Every number on this page comes from services.js; bonuses that reach the fight share one cap with all new systems.
 */
export default function ServicesKit({ rpg }) {
  const f = rpg.farm || {}, fiat = rpg.wallet.fiat, today = todayBkk(), wk = weekKey()
  const dots = { exp: expeditionReady(f, today) || unread(f.expedition, today).length > 0, scribe: SCRIBE.some((r) => scribeLeft(f, r.id, wk) > 0 && fiat >= r.fiat && !shortOf(r.need, f.bag || {}).length) }
  const [at, setAt] = useState(dots.exp ? 'exp' : 'train'), Place = PLACES.find((p) => p[0] === at)[4]
  return <section className="tn-card" data-testid="services">
    <div className="tn-head"><b><En t="Town Services" th="บริการเมือง" /></b><Fiat v={fiat} /></div>
    <Tn><Tabs label="บริการเมือง" className="four" on={at} onPick={setAt} items={PLACES.map(([id, t, th, s]) => ({ id, t, th, art: <img src={spr(s)} alt="" width="44" />, dot: dots[id], testid: `svc-tab-${id}` }))} /></Tn>
    <div style={{ height: 10 }} /><Place rpg={rpg} fiat={fiat} today={today} wk={wk} />
  </section>
}
