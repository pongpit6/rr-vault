/** Draws that must be the same on every device: seeded by a date. */
/** two Sundays differ by 7 in the seed; without mixing, their draws came out almost alike for weeks (cards #107, gear trader #109) */
export const mix = (n) => { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return (n ^ (n >>> 16)) >>> 0 }
export const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
