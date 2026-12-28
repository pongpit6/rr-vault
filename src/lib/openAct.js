/** One way to every job, from Today, the world map, a notice or an old link: a mode opens its game's page, a place its page in the town or on the
 * adventure tab, everything else the Games page (gameMap.js says which is which). */
import { useStore } from '../store'
import { routePatch } from './gameRoutes'
import { PLACE_ACTS } from './gameMap'

export function openAct(id) {
  const st = useStore.getState(), P = PLACE_ACTS[id], [tab, sub] = P || ['play', 'all']
  st.setUi({ ...routePatch(tab, sub, st.ui.rpgSub || {}), ...(P ? { placeOpen: id } : { actOpen: id }) }); window.scrollTo?.(0, 0)
}
