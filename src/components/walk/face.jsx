/** faces, names and life bars of the four, for the walk and its menu */
import { useEffect, useRef } from 'react'
import { CRAFTS } from '../../lib/walk/craft'
const { Image } = globalThis
export const TH = { knight: 'ฮีโร่', healer: 'ลูน่า', mage: 'ไพร์', ranger: 'ฟิน' }
export const thingTh = (id) => (id === 'potion' ? 'ยาฟื้นพลัง' : CRAFTS[id].th)
const SPR = { knight: 'hero_idle', healer: 'healer_idle', mage: 'mage_idle', ranger: 'ranger_idle' }
export const Face = ({ id, size = 30, src = null }) => { const c = useRef(null); useEffect(() => { const im = new Image(), g = c.current?.getContext('2d'); if (!g) return; im.onload = () => { g.clearRect(0, 0, 30, 30); g.imageSmoothingEnabled = false; if (src) { const s = Math.min(im.width, im.height, 64); g.drawImage(im, 0, 0, s, s, 1, 1, 28, 28) } else g.drawImage(im, 17, 4, 30, 30, 0, 0, 30, 30) }; im.src = `./sprites/${src || faceOf(id)}.png` }, [id, src]); return <canvas ref={c} width="30" height="30" style={{ width: size, height: size }} aria-hidden="true" /> }
const faceOf = (id) => heroSheetName(SPR[id])
let sheetName = (n) => n; const heroSheetName = (n) => sheetName(n)
import('../../lib/heroStage').then((m) => { sheetName = m.heroSheet }).catch(() => {})
/** the bar of one of the four: what he has, the dark piece that no skill can fill, and (from) what a thing of the bag would add */
export const Life = ({ hp, wd = 0, from = null }) => <i className="life">{from != null && hp > from && <u style={{ width: `${Math.min(1, hp) * 100}%` }} />}<b style={{ width: `${Math.min(1, from ?? hp) * 100}%` }} data-low={(from ?? hp) < 0.35 ? 1 : 0} />{wd > 0.004 && <s style={{ width: `${wd * 100}%` }} />}</i>
