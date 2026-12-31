/** Pictures of the land on a canvas and on a page: one sheet of vegetables (four ages and the picked thing), tools, dishes, soil. Drawn by GPT for this game. */
import { VEG_BY_ID } from '../../lib/land/crops'
import { still } from '../BattleScene'
export const CROP = { w: 40, h: 44, cols: 5, rows: 12 }, TOOL = { hoe: 0, can: 1, seed: 2, compost: 3, sickle: 4, axe: 5, pick: 6, rod: 7, basket: 8, mallet: 9, map: 10, bucket: 11 }
export const rowOf = (k) => { const v = VEG_BY_ID[k]; return v ? v.art[0] * 4 + v.art[1] : -1 }
/** a plant with its foot at x, y */
export function drawCrop(g, k, stage, x, y, lean = 0) {
  const r = rowOf(k); g.save(); g.translate(Math.round(x), Math.round(y)); if (lean) g.transform(1, 0, lean, 1, 0, 0)
  if (r >= 0) { const im = still('land_crops'); if (im) g.drawImage(im, stage * CROP.w, r * CROP.h, CROP.w, CROP.h, -CROP.w / 2, -CROP.h + 2, CROP.w, CROP.h) }
  else { const im = still(stage === 3 ? `herb_${k}` : stage ? 'ld_herb1' : 'ld_herb0'); if (im) { const s = stage === 1 ? 0.72 : 1; g.drawImage(im, Math.round(-im.width * s / 2), Math.round(-im.height * s + 1), Math.round(im.width * s), Math.round(im.height * s)) } }
  g.restore()
}
export const drawTool = (g, i, x, y, z = 32) => { const im = still('land_tools'); if (im) g.drawImage(im, (i % 4) * 32, Math.floor(i / 4) * 32, 32, 32, x, y, z, z) }
