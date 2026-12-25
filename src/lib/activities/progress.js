/**
 * Activities V3 common progression (spec §3). Mastery XP + an upgrade token per activity; tracks rank 0..5.
 * - XP and tokens are not RPG XP, can't be sold, traded or turned into FIAT/GOLD/tickets.
 * - needXP(L) = 10·(L−1)·L, levels 1..20; XP keeps counting after 20.
 * - rank r needs mastery level [1,4,8,12,16][r−1] and costs [10,20,30,40,50][r−1] tokens (150 a track). No FIAT.
 * - value(r) = base + (max − base)·r/5.
 * - One progress receipt per paid action that resolved: XP/token = floor(base × f), f = 1 success, .5 a played loss, 0 practice.
 * - Weekly caps per game (XP and tokens separately); over the cap is shown, never banked.
 * - Tracks and content mastery are snapshot at the start of a run; an upgrade mid-run applies next run.
 */
export const MAX_LV = 20
export const needXP = (L) => 10 * (L - 1) * L
export const levelOf = (xp = 0) => { let L = 1; while (L < MAX_LV && xp >= needXP(L + 1)) L++; return L }
export const RANK_REQ = [1, 4, 8, 12, 16]
export const RANK_COST = [10, 20, 30, 40, 50]
export const MAX_RANK = 5
export const value = (base, max, r) => base + ((max - base) * r) / MAX_RANK
export const MILESTONES = [{ lv: 5, th: 'ตราความชำนาญ' }, { lv: 10, th: 'คู่มือขั้นสูง' }, { lv: 15, th: 'สมุดสถิติ' }, { lv: 20, th: 'ฉายาปรมาจารย์' }]
/** rank tier for visuals (§18.1): 0–1 basic, 2–3 reinforced, 4 advanced, 5 master */
export const visualTier = (r) => (r >= 5 ? 'master' : r >= 4 ? 'advanced' : r >= 2 ? 'reinforced' : 'basic')
export const VISUAL_TH = { basic: 'พื้นฐาน', reinforced: 'เสริมแกร่ง', advanced: 'ขั้นสูง', master: 'ปรมาจารย์' }

/** per game: XP / token per qualifying unit and the weekly caps (§3.3) */
export const PAY = {
  siege: { unit: 'campaign', xp: 160, tk: 30, capXp: 160, capTk: 30 },
  boss: { unit: 'raid', xp: 20, tk: 4, capXp: 100, capTk: 20 },
  trail: { unit: 'campaign', xp: 180, tk: 42, capXp: 180, capTk: 42 },
  cp: { unit: 'attempt', xp: 30, tk: 5, capXp: 230, capTk: 45 },
  tourney: { unit: 'match', xp: 45, tk: 9, capXp: 160, capTk: 27 },
  craft: { unit: 'order', xp: 180, tk: 36, capXp: 180, capTk: 36 },
  board: { unit: 'mission', xp: 40, tk: 7, capXp: 180, capTk: 38 },
  garden: { unit: 'harvest', xp: 25, tk: 6, capXp: 230, capTk: 55 },
  fish: { unit: 'cast', xp: 20, tk: 4, capXp: 180, capTk: 38 },
  merchant: { unit: 'sale', xp: 30, tk: 6, capXp: 170, capTk: 36 },
}

