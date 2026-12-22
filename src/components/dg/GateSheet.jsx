/**
 * "เสียบเข้า Gate" (owner 22 Dec 2026): say which device and which Digimon is in it now; the book works out how it got
 * there. The device itself only tells its current form, so when the tree has more than one way the player picks the one
 * that happened, and steps filled in this way are marked "เติมจากผัง". The A-Com reader will fill the first two answers in.
 */
import { useMemo, useState } from 'react'
import { Sprite } from './shared'
import { STAGE_TH, layout, timeline } from '../../lib/dg/book'
import { lineages } from '../../lib/dg/game'
import { lifeBegin, lifeAdd, lifeEnd } from '../../lib/dg/load'

export const FILLED = 'เติมจากผัง'

export default function GateSheet({ ctx, gated, onPlug, onClose, device = null, goDevices }) {
  const { book, img, models, mine } = ctx
  const devs = mine.devices.filter((d) => !d.archived && book.byModel[d.model])
  const [dev, setDev] = useState(device || (devs.length === 1 ? devs[0].id : null))
  const [key, setKey] = useState(null), [way, setWay] = useState(0), [q, setQ] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const d = devs.find((x) => x.id === dev)
  const run = d && mine.lives.filter((l) => l.device_id === d.id && !l.end_kind).at(-1)
  const groups = useMemo(() => { const gs = d ? book.byModel[d.model].filter((g) => !['archive', 'encounter'].includes(g.kind)) : []; const v = gs.filter((g) => g.label === d?.version); return v.length ? v : gs }, [d, book])
  const forms = useMemo(() => {
    const seen = new Set(), out = [], s = q.trim().toLowerCase()
    for (const g of groups) for (const k of layout(g, book.byKey).cols.flat()) { if (seen.has(k)) continue; seen.add(k); if (!s || book.byKey[k].name.toLowerCase().includes(s)) out.push({ k, g }) }
    return out
  }, [groups, book, q])
  // how it got there: from the running life when it can, else from the first form
  const plan = useMemo(() => {
    if (!key) return null
    const last = run && timeline(run).at(-1)?.data.key
    if (run && last === key) return { same: true, ways: [[key]] }
    const uniq = (list) => { const s = new Set(); return list.filter((p) => { const id = p.join('>'); return !s.has(id) && s.add(id) }) }
    const gs = groups.filter((g) => g.keys.includes(key))
    if (last) { const w = uniq(gs.flatMap((g) => (g.keys.includes(last) ? lineages(g, key, last) : []))); if (w.length) return { grow: true, ways: w } }
    const w = uniq(gs.flatMap((g) => lineages(g, key)))
    return { ways: w.length ? w : [[key]], replaces: !!run }
  }, [key, run, groups])
  const path = plan?.ways[Math.min(way, plan.ways.length - 1)]

  const go = async () => {
    setBusy(true); setErr('')
    try {
      let id = run?.id
      if (!plan.same) {
        const steps = plan.grow ? path.slice(1) : path
        const note = (i) => (i < steps.length - 1 ? FILLED : null)
        if (!plan.grow) {
          if (run) await lifeEnd(run.id, gated[run.id] ? 'gate' : 'finished')
          id = await lifeBegin(d.id, steps[0], null, note(0))
          for (let i = 1; i < steps.length; i++) await lifeAdd(id, steps[i], null, note(i))
        } else for (let i = 0; i < steps.length; i++) await lifeAdd(id, steps[i], null, note(i))
        await ctx.refresh()
      }
      onPlug(id)
    } catch (e) { setErr('บันทึกไม่สำเร็จ · ' + (e.message || e)); await ctx.refresh().catch(() => {}); setBusy(false) }
  }
  return (
    <div className="dg-sheet" role="dialog" aria-label="เสียบเข้า Gate" data-testid="dg-gate-sheet" onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="dg-sheet-in">
        <div className="dg-sheet-head"><b>เสียบเข้า Gate</b><button type="button" className="dg-close" onClick={onClose} aria-label="ปิด" disabled={busy}>✕</button></div>
        {!devs.length && <div className="dg-empty"><b>ยังไม่มีเครื่องที่มีผังในสมุด</b><span>ลงทะเบียนเครื่องจริงของคุณก่อน แล้วกลับมาเสียบเข้า Gate</span><button type="button" className="dg-btn gold" onClick={goDevices} data-testid="dg-gate-register">ไปลงทะเบียนเครื่อง</button></div>}
        {devs.length > 0 && <>
          <h4>1 · เครื่องไหน</h4>
          <div className="dg-row">{devs.map((x) => <button key={x.id} type="button" className={`dg-chip ${x.id === dev ? 'on' : ''}`} onClick={() => { setDev(x.id); setKey(null); setWay(0) }} data-testid="dg-gate-dev">{x.nickname || models[x.model] || x.model}{x.version ? ` · ${book.titleOf(x.model, x.version)}` : ''}</button>)}</div>
        </>}
        {d && !key && <>
          <h4>2 · ตอนนี้เป็นตัวไหน</h4>
          {run && <button type="button" className="dg-card" onClick={() => setKey(timeline(run).at(-1).data.key)} data-testid="dg-gate-current"><Sprite sha={book.art(run.entry_key)} img={img} size={44} /><div><b>ยังเป็น {book.byKey[run.entry_key]?.name || run.entry_key}</b><small className="dg-muted">ร่างล่าสุดที่บันทึกไว้ในเครื่องนี้</small></div></button>}
          <input className="dg-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="พิมพ์ชื่อเพื่อค้นหา" data-testid="dg-gate-search" />
          <div className="dg-minis dg-pickgrid">{forms.slice(0, 160).map(({ k }) => <button key={k} type="button" onClick={() => { setKey(k); setWay(0) }} data-testid="dg-gate-form" data-key={k}><Sprite sha={book.art(k)} img={img} size={40} /><small>{book.byKey[k].name}</small><small className="dg-muted">{STAGE_TH[book.byKey[k].stage] || ''}</small></button>)}</div>
          {forms.length > 160 && <p className="dg-muted">มีอีก {forms.length - 160} ร่าง พิมพ์ชื่อเพื่อค้นหา</p>}
        </>}
        {plan && path && <>
          <h4>3 · เส้นทางที่เลี้ยงมา {plan.ways.length > 1 && <span className="dg-muted">ผังมี {plan.ways.length} ทาง เลือกทางที่เลี้ยงจริง</span>}</h4>
          <div className="dg-ways" data-testid="dg-gate-ways">{plan.ways.map((p, i) => (
            <button key={i} type="button" className={`dg-way ${i === way ? 'on' : ''}`} onClick={() => setWay(i)} data-testid="dg-gate-way">{p.map((k, j) => <span key={k}>{j > 0 && <i>→</i>}<Sprite sha={book.art(k)} img={img} size={34} title={book.byKey[k]?.name} /><small>{book.byKey[k]?.name}</small></span>)}</button>))}</div>
          <p className="dg-muted">{plan.same ? 'บันทึกครบแล้ว เสียบเข้าได้เลย' : plan.grow ? `ต่อจากชีวิตเดิมในเครื่องนี้ · ร่างที่ข้ามไปจะติดป้าย "${FILLED}"` : `${plan.replaces ? 'ชีวิตก่อนหน้าในเครื่องนี้จะถูกปิดและเก็บไว้ในสมุด · ' : ''}ร่างก่อนหน้าจะลงสมุดให้และติดป้าย "${FILLED}"`}</p>
          {err && <p className="dg-msg">{err}</p>}
          <div className="dg-actions"><button type="button" className="dg-btn" disabled={busy} onClick={() => setKey(null)}>เลือกตัวใหม่</button><button type="button" className="dg-btn gold" disabled={busy} onClick={go} data-testid="dg-gate-go">{busy ? 'กำลังเปิดประตู…' : '🌀 เสียบเข้า Gate'}</button></div>
        </>}
      </div>
    </div>
  )
}
