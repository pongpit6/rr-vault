/** Collection book: every version's evolution chart on one page, in the manner of Humulos' guides. Raised = full colour. */
import { useMemo, useState } from 'react'
import { Sprite } from './shared'
import Chart from './Chart'
import { condLines } from '../../lib/dg/chart'
import { layout, ownedOf, route, condText, progress, STAGE_TH, SOURCE_TH } from '../../lib/dg/book'

const goalKey = (g) => `lq.dg.goal.${g}`
const getGoal = (g) => { try { return localStorage.getItem(goalKey(g)) || '' } catch { return '' } }

export default function BookTab({ ctx }) {
  const { book, img, models, mine } = ctx
  const own = useMemo(() => ownedOf(mine.lives), [mine.lives])
  const devs = useMemo(() => mine.devices.filter((d) => !d.archived && book.byModel[d.model]), [mine.devices, book])
  const myModels = useMemo(() => [...new Set(devs.map((d) => d.model))], [devs])
  const all = Object.keys(book.byModel).sort((a, b) => (myModels.includes(b) - myModels.includes(a)) || (models[a] || a).localeCompare(models[b] || b))
  const [model, setModel] = useState(() => myModels[0] || (book.byModel.dmc ? 'dmc' : all[0]))
  const [zoom, setZoom] = useState(() => (innerWidth < 640 ? 0.8 : 1)), [only, setOnly] = useState(false), [help, setHelp] = useState(false)
  const [pick, setPick] = useState(null) // { group, k }
  const [goals, setGoals] = useState(0) // bumped when a goal changes (kept per chart on this device)
  const groups = useMemo(() => { // the versions I own come first
    const mineV = new Set(devs.filter((d) => d.model === model).map((d) => d.version)), gs = book.byModel[model] || [], kind = (g) => (g.kind === 'raising' || g.kind === 'partner' ? 0 : 1)
    const list = [...gs].sort((a, b) => kind(a) - kind(b) || mineV.has(b.label) - mineV.has(a.label))
    return only && list.some((g) => mineV.has(g.label)) ? list.filter((g) => mineV.has(g.label)) : list
  }, [book, model, devs, only])
  const got = groups.reduce((s, g) => s + progress(g, own).got, 0), total = groups.reduce((s, g) => s + g.keys.length, 0)
  const nowOf = (g) => mine.lives.filter((l) => l.model === model && !l.end_kind && g.keys.includes(l.entry_key)).at(-1)?.entry_key || null
  const setGoal = (g, k) => { try { k ? localStorage.setItem(goalKey(g.id), k) : localStorage.removeItem(goalKey(g.id)) } catch { /* private mode */ } setGoals(goals + 1) }
  const info = groups.map((g) => { const goal = getGoal(g.id), now = nowOf(g); let path = []; if (goal && g.keys.includes(goal)) { if (now) path = route(g, now, goal) || []; else for (const k of layout(g, book.byKey).cols[0] || []) { path = route(g, k, goal) || []; if (path.length) break } } return { g, goal, now, path } })
  return (
    <div className="dg-book" data-testid="dg-book">
      <div className="dg-bookbar">
        <select className="dg-search" value={model} onChange={(e) => setModel(e.target.value)} data-testid="dg-model" aria-label="รุ่นเครื่อง">{all.map((m) => <option key={m} value={m}>{myModels.includes(m) ? '★ ' : ''}{models[m] || m}</option>)}</select>
        <span className="dg-row"><button type="button" className="dg-chip sm" onClick={() => setZoom(Math.max(0.5, +(zoom - 0.15).toFixed(2)))} aria-label="ย่อผัง">−</button><b>{Math.round(zoom * 100)}%</b><button type="button" className="dg-chip sm" onClick={() => setZoom(Math.min(1.4, +(zoom + 0.15).toFixed(2)))} aria-label="ขยายผัง">+</button>
          {myModels.includes(model) && <button type="button" className={`dg-chip sm ${only ? 'on' : ''}`} onClick={() => setOnly(!only)}>เฉพาะเครื่องฉัน</button>}<button type="button" className={`dg-chip sm ${help ? 'on' : ''}`} onClick={() => setHelp(!help)}>วิธีอ่านผัง</button></span>
      </div>
      {help && <p className="dg-msg">เส้นสีออกจากแต่ละร่างไปยังกล่องเงื่อนไขของร่างถัดไป (สีเดียวกับกรอบของร่างนั้น) · ♥ ดำ = ต้องมี · ♥ เทา = มีหรือไม่ก็ได้ · ♡ = ว่าง · ร่างที่เคยเลี้ยงสีเต็ม ร่างที่ยังไม่เคยสีจาง · กรอบเขียว = ร่างในเครื่องตอนนี้ · แตะร่างหรือกล่องเพื่อดูรายละเอียดและตั้งเป้าหมาย · บน PC ชี้ที่ร่างเพื่อไล่เส้น</p>}
      <div className="dg-sum" data-testid="dg-progress"><b>{models[model] || model}</b><span>เลี้ยงแล้ว {got}/{total}</span></div>
      {groups.length > 1 && <div className="dg-row" data-testid="dg-versions">{groups.map((g) => { const q = progress(g, own); return <button key={g.id} type="button" className="dg-chip sm" onClick={() => document.getElementById(`dg-chart-${g.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })} data-testid="dg-version">{g.title}{q.got ? ` · ${q.got}/${q.all}` : ''}</button> })}</div>}
      {info.map(({ g, goal, now, path }, i) => <div key={g.id}>
        {goal && <span className="dg-goal" data-testid="dg-goal">🎯 {book.byKey[goal]?.name} · {path.length ? `${path.length - 1} ขั้นจาก${now ? 'ร่างตอนนี้' : 'ร่างแรก'}` : 'ยังไม่มีเส้นทางในผังนี้'} <button type="button" onClick={() => setGoal(g, '')} aria-label="ยกเลิกเป้าหมาย">✕</button></span>}
        <Chart group={g} book={book} img={img} own={own} now={now} goal={goal} path={path} zoom={zoom} index={i} onPick={(group, k) => setPick({ group, k })} /></div>)}
      <p className="dg-muted">ข้อมูลผังและเงื่อนไข: Humulos (humulos.com/digimon)</p>
      {pick && <EntrySheet k={pick.k} ctx={ctx} own={own} group={pick.group} L={layout(pick.group, book.byKey)} goal={getGoal(pick.group.id)} setGoal={(k) => setGoal(pick.group, k)} onPick={(k) => setPick({ ...pick, k })} onClose={() => setPick(null)} />}
    </div>
  )
}

function EntrySheet({ k, ctx, own, group, L, goal, setGoal, onPick, onClose }) {
  const { book, img } = ctx, e = book.byKey[k], o = own[k]
  const from = L.into[k] || [], to = L.out[k] || []
  const fus = (group.fusion || []).filter((f) => f.includes(k))
  const cond = condText(e, condLines)
  const Mini = ({ keys }) => keys.length ? <div className="dg-minis">{keys.map((x) => <button key={x} type="button" onClick={() => onPick(x)} className={own[x] ? 'own' : ''}><Sprite sha={book.art(x)} img={img} dim={!own[x]} size={32} /><small>{book.byKey[x]?.name}</small></button>)}</div> : <span className="dg-muted">—</span>
  return (
    <div className="dg-sheet" role="dialog" aria-label={e.name} data-testid="dg-entry" onClick={(ev) => ev.target === ev.currentTarget && onClose()}>
      <div className="dg-sheet-in">
        <div className="dg-sheet-head"><Sprite sha={book.art(k)} img={img} dim={!o} size={72} /><div><b>{e.name}</b><small>{[STAGE_TH[e.stage] || e.stage, e.attribute].filter(Boolean).join(' · ')}</small>
          <small className={o ? 'dg-ok' : 'dg-muted'} data-testid="dg-entry-own">{o ? `เลี้ยงแล้ว ${o.n} ชีวิต · ครั้งแรก ${o.first || '—'} · ${o.verified ? SOURCE_TH.device_verified : SOURCE_TH.manual}` : 'ยังไม่เคยเลี้ยง'}</small></div>
          <button type="button" className="dg-close" onClick={onClose} aria-label="ปิด">✕</button></div>
        <h4>มาจาก</h4><Mini keys={from} />
        <h4>ไปต่อได้</h4><Mini keys={to} />
        {fus.length > 0 && <><h4>Jogress</h4><Mini keys={[...new Set(fus.flat())].filter((x) => x !== k)} /></>}
        <h4>เงื่อนไข</h4>{cond.length ? <ul className="dg-cond" data-testid="dg-cond">{cond.map((c, i) => <li key={i}>{c}</li>)}</ul> : <span className="dg-muted">ไม่มีข้อมูลเงื่อนไขในสมุด</span>}
        {e.minutesToNext ? <p className="dg-muted">อยู่ในร่างนี้ราว {e.minutesToNext >= 60 ? `${Math.round(e.minutesToNext / 60)} ชม.` : `${e.minutesToNext} นาที`} ก่อนเปลี่ยนร่าง</p> : null}
        <div className="dg-actions">
          {goal === k ? <button type="button" className="dg-btn" onClick={() => setGoal('')}>ยกเลิกเป้าหมาย</button> : <button type="button" className="dg-btn gold" onClick={() => { setGoal(k); onClose() }} data-testid="dg-set-goal">🎯 ตั้งเป็นเป้าหมาย</button>}
          {e.source && <span className="dg-muted">ข้อมูลผัง: Humulos</span>}
        </div>
      </div>
    </div>
  )
}
