/** Digital Gate entry (owner-only); the collection screen (dg/DigitalGate.jsx) loads on demand. */
import { useEffect, useState } from 'react'
import { isOwner } from '../lib/dg/load'

export function useDgOwner() {
  const [ok, setOk] = useState(false)
  useEffect(() => { let live = true; isOwner().then((v) => live && setOk(v)); return () => { live = false } }, [])
  return ok
}

export function DigitalGateTile({ onOpen }) {
  return (
    <button type="button" onClick={onOpen} data-testid="game-tile-gate" className="col-span-2 px-card p-0 overflow-hidden text-left active:scale-[.99] transition">
      <div className="dg-tile"><span className="dg-tile-ring" aria-hidden="true" /><b>Digital Gate</b><small>สมุดสะสมเครื่องจริง · ทุกชีวิตที่เลี้ยง · เครื่องมือ ACom</small></div>
    </button>
  )
}
