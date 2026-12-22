/** Pictures of fish, herbs and flowers; dim = a black silhouette for the ones not found yet */
import { fishUrl, herbUrl, flowerUrl, FW, FH, HW, HH } from './art'
const px = { imageRendering: 'pixelated', display: 'inline-block', flexShrink: 0 }
const sil = { filter: 'brightness(0) opacity(.28)' }
export const FishPic = ({ sp, m, size = 64, dim, style, className }) => <img src={fishUrl(sp, m)} alt="" draggable={false} className={className} width={size} height={Math.round((size * FH) / FW)} style={{ ...px, ...(dim ? sil : {}), ...style }} />
export const HerbPic = ({ id, size = 48, dim, style }) => <img src={herbUrl(id)} alt="" draggable={false} width={Math.round((size * HW) / HH)} height={size} style={{ ...px, ...(dim ? sil : {}), ...style }} />
export const FlowerPic = ({ k, size = 48, dim, style }) => <img src={flowerUrl(k)} alt="" draggable={false} width={Math.round((size * HW) / HH)} height={size} style={{ ...px, ...(dim ? sil : {}), ...style }} />
