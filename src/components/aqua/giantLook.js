/** picture and water colours of a giant for the arcade fight */
import { fishCanvas } from './art'
import { GIANTS } from '../../lib/aqua'
const WATER = { z0: ['#4f8f6a', '#12352c'], z1: ['#2b7fa8', '#0b2a45'], z2: ['#5a7a3a', '#1c2a14'], z3: ['#2f86b8', '#0c2f5a'], z4: ['#6aa9c9', '#16324f'] }
const sh = new Map()
export function giantLook(zid) {
  const fish = fishCanvas(GIANTS[zid].sp); if (!sh.has(zid) && fish.loaded) { const c = document.createElement('canvas'); c.width = fish.width; c.height = fish.height; const g = c.getContext('2d'); g.drawImage(fish, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#06131f'; g.fillRect(0, 0, c.width, c.height); sh.set(zid, c) }
  return { fish, shadow: sh.get(zid) || fish, water: WATER[zid], bg: `fish_${zid}` }
}
