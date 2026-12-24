/**
 * ACom tools inside LifeQuest (owner 21 Dec 2026: every ACom Wiki function without opening the site).
 * Commands come from the private pack (compiled by the ACom Wiki team and contributors; credits shown below).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { support, wifiConfig, saveWifiConfig, looksLikeCode, cleanCode, usbHelp, LISTEN } from '../../lib/dg/acom'

const FAV = 'lq.dg.acom.fav', LAST = 'lq.dg.acom.dev', MINE = 'lq.dg.acom.custom'
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private mode */ } }

export default function AcomTab({ ctx }) {
  const { acom, link, linkState, log, clearLog } = ctx
  const sup = support()
  const [dev, setDev] = useState(() => load(LAST, 'dmc'))
  const [q, setQ] = useState('')
  const [fav, setFav] = useState(() => load(FAV, []))
  const [custom, setCustom] = useState('')
  const [saved, setSaved] = useState(() => load(MINE, []))
  const [repeat, setRepeat] = useState(false)
  const [err, setErr] = useState('')
  const [wifi, setWifi] = useState(null)
  const [show, setShow] = useState('cmds') // cmds | digit | credits
  const mon = useRef(null)
  useEffect(() => keep(LAST, dev), [dev])
  useEffect(() => { if (mon.current) mon.current.scrollTop = mon.current.scrollHeight }, [log])
  const device = acom.devices.find((d) => d.id === dev) || acom.devices[0]
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    const all = device.rows.map((r, i) => ({ ...r, fid: `${device.id}:${i}` }))
    return s ? all.filter((r) => `${r.m} ${r.t} ${r.d}`.toLowerCase().includes(s)) : all
  }, [device, q])
  const byMethod = useMemo(() => { const m = new Map(); for (const r of rows) { const k = r.m || 'อื่น ๆ'; if (!m.has(k)) m.set(k, []); m.get(k).push(r) } return [...m] }, [rows])
  const favRows = acom.devices.flatMap((d) => d.rows.map((r, i) => ({ ...r, fid: `${d.id}:${i}`, dev: d.title }))).filter((r) => fav.includes(r.fid))

  const connect = async (k, opt) => { setErr(''); try { await link.connect(k, opt) } catch (e) { if (k === 'usb') setErr(usbHelp(e)); else if (e?.name !== 'NotFoundError') setErr(e.message || String(e)) } }
  const send = async (code) => { setErr(''); try { await link.send(code, { repeat }) } catch (e) { setErr(e.message || String(e)) } }
  const toggleFav = (fid) => { const n = fav.includes(fid) ? fav.filter((x) => x !== fid) : [...fav, fid]; setFav(n); keep(FAV, n) }
  const saveCustom = () => { const c = cleanCode(custom); if (!c || saved.includes(c)) return; const n = [c, ...saved].slice(0, 30); setSaved(n); keep(MINE, n) }
  const connected = !!linkState.kind, [codeOf, setCodeOf] = useState(null) // the long code shows after a tap on its row

  const Row = ({ r, showDev }) => (
    <div className="dg-cmd" data-testid="dg-cmd">
      <button type="button" className={`dg-star ${fav.includes(r.fid) ? 'on' : ''}`} onClick={() => toggleFav(r.fid)} aria-label="ติดดาว">★</button>
      <button type="button" className="dg-cmdname" aria-expanded={codeOf === r.fid} onClick={() => setCodeOf(codeOf === r.fid ? null : r.fid)}><b>{r.t || r.id}</b>{showDev && <small className="dg-muted">{r.dev}</small>}{codeOf === r.fid ? <code>{r.d}</code> : <small className="dg-muted">แตะดูโค้ด</small>}</button>
      <button type="button" className="dg-btn gold" disabled={!connected} onClick={() => send(r.d)} data-testid="dg-send">ส่ง</button>
    </div>
  )

  return (
    <div className="dg-acom" data-testid="dg-acom">
      <section className="dg-panel">
        <div className="dg-sum"><b>เชื่อมต่อ</b>{connected ? <span className="dg-ok" data-testid="dg-link-state">● {linkState.kind.toUpperCase()} · ส่งแล้ว {linkState.sent} ครั้ง</span> : <span className="dg-muted" data-testid="dg-link-state">ยังไม่ได้เชื่อมต่อ</span>}</div>
        <div className="dg-row">
          <button type="button" className={`dg-btn ${linkState.kind === 'usb' ? 'gold' : ''}`} disabled={!sup.usb} onClick={() => connect('usb')} data-testid="dg-usb">🔌 USB (A-Com)</button>
          <button type="button" className={`dg-btn ${linkState.kind === 'bt' ? 'gold' : ''}`} disabled={!sup.bt} onClick={() => connect('bt')} data-testid="dg-bt">ᛒ BTCom</button>
          <button type="button" className={`dg-btn ${linkState.kind === 'wifi' ? 'gold' : ''}`} onClick={() => (wifiConfig().apiKey ? connect('wifi') : setWifi(wifiConfig()))} data-testid="dg-wifi">📶 WiFiCom</button>
          {connected && <button type="button" className="dg-btn" onClick={() => link.disconnect()} data-testid="dg-disconnect">ตัดการเชื่อมต่อ</button>}
          <label className="dg-toggle" title="BTCom / WiFiCom ส่งซ้ำทุก 4 วินาที"><input type="checkbox" checked={repeat} onChange={(e) => { setRepeat(e.target.checked); if (!e.target.checked) link.stopRepeat() }} data-testid="dg-repeat" /> ส่งซ้ำทุก 4 วิ (BTCom/WiFiCom)</label>
        </div>
        {linkState.kind === 'usb' && <div className="dg-row" data-testid="dg-listen"><button type="button" className="dg-btn sm" onClick={() => send('I')} data-testid="dg-ask-version">ถามรุ่น A-Com</button><span className="dg-muted">ฟังอย่างเดียว:</span>{LISTEN.map(([c, th]) => <button key={c} type="button" className="dg-btn sm" onClick={() => send(c)} data-testid={`dg-listen-${c}`}>{th}</button>)}</div>}
        <details className="dw-det"><summary>A-Com แบบมีจอ ต้องทำอย่างไร</summary><p>ที่ตัวเครื่อง เข้าเมนู WIFICOM แล้วเลือก MODE: SERIAL ให้ขึ้น USB Serial ก่อน จึงจะตอบคำสั่งจากหน้านี้</p><p>เครื่องตอบช้าประมาณ 5–10 วินาที รอคำตอบก่อนค่อยกดใหม่</p><p>จะอ่านเครื่องเล่น: กดปุ่มฟังให้ตรงกับแบบของเครื่อง เสียบเครื่องเล่น แล้วกดเมนูสู้บนเครื่องเล่น ถ้าได้ข้อมูลจะขึ้นบรรทัดที่มี r: ตามด้วยตัวเลข</p></details>
        {!sup.usb && <p className="dg-muted">USB ต้องใช้ Chrome หรือ Edge บน PC · มือถือใช้ BTCom หรือ WiFiCom</p>}
        {err && <p className="dg-msg" data-testid="dg-acom-err">{err}</p>}
        {err && sup.usb && !connected && <button type="button" className="dg-btn sm" onClick={() => connect('usb', { pick: true })} data-testid="dg-usb-pick">เลือกพอร์ตใหม่</button>}
      </section>

      <section className="dg-panel">
        <div className="dg-sum"><b>จอข้อมูล</b><span className="dg-muted">{log.length} บรรทัด</span><button type="button" className="dg-btn sm" onClick={clearLog}>ล้าง</button><button type="button" className="dg-btn sm" onClick={() => navigator.clipboard?.writeText(log.map((m) => `${new Date(m.at).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok' })} ${m.dir} ${m.text}`).join('\n'))}>คัดลอก</button></div>
        <div className="dg-monitor" ref={mon} data-testid="dg-monitor">
          {!log.length && <span className="dg-muted">รอข้อมูล… เชื่อมต่อแล้วกดส่งคำสั่ง ข้อมูลที่เครื่องตอบกลับจะขึ้นที่นี่</span>}
          {log.map((m, i) => <div key={i} className={`dg-line ${m.dir}`}><i>{new Date(m.at).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour12: false })}</i><b>{{ in: '◀', out: '▶', sys: '•', err: '!' }[m.dir]}</b><span>{m.text}</span></div>)}
        </div>
        <div className="dg-field-row">
          <input value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && custom.trim()) send(custom) }} placeholder="โค้ดเอง เช่น V1-0000" spellCheck={false} autoCapitalize="characters" data-testid="dg-custom" />
          <button type="button" className="dg-btn gold" disabled={!connected || !custom.trim()} onClick={() => send(custom)} data-testid="dg-custom-send">ส่ง</button>
          <button type="button" className="dg-btn" disabled={!looksLikeCode(custom)} onClick={saveCustom} title="เก็บโค้ดนี้ไว้">เก็บ</button>
        </div>
        {saved.length > 0 && <div className="dg-row">{saved.map((c) => <span key={c} className="dg-saved"><button type="button" disabled={!connected} onClick={() => send(c)}>{c}</button><button type="button" aria-label="ลบ" onClick={() => { const n = saved.filter((x) => x !== c); setSaved(n); keep(MINE, n) }}>✕</button></span>)}</div>}
      </section>

      <section className="dg-panel">
        <div className="dg-row">
          {[['cmds', 'คำสั่งตามเครื่อง'], ['digit', 'D-Tector & D-Spirit'], ['credits', 'เครดิต']].map(([id, t]) => <button key={id} type="button" className={`dg-chip ${show === id ? 'on' : ''}`} onClick={() => setShow(id)} data-testid={`dg-show-${id}`}>{t}</button>)}
        </div>
        {show === 'cmds' && <>
          {favRows.length > 0 && <><h4>★ ที่ใช้บ่อย</h4>{favRows.map((r) => <Row key={r.fid} r={r} showDev />)}</>}
          <div className="dg-row dg-scroll" data-testid="dg-acom-devices">{acom.devices.map((d) => <button key={d.id} type="button" className={`dg-chip sm ${d.id === device.id ? 'on' : ''}`} onClick={() => setDev(d.id)}>{d.title} · {d.rows.length}</button>)}</div>
          <input className="dg-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`ค้นใน ${device.title}`} data-testid="dg-acom-search" />
          {byMethod.map(([m, rs]) => <div key={m}><h4>{m} <span className="dg-muted">{rs.length}</span></h4>{rs.map((r) => <Row key={r.fid} r={r} />)}</div>)}
          {!rows.length && <p className="dg-muted">ไม่พบคำสั่ง</p>}
        </>}
        {show === 'digit' && <div data-testid="dg-digit"><p className="dg-muted">รหัส Digi-Digit สำหรับพิมพ์เข้าเครื่อง D-Tector / D-Spirit เอง (ไม่ได้ส่งผ่าน A-Com)</p>
          {[...new Set(acom.digit.map((x) => x.g))].map((g) => <div key={g}><h4>{g}</h4><div className="dg-digits">{acom.digit.filter((x) => x.g === g).map((x) => <span key={x.n + x.c}><b>{x.n}</b><code>{x.c}</code></span>)}</div></div>)}</div>}
        {show === 'credits' && <div className="dg-credits" data-testid="dg-credits">
          <p>คำสั่งทั้งหมดมาจาก <b>ACom Wiki</b> ({acom.source}) รวบรวมโดย {acom.compiled_by} · เก็บสำเนาไว้ใช้ส่วนตัว {acom.fetched}</p>
          <ol>{acom.credits.map((c, i) => <li key={i}><b>{c.who}</b> — {c.what}</li>)}</ol>
          <p className="dg-muted">การเชื่อมต่ออิงโครงการ DMComm (github.com/dmcomm, MIT)</p>
        </div>}
      </section>

      {wifi && <div className="dg-sheet" role="dialog" aria-label="WiFiCom" onClick={(e) => e.target === e.currentTarget && setWifi(null)}>
        <div className="dg-sheet-in">
          <div className="dg-sheet-head"><b>WiFiCom</b><button type="button" className="dg-close" onClick={() => setWifi(null)} aria-label="ปิด">✕</button></div>
          <p className="dg-muted">ใส่ API key และ Application ID ของคุณเองจาก wificom.dev (เก็บไว้ในเครื่องนี้เท่านั้น)</p>
          <label className="dg-field">API key<input value={wifi.apiKey || ''} onChange={(e) => setWifi({ ...wifi, apiKey: e.target.value })} autoComplete="off" /></label>
          <label className="dg-field">Application ID<input value={wifi.appUuid || ''} onChange={(e) => setWifi({ ...wifi, appUuid: e.target.value })} autoComplete="off" /></label>
          <div className="dg-actions"><button type="button" className="dg-btn gold" onClick={() => { saveWifiConfig(wifi); setWifi(null); connect('wifi') }}>บันทึกและเชื่อมต่อ</button></div>
        </div>
      </div>}
    </div>
  )
}
