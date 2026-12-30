/** The tailor: 24 sets for the whole party (lib/costumes.js). Try on anything first; pay with trophies, materials and FIAT. Looks only, no numbers of a fight. */
import './costume.css'
import { useEffect, useRef, useState } from 'react'
import { Side, Scene, Sprite, Tabs, Go, Fiat, spr, nowArt } from './Stage'
import { En } from '../EnTitle'
import { Help } from '../IconChips'
import ItemIcon from '../ItemIcon'
import { openItem } from '../FarmKit'
import { SETS, SET_IDS, WHO, SPRITE, needOf, needAll, fiatOf, owns, countOf, teamSet, wornOf } from '../../lib/costumes'
import { haveOf, needIcon, needName, canGive, isTrophy, SHORT } from '../../lib/walk/need'
import { MAPS } from '../../lib/farmData'
import { motionOn } from '../../lib/juice'
import { sfx } from '../../lib/sfx'
import { sparkle } from '../../lib/fx'

const NAME = { knight: 'คุณ', healer: 'ลูน่า', mage: 'ไพร์', ranger: 'ฟิน' }, SHOW = ['idle', 'walk', 'atk', 'win'], MS = { idle: 1100, walk: 760, atk: 820, win: 1300 }
/** a still of one frame, for the rails (24 moving pictures at once would be too much) */
const Doll = ({ set, who, size = 58, dim }) => <i aria-hidden className="cos-doll" data-dim={dim ? 1 : undefined} style={{ width: size, height: size, backgroundImage: `url(${spr(`cos/${set}_${SPRITE[who]}_idle`)})`, backgroundSize: `${size * 5}px ${size}px` }} />

