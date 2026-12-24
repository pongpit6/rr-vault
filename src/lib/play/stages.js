/**
 * Eight lands, each with a law of its own, in every new game (owner 24 Dec 2026). A stage = a goal, a law and a mission.
 * Stars: reach the goal · do it well (an A) · the mission. i = 0 meadow … 7 shadow makes it harder; what he brings (bench.kitOf) answers.
 */
import { MAPS } from '../farmData'

export const LANDS = MAPS.filter((m) => !m.core).map((m) => m.id)
const by = (l) => Object.fromEntries(LANDS.map((m, i) => [m, l[i]]))
/** [the law in one line, its numbers] in the order meadow, forest, mine, swamp, desert, snow, volcano, shadow */
export const LAWS = {
  ride: by([['ลมส่งท้าย เส้นทางเรียบ', {}], ['ตอไม้และหินถี่', { rock: 2 }], ['หลุมเหมืองถี่', { gap: 2.2 }], ['โคลนหนืด ต้องตีลังกาเอาแรงส่ง', { top: -2, after: 1.6 }], ['โจรทะเลทรายวิ่งไว แต่เหรียญมีค่าสองเท่า', { thief: 1.045, coin: 2 }], ['น้ำแข็งลื่น เร็วและลอยนาน', { top: 5, float: 0.86 }], ['หินลาวากลิ้งสวนมา', { roll: 5, rock: 1.3 }], ['หุบเหวกว้าง โจรตามติด', { wide: 1, gap: 1.6, thief: 1.02, rock: 1.3 }]]),
  delve: by([['ห้องสงบ ไว้ฝึกมือ', { sleep: 1 }], ['รากไม้แทงขึ้นเป็นวง ทุก 7 ก้าว', { env: 'ring', every: 7 }], ['หินถล่ม ทุก 6 ก้าว', { env: 'rubble', every: 6 }], ['หมอกพิษลอยมาทับ ทุก 5 ก้าว', { env: 'cloud', every: 5 }], ['พายุทรายพัดทั้งแถวนอน ทุก 6 ก้าว', { env: 'row', every: 6 }], ['น้ำแข็งแตกเป็นกากบาท ทุก 6 ก้าว', { env: 'cross', every: 6 }], ['เสาไฟพุ่งสองแนวตั้ง ทุก 5 ก้าว', { env: 'column', every: 5 }], ['เงาหล่นใส่หลายช่อง ทุก 4 ก้าว', { env: 'rubble', every: 4 }]]),
  brawl: by([['คู่ต่อสู้ออกท่าตรง ๆ', { feint: -0.1 }], ['ออกท่าต่อกันยาวขึ้น', { str: 1 }], ['ตั้งการ์ดบ่อย รอจังหวะ', { guard: 0.2 }], ['โดนแล้วเจ็บเป็นพิเศษ', { hurt: 1.25 }], ['หลอกเปลี่ยนท่าบ่อย', { feint: 0.16 }], ['ท่าช้าลงแต่ยาว', { tell: 1.1, str: 2 }], ['ออกท่าไวขึ้น', { tell: 0.9 }], ['เฉียดฉิวยากขึ้น หลอกบ่อย ท่ายาว', { eye: 0.75, feint: 0.12, str: 1 }]]),
  fort: by([['ศัตรูแพ้ธนู', { weak: 'bow' }], ['ศัตรูแพ้ไฟ ทนพิษ', { weak: 'fire', firm: 'spore' }], ['ศัตรูตัวหนาเพิ่ม แพ้สายฟ้า', { weak: 'bolt', more: 'tank' }], ['ศัตรูฟื้นพลังเอง แพ้พิษ', { weak: 'spore', mend: 0.03 }], ['ศัตรูวิ่งเร็วเพิ่ม แพ้น้ำแข็ง', { weak: 'ice', more: 'fast', fast: 0.95 }], ['ทนน้ำแข็ง แพ้ไฟ เดินเป็นขบวนแน่น', { weak: 'fire', firm: 'ice', more: 'tank' }], ['ภูเขาไฟขว้างหินใส่ป้อม แพ้น้ำแข็ง', { weak: 'ice', firm: 'fire', quake: 7 }], ['มืด ป้อมยิงได้ใกล้ลง แพ้สายฟ้า', { weak: 'bolt', sight: 0.86, fast: 1.04 }]]),
  fling: by([['ลานโล่ง', {}], ['ตอไม้เด้งเพิ่ม 2 ต้น', { bump: 2 }], ['กำแพงถ้ำเด้งแรง', { wall: 1.06 }], ['บ่อโคลนทำให้ช้าลง', { mud: 2 }], ['แดดจ้า เส้นเล็งสั้นลง', { aim: 0.55 }], ['พื้นน้ำแข็ง ไหลไกลขึ้น', { grip: 0.7 }], ['ศัตรูโกรธไว เลขเริ่มน้อยลง 1', { cd: -1 }], ['มืด เส้นเล็งสั้น บ่อเงา', { aim: 0.5, mud: 2, bump: 1 }]]),
  blade: by([['ของนิ่ม ลมสงบ', {}], ['ลมพัดของเฉียงไปมา', { wind: 14 }], ['เข็มบนทั่งแกว่งไวขึ้น', { swing: 0.14 }], ['ระเบิดปนมาเยอะ', { bomb: 0.22 }], ['ลมแรงขึ้น ของเฉียงมาก', { wind: 26 }], ['ของลอยช้าในอากาศเย็น เหล็กเย็นไว', { pace: 0.86, heat: -2 }], ['ร้อนระอุ ตีได้นานขึ้น แต่ของมาไว', { heat: 2, pace: 1.12, bomb: 0.08 }], ['ทุกอย่างเร็ว ระเบิดปน', { pace: 1.1, bomb: 0.14, swing: 0.08 }]]),
  pot: by([['ลูกค้าใจเย็น', { patience: 3 }], ['ลูกค้าชอบเม็ดใหญ่', { big: 1 }], ['ก้อนไหม้ผุดเองทุก 9 หยด', { lump: 9 }], ['หม้อก้นตื้น', { brim: 5 }], ['ลูกค้าใจร้อน', { patience: -3 }], ['น้ำข้น หยดช้าลง', { slow: 0.22 }], ['หม้อเดือดเองทุก 7 หยด', { boil: 7 }], ['ใจร้อน ชอบเม็ดใหญ่ ก้อนไหม้ผุด', { patience: -2, big: 1, lump: 11 }]]),
}
/** what a mission counts */
const M = {
  ride: { flips: ['ตีลังกาครบ # รอบ', (s) => s.flips], keep: ['ถึงเส้นชัยโดยเสียลังไม่เกิน #', (s) => -s.lost], coins: ['เก็บเหรียญ # เหรียญ', (s) => s.tricks], wild: ['เลือกทางลัดหน้าผาแล้วรอด # ครั้ง', (s) => s.wild || 0], clean: ['ลงพื้นสวย # ครั้ง', (s) => s.cleans || 0], best: ['ตีลังกา # รอบในครั้งเดียว', (s) => s.best] },
  delve: { hits: ['โดนตีไม่เกิน # ครั้ง', (s) => -s.hits], lured: ['ล่อให้ศัตรูโดนพวกกันเองหรือโดนกับดัก # ตัว', (s) => s.lured || 0], loot: ['กลับมาพร้อมสมบัติ #', (s) => s.loot], turns: ['จบใน # ก้าว', (s) => -s.turns] },
  brawl: { got: ['โดนตีไม่เกิน # ครั้ง', (s) => -(s.got || 0)], perf: ['เฉียดฉิว # ครั้ง', (s) => s.perfects], combo: ['คอมโบ #', (s) => s.best], ults: ['ใช้ท่าไม้ตาย # ครั้ง', (s) => s.ults || 0] },
  fort: { gate: ['ประตูเมืองเหลืออย่างน้อย #', (s) => s.gate], top: ['สร้างป้อมขั้น #', (s) => Math.max(0, ...s.tows.map((t) => t.l))], few: ['เรียกป้อมไม่เกิน # ครั้ง', (s) => -s.bought] },
  fling: { shots: ['จบใน # นัด', (s) => -s.shots], combo: ['คอมโบ # ในนัดเดียว', (s) => s.best], hp: ['หัวใจเหลืออย่างน้อย #%', (s) => Math.round((s.hp / s.maxHp) * 100)] },
  blade: { gold: ['ตีเข้าจังหวะพอดี # ครั้ง', (s) => s.gold || 0], combo: ['ฟันต่อเนื่อง # ชิ้น', (s) => s.best], life: ['ใบดาบเหลืออย่างน้อย #', (s) => s.life] },
  pot: { brews: ['ทำสูตรยาสำเร็จ # สูตร', (s) => s.brews], lost: ['ลูกค้าหนีไม่เกิน # คน', (s) => -s.lost], chain: ['รวมต่อเนื่อง # ชั้น', (s) => s.bestChain], stir: ['คนหม้อไม่เกิน # ครั้ง', (s) => -(s.stirred || 0)] },
}
const MISSION = {
  ride: by([['flips', 2], ['clean', 3], ['coins', 40], ['flips', 4], ['coins', 55], ['best', 2], ['wild', 1], ['keep', 0]]), delve: by([['hits', 3], ['lured', 1], ['loot', 150], ['hits', 3], ['lured', 2], ['turns', 70], ['loot', 210], ['hits', 2]]), brawl: by([['combo', 15], ['perf', 4], ['ults', 2], ['got', 4], ['perf', 7], ['combo', 30], ['got', 3], ['perf', 10]]),
  fort: by([['gate', 8], ['top', 4], ['few', 14], ['gate', 9], ['top', 5], ['few', 14], ['gate', 10], ['top', 5]]), fling: by([['combo', 12], ['shots', 12], ['hp', 60], ['combo', 18], ['shots', 13], ['combo', 24], ['hp', 60], ['shots', 14]]), blade: by([['combo', 8], ['gold', 8], ['life', 4], ['combo', 12], ['gold', 12], ['life', 5], ['combo', 16], ['life', 5]]), pot: by([['brews', 1], ['chain', 3], ['lost', 1], ['brews', 2], ['lost', 1], ['chain', 4], ['brews', 2], ['lost', 0]]),
}
export function missionOf(game, map) { const q = MISSION[game]?.[map]; if (!q) return null; const [k, n] = q, [th, f] = M[game][k], less = ['keep', 'hits', 'turns', 'got', 'few', 'shots', 'lost', 'stir'].includes(k); return { th: th.replace('#', n), done: (s) => !!s.won && (less ? f(s) >= -n : f(s) >= n) } }
/** his own bosses, one string of blows each: it comes every third time, always the same */
const SIG = { king_slime: ['low', 'low', 'high'], ent: ['high', 'push', 'high'], crystal_wyrm: ['push', 'push', 'low', 'high'], bog_lord: ['low', 'high', 'low', 'push'], sphinx: ['push', 'high', 'push', 'low'], ice_dragon: ['high', 'high', 'low', 'push', 'high'], red_dragon: ['low', 'push', 'high', 'high', 'low'], shadow_lord: ['push', 'low', 'high', 'push', 'low', 'high'] }
const lineOf = (map, i) => { const m = MAPS.find((x) => x.id === map), n = m.mons.filter((x) => x.kind === 'normal')[(i * 3) % 6], e = m.mons.find((x) => x.kind === 'elite'), b = m.mons.find((x) => x.kind === 'boss'); return [{ id: n.id, th: n.name }, { id: e.id, th: e.name, elite: true }, { id: b.id, th: b.name, boss: true, tempo: 1.06, sig: SIG[b.id] }] }
const GOAL = {
  ride: (i) => [{ towns: 2, hard: 0.2 + i * 0.42 }, 'ไปให้ถึงหมู่บ้านที่ 2'], delve: (i) => [{ floors: 3, hard: Math.round(i * 0.45) }, 'ลงให้ผ่านชั้น 3'], fort: (i) => [{ waves: 5, hard: i * 0.95 - 0.5 }, 'กันให้ครบ 5 ระลอก'],
  brawl: (i, m) => [{ line: lineOf(m, i), hard: i * 0.62 }, 'ล้มให้ครบ 3 คน'], blade: (i) => [{ jobs: 3, up: Math.round(i * 0.9) }, 'ทำให้ครบ 3 งาน'], pot: (i) => [{ serve: 16 + i, hard: 1 + Math.round(i * 0.9) }, `ปรุงให้ลูกค้าครบ ${16 + i} คน`], fling: (i) => [{ floors: 4, boss: 4, hard: Math.round(i * 0.7) }, 'ผ่าน 4 ชั้น ชั้นสุดท้ายเป็นบอส'],
}
/** the three of the first arcade: their own lands and bosses, one goal each */
const TIMES = { night: ['19:00–05:00', (h) => h >= 19 || h < 5], dawn: ['05:00–09:00', (h) => h >= 5 && h < 9] }
const hourNow = () => (new Date().getUTCHours() + 7) % 24
const FISH = [['ช่อนยักษ์ทุ่งหญ้า', 'น้ำนิ่ง ปลาวิ่งตรง ๆ', { moods: ['run', 'run', 'dive'] }, ['jumps', 2]], ['บึกเฒ่าใต้รากไม้', 'ปลาชอบดำหลบราก', { moods: ['dive', 'dive', 'run', 'jump'] }, ['lines', 3]], ['เงาในบ่อเหมือง', 'น้ำขุ่น หลอกตอดบ่อย', { nib: 1 }, ['jumps', 4]], ['เจ้าหนองหมอก', 'โคลนดูด ปลาค่อย ๆ ไหลออก', { drift: 0.5 }, ['night', 0]],
  ['มังกรทรายน้ำจืด', 'ดิ้นแรงกว่าปกติ', { pull: 1.12 }, ['lines', 3]], ['ราชินีใต้น้ำแข็ง', 'ปลากระโดดบ่อย', { moods: ['jump', 'jump', 'run', 'dive'] }, ['jumps', 6]], ['ปลาเพลิงปากปล่อง', 'ออกท่าไว ดิ้นแรง', { tell: 0.85, pull: 1.06 }, ['dawn', 0]], ['เลเวียธานเงา', 'ทุกอย่างรวมกัน', { nib: 1, drift: 0.35, tell: 0.92, moods: ['run', 'dive', 'jump'] }, ['lines', 2]]]
