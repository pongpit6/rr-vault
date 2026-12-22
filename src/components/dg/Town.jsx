/** The junction town: every Digimon that came through the Gate and is not the partner now walks around here. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Mon, Bar } from './shared'
import { Emo } from '../px'
import { fieldForm, levelOf, bondLevel, residents, squadMax, GOODS } from '../../lib/dg/game'
import { timeline } from '../../lib/dg/book'
import { motionOn } from '../../lib/juice'

/** what a resident says: by where it is in life; friendly, never a complaint about being away */
const LINES = [
  'วันนี้ลมที่ชุมทางเย็นดีนะ', 'ฉันเดินดูร้านทั้งวันเลย ไม่เบื่อสักนิด', 'ถ้าอยากลุยเมื่อไหร่ เรียกฉันได้เสมอ', 'เล่าเรื่องการเดินทางให้ฟังหน่อยสิ',
  'ฉันจำวันแรกที่ออกจากไข่ได้ลาง ๆ', 'ตัวใหม่ที่มาดูแข็งแรงดี ฝากดูแลด้วยนะ', 'ฉันเฝ้าบ้านให้เอง สบายใจได้', 'พักบ้างก็ดี เดี๋ยวค่อยไปต่อ',
]
export default function Town({ ctx, world, game, onTalk, onPartner, onSquad }) {
  const { book, img, mine } = ctx
  const box = useRef(null), els = useRef({}), [pick, setPick] = useState(null), [w, setW] = useState(800)
  const ids = residents(game), by = useMemo(() => Object.fromEntries(mine.lives.map((l) => [l.id, l])), [mine.lives])
  const people = Object.values(world.cast).filter((c) => c.kind === 'NPC' && game.seen.includes(c.id))
  const show = ids.slice(-14)
  useEffect(() => { const ro = new ResizeObserver(() => setW(box.current?.clientWidth || 800)); ro.observe(box.current); return () => ro.disconnect() }, [])
  useEffect(() => {
    let raf, last = performance.now()
    const st = {}
    const go = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t
      show.forEach((id, i) => {
        const a = (st[id] ??= { x: ((i + 0.5) / show.length) * (w - 90) + 20, d: i % 2 ? 1 : -1, rest: (i % 4) * 0.7 })
        if (a.rest > 0) a.rest -= dt
        else { a.x += a.d * (16 + (i % 3) * 7) * dt; if (a.x < 6 || a.x > w - 84) { a.x = Math.max(6, Math.min(w - 84, a.x)); a.d *= -1 } if (Math.random() < dt * 0.22) { a.rest = 1 + Math.random() * 2.5; if (Math.random() < 0.5) a.d *= -1 } }
        const e = els.current[id]; if (e) { e.style.transform = `translate3d(${a.x}px,${a.rest > 0 || !motionOn().full ? 0 : -Math.abs(Math.sin(t / 170 + i)) * 5}px,0) scaleX(${a.d > 0 ? -1 : 1})` }
      })
      raf = requestAnimationFrame(go)
    }
    raf = requestAnimationFrame(go)
    return () => cancelAnimationFrame(raf)
  }, [show.join(), w]) // eslint-disable-line react-hooks/exhaustive-deps
  const l = pick && by[pick], key = l && timeline(l).at(-1)?.data.key, can = l && fieldForm(l, world.prof), lv = levelOf(game.xp[pick])
  return (
    <div data-testid="dg-town">
      <div className="dg-townbox" ref={box} style={{ backgroundImage: 'url(./sprites/bt_1.png)' }}>
        <div className="dg-towngoods">{GOODS.filter((g) => game.shop.includes(g.id)).map((g) => <span key={g.id} title={g.th}><Emo e={g.e} size={26} /></span>)}</div>
        <div className="dg-folk">{people.map((c) => <Mon key={c.id} sha={c.sha256} img={img} size={58} title={c.name} />)}</div>
        {show.map((id, i) => { const k = timeline(by[id] || {}).at(-1)?.data.key; return <button key={id} type="button" className="dg-resident" ref={(e) => { els.current[id] = e }} style={{ bottom: 6 + (i % 3) * 13, zIndex: 5 - (i % 3) }} onClick={() => setPick(id)} data-testid="dg-resident" aria-label={book.byKey[k]?.name || 'ชาวเมือง'}><Mon sha={book.art(k)} img={img} size={70} still /></button> })}
        {!ids.length && <p className="dg-townempty">ยังไม่มีใครย้ายมาอยู่ เมื่อคุณเสียบตัวใหม่เข้า Gate คู่หูคนก่อนจะมาเดินเล่นที่นี่</p>}
      </div>
      {ids.length > show.length && <p className="dg-muted">เห็นอยู่ {show.length} จาก {ids.length} ตัว</p>}
      {ids.length > 0 && <div className="dg-minis">{ids.map((id) => { const k = timeline(by[id] || {}).at(-1)?.data.key; return <button key={id} type="button" className={game.squad.includes(id) ? 'own' : ''} onClick={() => setPick(id)}><Mon sha={book.art(k)} img={img} size={38} still /><small>{book.byKey[k]?.name}</small><small className="dg-muted">Lv.{levelOf(game.xp[id]).L}{game.squad.includes(id) ? ' · ในทีม' : ''}</small></button> })}</div>}
      {l && <div className="dg-sheet" role="dialog" aria-label={book.byKey[key]?.name} data-testid="dg-resident-sheet" onClick={(e) => e.target === e.currentTarget && setPick(null)}><div className="dg-sheet-in">
        <div className="dg-sheet-head"><Mon sha={book.art(key)} img={img} size={84} /><div><b>{book.byKey[key]?.name}</b><small className="dg-muted">Lv.{lv.L} · ผูกพัน {bondLevel(game.bond[pick])}/5</small><Bar v={lv.into} max={lv.need} color="#fde047" /></div><button type="button" className="dg-close" onClick={() => setPick(null)} aria-label="ปิด">✕</button></div>
        <p className="dg-say">“{LINES[(pick.charCodeAt(0) + pick.charCodeAt(3) + new Date().getDate()) % LINES.length]}”</p>
        <div className="dg-actions">
          <button type="button" className="dg-btn" onClick={(e) => onTalk(pick, e.currentTarget)} data-testid="dg-talk">💬 คุยเล่น</button>
          <button type="button" className="dg-btn gold" disabled={!can} onClick={() => { onPartner(pick); setPick(null) }} data-testid="dg-call">เรียกกลับมาเป็นคู่หู</button>
          <button type="button" className="dg-btn" disabled={!can || !squadMax(game)} onClick={() => { onSquad(pick); setPick(null) }} data-testid="dg-squad">{game.squad.includes(pick) ? 'ออกจากทีม' : 'ชวนเข้าทีม'}</button>
        </div>
        {!can && <p className="dg-muted">ร่างนี้ยังสู้ไม่ได้ (ยังเด็กอยู่ หรือไม่มีข้อมูลในสมุด)</p>}
        {!squadMax(game) && <p className="dg-muted">ช่องผู้ช่วยเปิดเมื่อผ่านบท 2 และ 5 ตัวสำรองเปิดเมื่อผ่านบท 7 และ 9</p>}
      </div></div>}
    </div>
  )
}
