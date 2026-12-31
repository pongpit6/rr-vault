/** the picture of each decoration of the town as it stands in the walked town (the same pieces as on the Town pages) */
import { DECOR } from '../town'
const OLD = new Set(['tree', 'bench', 'lamp', 'flowers', 'banner', 'well', 'fountain', 'statue'])
export const DECOR_PIC = Object.fromEntries(DECOR.map((d) => [d.id, (d.keep && d.art) || (OLD.has(d.id) ? `dc_${d.id}` : d.id)]))
