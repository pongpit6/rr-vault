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
    t('city', 'กำแพงเมือง (HP)', 20, 35, '', (r) => `เมืองมี ${Math.floor(value(20, 35, r))} HP`),
    t('supply', 'คลังเสบียง', 0, 75, '', (r) => `เริ่มทุกคืนพร้อมเหรียญเพิ่ม ${15 * r}`),
    t('wall', 'โล่ประตู', 0, 25, '%', (r) => `โล่ประตูพร้อมไวขึ้น ${5 * r}%`),
    t('tower', 'หอธนู', 0, 10, '%', (r) => `ทุกป้อมแรงขึ้น ${2 * r}%`),
    t('command', 'กองบัญชาการ', 0, 25, '%', (r) => `ดาวตกและกำลังเสริมพร้อมไวขึ้น ${5 * r}%`),
  ],
  boss: [
    t('weapon', 'อาวุธ', 1, 1.3, '×', (r) => `ลด HP บอสได้ ×${value(1, 1.3, r).toFixed(2)} · วันละไม่เกิน ${12 + Math.floor((4 * r) / 5)}`),
    t('armor', 'เกราะ', 0, 20, '%', (r) => `โดนบอสตีเจ็บน้อยลง ${4 * r}%`),
    t('ring', 'แหวน', 0, 25, '%', (r) => `เกจไม้ตายเต็มไวขึ้น ${5 * r}%`),
    t('necklace', 'สร้อย', 0, 40, '%', (r) => `เริ่มสู้พร้อมเกจไม้ตาย ${8 * r}%`),
    t('crystal', 'ผลึกทำลาย', 0, 40, '%', (r) => `บอสเสียหลักไวขึ้น ${8 * r}%`),
    t('tome', 'ตำราศึก', 0, 10, '%', (r) => `บอสออกท่าช้าลง ${2 * r}% อ่านทันขึ้น`),
  ],
  trail: [
    t('compass', 'เข็มทิศ', 0, 2, '', (r) => (r >= 2 ? `เข้าชั้นใหม่ ศัตรูหลับ ${r >= 5 ? 4 : 2} ก้าว` : 'ขั้น 2: เข้าชั้นใหม่ ศัตรูหลับ 2 ก้าว')),
    t('map', 'แผนที่', 0, 2, '', (r) => (r >= 3 ? `หัวใจสูงสุด +${r >= 5 ? 2 : 1}` : 'ขั้น 3: หัวใจสูงสุด +1')),
    t('magnifier', 'แว่นขยาย', 0, 1, '', (r) => (r >= 5 ? 'ปิดประตูผิดให้ 1 บานตั้งแต่เริ่ม และแพ้ครั้งแรกก็ยังได้เบาะแส' : r >= 3 ? 'แพ้ครั้งแรกก็ยังได้เบาะแส 1 ข้อ' : 'ขั้น 3: แพ้ครั้งแรกก็ยังได้เบาะแส')),
    t('shovel', 'พลั่ว', 0, 20, '%', (r) => `ตีแรงขึ้น ${4 * r}%`),
    t('bag', 'กระเป๋าสัตว์เลี้ยง', 0, 2, '', (r) => (r >= 2 ? `เริ่มพร้อมของขวัญ ${r >= 5 ? 2 : 1} อย่าง` : 'ขั้น 2: เริ่มพร้อมของขวัญ 1 อย่าง')),
    t('cipher', 'ตำรารหัส', 0, 4, '', (r) => (r >= 2 ? `เริ่มพร้อมพลังงานสกิล ${r >= 5 ? 4 : 2}` : 'ขั้น 2: เริ่มพร้อมพลังงานสกิล 2')),
  ],
  cp: [
    t('vitality', 'HP', 10, 15, 'HP', (r) => `HP ${Math.floor(value(10, 15, r))} (โหมดผจญภัย)`),
    t('energy', 'พลังงาน', 3, 4, '', (r) => `พลังงาน ${r >= 5 ? 4 : 3} ต่อเทิร์น`),
    t('hand', 'ช่องการ์ดยืม', 0, 2, '', (r) => `การ์ดยืม +${r >= 5 ? 2 : r >= 2 ? 1 : 0}`),
    t('library', 'คลังการ์ด', 0, 9, '', (r) => `การ์ดพื้นฐานเสริม ${[0, 2, 4, 6, 8, 9][r]} ใบ`),
    t('rewind', 'ย้อนเวลา', 0, 2, '', (r) => `ย้อนเทิร์น ${r >= 5 ? 2 : r >= 3 ? 1 : 0} ครั้งต่อด่าน`),
    t('hint', 'คำใบ้', 1, 3, '', (r) => `คำใบ้ ${1 + (r >= 5 ? 2 : r >= 2 ? 1 : 0)} ครั้ง`),
  ],
  tourney: [
    t('offensive', 'สายบุก', 0, 8, '%', (r) => `หมัดแรงขึ้น ${4 * (r >= 5 ? 2 : Math.floor(r / 2))}%`),
    t('defensive', 'สายรับ', 100, 120, 'HP', (r) => `HP เริ่มแมตช์ ${Math.round((100 * Math.floor(value(20, 28, r))) / 20 / 2 + 50)}`),
    t('counter', 'สายสวน', 0, 30, '%', (r) => `สวนกลับแรงขึ้น ${6 * r}%`),
    t('technical', 'สายเทคนิค', 0, 20, '%', (r) => `แรงฟื้นไวขึ้น ${4 * r}%`),
  ],
  craft: [
    t('hammer', 'ค้อน', 0, 25, '%', (r) => `ช่องทองบนทั่งกว้างขึ้น ${5 * r}%`),
    t('anvil', 'ทั่ง', 0, 2, '', (r) => (r >= 3 ? `ใบดาบทนขึ้น ${r >= 5 ? 2 : 1}` : 'ขั้น 3: ใบดาบทนขึ้น 1')),
    t('forge', 'เตาหลอม', 0, 3, '', (r) => `ตีได้เพิ่ม ${r >= 5 ? 3 : r >= 3 ? 2 : r >= 1 ? 1 : 0} ทีก่อนเหล็กเย็น`),
    t('polish', 'ผ้าขัด', 0, 0.8, '', (r) => `ความคม +${(0.16 * r).toFixed(1)}`),
    t('precision', 'แว่นช่าง', 0, 10, '%', (r) => `เข็มบนทั่งแกว่งช้าลง ${2 * r}%`),
    t('table', 'โต๊ะช่าง', 1, 2, '', (r) => `ตีได้วันละ ${r >= 5 ? 2 : 1} เล่ม`),
  ],
  board: [
    t('capacity', 'ช่องภารกิจ', 3, 5, '', (r) => `ช่อง ${r >= 5 ? 5 : r >= 3 ? 4 : 3} (ช่อง 4–5 ฝึกฝน)`),
    t('kit', 'ช่องอุปกรณ์', 1, 3, '', (r) => `อุปกรณ์ ${r >= 5 ? 3 : r >= 3 ? 2 : 1} ชิ้นต่อภารกิจ`),
    t('safety', 'ความปลอดภัย', 0, 0.12, '', (r) => `ลดโอกาสไม่สำเร็จ ${(value(0, 0.12, r) * 100).toFixed(1)}%`),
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
 * The receipt keeps what it paid, in which week and for how much of a success, so the days of two devices can be replayed together (gameMerge.js).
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
  const next = { ...prog, xp: prog.xp + xp, tokens: prog.tokens + tk, paid: { ...prog.paid, [key]: [xp, tk, wk, f] }, lifetimeStats: { ...prog.lifetimeStats, units: (prog.lifetimeStats.units || 0) + (f > 0 ? 1 : 0), wins: (prog.lifetimeStats.wins || 0) + (f >= 1 ? 1 : 0) } }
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
/** tokens that went into the ranks somebody has */
export const spentOn = (tracks = {}) => Object.values(tracks || {}).reduce((a, r) => a + RANK_COST.slice(0, r || 0).reduce((x, y) => x + y, 0), 0)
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
