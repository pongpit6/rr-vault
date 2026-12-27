/** The face of a line: what floats over the head of whoever says it (owner 27 Dec 2026). Read from the words, so no line has to be marked by hand. */
export const MOODS = { love: '❤', laugh: '😊', wow: '❗', ask: '❓', sleepy: 'hb_sleep', song: 'Music', idea: '💡', sweat: '💦', shine: '✨' }
const RULES = [
  ['sleepy', /ง่วง|หลับ|นอน|เหนื่อย|หาว|พักก่อน/], ['love', /ขอบใจ|ขอบคุณ|รัก|คิดถึง|ใจดี|เพื่อน|ดีใจ/], ['laugh', /ฮ่า|555|ตลก|ขำ|หัวเราะ|สนุก|แซว|อร่อย/], ['song', /เพลง|ร้อง|พิณ|ดนตรี|เต้น|ทำนอง/], ['sweat', /แย่|เกือบ|ตกใจ|กลัว|ระวัง|แฮะ|เสียดาย|หนัก|ฝน|พายุ/], ['idea', /ลอง|คิดออก|เคล็ดลับ|รู้ไหม|น่าจะ|แนะนำ|จำไว้/], ['ask', /[?？]|ไหม|หรือเปล่า|ทำไม|อะไร|เหรอ|หรือยัง/], ['wow', /!|สุดยอด|ว้าว|เก่ง|เยี่ยม|โห/],
]
export function moodOf(text) { const t = String(text || ''); for (const [m, r] of RULES) if (r.test(t)) return m; return 'shine' }
/** what somebody feels with nobody talking: by the hour, by the weather, by how well they know him */
export function idleMood(i, { hour = 12, weather = null, hearts = 0 } = {}) { if (hour >= 22 || hour < 6) return 'sleepy'; if ((weather === 'rain' || weather === 'storm') && i % 3 === 0) return 'sweat'; if (hearts >= 3 && i % 2) return 'love'; return ['song', 'laugh', 'shine', 'idea', 'song'][i % 5] }
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'grapheme' }) : null
/** letters as the eye sees them: a Thai vowel or tone mark never comes alone, an emoji is one */
export const letters = (text) => (seg ? [...seg.segment(String(text))].map((x) => x.segment) : String(text).match(/[\s\S][\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\uFE0F]*/gu) || [])
