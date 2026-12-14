/**
 * Python-compatible helpers for the Crystal Duel FB-01 engine port.
 * The reference simulator (Python) is the behaviour contract; seeded games must match it exactly, so this file
 * reproduces CPython's random.Random (MT19937, seeding from an int, getrandbits, _randbelow, shuffle, randrange)
 * and Python's ordering rules (first max/min wins, stable sort on tuple keys, False < True).
 */

/* ---------- random.Random ---------- */
const N = 624, M = 397, UPPER = 0x80000000, LOWER = 0x7fffffff, MATRIX_A = 0x9908b0df
export class PyRandom {
  constructor(seed) { this.mt = new Uint32Array(N); this.mti = N + 1; this.seed(seed) }
  initGenrand(s) {
    const mt = this.mt; mt[0] = s >>> 0
    for (let i = 1; i < N; i++) {
      const prev = mt[i - 1] ^ (mt[i - 1] >>> 30)
      mt[i] = (Math.imul(1812433253, prev) + i) >>> 0
    }
    this.mti = N
  }
  initByArray(key) {
    this.initGenrand(19650218)
    const mt = this.mt, len = key.length
    let i = 1, j = 0
    for (let k = Math.max(N, len); k; k--) {
      const prev = mt[i - 1] ^ (mt[i - 1] >>> 30)
      mt[i] = ((mt[i] ^ Math.imul(prev, 1664525)) + key[j] + j) >>> 0
      i++; j++
      if (i >= N) { mt[0] = mt[N - 1]; i = 1 }
      if (j >= len) j = 0
    }
    for (let k = N - 1; k; k--) {
      const prev = mt[i - 1] ^ (mt[i - 1] >>> 30)
      mt[i] = ((mt[i] ^ Math.imul(prev, 1566083941)) - i) >>> 0
      i++
      if (i >= N) { mt[0] = mt[N - 1]; i = 1 }
    }
    mt[0] = 0x80000000
  }
  /** CPython seeds an int by its absolute value split into 32-bit words (little-endian); 0 → [0] */
  seed(n) {
    let v = typeof n === 'bigint' ? n : BigInt(Math.trunc(Number(n)))
    if (v < 0n) v = -v
    const key = []
    if (v === 0n) key.push(0)
    while (v > 0n) { key.push(Number(v & 0xffffffffn)); v >>= 32n }
    this.initByArray(key)
  }
  genrand() {
    const mt = this.mt
    if (this.mti >= N) {
      let kk = 0, y
      for (; kk < N - M; kk++) { y = (mt[kk] & UPPER) | (mt[kk + 1] & LOWER); mt[kk] = mt[kk + M] ^ (y >>> 1) ^ (y & 1 ? MATRIX_A : 0) }
      for (; kk < N - 1; kk++) { y = (mt[kk] & UPPER) | (mt[kk + 1] & LOWER); mt[kk] = mt[kk + (M - N)] ^ (y >>> 1) ^ (y & 1 ? MATRIX_A : 0) }
      y = (mt[N - 1] & UPPER) | (mt[0] & LOWER); mt[N - 1] = mt[M - 1] ^ (y >>> 1) ^ (y & 1 ? MATRIX_A : 0)
      this.mti = 0
    }
    let y = mt[this.mti++]
    y ^= y >>> 11; y ^= (y << 7) & 0x9d2c5680; y ^= (y << 15) & 0xefc60000; y ^= y >>> 18
    return y >>> 0
  }
  /** getrandbits(k) for k <= 32 (all the engine needs) */
  getrandbits(k) {
    if (k <= 0) return 0
    if (k > 32) throw new Error('getrandbits > 32 not supported')
    return this.genrand() >>> (32 - k)
  }
  random() { const a = this.genrand() >>> 5, b = this.genrand() >>> 6; return (a * 67108864 + b) / 9007199254740992 }
  randbelow(n) {
    if (n <= 0) return 0
    const k = 32 - Math.clz32(n) // n.bit_length()
    let r = this.getrandbits(k)
    while (r >= n) r = this.getrandbits(k)
    return r
  }
  randrange(start, stop) { if (stop === undefined) { stop = start; start = 0 } const w = stop - start; if (w <= 0) throw new Error('empty range'); return start + this.randbelow(w) }
  shuffle(x) { for (let i = x.length - 1; i > 0; i--) { const j = this.randbelow(i + 1); const t = x[i]; x[i] = x[j]; x[j] = t } return x }
  choice(seq) { if (!seq.length) throw new Error('empty'); return seq[this.randbelow(seq.length)] }
}

/* ---------- ordering ---------- */
/** compares Python-style values: numbers/bools (False<True), strings, arrays (tuples, lexicographic), null last-ish */
export function cmp(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) {
    const n = Math.min(a.length, b.length)
    for (let i = 0; i < n; i++) { const c = cmp(a[i], b[i]); if (c) return c }
    return a.length - b.length
  }
  if (typeof a === 'boolean') a = +a
  if (typeof b === 'boolean') b = +b
  if (a < b) return -1
  if (a > b) return 1
  return 0
}
/** Python max(xs, key=f): the first element with the largest key */
export function maxBy(xs, key = (x) => x) {
  let best, bk, first = true
  for (const x of xs) { const k = key(x); if (first || cmp(k, bk) > 0) { best = x; bk = k; first = false } }
  if (first) throw new Error('max() arg is an empty sequence')
  return best
}
/** Python min(xs, key=f): the first element with the smallest key */
export function minBy(xs, key = (x) => x) {
  let best, bk, first = true
  for (const x of xs) { const k = key(x); if (first || cmp(k, bk) < 0) { best = x; bk = k; first = false } }
  if (first) throw new Error('min() arg is an empty sequence')
  return best
}
/** Python sorted(xs, key=f, reverse=r): stable; reverse keeps the original order of equal keys like CPython */
export function sortedBy(xs, key = (x) => x, reverse = false) {
  const arr = [...xs].map((x, i) => [key(x), i, x])
  arr.sort((p, q) => { const c = cmp(p[0], q[0]); return (reverse ? -c : c) || p[1] - q[1] })
  return arr.map((t) => t[2])
}
export const sum = (xs, f = (x) => x) => { let s = 0; for (const x of xs) s += +f(x); return s }
export const any = (xs, f = (x) => x) => { for (const x of xs) if (truthy(f(x))) return true; return false }
export const all = (xs, f = (x) => x) => { for (const x of xs) if (!truthy(f(x))) return false; return true }
/** Python truthiness: empty list/str/obj, 0, null are false */
export function truthy(v) {
  if (Array.isArray(v)) return v.length > 0
  if (v instanceof Set || v instanceof Map) return v.size > 0
  return Boolean(v)
}
/** a tiny collections.Counter */
export class Counter {
  constructor(src) { this.m = new Map(); if (src) for (const [k, v] of src.entries()) this.m.set(k, v) }
  get(k) { return this.m.get(k) || 0 }
  add(k, n = 1) { this.m.set(k, this.get(k) + n) }
  entries() { return this.m.entries() }
  toObject() { return Object.fromEntries(this.m) }
}
/** Python's round(): round half to even */
export function pyRound(x, nd = 0) {
  const f = 10 ** nd, v = x * f, r = Math.round(v)
  if (Math.abs(v % 1) === 0.5) return (2 * Math.round(v / 2)) / f
  return r / f
}
/** Python floor division and modulo for ints */
export const fdiv = (a, b) => Math.floor(a / b)
export const pmod = (a, b) => ((a % b) + b) % b
