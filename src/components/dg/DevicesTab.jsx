/**
 * My devices: register each real device, then record every life on it from the first form to the last
 * ("บันทึกเอง" now; the A-Com reader will add "ยืนยันจากเครื่อง" entries later). Nothing here pays anything.
 */
import { useMemo, useState } from 'react'
import { Sprite } from './shared'
import { layout, timeline, bangkokToday, END_TH, SOURCE_TH, STAGE_TH, ACOM_TO_MODEL } from '../../lib/dg/book'
import { saveDevice, lifeBegin, lifeAdd, lifeEnd, eventRemove } from '../../lib/dg/load'

const nameOf = (book, key) => (key?.startsWith('name:') ? key.slice(5) : book.byKey[key]?.name || key || '—')

export default function DevicesTab({ ctx }) {
  const { book, models, acom, mine } = ctx
  const [edit, setEdit] = useState(null) // device draft
  const [open, setOpen] = useState(null) // device id
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const options = useMemo(() => {
    const own = Object.keys(book.byModel).map((m) => ({ id: m, label: models[m] || m, book: true }))
    const mapped = new Set(Object.keys(ACOM_TO_MODEL))
    const extra = acom.devices.filter((d) => !mapped.has(d.id) && d.id !== 'battle').map((d) => ({ id: `acom:${d.id}`, label: d.title, book: false }))
    return [...own.sort((a, b) => a.label.localeCompare(b.label)), ...extra]
  }, [book, models, acom])
  const label = (m) => options.find((o) => o.id === m)?.label || m
  const run = async (fn, ok) => { setBusy(true); setMsg(''); try { await fn(); await ctx.refresh(); if (ok) setMsg(ok) } catch (e) { setMsg('บันทึกไม่สำเร็จ · ' + (e.message || e)) } finally { setBusy(false) } }
  const list = mine.devices.filter((d) => !d.archived), archived = mine.devices.filter((d) => d.archived)
  const dev = mine.devices.find((d) => d.id === open)

  if (dev) return <DeviceView ctx={ctx} dev={dev} label={label(dev.model)} busy={busy} run={run} msg={msg} onBack={() => { setOpen(null); setMsg('') }} onEdit={() => setEdit({ ...dev })} edit={edit} setEdit={setEdit} options={options} />
  return (
    <div className="dg-devices" data-testid="dg-devices">
      <div className="dg-sum"><b>เครื่องของฉัน</b><span>{list.length} เครื่อง</span><button type="button" className="dg-btn gold" onClick={() => setEdit({ model: options[0]?.id })} data-testid="dg-add-device">＋ ลงทะเบียนเครื่อง</button></div>
      {msg && <p className="dg-msg">{msg}</p>}
      {!list.length && <div className="dg-empty" data-testid="dg-no-devices"><b>ยังไม่มีเครื่อง</b><span>ลงทะเบียนเครื่องจริงที่คุณมีทีละเครื่อง แล้วบันทึกตัวที่เลี้ยงตั้งแต่ร่างแรกจนร่างสุดท้าย ทุกชีวิตจะอยู่ในสมุดตลอดไป</span></div>}
      <div className="dg-grid">
        {list.map((d) => <DeviceCard key={d.id} ctx={ctx} d={d} label={label(d.model)} onOpen={() => setOpen(d.id)} />)}
      </div>
      {archived.length > 0 && <details className="dg-muted"><summary>เครื่องที่เก็บไว้ ({archived.length})</summary><div className="dg-grid">{archived.map((d) => <DeviceCard key={d.id} ctx={ctx} d={d} label={label(d.model)} onOpen={() => setOpen(d.id)} />)}</div></details>}
      {edit && <DeviceForm edit={edit} setEdit={setEdit} options={options} book={book} busy={busy} onSave={() => run(() => saveDevice(edit), 'ลงทะเบียนแล้ว').then(() => setEdit(null))} />}
    </div>
  )
}

