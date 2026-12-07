// Per-device stand-in for idb-keyval (each simulated device has its own module copy, so its own Map).
const m = new Map()
export const get = async (k) => structuredClone(m.get(k))
export const set = async (k, v) => { m.set(k, structuredClone(v)) }
export const del = async (k) => { m.delete(k) }
