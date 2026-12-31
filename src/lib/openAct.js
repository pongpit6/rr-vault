/** One way to every job, from Today, the world map, a notice or an old link: a mode opens its game's page, a place its page in the town or on the
 * adventure tab, everything else the Games page (gameMap.js says which is which). */
import { useStore } from '../store'
import { routePatch } from './gameRoutes'
import { PLACE_ACTS } from './gameMap'
import { openLand } from './walk/open'
/** the garden and the fishing are places on his land now (owner 31 Dec 2026) */
const LAND_SPOT = { garden: 'bed', fish: 'fish' }

export function openAct(id) {
  if (LAND_SPOT[id]) { openLand(LAND_SPOT[id]); return }
  const st = useStore.getState(), P = PLACE_ACTS[id], [tab, sub] = P || ['play', 'all']
  st.setUi({ ...routePatch(tab, sub, st.ui.rpgSub || {}), ...(P ? { placeOpen: id } : { actOpen: id }) }); window.scrollTo?.(0, 0)
}
