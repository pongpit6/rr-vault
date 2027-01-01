/**
 * The first five minutes of somebody who knows nothing yet: one sound with its letter, two things to say, three easy questions, two lines of talk made only of them, and an
 * answer laid from tiles. Everything asked here was shown a moment before.
 */
const W = (wid, w, read, th, ex = '', exTh = '', alt = '') => ({ wid, w, read, th, ex, exTh, alt, col: '', src: null })
const ask = (x) => ({ t: 'q', b: 'fresh', q: x }), word = (w) => ({ t: 'word', b: 'fresh', w })
const DATA = {
  en: { goal: 'ทักทายและบอกชื่อเป็นภาษาอังกฤษ', letter: { ch: 'H h', read: 'เอช · ในคำอ่านเสียง ฮ', ro: '', hook: 'เริ่มคำทักทาย Hello ลองฟังเสียงต้นคำ', say: 'Hello' },
    a: W('en:hello', 'Hello', 'เฮ็ลโล', 'สวัสดี'), b: W('en:zero-im', "I'm …", 'ไอม์ …', 'ฉันชื่อ … / ฉันคือ …', "I'm May.", 'ฉันชื่อเมย์'), sayB: "I'm May.", bad: [['ลาก่อน', 'ขอบคุณ'], ['ฉันมาจาก …', 'ฉันชอบ …']],
    talk: [['A', "Hello. I'm May.", 'สวัสดี ฉันชื่อเมย์'], ['B', "Hello. I'm Ben.", 'สวัสดี ผมชื่อเบน']], name: ['B ชื่ออะไร', ['เบน', 'เมย์', 'ทอม']], build: ['สวัสดี ฉันชื่อเบน', "Hello. I'm Ben."] },
  ja: { goal: 'ทักทายและบอกชื่อเป็นภาษาญี่ปุ่น', letter: { ch: 'こ', read: 'โคะ', ro: 'ko', hook: 'ขีดสั้นสองขีดนอนคู่กัน เป็นตัวแรกของคำว่าสวัสดี', say: 'こ' },
    a: W('ja:こんにちは', 'こんにちは', 'คนนิจิวะ', 'สวัสดี (กลางวัน)'), b: W('ja:zero-desu', '… です', '… เดส', 'ฉันชื่อ … / ฉันคือ …', 'メイです。', 'ฉันชื่อเมย์'), sayB: 'メイです。', bad: [['ลาก่อน', 'ขอบคุณ'], ['ฉันมาจาก …', 'ฉันชอบ …']],
    talk: [['A', 'こんにちは。 メイです。', 'สวัสดี ฉันชื่อเมย์'], ['B', 'こんにちは。 ケンです。', 'สวัสดี ผมชื่อเคน']], name: ['B ชื่ออะไร', ['เคน', 'เมย์', 'โทมุ']], build: ['สวัสดี ฉันชื่อเคน', 'こんにちは。 ケン です。'] },
  zh: { goal: 'ทักทายและบอกชื่อเป็นภาษาจีน', letter: { ch: '好', read: 'เห่า (เสียงต่ำลงแล้วยกขึ้น)', ro: 'hǎo', hook: 'ผู้หญิง 女 อยู่กับเด็ก 子 แปลว่า ดี', say: '好' },
    a: W('zh:你好', '你好', 'หนีห่าว', 'สวัสดี', '', '', 'nǐ hǎo'), b: W('zh:zero-jiao', '我叫 …', 'หว่อ เจี้ยว …', 'ฉันชื่อ …', '{我|wǒ}{叫|jiào}{小美|Xiǎoměi}。', 'ฉันชื่อเสี่ยวเหม่ย', 'wǒ jiào …'), sayB: '{我|wǒ}{叫|jiào}{小美|Xiǎoměi}。', bad: [['ลาก่อน', 'ขอบคุณ'], ['ฉันมาจาก …', 'ฉันชอบ …']],
    talk: [['A', '{你好|nǐ hǎo}！{我|wǒ}{叫|jiào}{小美|Xiǎoměi}。', 'สวัสดี ฉันชื่อเสี่ยวเหม่ย'], ['B', '{你好|nǐ hǎo}！{我|wǒ}{叫|jiào}{大明|Dàmíng}。', 'สวัสดี ผมชื่อต้าหมิง']], name: ['B ชื่ออะไร', ['ต้าหมิง', 'เสี่ยวเหม่ย', 'เสี่ยวหลง']], build: ['สวัสดี ฉันชื่อต้าหมิง', '{你好|nǐ hǎo}！ {我|wǒ} {叫|jiào} {大明|Dàmíng}。'] },
  ko: { goal: 'ทักทายและบอกชื่อเป็นภาษาเกาหลี', letter: { ch: '하', read: 'ฮา', ro: 'ha', hook: 'ㅎ (ฮ) วางข้าง ㅏ (อา) รวมกันเป็นหนึ่งพยางค์ อยู่ในคำว่าสวัสดี', say: '하' },
    a: W('ko:안녕하세요', '안녕하세요', 'อันนยอง ฮาเซโย', 'สวัสดี'), b: W('ko:zero-yeyo', '저는 … 예요', 'ชอนึน … เยโย', 'ฉันชื่อ … / ฉันคือ …', '저는 메이예요.', 'ฉันชื่อเมย์'), sayB: '저는 메이예요.', bad: [['ลาก่อน', 'ขอบคุณ'], ['ฉันมาจาก …', 'ฉันชอบ …']],
    talk: [['A', '안녕하세요. 저는 메이예요.', 'สวัสดี ฉันชื่อเมย์'], ['B', '안녕하세요. 저는 미나예요.', 'สวัสดี ฉันชื่อมีนา']], name: ['B ชื่ออะไร', ['มีนา', 'เมย์', 'จีมิน']], build: ['สวัสดี ฉันชื่อมีนา', '안녕하세요. 저는 미나예요.'] },
}
export const zeroGoal = (lang) => DATA[lang].goal
export function zeroSession(lang, { rnd = Math.random, voice = true } = {}) {
  const D = DATA[lang], put = (right, bad) => { const o = [right, ...bad]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]] } return { o, a: o.indexOf(right) } }
  const face = D.a.alt ? `{${D.a.w}|${D.a.alt}}` : D.a.w, toks = D.build[1].split(/\s+/)
  return { kind: 'zero', lang, goal: D.goal, steps: [
    { t: 'letter', b: 'fresh', it: D.letter }, word(D.a), ask({ key: `z:${lang}:1`, wid: D.a.wid, k: 'choose', big: 2, q: face, ...put(D.a.th, D.bad[0]), skill: 'v' }),
    word({ ...D.b, sayAs: D.sayB }), ask(voice ? { key: `z:${lang}:2`, k: 'listen', say: D.sayB, q: 'ได้ยินว่าอะไร', ...put('ฉันชื่อ …', D.bad[1]), skill: 'l' } : { key: `z:${lang}:2`, k: 'choose', big: 2, q: D.sayB, ...put('ฉันชื่อ …', D.bad[1]), skill: 'v' }),
    { t: 'talk', b: 'fresh', lines: D.talk }, ask({ key: `z:${lang}:3`, k: 'choose', q: D.name[0], ...put(D.name[1][0], D.name[1].slice(1)), lines: D.talk, show: 1, skill: 'r' }),
    ask({ key: `z:${lang}:4`, k: 'order', q: D.build[0], sub: 'เรียงเป็นประโยค', a: [D.build[1]], toks, th: D.build[0], skill: 'g' }),
  ] }
}