/* tracks per game: { id, th, base, max, unit, what(r) } — values from the spec chapters; discrete unlocks say so in `what` */
const t = (id, th, base, max, unit, what) => ({ id, th, base, max, unit, what })
export const TRACKS = {
  siege: [
    t('city', 'กำแพงเมือง (HP)', 20, 35, '', (r) => `HP เมือง ${Math.floor(value(20, 35, r))}`),
    t('supply', 'คลังเสบียง', 2, 4, '/วัน', (r) => `เสบียง ${Math.floor(value(2, 4, r))} ต่อวัน`),
    t('wall', 'กำแพงหิน', 2, 4, '', (r) => `กำแพง +${Math.floor(value(2, 4, r))} ป้องกันต่อระดับ`),
    t('tower', 'หอธนู', 2, 4, '', (r) => `หอธนู +${Math.floor(value(2, 4, r))} ป้องกัน`),
    t('command', 'กองบัญชาการ', 1, 2, '', (r) => (r >= 5 ? 'คำสั่งฉุกเฉิน 2 ครั้งต่อวัน' : 'คำสั่งฉุกเฉิน 1 ครั้งต่อวัน')),
  ],
  boss: [
    t('weapon', 'อาวุธ', 1, 1.3, '×', (r) => `ดาเมจ ×${value(1, 1.3, r).toFixed(2)} · เพดาน ${12 + Math.floor((4 * r) / 5)}`),
    t('armor', 'เกราะ', 0.08, 0.048, '', (r) => `ความล้าลดดาเมจ ${(value(0.08, 0.048, r) * 100).toFixed(1)}% ต่อขั้น`),
    t('ring', 'แหวน', 0, 20, '%', (r) => `โบนัสคอมโบ +${Math.floor(value(0, 20, r))}%`),
    t('necklace', 'สร้อย', 3, 5, '', (r) => `มานา ${Math.floor(value(3, 5, r))} ต่อวัน`),
    t('crystal', 'ผลึกทำลาย', 1, 1.5, '×', (r) => `เกจ Break ×${value(1, 1.5, r).toFixed(1)}`),
    t('tome', 'ตำราศึก', 0, 5, '', (r) => (r >= 5 ? 'เห็นท่าบอสทุกเฟส + ขัดจังหวะ/ฟาดกวาด +0.10' : r >= 3 ? 'เห็นท่าบอสพรุ่งนี้' : 'ยังไม่เปิดพยากรณ์')),
  ],
  trail: [
    t('compass', 'เข็มทิศ', 0, 2, '', (r) => (r >= 5 ? 'ตัดตัวเลือกผิด 2 จุด' : r >= 2 ? 'ตัดตัวเลือกผิด 1 จุด' : 'ยังไม่ตัดตัวเลือก')),
    t('map', 'แผนที่', 0, 1, '', (r) => (r >= 5 ? 'ทางลัด + AP +1/วัน' : r >= 3 ? 'เปิดทางลัด 1 เส้น' : 'ยังไม่มีทางลัด')),
    t('magnifier', 'แว่นขยาย', 0, 1, '', (r) => (r >= 5 ? 'เบาะแสฟรี 1 + AP +1/วัน' : r >= 3 ? 'เบาะแสฟรี 1 ต่อรอบ' : '—')),
    t('shovel', 'พลั่ว', 2, 1, 'AP', (r) => `ขุดใช้ ${r >= 3 ? 1 : 2} AP`),
    t('bag', 'กระเป๋าสัตว์เลี้ยง', 1, 3, '', (r) => `สัตว์ช่วย ${r >= 5 ? 3 : r >= 2 ? 2 : 1} ครั้ง`),
    t('cipher', 'ตำรารหัส', 0, 2, '', (r) => `คำใบ้ ${r >= 5 ? 2 : r >= 2 ? 1 : 0} ครั้งต่อรอบ`),
  ],
  cp: [
    t('vitality', 'พลังชีวิต', 10, 15, 'HP', (r) => `HP ${Math.floor(value(10, 15, r))} (โหมดผจญภัย)`),
    t('energy', 'พลังงาน', 3, 4, '', (r) => `พลังงาน ${r >= 5 ? 4 : 3} ต่อเทิร์น`),
    t('hand', 'ช่องการ์ดยืม', 0, 2, '', (r) => `การ์ดยืม +${r >= 5 ? 2 : r >= 2 ? 1 : 0}`),
    t('library', 'คลังการ์ด', 0, 9, '', (r) => `การ์ดพื้นฐานเสริม ${[0, 2, 4, 6, 8, 9][r]} ใบ`),
    t('rewind', 'ย้อนเวลา', 0, 2, '', (r) => `ย้อนเทิร์น ${r >= 5 ? 2 : r >= 3 ? 1 : 0} ครั้งต่อด่าน`),
    t('hint', 'คำใบ้', 1, 3, '', (r) => `คำใบ้ ${1 + (r >= 5 ? 2 : r >= 2 ? 1 : 0)} ครั้ง`),
  ],
  tourney: [
    t('offensive', 'สายบุก', 0, 2, '', (r) => `ท่าโจมตีแรก +${r >= 5 ? 2 : Math.floor(r / 2)} ดาเมจ${r >= 3 ? ' · ปลดท่าหลอกล่อ' : ''}${r >= 5 ? ' · ท่าทุบพลัง' : ''}`),
    t('defensive', 'สายรับ', 20, 28, 'HP', (r) => `HP สูงสุด ${Math.floor(value(20, 28, r))}${r >= 3 ? ' · ปลดท่าตั้งมั่น' : ''}`),
    t('counter', 'สายสวน', 0, 2, '', (r) => `สวนกลับ +${r >= 5 ? 2 : Math.floor(r / 2)}${r >= 3 ? ' · ปลดท่ารับแล้วสวน' : ''}`),
    t('technical', 'สายเทคนิค', 5, 7, 'ST', (r) => `แรงสูงสุด (ST) ${Math.floor(value(5, 7, r))}${r >= 5 ? ' · สมาธิสูงสุด 4 · ปลดท่าฟื้นตัว' : ''}`),
  ],
  craft: [
    t('hammer', 'ค้อน', 3, 5, '', (r) => `ขึ้นรูป +${Math.floor(value(3, 5, r))} ความคืบหน้า`),
    t('anvil', 'ทั่ง', 8, 12, '', (r) => `ความทนชิ้นงาน ${Math.floor(value(8, 12, r))}`),
    t('forge', 'เตาหลอม', 0, 2, '', (r) => `ความร้อนข้ามวันลดน้อยลง ${r >= 5 ? 2 : r >= 3 ? 1 : 0}`),
    t('polish', 'ผ้าขัด', 0, 2, '', (r) => `ขัดเงา +${Math.floor(value(0, 2, r))} คุณภาพ`),
    t('precision', 'แว่นช่าง', 1, 1.5, '×', (r) => (r >= 5 ? 'ช่วงจังหวะกว้าง ×1.5 · งานละเอียด +2' : r >= 3 ? 'ช่วงจังหวะกว้าง ×1.25 · งานละเอียด +1' : 'ช่วงจังหวะปกติ')),
    t('table', 'โต๊ะช่าง', 2, 3, '', (r) => `ทำได้ ${r >= 5 ? 3 : 2} ขั้นตอนต่อวัน`),
  ],
  board: [
    t('capacity', 'ช่องภารกิจ', 3, 5, '', (r) => `ช่อง ${r >= 5 ? 5 : r >= 3 ? 4 : 3} (ช่อง 4–5 ฝึกฝน)`),
    t('kit', 'ช่องอุปกรณ์', 1, 3, '', (r) => `อุปกรณ์ ${r >= 5 ? 3 : r >= 3 ? 2 : 1} ชิ้นต่อภารกิจ`),
    t('safety', 'ความปลอดภัย', 0, 0.12, '', (r) => `ลดโอกาสล้มเหลว ${(value(0, 0.12, r) * 100).toFixed(1)}%`),
    t('speed', 'ความเร็ว', 1, 0.75, '×', (r) => `เวลาเดินทาง ×${value(1, 0.75, r).toFixed(2)}`),
    t('yield', 'ผลตอบแทน', 1, 1.2, '×', (r) => `วัสดุ ×${value(1, 1.2, r).toFixed(2)} (ไม่เกินเพดาน)`),
    t('rescue', 'หน่วยกู้ภัย', 0, 2, '', (r) => `ช่วยฉุกเฉิน ${r >= 5 ? 2 : r >= 3 ? 1 : 0} ครั้งต่อภารกิจ`),
  ],
  garden: [
    t('plots', 'แปลงปลูก', 3, 6, '', (r) => `แปลง ${3 + (r >= 5 ? 3 : r >= 4 ? 2 : r >= 2 ? 1 : 0)} (แปลง 4–6 เป็นแปลงฝึกปลูก)`),
    t('irrigation', 'ระบบน้ำ', 0, 2, '', (r) => (r >= 5 ? 'ปรับน้ำเข้าค่าที่ดีอัตโนมัติ' : r >= 3 ? 'ปรับน้ำ ±1 อัตโนมัติ' : '—')),
    t('greenhouse', 'โรงเรือน', 0, 0.75, '', (r) => `ลดผลกระทบอากาศ ${Math.round(value(0, 0.75, r) * 100)}%`),
    t('fertilizer', 'ปุ๋ย', 0, 2, '', (r) => `ธาตุอาหารขั้นต่ำ ${Math.floor(value(0, 2, r))}`),
    t('pest', 'กันแมลง', 0, 0.75, '', (r) => `ลดโทษแมลง ${Math.round(value(0, 0.75, r) * 100)}%`),
    t('seed', 'ความรู้เมล็ด', 0, 20, '', (r) => `คุณภาพ +${Math.floor(value(0, 20, r))}${r >= 5 ? ' · โตเร็ว 20%' : r >= 3 ? ' · โตเร็ว 10%' : ''}`),
  ],
  fish: [
    t('rod', 'คันเบ็ด', 0, 10, '', (r) => `ช่วงปลอดภัยกว้าง +${Math.floor(value(0, 10, r))} ต่อขอบ`),
    t('line', 'สายเบ็ด', 3, 5, '', (r) => `ทนตึง/หย่อนได้ ${Math.floor(value(3, 5, r))} จังหวะ`),
    t('hook', 'ตะขอ', 1, 1.5, '×', (r) => `ช่วงตวัดกว้าง ×${value(1, 1.5, r).toFixed(1)}`),
    t('reel', 'รอก', 1, 1.5, '×', (r) => `ดึงเร็ว ×${value(1, 1.5, r).toFixed(1)}`),
    t('float', 'ทุ่น', 0, 2, '', (r) => (r >= 5 ? 'เห็นนิสัยปลา + แรงดึง 2 จังหวะข้างหน้า' : r >= 3 ? 'เห็นนิสัยปลาก่อนตวัด' : '—')),
    t('clutch', 'เบรกรอก', 0, 1, '', (r) => (r >= 5 ? 'กันสายขาด/หลุด 1 ครั้งต่อการเหวี่ยง' : '—')),
  ],
  merchant: [
    t('negotiation', 'การต่อรอง', 3, 5, '', (r) => `ต่อรองได้ ${Math.floor(value(3, 5, r))} รอบ`),
    t('trust', 'ความเชื่อใจ', 0, 2, '', (r) => `ความอดทนลูกค้า +${Math.floor(value(0, 2, r))}`),
    t('market', 'อ่านตลาด', 0, 2, '', (r) => (r >= 5 ? 'เห็นราคาที่ลูกค้ายอมจ่ายจริง' : r >= 2 ? 'ช่วงงบละเอียด 2.5%' : 'ช่วงงบ 5%')),
    t('shop', 'ช่องร้าน', 3, 6, '', (r) => `ช่องร้าน ${3 + (r >= 5 ? 3 : r >= 4 ? 2 : r >= 2 ? 1 : 0)} (รวมไม่เกิน 20 ชิ้น)`),
    t('relationships', 'สายสัมพันธ์', 10, 6, '', (r) => `ลูกค้าประจำเมื่อขายสำเร็จ ${r >= 5 ? 6 : r >= 2 ? 8 : 10} ครั้ง`),
    t('assistant', 'ผู้ช่วยร้าน', 0, 2, '', (r) => (r >= 5 ? 'เสนอราคาแตะเดียว (ยังต้องยืนยัน)' : r >= 3 ? 'แนะนำราคาที่คุ้ม' : '—')),
  ],
}