function DeviceCard({ ctx, d, label, onOpen }) {
  const { book, img, mine } = ctx
  const ls = mine.lives.filter((l) => l.device_id === d.id), cur = ls.filter((l) => !l.end_kind).at(-1)
  return (
    <button type="button" className="dg-card" onClick={onOpen} data-testid="dg-device">
      <Sprite sha={cur ? book.art(cur.entry_key) : null} img={img} size={48} />
      <div><b>{d.nickname || label}</b><small>{label}{d.version ? ` · ${book.titleOf(d.model, d.version)}` : ''}</small>
        <small className="dg-muted">{cur ? `ตอนนี้: ${nameOf(book, cur.entry_key)}` : 'ไม่ได้เลี้ยงอยู่'} · {ls.length} ชีวิต</small></div>
    </button>
  )
}

function DeviceForm({ edit, setEdit, options, book, busy, onSave }) {
  const vers = (book.byModel[edit.model] || []).map((g) => g.label)
  const f = (k) => (e) => setEdit({ ...edit, [k]: e.target.value })
  return (
    <div className="dg-sheet" role="dialog" aria-label="ลงทะเบียนเครื่อง" data-testid="dg-device-form" onClick={(e) => e.target === e.currentTarget && setEdit(null)}>
      <div className="dg-sheet-in">
        <div className="dg-sheet-head"><b>{edit.id ? 'แก้ไขเครื่อง' : 'ลงทะเบียนเครื่อง'}</b><button type="button" className="dg-close" onClick={() => setEdit(null)} aria-label="ปิด">✕</button></div>
        <label className="dg-field">รุ่น<select value={edit.model || ''} onChange={(e) => setEdit({ ...edit, model: e.target.value, version: '' })} data-testid="dg-f-model">{options.map((o) => <option key={o.id} value={o.id}>{o.label}{o.book ? '' : ' (ยังไม่มีผัง)'}</option>)}</select></label>
        {vers.length > 1 && <label className="dg-field">เวอร์ชัน / สาย<select value={edit.version || ''} onChange={f('version')} data-testid="dg-f-version"><option value="">ยังไม่ระบุ</option>{vers.map((v) => <option key={v} value={v}>{book.titleOf(edit.model, v)}</option>)}</select></label>}
        <label className="dg-field">ชื่อเล่น<input value={edit.nickname || ''} onChange={f('nickname')} placeholder="เช่น DMC สีเหลือง" maxLength={40} data-testid="dg-f-nick" /></label>
        <label className="dg-field">สีเครื่อง<input value={edit.color || ''} onChange={f('color')} placeholder="ไม่บังคับ" maxLength={30} /></label>
        <label className="dg-field">หมายเหตุ<input value={edit.note || ''} onChange={f('note')} placeholder="ไม่บังคับ" maxLength={120} /></label>
        <div className="dg-actions">
          {edit.id && <button type="button" className="dg-btn" onClick={() => setEdit({ ...edit, archived: !edit.archived })}>{edit.archived ? 'นำกลับมาใช้' : 'เก็บเครื่องนี้ไว้'}</button>}
          <button type="button" className="dg-btn gold" disabled={busy || !edit.model} onClick={onSave} data-testid="dg-f-save">บันทึก</button>
        </div>
      </div>
    </div>
  )
}

