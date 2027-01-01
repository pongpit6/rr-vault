/** One Collection for his land and the waters: fish, vegetables, herbs, animals, dishes. What he has not found yet is a shadow with a word on where it comes from. */
import { useState } from 'react'
import { PAGES, PAGE, PRIZES, knownOf, prizesOf, timesOf } from '../../lib/land/book'
import { BEAST, GOODS } from '../../lib/land/herd'
import { DISH } from '../../lib/land/kitchen'
import { cropOf, FAR, span } from '../../lib/land/crops'
import { PIECES, FX } from '../../lib/walk/parts'
import { PartPic } from '../walk/PartPic'
import { MAP_BY_ID, MON_BY_ID } from '../../lib/farmData'
import { SEASONS, likes } from '../../lib/land/season'
import { THING } from '../../lib/land/things'
import { picked } from '../../lib/land/land'
import { FISH_SP, HERB_EFFECT, ZONES } from '../../lib/herbFish'
import { sfx } from '../../lib/sfx'
import { FishPic } from '../aqua/Pic'
import { Beast } from './Herd'
import { Good, nameOf } from './bits'

const short = (s) => s.replace(/^ปลา/, '')
export default function Collection({ L, farm, act, onBook, page0 }) {
  const [page, setPage] = useState(page0 || 'veg'), [sel, setSel] = useState(null), shelf = page === 'parts', P = shelf ? { list: Object.keys(PIECES) } : PAGE[page], kept = (id) => farm.walk?.keeps?.[id] || 0, total = Object.keys(PIECES).filter(kept).length, n = shelf ? total : knownOf(farm, page), prizes = shelf ? [] : prizesOf(farm, page), size = 46
  const timesFor = (id) => shelf ? kept(id) : timesOf(farm, page, id)
  const pic = (id, dim, s = size) => shelf ? <PartPic id={id} size={s} dim={dim} /> : (page === 'fish' ? <FishPic sp={id} size={s + 12} dim={dim} /> : page === 'beast' ? <Beast k={id} size={s + 4} dim={dim} /> : <span className={dim ? 'dim' : ''}><Good k={id} size={s} /></span>)
  const name = (id) => shelf ? PIECES[id].th : (page === 'fish' ? FISH_SP[id].name : page === 'beast' ? BEAST[id].th : nameOf(id)), kinds = picked(L)
  const tell = (id) => { if (shelf) return `${MON_BY_ID[PIECES[id].mon].name} · ${FX[id]}`; const c = cropOf(id); return page === 'fish' ? `ตกได้ที่${ZONES.find((z) => z.fish.includes(id))?.name || 'บ่อเพาะ'}` : page === 'beast' ? `ให้${GOODS[BEAST[id].good].th}ทุก ${span(BEAST[id].ms)}${BEAST[id].from ? ` · พบใน${MAP_BY_ID[BEAST[id].from].name}` : ''}` : page === 'dish' ? `${DISH[id].fx} · ใช้${Object.entries(DISH[id].need).map(([k, v]) => `${nameOf(k)} ${v}`).join(' ')}` : `โต ${span(c.ms)} · ชอบ${SEASONS[likes(id)].th} · เพื่อนคือ${cropOf(c.friend)?.th}${c.herb ? ` · ${HERB_EFFECT[c.eff].text}` : ''}${c.at >= FAR ? ` · เมล็ดตกใน${MAP_BY_ID[c.land].name}` : kinds < c.at ? ` · เมล็ดเปิดเมื่อเก็บรวม ${c.at} ชิ้น` : ''}` }
  const cur = sel && P.list.includes(sel) ? sel : null, times = cur ? timesFor(cur) : 0
  return <div className="ld-book" data-testid="land-collection"><nav className="tabs">{PAGES.map((p) => { const k = knownOf(farm, p.id), w = prizesOf(farm, p.id).some((x) => x.ok); return <button key={p.id} type="button" aria-pressed={page === p.id} onClick={() => { sfx('tap'); setPage(p.id); setSel(null) }} data-testid={`book-tab-${p.id}`}><b>{p.en}</b><small>{p.th}</small><small>{k}/{p.list.length}</small>{w && <i />}</button> })}<button type="button" aria-pressed={shelf} onClick={() => { sfx('tap'); setPage('parts'); setSel(null) }} data-testid="book-tab-parts"><b>Parts</b><small>ชิ้นส่วน</small><small>{total}/{Object.keys(PIECES).length}</small></button></nav>
    {shelf && <p>หักชิ้นส่วนแล้วชนะ เก็บไว้ดูได้อย่างละชิ้น ขายไม่ได้ ไม่เพิ่มพลัง</p>}
    <div className="bar" role="progressbar" aria-valuenow={n} aria-valuemax={P.list.length}><u style={{ width: `${(n / P.list.length) * 100}%` }} />{prizes.map((z) => <i key={z.need} style={{ left: `${(z.need / P.list.length) * 100}%` }} data-on={n >= z.need ? 1 : undefined} />)}</div>
    <div className="prizes">{prizes.map((z, i) => <div key={z.need} data-got={z.got ? 1 : undefined}>{PRIZES[i].statue ? <img src={`./sprites/${THING[P.statue].prop}.png`} alt="" /> : <Good k={i ? 'compost' : 'feed'} size={30} />}<span><b>{PRIZES[i].statue ? THING[P.statue].th : `ครบ ${z.need} ชนิด`}</b><small>{PRIZES[i].statue ? `ครบ ${z.need} ชนิด วางบนที่ดิน` : PRIZES[i].th}</small></span>{z.got ? <em>รับแล้ว</em> : <button type="button" className="wk-go" disabled={!z.ok} onClick={() => act([{ k: 'prize', s: page, i }], 'perfect')} data-testid={`prize-${page}-${i}`}>รับ</button>}</div>)}</div>
    {cur && <div className="one" data-testid="book-one">{pic(cur, !times, 64)}<span><b>{times ? name(cur) : '???'}</b><small>{tell(cur)}</small>{times > 0 && <small>{page === 'dish' ? 'ทำแล้ว' : page === 'fish' ? 'จับได้' : 'เก็บแล้ว'} {times} {page === 'dish' ? 'จาน' : page === 'fish' ? 'ตัว' : 'ชิ้น'}</small>}</span></div>}
    <div className="grid" data-page={page}>{P.list.map((id) => { const t = timesFor(id); return <button key={id} type="button" data-dark={t ? undefined : 1} aria-pressed={cur === id} onClick={() => { sfx('tap'); setSel(cur === id ? null : id) }} data-testid={`book-${id}`}>{pic(id, !t)}<small>{t ? short(name(id)) : '???'}</small></button> })}</div>
    {(page === 'fish' || page === 'herb') && <button type="button" className="wk-go alt wide" onClick={() => onBook(page)} data-testid={`book-${page}`}>{page === 'fish' ? 'อ่านสมุดปลาฉบับเต็ม' : 'อ่านสมุดสมุนไพรฉบับเต็ม'}</button>}</div>
}
