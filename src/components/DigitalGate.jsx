/**
 * Digital Gate (V42) inside LifeQuest. Owner 21 Dec 2026: play as much as you like, no tie to the main economy
 * (no FIAT/GOLD either way). The game itself is V42 unchanged, assembled from private packs (lib/dg/assemble.js)
 * into a sandboxed frame (scripts only, no access to this app's storage or session); its save comes back
 * through postMessage and is kept in Supabase. "เล่นทดลอง" opens V42's own no-save preview mode.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { assemble, SAVE_KEY } from '../lib/dg/assemble'
import { loadPacks, loadImages, getSave, putSave, pendingSave, seedOf } from '../lib/dg/load'

export default function DigitalGate({ onClose }) {
  const [demo, setDemo] = useState(false)
  const [phase, setPhase] = useState('load') // load | play | error
  const [prog, setProg] = useState({ done: 0, total: 1, label: '' })
  const [err, setErr] = useState('')
  const [sync, setSync] = useState('ok') // ok | saving | offline | conflict
  const [html, setHtml] = useState('')
  const frame = useRef(null), rev = useRef(0), packs = useRef(null), images = useRef(null), timer = useRef(null), last = useRef(null)

  // load packs + images once, then (re)build the page for the chosen mode
  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        if (!packs.current) packs.current = await loadPacks((d, t, l) => live && setProg({ done: d, total: t, label: l }))
        if (!images.current) images.current = await loadImages((d, t, l) => live && setProg({ done: d, total: t, label: l }))
        let seed = {}
        if (!demo) {
          const pend = await pendingSave(), s = await getSave()
          rev.current = s.rev
          let data = s.data
          if (pend?.slot && pend.rev === s.rev) { const w = await putSave(pend.slot, s.rev); if (w.ok) { rev.current = w.rev; data = { slot: pend.slot } } }
          seed = seedOf(data)
        }
        if (!live) return
        setHtml(assemble((n) => packs.current[n], images.current, { seed, demo }))
        setPhase('play')
      } catch (e) { if (live) { setErr(e.code === '42501' ? 'บัญชีนี้ไม่มีสิทธิ์เปิด Digital Gate' : 'โหลดไม่สำเร็จ · ' + (e.message || e)); setPhase('error') } }
    })()
    return () => { live = false }
  }, [demo])

  // saves from the game frame (only from our own frame, only the V42 save key)
  useEffect(() => {
    const flush = async () => {
      const slot = last.current; if (!slot) return
      setSync('saving')
      const r = await putSave(slot, rev.current).catch(() => ({ offline: true }))
      if (r.ok) { rev.current = r.rev; last.current = null; setSync('ok') } else setSync(r.conflict ? 'conflict' : 'offline')
    }
    const on = (e) => {
      if (demo || e.source !== frame.current?.contentWindow || e.data?.dg !== 'save' || e.data.key !== SAVE_KEY) return
      try { last.current = JSON.parse(e.data.value) } catch { return }
      clearTimeout(timer.current); timer.current = setTimeout(flush, 1200)
    }
    window.addEventListener('message', on)
    const bye = () => { if (last.current) flush() }
    window.addEventListener('pagehide', bye)
    return () => { window.removeEventListener('message', on); window.removeEventListener('pagehide', bye); clearTimeout(timer.current); bye() }
  }, [demo])

  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])

  const useMine = async () => { const s = await getSave(); rev.current = s.rev; const r = await putSave(last.current, s.rev); if (r.ok) { rev.current = r.rev; last.current = null; setSync('ok') } }
  const useLatest = async () => { const s = await getSave(); rev.current = s.rev; last.current = null; setSync('ok'); setHtml(assemble((n) => packs.current[n], images.current, { seed: seedOf(s.data) })) }
  const pct = Math.round((100 * prog.done) / Math.max(1, prog.total))

  return createPortal(
    <div className="dg-shell" data-testid="dg-shell" role="dialog" aria-label="Digital Gate">
      <div className="dg-bar">
        <b>Digital Gate</b>
        <button type="button" className={`dg-chip ${demo ? 'on' : ''}`} onClick={() => setDemo(!demo)} data-testid="dg-demo">{demo ? 'โหมดทดลอง · ไม่บันทึก' : 'เล่นทดลอง'}</button>
        {!demo && phase === 'play' && <span className={`dg-sync ${sync}`} data-testid="dg-sync">{{ ok: '☁️ บันทึกแล้ว', saving: '☁️ กำลังบันทึก…', offline: '📴 ยังไม่ได้ซิงก์ · เก็บในเครื่องไว้ก่อน', conflict: '⚠️ มีเซฟใหม่กว่าจากอีกเครื่อง' }[sync]}</span>}
        {sync === 'conflict' && <><button type="button" className="dg-chip" onClick={useLatest} data-testid="dg-use-latest">โหลดเซฟล่าสุด</button><button type="button" className="dg-chip" onClick={useMine} data-testid="dg-use-mine">ใช้เซฟเครื่องนี้</button></>}
        <button type="button" className="dg-close" onClick={onClose} aria-label="ปิด" data-testid="dg-close">✕</button>
      </div>
      {phase === 'load' && <div className="dg-load" data-testid="dg-load"><b>กำลังเปิดประตู…</b><div className="dg-meter"><i style={{ width: `${pct}%` }} /></div><small>{prog.label} {prog.done}/{prog.total} · ครั้งแรกดาวน์โหลดราว 4 MB ครั้งต่อไปเปิดจากเครื่อง</small></div>}
      {phase === 'error' && <div className="dg-load" data-testid="dg-error"><b>เปิดไม่ได้</b><small>{err}</small></div>}
      {phase === 'play' && <iframe ref={frame} key={(demo ? 'd' : 's') + html.length} title="Digital Gate" className="dg-frame" sandbox="allow-scripts" srcDoc={html} data-testid="dg-frame" />}
    </div>, document.body)
}
