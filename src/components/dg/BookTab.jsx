/** Collection book: trees per device model and version (Humulos-style). Raised = full colour, not yet = faded. */
import { useMemo, useState } from 'react'
import { Sprite } from './DigitalGate'
import { layout, ownedOf, route, condText, progress, STAGE_TH, SOURCE_TH } from '../../lib/dg/book'

const goalKey = (g) => `lq.dg.goal.${g}`
const getGoal = (g) => { try { return localStorage.getItem(goalKey(g)) || '' } catch { return '' } }

export default function BookTab({ ctx }) {
  const { book, img, models, mine } = ctx
  const own = useMemo(() => ownedOf(mine.lives), [mine.lives])
  const myModels = useMemo(() => [...new Set(mine.devices.filter((d) => !d.archived).map((d) => d.model))].filter((m) => book.byModel[m]), [mine.devices, book])
  const all = Object.keys(book.byModel).sort((a, b) => (myModels.includes(b) - myModels.includes(a)) || (models[a] || a).localeCompare(models[b] || b))
  const [model, setModel] = useState(() => myModels[0] || all[0])
  const groups = book.byModel[model] || []
  const [gid, setGid] = useState(null)
  const group = groups.find((g) => g.id === gid) || groups[0]
  const [pick, setPick] = useState(null)
  const [goal, setGoalState] = useState(() => (group ? getGoal(group.id) : ''))
  const setGoal = (k) => { try { k ? localStorage.setItem(goalKey(group.id), k) : localStorage.removeItem(goalKey(group.id)) } catch { /* private mode */ } setGoalState(k) }
  const L = useMemo(() => group && layout(group, book.byKey), [group, book])
  // where I am now on this model/version: the latest form of an unfinished life
  const now = useMemo(() => {
    const ls = mine.lives.filter((l) => l.model === model && !l.end_kind && group?.keys.includes(l.entry_key))
    return ls.length ? ls[ls.length - 1].entry_key : null
  }, [mine.lives, model, group])
  const path = useMemo(() => {
    if (!group || !goal || !group.keys.includes(goal)) return []
    const from = now || L.cols[0]?.[0]
    return route(group, from, goal) || []
  }, [group, goal, now, L])
  const onPath = new Set(path)
  const p = group ? progress(group, own) : { got: 0, all: 0 }
  const modelTotal = groups.reduce((s, g) => s + progress(g, own).got, 0), modelAll = groups.reduce((s, g) => s + g.keys.length, 0)
  const switchGroup = (id) => { setGid(id); setGoalState(getGoal(id)); setPick(null) }
  const switchModel = (m) => { setModel(m); setGid(null); const g0 = book.byModel[m]?.[0]; setGoalState(g0 ? getGoal(g0.id) : ''); setPick(null) }

  return (
    <div className="dg-book" data-testid="dg-book">
      <div className="dg-row dg-scroll" data-testid="dg-models">
        {all.map((m) => <button key={m} type="button" className={`dg-chip ${m === model ? 'on' : ''} ${myModels.includes(m) ? 'mine' : ''}`} onClick={() => switchModel(m)} data-testid={`dg-model-${m}`}>{myModels.includes(m) ? '★ ' : ''}{models[m] || m}</button>)}
      </div>
      {groups.length > 1 && <div className="dg-row dg-scroll" data-testid="dg-versions">
        {groups.map((g) => { const q = progress(g, own); return <button key={g.id} type="button" className={`dg-chip sm ${g.id === group.id ? 'on' : ''}`} onClick={() => switchGroup(g.id)} data-testid="dg-version">{g.label}{q.got ? ` · ${q.got}/${q.all}` : ''}</button> })}
      </div>}
      <div className="dg-sum" data-testid="dg-progress"><b>{group?.label}</b><span>เลี้ยงแล้ว {p.got}/{p.all}</span><span className="dg-muted">ทั้งรุ่น {modelTotal}/{modelAll}</span>
        {goal && <span className="dg-goal" data-testid="dg-goal">🎯 {book.byKey[goal]?.name} · {path.length ? `${path.length - 1} ขั้นจาก${now ? 'ร่างตอนนี้' : 'ไข่'}` : 'ยังไม่มีเส้นทางในผังนี้'} <button type="button" onClick={() => setGoal('')} aria-label="ยกเลิกเป้าหมาย">✕</button></span>}
      </div>
      {L && <div className="dg-tree" data-testid="dg-tree">
        {L.cols.map((col, i) => (
          <div key={i} className="dg-col">
            {col.map((k) => { const e = book.byKey[k], o = own[k]; return (
              <button key={k} type="button" className={`dg-node ${o ? 'own' : ''} ${k === now ? 'now' : ''} ${onPath.has(k) ? 'path' : ''}`} onClick={() => setPick(k)} data-testid="dg-node" data-key={k} data-own={o ? 1 : 0}>
                <Sprite sha={book.art(k)} img={img} dim={!o} size={44} />
                <small>{e.name}</small>
              </button>) })}
          </div>))}
      </div>}
      {pick && <EntrySheet k={pick} ctx={ctx} own={own} group={group} L={L} goal={goal} setGoal={setGoal} onPick={setPick} onClose={() => setPick(null)} />}
    </div>
  )
}

function EntrySheet({ k, ctx, own, group, L, goal, setGoal, onPick, onClose }) {
  const { book, img } = ctx, e = book.byKey[k], o = own[k]
  const from = L.into[k] || [], to = L.out[k] || []
  const fus = (group.fusion || []).filter((f) => f.includes(k))
  const cond = condText(e)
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
