/** Pictures of fish, herbs and flowers; dim = a black silhouette for the ones not found yet */
import { useEffect, useRef } from 'react'
import { fishUrl, fishCanvas, herbUrl, flowerUrl, FW, FH, HW, HH } from './art'
const px = { imageRendering: 'pixelated', display: 'inline-block', flexShrink: 0 }
const sil = { filter: 'brightness(0) opacity(.28)' }
/** a bred fish is painted on a canvas from its own picture */
function Bred({ sp, m, ...p }) {
  const ref = useRef(null)
  useEffect(() => { let on = true; fishCanvas(sp, m).ready.then((c) => { const e = ref.current; if (!on || !e) return; e.width = c.width; e.height = c.height; e.getContext('2d').drawImage(c, 0, 0) }); return () => { on = false } }, [sp, m?.c, m?.p]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} width={48} height={FH} {...p} />
}
export function FishPic({ sp, m, size = 64, dim, style, className }) {
  const url = fishUrl(sp, m), st = { ...px, objectFit: 'contain', width: size, height: Math.round((size * FH) / FW), ...(dim ? sil : {}), ...style }
  return url ? <img src={url} alt="" draggable={false} className={className} style={st} /> : <Bred sp={sp} m={m} className={className} style={st} />
}
export const HerbPic = ({ id, size = 48, dim, style }) => <img src={herbUrl(id)} alt="" draggable={false} width={Math.round((size * HW) / HH)} height={size} style={{ ...px, ...(dim ? sil : {}), ...style }} />
export const FlowerPic = ({ k, size = 48, dim, style }) => <img src={flowerUrl(k)} alt="" draggable={false} width={Math.round((size * HW) / HH)} height={size} style={{ ...px, ...(dim ? sil : {}), ...style }} />
