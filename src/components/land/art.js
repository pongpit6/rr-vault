/** Pictures of the land on a canvas and on a page: the vegetables (four ages and the picked thing), the 50 herbs (four ages), tools, dishes, soil. Drawn by GPT for this game. */
import { VEG_BY_ID } from '../../lib/land/crops'
import { HERBS } from '../../lib/herbFish'
import { still } from '../BattleScene'
export const CROP = { w: 40, h: 44, cols: 5, rows: 20 }, TOOL = { hoe: 0, can: 1, seed: 2, compost: 3, sickle: 4, axe: 5, pick: 6, rod: 7, basket: 8, mallet: 9, map: 10, bucket: 11 }
const HROW = Object.fromEntries(HERBS.map((h, i) => [h.id, i]))
export const rowOf = (k) => { const v = VEG_BY_ID[k]; return v ? v.art[0] * 4 + v.art[1] : -1 }
/** a plant with its foot at x, y */
export function drawCrop(g, k, stage, x, y, lean = 0) {
  const r = rowOf(k); g.save(); g.translate(Math.round(x), Math.round(y)); if (lean) g.transform(1, 0, lean, 1, 0, 0)
  if (r >= 0) { const im = still('land_crops'); if (im) g.drawImage(im, stage * CROP.w, r * CROP.h, CROP.w, CROP.h, -CROP.w / 2, -CROP.h + 2, CROP.w, CROP.h) }
  else { const im = still('land_herbs'), h = HROW[k]; if (im && h != null) g.drawImage(im, stage * CROP.w, h * CROP.h, CROP.w, CROP.h, -CROP.w / 2, -CROP.h + 2, CROP.w, CROP.h) }
  g.restore()
}
export const drawTool = (g, i, x, y, z = 32) => { const im = still('land_tools'); if (im) g.drawImage(im, (i % 4) * 32, Math.floor(i / 4) * 32, 32, 32, x, y, z, z) }
/** animals of the farm: sheet, size of a frame, how large they stand; frames: 0 still, 1–2 walking, 3 eating, 4 asleep */
export const BEAST_PIC = { hen: ['wl_chicken', 40, 40, 26], duck: ['wl_farmduck', 32, 28, 28], sheep: ['wl_sheep', 40, 40, 42], cow: ['wl_cow', 52, 44, 44], goat: ['wl_goat', 48, 42, 42], pheasant: ['wl_pheasant', 48, 30, 28] }
export function drawBeast(g, k, f, x, y, d) { const [n, w, h, z] = BEAST_PIC[k], im = still(n); if (!im) return; const s = z / h, F = Math.min(f, im.width / w - 1); g.save(); g.translate(Math.round(x), Math.round(y)); if (d < 0) g.scale(-1, 1); g.drawImage(im, F * w, 0, w, h, -(w * s) / 2, -z + 1, w * s, z); g.restore() }
export const drawGood = (g, i, x, y, z = 22) => { const im = still('land_goods'); if (im) g.drawImage(im, i * 32, 0, 32, 32, Math.round(x - z / 2), Math.round(y - z / 2), z, z) }