function DeviceView({ ctx, dev, label, busy, run, msg, onBack, onEdit, edit, setEdit, options }) {
  const { book, img, mine } = ctx
  const ls = mine.lives.filter((l) => l.device_id === dev.id).slice().reverse()
  const groups = book.byModel[dev.model] || []
  const group = groups.find((g) => g.label === dev.version) || (groups.length === 1 ? groups[0] : null)
  const [pickFor, setPickFor] = useState(null) // { life?: id, mode: 'start'|'next' }
  const [at, setAt] = useState(bangkokToday())
  const [free, setFree] = useState('')
  const current = ls.find((l) => !l.end_kind)
  const choices = useMemo(() => {
    if (!pickFor) return null
    const gs = group ? [group] : groups
    if (!gs.length) return { main: [], all: [] }
    const L = layout(gs[0], book.byKey)
    if (pickFor.mode === 'start') return { main: L.cols[0] || [], all: gs.flatMap((g) => g.keys) }
    const life = mine.lives.find((l) => l.id === pickFor.life)
    const g = gs.find((x) => x.keys.includes(life?.entry_key)) || gs[0]
    const L2 = layout(g, book.byKey)
    return { main: L2.out[life?.entry_key] || [], all: gs.flatMap((x) => x.keys) }
  }, [pickFor, group, groups, book, mine.lives])
  const choose = (key) => {
    const p = pickFor; setPickFor(null); setFree('')
    if (p.mode === 'start') run(() => lifeBegin(dev.id, key, at), 'เริ่มชีวิตใหม่แล้ว')
    else run(() => lifeAdd(p.life, key, at), `บันทึก ${nameOf(book, key)} แล้ว`)
  }
  return (
    <div className="dg-devices" data-testid="dg-device-view">
      <div className="dg-sum"><button type="button" className="dg-btn" onClick={onBack} data-testid="dg-back">← เครื่องทั้งหมด</button><b>{dev.nickname || label}</b><span className="dg-muted">{label}{dev.version ? ` · ${book.titleOf(dev.model, dev.version)}` : ''}</span><button type="button" className="dg-btn" onClick={onEdit}>แก้ไข</button></div>
      {msg && <p className="dg-msg" data-testid="dg-msg">{msg}</p>}
      {groups.length > 0 && <button type="button" className="dg-btn big" disabled={busy} onClick={() => ctx.openGate(dev.id)} data-testid="dg-dev-gate">🌀 เสียบเข้า Gate · ไปเล่นกับตัวในเครื่องนี้</button>}
      {!current && <button type="button" className="dg-btn gold big" disabled={busy} onClick={() => setPickFor({ mode: 'start' })} data-testid="dg-life-start">🥚 เริ่มเลี้ยงตัวใหม่</button>}
      {!groups.length && <p className="dg-muted">รุ่นนี้ยังไม่มีผังวิวัฒนาการในสมุด พิมพ์ชื่อร่างเองได้ตอนบันทึก</p>}
      {groups.length > 1 && !group && <p className="dg-muted">ยังไม่ได้ระบุเวอร์ชันของเครื่องนี้ ระบบจะให้เลือกจากทุกสายของรุ่นนี้ (ระบุได้ที่ "แก้ไข")</p>}
      {ls.map((l) => <LifeCard key={l.id} ctx={ctx} l={l} busy={busy} run={run} onNext={() => setPickFor({ mode: 'next', life: l.id })} />)}
      {!ls.length && <div className="dg-empty"><b>ยังไม่มีชีวิตที่บันทึก</b><span>กด "เริ่มเลี้ยงตัวใหม่" เมื่อฟักไข่ในเครื่องนี้</span></div>}
      {pickFor && choices && (
        <div className="dg-sheet" role="dialog" aria-label="เลือกร่าง" data-testid="dg-pick" onClick={(e) => e.target === e.currentTarget && setPickFor(null)}>
          <div className="dg-sheet-in">
            <div className="dg-sheet-head"><b>{pickFor.mode === 'start' ? 'ร่างแรกของชีวิตนี้' : 'โตเป็นร่างไหน'}</b><button type="button" className="dg-close" onClick={() => setPickFor(null)} aria-label="ปิด">✕</button></div>
            <label className="dg-field">วันที่<input type="date" value={at} max={bangkokToday()} onChange={(e) => setAt(e.target.value)} data-testid="dg-pick-date" /></label>
            {choices.main.length > 0 && <><h4>{pickFor.mode === 'start' ? 'ร่างแรกของผัง' : 'ไปต่อได้ตามผัง'}</h4><div className="dg-minis big">{choices.main.map((k) => <button key={k} type="button" onClick={() => choose(k)} data-testid="dg-pick-main"><Sprite sha={book.art(k)} img={img} size={44} /><small>{nameOf(book, k)}</small></button>)}</div></>}
            {choices.all.length > 0 && <details><summary>ร่างอื่นในรุ่นนี้ ({choices.all.length})</summary><div className="dg-minis">{choices.all.map((k) => <button key={k} type="button" onClick={() => choose(k)}><Sprite sha={book.art(k)} img={img} size={32} /><small>{nameOf(book, k)} <i className="dg-muted">{STAGE_TH[book.byKey[k]?.stage] || ''}</i></small></button>)}</div></details>}
            <div className="dg-field-row"><input value={free} onChange={(e) => setFree(e.target.value)} placeholder="หรือพิมพ์ชื่อร่างเอง" maxLength={40} data-testid="dg-pick-free" /><button type="button" className="dg-btn" disabled={!free.trim()} onClick={() => choose('name:' + free.trim())}>บันทึก</button></div>
          </div>
        </div>
      )}
      {edit && <DeviceForm edit={edit} setEdit={setEdit} options={options} book={book} busy={busy} onSave={() => run(() => saveDevice(edit), 'บันทึกแล้ว').then(() => setEdit(null))} />}
    </div>
  )
}

