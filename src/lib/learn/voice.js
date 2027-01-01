/**
 * The device's own voices (his choice, 1 Jan 2027). They differ from phone to phone, so: which voices are there is asked, the best is chosen, two people of a talk get two
 * voices where there are two, and when a language has no voice the lessons turn listening into reading and say so. Nothing is recorded, nothing is sent anywhere.
 */
import { LANGS } from '../vocab'
import { rubyKana, rubyPlain } from '../course'
const S = () => (typeof window !== 'undefined' ? window.speechSynthesis : null)
let list = []
const read = () => { try { list = S()?.getVoices() || [] } catch { list = [] } return list }
/** the voices come late on some phones: wait a little for them */
export function voicesReady(ms = 1500) { return new Promise((done) => { if (!S()) return done([]); if (read().length) return done(list); let t; const f = () => { if (read().length) { clearTimeout(t); S().removeEventListener?.('voiceschanged', f); done(list) } }; t = setTimeout(() => { S().removeEventListener?.('voiceschanged', f); done(read()) }, ms); S().addEventListener?.('voiceschanged', f) }) }
const code = (v) => String(v.lang || '').replace('_', '-').toLowerCase()
/** all voices of a language, the better ones first: the wanted country, then the natural ones */
export function voicesOf(lang) { const want = (LANGS[lang]?.voice || 'en-US').toLowerCase(), two = want.slice(0, 2), score = (v) => (code(v) === want ? 8 : 0) + (/natural|neural|enhanced|premium|siri/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 3 : 0) + (/compact|espeak|eloquence|novelty/i.test(v.name) ? -6 : 0) + (lang === 'zh' && /hk|tw/.test(code(v)) ? -9 : 0); return (list.length ? list : read()).filter((v) => code(v).startsWith(two)).sort((a, b) => score(b) - score(a)) }
/** what really happened when it was asked to speak, for each language: true = it began, false = the device refused */
const proof = {}, told = new Set()
export const onProof = (f) => { told.add(f); return () => told.delete(f) }
const prove = (lang, ok) => { if (proof[lang] === ok) return; proof[lang] = ok; told.forEach((f) => f(lang, ok)) }
/** it was heard to begin in this language: only then listening is measured */
export const spoke = (lang) => proof[lang] === true
/** the place is opened again: a refusal from before is tried once more */
export const tryAgain = () => { for (const k of Object.keys(proof)) if (!proof[k]) delete proof[k] }
/** is there a voice: true, false, or null when the device does not tell (then it is tried, and nothing is measured until it was heard to begin) */
export const hasVoice = (lang) => (!S() || proof[lang] === false ? false : (list.length ? list : read()).length ? voicesOf(lang).length > 0 : proof[lang] || null)
/** what a marked line sounds like: Japanese by its reading, Chinese by its characters */
export const spoken = (t, lang) => (lang === 'zh' ? rubyPlain(t) : rubyKana(t)).replace(/[→—_]+/g, ' ').replace(/\s*\/\s*/g, ', ')
const RATE = { en: 0.92, ja: 0.9, zh: 0.85, ko: 0.88 }
let round = 0
export const hush = () => { round++; try { S()?.cancel() } catch { /* nothing to stop */ } }
/** read lines one after the other. who = which of two voices for each line; at = told the line that begins; ends true when all were read, false when stopped or when the device would not speak */
export function readAloud(lines, lang, { slow = false, who = null, at = null, gap = 260 } = {}) {
  hush(); let began = false; const me = round, s = S(), vs = voicesOf(lang); if (!s) return Promise.resolve(false)
  return (async () => {
    for (let i = 0; i < lines.length; i++) {
      if (me !== round) return false; at?.(i)
      await new Promise((done) => {
        const u = new SpeechSynthesisUtterance(spoken(lines[i], lang)), k = who ? who[i] || 0 : 0; u.lang = LANGS[lang]?.voice || 'en-US'; const v = vs[k] || vs[0]; if (v) u.voice = v; if (k && !vs[1]) u.pitch = 1.25
        u.rate = (RATE[lang] || 0.9) * (slow ? 0.62 : 1); let over = false; const end = () => { if (!over) { over = true; clearTimeout(t); done() } }; u.onstart = () => { began = true; prove(lang, true) }; u.onend = end; u.onerror = (e) => { if (!['canceled', 'interrupted', 'not-allowed'].includes(e?.error) && !began) prove(lang, false); end() }
        const t = setTimeout(end, 1800 + spoken(lines[i], lang).length * (slow ? 420 : 260)) // some phones never say that they are done
        try { s.speak(u); s.resume?.() } catch { prove(lang, false); end() }
      })
      if (me !== round) return false; if (i < lines.length - 1) await new Promise((r) => setTimeout(r, slow ? gap * 2 : gap))
    }
    at?.(-1); if (!began && proof[lang]) prove(lang, undefined) // it ended without a sound: not sure any more
    return began
  })()
}
