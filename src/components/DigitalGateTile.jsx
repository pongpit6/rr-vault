/** Digital Gate entry (owner-only); the collection screen (dg/DigitalGate.jsx) loads on demand. */
import { useEffect, useState } from 'react'
import { isOwner } from '../lib/dg/load'

export function useDgOwner() {
  const [ok, setOk] = useState(false)
  useEffect(() => { let live = true; isOwner().then((v) => live && setOk(v)); return () => { live = false } }, [])
  return ok
}

/** the night station of the game's own town: file, left in %, width in px */
const ART = [['pine', -1, 42], ['oak', 9, 64], ['b_station', 24, 100], ['lamp1', 50, 16], ['train', 56, 243], ['pine', 92, 44]]

export function DigitalGateTile({ onOpen }) {
  return (
    <button type="button" onClick={onOpen} data-testid="game-tile-gate" className="col-span-2 px-card p-0 overflow-hidden text-left active:scale-[.99] transition dg-tile">
      <div className="dg-tile-art" aria-hidden="true">
        {ART.map(([f, l, w]) => <img key={f + l} src={`${import.meta.env.BASE_URL}sprites/dw_${f}.png`} alt="" style={{ left: `${l}%`, width: w }} />)}
        <i className="dg-tile-ring" />
      </div>
      <div className="dg-tile-txt"><b>Digital Gate</b><small>พาตัวที่เลี้ยงจริงออกผจญภัย · สมุดสะสมเครื่อง · ACom</small></div>
    </button>
  )
}
