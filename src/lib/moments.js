/**
 * Moments (owner 23 Dec 2026): the few seconds that say "you did it": a building going up, a medal, a new level, a goal reached.
 * Anything may call moment(...) after the action is already saved; <Moments/> shows them one at a time and never over a running
 * game or an open sheet. Presentation only: no reward, no rule. kinds:
 *   build { from?, to, name, sub }        sprites before and after
 *   medal { items: [{ px, icon, name, sub }] }
 *   level { lv, name }                    the hero's own level
 *   rank  { name, sub }                   a new realm
 *   land  { map, name }                  a land that may be hunted in from now on (LandReveal.jsx)
 *   goal  { name, icon, sub }             a savings goal reached · day = every habit of the day done
 */
const queue = [], seen = new Set()
let wake = null
export function moment(m) {
  if (typeof window === 'undefined') return
  if (m.key) { if (seen.has(m.key)) return; seen.add(m.key) } // several screens read the same save: one event, one moment
  const last = queue[queue.length - 1]
  if (m.kind === 'medal' && last?.kind === 'medal') last.items.push(...m.items); else queue.push(m)
  if (queue.length > 6) queue.splice(0, queue.length - 6)
  wake?.()
}
export const nextMoment = () => queue.shift() || null
export const onMoment = (fn) => { wake = fn; return () => { if (wake === fn) wake = null } }
/** something is being played or filled in right now: a moment waits */
export const busyNow = () => !!document.querySelector('.arc, .fg, [data-board], [data-testid=duel-pre], [data-testid=duel-board], [data-testid=pack-open], [data-testid=battle-full], .wk[data-fight], .wk-end, .fixed.inset-0.z-\\[57\\]')
/** run once nothing covers the page any more (a sheet closing after its save), or give up after a while */
export function whenClear(fn, tries = 60) { if (typeof window === 'undefined') return; if (!busyNow()) fn(); else if (tries > 0) setTimeout(() => whenClear(fn, tries - 1), 250) }
if (import.meta.env?.DEV && typeof window !== 'undefined') window.__moment = moment
