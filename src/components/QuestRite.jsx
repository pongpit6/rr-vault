/**
 * Handing a quest in, as a small ceremony (owner 27 Dec 2026): the villager takes the things one by one, stamps the sheet, a heart fills, a new sheet turns up.
 * Everything is already saved when it opens; a tap shows the end at once, and without motion it opens at the end.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import ItemIcon from './ItemIcon'
import { Actor } from './GameScene'
import { Emo, PxIcon } from './px'
import { itemName } from '../lib/farm'
import { MAP_BY_ID } from '../lib/farmData'
import { heartsAt, toNext, HEARTS, THANKS, HEART_SAY } from '../lib/hearts'
import { QUEST_GIVERS } from '../lib/npcQuest'
import { motionOn, shake } from '../lib/juice'
import * as fx from '../lib/fx'
import { sfx, rise, voice } from '../lib/sfx'

const PX = { fiat: 'em_fiat', gold: 'em_gold', pts: 'Star', potion: 'rl_flask' }, WORD = { fiat: 'FIAT', gold: 'GOLD', pts: 'แต้มสกิล', potion: 'ยาฟื้นพลัง' }
const mid = (el) => { const r = el?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null }
/** the six villagers and their hearts; a full one waits with a gift */
export function Friends({ rpg, onGift }) {
  const l = rpg.hearts || []; if (!l.some((x) => x.pts)) return null
  return <div className="rite-friends" data-testid="friends">{l.map((x) => <button key={x.npc} type="button" disabled={!x.ready} data-ready={x.ready ? 1 : 0} onClick={() => { sfx('open'); onGift(x.npc) }} title={x.ready ? `${x.name}มีของจะให้` : x.next ? `ช่วยอีก ${x.next} ครั้ง หัวใจดวงต่อไป` : 'หัวใจเต็มแล้ว'} data-testid={`friend-${x.npc}`}>
    <img src={`./sprites/${x.npc}.png`} alt="" /><b>{x.name}</b><span><Emo e="💗" size={15} />{x.n}/{HEARTS}</span>{x.ready ? <em>GIFT</em> : x.own ? <small>เพื่อนแท้</small> : <small>อีก {x.next} ครั้ง</small>}</button>)}</div>
}
export default function QuestRite({ rpg, giver, title = '', items = null, art = null, artTx = 'เอากลับมาครบ', reward = null, before = 0, next = null, spin = false, gift = false, quick = false, extra = null, onDone }) {
  const mo = motionOn(), rows = Object.entries(items || {}), N = art ? 1 : rows.length, n0 = heartsAt(before), n1 = gift ? HEARTS : heartsAt(before + 1), row = (rpg.hearts || []).find((x) => x.npc === giver)
  const [say] = useState(() => (gift ? HEART_SAY[4] : n1 > n0 ? HEART_SAY[n1 - 1] : THANKS[giver]?.[before % 3] || 'ขอบคุณมากนะ')), END = N + 4, [k, setK] = useState(() => (gift || (quick && n1 === n0) ? END : mo.full ? 0 : END)), [got, setGot] = useState(null), box = useRef(null), t0 = useRef(performance.now())
  // k: 0..N things taken · N+1 stamp · N+2 heart · N+3 reward · N+4 the next sheet and the button
  useEffect(() => { if (k >= END) return; const id = setTimeout(() => setK((x) => x + 1), (k === 0 ? 650 : k < N ? 330 : k === N ? 620 : k === N + 1 ? 720 : k === N + 2 ? 760 : 620) / (mo.speed || 1)); return () => clearTimeout(id) }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!mo.full || gift) return; const $ = (q) => box.current?.querySelector(q), at = (q) => mid($(q))
    if (k === 0) { sfx('open'); voice(giver, 5) } else if (k <= N) { rise(k * 2, 0.1); const p = at('.rite-who'); if (p) fx.spark(p, { n: 8, speed: 220 }) }
    else if (k === N + 1) { sfx('boom'); shake($('.rite-card'), 0.5); const p = at('.rite-stamp'); if (p) fx.smoke(p, { n: 7, r: 10, spread: 90 }) }
    else if (k === N + 2) { const p = at('.rite-hearts .new') || at('.rite-hearts'); sfx(n1 > n0 ? 'perfect' : 'heal'); if (p) { fx.spark(p, { n: n1 > n0 ? 26 : 8, speed: 300 }); if (n1 > n0) fx.ring(p, { r: 70, life: 450, width: 6 }) } }
    else if (k === N + 3) sfx('coin'); else if (k === END) sfx('place')
  }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  const canGift = !got && (gift || n1 >= HEARTS) && row?.ready
  const open = () => { const g = rpg.claimGift(giver); if (!g) return onDone(); setGot(g); sfx('ult'); if (mo.full) setTimeout(() => { const p = mid(box.current?.querySelector('.rite-gift img')); if (p) { fx.rays(p, { r: 220, n: 16, life: 1700 }); fx.spark(p, { n: 40, speed: 520 }); fx.ring(p, { r: 150, life: 520, width: 8 }) } }, 60) }
  const tap = (e) => { if (e.target.closest('button') || performance.now() - t0.current < 300) return; if (k < END) setK(END) }
  useEffect(() => { const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); if (k < END) setK(END); else onDone() } }; window.addEventListener('keydown', key, true); return () => { document.body.style.overflow = o; window.removeEventListener('keydown', key, true) } }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  const shown = gift ? HEARTS : k >= N + 2 ? n1 : n0, left = toNext(before + 1)
  return createPortal(<div ref={box} className={`rite ${mo.full ? '' : 'calm'}`} onClick={tap} role="dialog" aria-modal="true" data-testid="rite" data-k={k}>
    <div className="rite-in">
      <div className="rite-top"><span className="rite-who" data-got={k > 0 && k <= N ? k % 2 : 0}><Actor who={giver} size={112} /></span><p className="rite-say"><b>{QUEST_GIVERS[giver]}</b>{got ? 'ตั้งไว้หน้าเมืองนะ ข้าจะแวะไปดู' : say}</p></div>
      {got ? <div className="rite-card rite-gift" data-testid="rite-gift"><small>ของขวัญจาก{QUEST_GIVERS[giver]}</small><img src={`./sprites/${got.art}.png`} alt="" /><h3>{got.name}</h3><p>{got.d}</p><p className="sub">ตั้งบนถนนหน้าเมืองแล้ว ย้ายได้ที่ ตกแต่ง › ของฝาก</p></div>
        : <>
          {!gift && <div className="rite-card"><h3>{title}</h3>
            <ul>{art ? <li data-on={k >= 1 ? 1 : 0}><img src={`./sprites/${art}.png`} alt="" width="34" height="34" /><span>{artTx}</span></li> : rows.map(([id, n], i) => <li key={id} data-on={k > i ? 1 : 0}><ItemIcon k={id} size={32} /><span>{itemName(id)}</span><b>{n}</b></li>)}</ul>
            {k > N && <span className="rite-stamp" data-testid="rite-stamp">DONE</span>}</div>}
          <div className="rite-hearts" data-testid="rite-hearts" data-n={shown}>{Array.from({ length: HEARTS }, (_, i) => <Emo key={i} e="💗" size={34} className={i < shown ? (i === n1 - 1 && n1 > n0 && !gift ? 'new' : '') : 'off'} />)}<small>{shown >= HEARTS ? 'หัวใจเต็มแล้ว' : `ช่วยอีก ${k >= N + 2 ? left : toNext(before)} ครั้ง ได้ดวงต่อไป`}</small></div>
          {reward && k >= N + 3 && <div className="rite-get" data-testid="rite-get">{Object.entries(reward).map(([id, v]) => <span key={id}>{PX[id] ? <PxIcon name={PX[id]} size={26} /> : <ItemIcon k={id} size={26} />}<b>{v.toLocaleString()}</b><small>{WORD[id] || itemName(id)}</small></span>)}</div>}
          {extra && k >= N + 3 && <div className="rite-get" data-testid="rite-extra">{extra}</div>}
          {next && k >= END && <div className="rite-next" data-testid="rite-next"><img src={`./sprites/${next.giver}.png`} alt="" /><span><small>NEXT QUEST</small><b>{next.name}</b><small>{QUEST_GIVERS[next.giver]} · {MAP_BY_ID[next.map]?.name}</small></span></div>}
        </>}
      <div className="rite-foot">{k < END ? <small>แตะเพื่อข้าม</small> : canGift ? <button type="button" onClick={open} data-testid="rite-open">OPEN GIFT</button> : <button type="button" onClick={() => { sfx('click'); onDone() }} data-testid="rite-ok">{spin && !got ? 'SPIN THE WHEEL' : 'OK'}</button>}</div>
    </div>
  </div>, document.body)
}
