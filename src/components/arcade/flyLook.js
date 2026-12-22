/** Who fills the sky and the pinball table of a map: four everyday monsters, its boss, and the hero's walking pet as wingman. */
import { MAP_BY_ID } from '../../lib/farmData'
export function flyLook(map, pet) {
  const m = MAP_BY_ID[map], norm = m.mons.filter((x) => x.kind === 'normal'), pick = [0, 4, 8, 12].map((i) => norm[i % norm.length].id), boss = m.mons.find((x) => x.kind === 'boss').id
  return { mons: pick, boss, pet: pet || 'pet_fox', mount: 'pet_drake_3', pre: [`map_${map}`, 'land_cloud_a', 'land_cloud_b', 'land_cloud_c', 'fx_whirl_anim'] }
}
/** honour marks of the cabinets: score for one, two and three stars; a sky map opens with one star on the map before it */
export const STARS = { sky: [15000, 60000, 180000], pinball: [40000, 150000, 500000] }
export const starsOf = (game, best = 0) => STARS[game].filter((x) => best >= x).length
