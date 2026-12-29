/** The lands past the roofs, in order. Each file is data only; maps.js, world.js and deeds.js lay it over their own tables. */
import r5 from './r5.js'
import r6 from './r6.js'
import r7 from './r7.js'
import r8 from './r8.js'
export const LANDS = [r5, r6, r7, r8]
export const all = (k) => Object.assign({}, ...LANDS.map((l) => l[k] || {}))