export const emptyProgress = () => ({ xp: 0, tokens: 0, tracks: {}, masteryByContent: {}, unlocks: [], lifetimeStats: {}, paid: {}, best: {} })
export const progOf = (act = {}, game) => ({ ...emptyProgress(), ...(act.progress?.[game] || {}) })
export const rankOf = (prog, track) => prog.tracks?.[track] || 0

/**
 * One progress receipt for a resolved paid unit. f = 1 success · .5 a played loss · 0 practice/skip.
 * Returns the new act state plus what was granted and what the weekly cap cut. Idempotent by `key`.
 */
export function grant(act = {}, game, key, f, wk) {
  const P = PAY[game], prog = progOf(act, game)
  if (!P || !key) return { act, xp: 0, tk: 0, over: { xp: 0, tk: 0 }, dup: false }
  if (prog.paid[key]) return { act, xp: 0, tk: 0, over: { xp: 0, tk: 0 }, dup: true }
  const week = act.week?.[game]?.wk === wk ? act.week[game] : { wk, xp: 0, tk: 0 }
  const wantXp = Math.floor(P.xp * f), wantTk = Math.floor(P.tk * f)
  const xp = Math.max(0, Math.min(wantXp, P.capXp - week.xp)), tk = Math.max(0, Math.min(wantTk, P.capTk - week.tk))
  const before = levelOf(prog.xp)
  const next = { ...prog, xp: prog.xp + xp, tokens: prog.tokens + tk, paid: { ...prog.paid, [key]: 1 }, lifetimeStats: { ...prog.lifetimeStats, units: (prog.lifetimeStats.units || 0) + (f > 0 ? 1 : 0), wins: (prog.lifetimeStats.wins || 0) + (f >= 1 ? 1 : 0) } }
  const after = levelOf(next.xp)
  const newMs = MILESTONES.filter((m) => m.lv > before && m.lv <= after).map((m) => `lv${m.lv}`)
  if (newMs.length) next.unlocks = [...new Set([...(next.unlocks || []), ...newMs])]
  return {
    act: { ...act, progress: { ...(act.progress || {}), [game]: next }, week: { ...(act.week || {}), [game]: { wk, xp: week.xp + xp, tk: week.tk + tk } } },
    xp, tk, over: { xp: wantXp - xp, tk: wantTk - tk }, dup: false, levelUp: after > before ? after : null, milestones: newMs,
  }
}
/** can this track go up one rank? → { ok, need: { lv, tk }, why } */
export function canUpgrade(prog, game, track) {
  const T = TRACKS[game]?.find((x) => x.id === track); if (!T) return { ok: false, why: 'ไม่มีสายนี้' }
  const r = rankOf(prog, track); if (r >= MAX_RANK) return { ok: false, max: true, why: 'สูงสุดแล้ว' }
  const lv = RANK_REQ[r], tk = RANK_COST[r], have = levelOf(prog.xp)
  if (have < lv) return { ok: false, need: { lv, tk }, why: `ต้องความชำนาญ Lv${lv} (ตอนนี้ Lv${have})` }
  if ((prog.tokens || 0) < tk) return { ok: false, need: { lv, tk }, why: `ตราไม่พอ: ต้อง ${tk} มี ${prog.tokens || 0}` }
  return { ok: true, need: { lv, tk } }
}
export function upgrade(act = {}, game, track) {
  const prog = progOf(act, game), c = canUpgrade(prog, game, track); if (!c.ok) return { act, ok: false, why: c.why }
  const r = rankOf(prog, track)
  const next = { ...prog, tokens: prog.tokens - c.need.tk, tracks: { ...prog.tracks, [track]: r + 1 } }
  return { ok: true, act: { ...act, progress: { ...(act.progress || {}), [game]: next } }, from: r, to: r + 1 }
}
/** ranks frozen at the start of a run */
export const snapshot = (prog) => ({ tracks: { ...(prog.tracks || {}) }, content: { ...(prog.masteryByContent || {}) } })
/** content mastery rank 0..3 at counts 0/3/7/10 (merchant relationships may lower the 10, see TRACKS) */
export const contentRank = (n = 0, top = 10) => (n >= top ? 3 : n >= 7 ? 2 : n >= 3 ? 1 : 0)
/** tokens needed to max every track of a game (150 × tracks) */
export const fullCost = (game) => (TRACKS[game] || []).length * RANK_COST.reduce((a, b) => a + b, 0)

/**
 * V2 travel journal (spec ch. 14): one page a week, at most one stamp a Bangkok day, from real play that settled a
 * unit (a win or a played loss; practice, give-ups and automatic finishes do not count). 3 stamped days (not
 * necessarily in a row) earn a sticker of the most played game that week (ties: the game stamped first). Pictures only.
 */
export const JOURNAL_DAYS = 3
export function stampJournal(act = {}, game, day, wk) {
  const j = act.journal?.wk === wk ? act.journal : { wk, days: {}, plays: {}, first: {}, stickers: act.journal?.stickers || [] }
  const plays = { ...j.plays, [game]: (j.plays?.[game] || 0) + 1 }, first = { ...j.first, ...(j.first?.[game] ? {} : { [game]: Object.keys(j.first || {}).length }) }
  const days = j.days[day] ? j.days : { ...j.days, [day]: game }
  let stickers = j.stickers || []
  if (Object.keys(days).length >= JOURNAL_DAYS && !stickers.some((x) => x.wk === wk)) {
    const top = Object.keys(plays).sort((a, b) => plays[b] - plays[a] || first[a] - first[b])[0]
    stickers = [...stickers, { wk, game: top }]
  }
  return { ...act, journal: { wk, days, plays, first, stickers } }
}
