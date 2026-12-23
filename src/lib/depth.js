/** Depth for flat backdrops: the far picture drifts a little one way, the plants and stones in front (fg_* strips) go further the other way. */
import { motionOn } from './juice'

/** the ground line of each map picture (its own pixels, of 120) */
export const MAP_GROUND = { meadow: 93, forest: 82, mine: 88, swamp: 95, desert: 95, snow: 112, volcano: 100, shadow: 102, core: 88 }
/** what stands in front on each realm's battle ground (null = a paved street or a wall: nothing grows there) */
export const REALM_FRONT = ['shadow', 'meadow', null, null, 'meadow']
/** the slow sway of the view; kick 0..1 leans it towards the monster while a blow lands */
export const camAt = (now, kick = 0) => (motionOn().full ? Math.sin(now / 5200) * 7 - kick * 9 : 0)
/** a picture moved by cam, its edges continued by its own mirror image so no gap opens */
export function drawPanned(g, im, x, y, w, h, cam) {
  const dx = Math.round(cam); g.drawImage(im, x + dx, y, w, h); if (!dx) return
  g.save(); g.translate(dx > 0 ? x + dx : x + dx + 2 * w, 0); g.scale(-1, 1); g.drawImage(im, 0, y, w, h); g.restore()
}
/** the front strip: stands on `base`, repeats, and moves 2.4 times as far as the backdrop, the other way */
export function drawFront(g, id, cam, { W, base, still }) {
  const im = id && still(`fg_${id}`); if (!im) return
  const w = im.width, off = ((Math.round(-cam * 2.4) % w) + w) % w
  for (let x = off - w; x < W; x += w) g.drawImage(im, x, base - im.height)
}