const FISH_M = { jumps: ['รับจังหวะปลาดิ้น # ครั้ง', (s, n) => s.jumps >= n], lines: ['สายเหลืออย่างน้อย #', (s, n) => s.lines >= n], night: ['เบาะแส: ตัวจริงขึ้นมาหลังพระอาทิตย์ตก (19:00–05:00)', () => TIMES.night[1](hourNow())], dawn: ['เบาะแส: ตัวจริงหากินตอนเช้าตรู่ (05:00–09:00)', () => TIMES.dawn[1](hourNow())] }
const SKY_M = [['clean', 6], ['parts', 1], ['kills', 60], ['mult', 5], ['parts', 2], ['clean', 4], ['graze', 40], ['parts', 4]], SKY_T = { clean: ['โดนยิงไม่เกิน # ครั้งตลอดด่าน', (s, n) => s.hits <= n], parts: ['ยิงปืนข้างหัวหน้าให้หลุด # กระบอก', (s, n) => s.parts >= n], kills: ['ล้มศัตรู # ตัว', (s, n) => s.kills >= n], mult: ['ตัวคูณถึง ×#', (s, n) => s.mult >= n], graze: ['เฉียดกระสุน # ครั้ง', (s, n) => s.graze >= n] }
const PIN_H = [-0.15, -0.3, -0.1, 0.15, -0.35, 0.1, 0.05, 0.1], PIN_M = [['quests', 1], ['score', 60000], ['quests', 2], ['left', 2], ['score', 120000], ['quests', 3], ['left', 2], ['score', 200000]], PIN_T = { quests: ['ทำภารกิจบนโต๊ะสำเร็จ # อย่าง', (s, n) => s.quests >= n], score: ['ได้ # คะแนน', (s, n) => s.score >= n], left: ['ปราบบอสโดยเหลือลูกอย่างน้อย #', (s, n) => s.left >= n] }
const OTHER = {
  sky: (i, m) => { const [k, n] = SKY_M[i], [t, f] = SKY_T[k]; return { opt: { map: m, waves: 10, hard: i * 0.3 }, tx: 'ผ่านให้ครบ 10 คลื่น หัวหน้า 2 ตัว', law: LAW_SKY[i], mission: { th: t.replace('#', n), done: (s) => !!s.won && f(s, n) } } },
  pinball: (i, m) => { const [k, n] = PIN_M[i], [t, f] = PIN_T[k]; return { opt: { map: m, bosses: 1, hard: PIN_H[i] }, tx: 'จุดตราให้ครบ 3 แล้วปราบบอสโต๊ะ', law: LAW_PIN[i], mission: { th: t.replace('#', n.toLocaleString()), done: (s) => !!s.won && f(s, n) } } },
  angler: (i) => { const [name, law, L, [k, n]] = FISH[i], [t, f] = FISH_M[k]; return { opt: { hard: i * 0.6, law: L, stage: true }, tx: `ลาก${name}ขึ้นฝั่ง`, law, name, mission: { th: t.replace('#', n), done: (s) => !!s.landed && f(s, n) } } },
}
const LAW_SKY = ['ฝูงเรียงแถว เหมาะเริ่มต้น', 'ฝูงเลื้อยเป็นงู ชอบโฉบ', 'หัวหน้ายิงลำแสง', 'กระสุนมาเป็นวงแหวน', 'โฉบเร็วและถี่', 'ฝนกระสุน', 'ยิงหนักทั้งฝูง', 'ทุกท่ารวมกัน'], LAW_PIN = ['ปุ่มมอนสามตัว เล่นง่าย', 'ปุ่มสี่ตัวเรียงเป็นหลังคา', 'กังหันอยู่ซ้าย ปุ่มอยู่สูง', 'ปุ่มใหญ่สามตัว เด้งไกล', 'ปุ่มห้าตัว ช่องแคบ', 'ปุ่มห้าตัวแน่นกลางโต๊ะ', 'มีคานกลางโต๊ะ เด้งแรง', 'บอสอึดที่สุด ปุ่มกระจาย']
export const STAGED = [...Object.keys(GOAL), ...Object.keys(OTHER)]
/** everything the game needs to play a stage */
export function stageOf(game, map) { const i = LANDS.indexOf(map); if (i >= 0 && OTHER[game]) return { ...OTHER[game](i, map), i }; if (!GOAL[game] || i < 0) return null; const [opt, tx] = GOAL[game](i, map), [th, law] = LAWS[game][map]; return { opt: { ...opt, map, law }, tx, law: th, mission: missionOf(game, map), i } }