function LifeCard({ ctx, l, busy, run, onNext }) {
  const { book, img } = ctx
  const t = timeline(l), [ending, setEnding] = useState(false)
  return (
    <div className={`dg-life ${l.end_kind ? 'ended' : ''}`} data-testid="dg-life">
      <div className="dg-life-head"><b>{l.end_kind ? END_TH[l.end_kind] : 'กำลังเลี้ยง'}</b><small className="dg-muted">{l.started_at}{l.ended_at ? ` → ${l.ended_at}` : ''} · {SOURCE_TH[l.source] || l.source}</small></div>
      <ol className="dg-steps">
        {t.map((e, i) => <li key={e.id}><Sprite sha={book.art(e.data.key)} img={img} size={36} /><span><b>{nameOf(book, e.data.key)}</b><small className="dg-muted">{e.data.at}{e.source === 'device_verified' ? ' · ✔ เครื่อง' : ''}{e.data.note ? ` · ${e.data.note}` : ''}</small></span>
          {!l.end_kind && i === t.length - 1 && e.source === 'manual' && <button type="button" className="dg-x" disabled={busy} aria-label="ลบรายการนี้" title="ลบ (บันทึกผิด)" onClick={() => run(() => eventRemove(e.id), 'ลบแล้ว')} data-testid="dg-undo">↶</button>}</li>)}
      </ol>
      {!l.end_kind && <div className="dg-actions">
        <button type="button" className="dg-btn gold" disabled={busy} onClick={onNext} data-testid="dg-life-next">⬆ โตเป็นร่างถัดไป</button>
        {!ending ? <button type="button" className="dg-btn" onClick={() => setEnding(true)} data-testid="dg-life-end">จบชีวิตนี้</button>
          : Object.entries(END_TH).map(([k, v]) => <button key={k} type="button" className="dg-btn" disabled={busy} onClick={() => run(() => lifeEnd(l.id, k), 'บันทึกการจบชีวิตแล้ว')} data-testid={`dg-end-${k}`}>{v}</button>)}
      </div>}
      {l.end_kind && <div className="dg-actions"><button type="button" className="dg-btn sm" disabled={busy} onClick={() => run(() => lifeEnd(l.id, null), 'เปิดชีวิตนี้ต่อแล้ว')}>เปิดต่อ (บันทึกผิด)</button></div>}
    </div>
  )
}