export default function CostumePage({ rpg, onItem = openItem }) {
  const f = rpg.farm || {}, worn = wornOf(f), bag = f.bag || {}, joined = WHO.filter((w) => rpg.party.some((p) => p.id === w && p.joined)), team = teamSet(f, joined), lands = MAPS.filter((m) => SET_IDS.some((s) => SETS[s].land === m.id))
  const first = team || SET_IDS.find((s) => joined.some((w) => !owns(f, s, w)) && canGive(needOf(s), bag) && rpg.fiat >= fiatOf(s)) || SET_IDS.find((s) => countOf(f, s) < joined.length) || SET_IDS[0]
  const [set, setSet] = useState(first), [who, setWho] = useState('knight'), [pose, setPose] = useState('idle'), [land, setLand] = useState(null), [joy, setJoy] = useState(null), S = SETS[set], ref = useRef(null), tm = useRef(null)
  // they show every pose by turns, so nothing has to be pressed to see how it moves; standing still with calm motion
  useEffect(() => { setPose('idle'); if (!motionOn().on) return () => clearTimeout(tm.current); const t = setInterval(() => setPose((p) => SHOW[(SHOW.indexOf(p) + 1) % SHOW.length]), 2100); return () => { clearInterval(t); clearTimeout(tm.current) } }, [set])
  const mine = owns(f, set, who), on = worn[who] === set, need = needOf(set), fiat = fiatOf(set), can = canGive(need, bag), here = joined.includes(who), left = joined.filter((w) => !owns(f, set, w)), have = joined.filter((w) => owns(f, set, w)), allOn = have.length > 0 && have.every((w) => worn[w] === set)
  const affordAll = left.length > 1 && canGive(needAll(set, left.length), bag) && rpg.fiat >= fiat * left.length, short = Object.entries(need).filter(([k, v]) => haveOf(k, bag) < v)
  const why = !here ? `${NAME[who]}ยังไม่ร่วมทีม` : short.length ? `ขาด${needName(short[0][0])} ${short[0][1] - haveOf(short[0][0], bag)}${short.length > 1 ? ` กับอีก ${short.length - 1} อย่าง` : ''}` : `ขาด ${(fiat - rpg.fiat).toLocaleString()} FIAT`
  const list = SET_IDS.filter((s) => !land || SETS[s].land === land), own = SET_IDS.reduce((a, s) => a + WHO.filter((w) => owns(f, s, w)).length, 0)
  const dance = (whos, full) => { setJoy({ whos, full }); clearTimeout(tm.current); tm.current = setTimeout(() => setJoy(null), full ? 2600 : 1500); sfx(full ? `team_${S.tune}` : 'win'); ref.current?.querySelector('.tn-scene')?.scrollIntoView({ block: 'nearest', behavior: motionOn().on ? 'smooth' : 'auto' }); for (const w of whos) { const o = ref.current?.querySelector(`[data-doll=${w}]`); if (o) sparkle(o, { n: full ? 14 : 18, spread: 54, color: S.c[0] }) } }
  const cut = (whos) => { const got = rpg.costumeCut(set, whos); if (!got.length) return sfx('error'); const full = joined.every((w) => got.includes(w) || owns(f, set, w)); dance(full ? joined : got, full); const next = joined.find((w) => !got.includes(w) && !owns(f, set, w)); if (next) setTimeout(() => setWho(next), 1500) }
  const wear = (whos, s) => { rpg.costumeWear(Object.fromEntries(whos.map((w) => [w, s]))); if (s && joined.every((w) => (whos.includes(w) ? s : worn[w]) === s)) dance(joined, true); else sfx(s ? 'place' : 'tap') }
  const say = joy?.full ? S.cry : joy ? 'พอดีตัวเลย' : allOn && have.length === joined.length ? 'ครบทีม! เข้ากันดีมาก' : left.length === joined.length ? 'ลองดูก่อนได้ ไม่คิดเงิน' : left.length ? `เหลืออีก ${left.length} คนก็ครบทีม` : 'ของครบแล้ว ใส่ได้เลย'
  return <section className="tn-card" data-testid="costume-page" ref={ref}>
    <div className="tn-head"><b><En t="Costumes" th="ชุดของทั้งทีม" /></b><Help label="" testid="cos-help">{'ชุดเปลี่ยนแค่หน้าตา ไม่เพิ่มและไม่ลดพลัง · ใส่ทับชุดเดิมได้ โบนัสของชุดที่ซื้อด้วย GOLD ยังอยู่ครบ · ใส่เซ็ตเดียวกันทั้งทีมแล้วชนะ จะได้ท่าและเพลงฉลองของเซ็ตนั้น · ซากมอนจะใช้ชนิดที่มีมากที่สุดก่อน ตัดสำเร็จทุกครั้ง'}</Help><Fiat v={rpg.fiat} /></div>
    <div className="cos" data-motion={motionOn().on ? undefined : 'off'}>
      <Side className="cos-top"><Scene bg={nowArt(`map_${S.land}`)} h={226} say={say} sayId="cos-say"><i className="cos-stage" style={{ '--c': S.c[0], '--d': S.c[1] }} /><span className="cos-line">{WHO.map((w, i) => { const P = joy?.whos.includes(w) ? 'win' : pose; return <button key={w} type="button" onClick={() => { setWho(w); sfx('tap') }} aria-pressed={who === w} data-doll={w} data-off={!joined.includes(w) || undefined} style={{ '--i': i }} aria-label={`${NAME[w]} ชุด${S.th}`} data-testid={`cos-doll-${w}`}><Sprite key={`${set}${P}`} n={`cos/${set}_${SPRITE[w]}_${P}`} w={96} ms={MS[P]} />{owns(f, set, w) && <em>✓</em>}</button> })}</span></Scene></Side>
      <Side className="cos-sets"><div className="cos-bar"><b>ตัดแล้ว {own}/{SET_IDS.length * 4} ชุด</b><select value={land || ''} onChange={(e) => setLand(e.target.value || null)} aria-label="เลือกตามดินแดน" data-testid="cos-land"><option value="">ทุกดินแดน</option>{lands.map((m) => <option key={m.id} value={m.id}>ของจาก{SHORT[m.id]}</option>)}</select></div>
        <div className="cos-rail" data-testid="cos-rail">{list.map((s) => { const n = countOf(f, s), up = n < joined.length && canGive(needOf(s), bag) && rpg.fiat >= fiatOf(s); return <button key={s} type="button" aria-pressed={s === set} style={{ '--c': SETS[s].c[0] }} onClick={() => { setSet(s); setJoy(null); sfx('tap') }} data-testid={`cos-set-${s}`} aria-label={`${SETS[s].th} มี ${n} จาก 4 ชุด`}><Doll set={s} who={who} size={64} dim={!n} /><b>{SETS[s].th}</b><em data-full={n === 4 || undefined}>{n}/4</em>{up && <i className="tn-dot" title="ของพอตัดได้" />}</button> })}</div>
      </Side>
      <Side className="cos-pick"><div className="tn-pick cos-card" style={{ '--c': S.c[0] }} key={set} data-testid="cos-card">
        <div className="cos-name"><b>{S.en}<small>{S.th}</small></b><p>{S.txt}</p></div>
        <Tabs label="ใครจะใส่" className="four cos-who" on={who} onPick={setWho} items={WHO.map((w) => ({ id: w, t: NAME[w], th: worn[w] === set ? 'ใส่อยู่' : owns(f, set, w) ? 'มีแล้ว' : joined.includes(w) ? 'ยังไม่มี' : 'ยังไม่ร่วม', art: <Doll set={set} who={w} size={46} dim={!owns(f, set, w)} />, testid: `cos-who-${w}` }))} />
        {!mine && <div className="cos-need" data-testid="cos-need">{Object.entries(need).map(([k, v]) => { const h = haveOf(k, bag), ic = needIcon(k, bag); return <button key={k} type="button" data-ok={h >= v ? 1 : 0} disabled={!onItem} onClick={() => onItem?.(ic)} aria-label={`${needName(k)} มี ${h} ใช้ ${v} ${onItem ? 'กดเพื่อดูว่าหาได้ที่ไหน' : ''}`} data-testid={`cos-need-${k}`}><ItemIcon k={ic} size={34} /><b>{Math.min(h, 999)}/{v}</b><small>{isTrophy(k) ? needName(k).split(' ')[0] : needName(k)}</small></button> })}</div>}
        {mine ? <Go className={on ? 'alt' : ''} onClick={() => wear([who], on ? null : set)} testid="cos-go">{on ? `ถอดชุดของ${NAME[who]}` : `ให้${NAME[who]}ใส่`}</Go> : <Go ok={here && can && rpg.fiat >= fiat} why={why} onClick={() => cut([who])} testid="cos-go">ตัดให้{NAME[who]} <Fiat v={fiat} /></Go>}
        {affordAll && <Go className="alt" onClick={() => cut(left)} testid="cos-all">ตัดให้ครบทีม {left.length} คน <Fiat v={fiat * left.length} /></Go>}
        {have.length > 1 && !allOn && <Go className="alt" onClick={() => wear(have, set)} testid="cos-wear-all">ใส่พร้อมกัน {have.length} คน</Go>}
        {allOn && have.length > 1 && <Go className="alt" onClick={() => wear(have, null)} testid="cos-off-all">ถอดทั้งทีม</Go>}
      </div></Side>
    </div>
  </section>
}
