/**
 * Every name of the game part of the app, in one place (owner, 25 Dec 2026: "หัวข้อ Eng และคำอธิบายไทย สำหรับทุก ๆ เกม").
 * A name or a heading is English, one to three words; the line under it says in Thai what it is. Items, monsters, lands, story and talk stay Thai.
 */
/** where the personal record of a game is kept: the kart race counts points, the sled before it counted metres, so it has a place of its own */
export const recKey = (g) => (g === 'ride' ? 'kart' : g)
export const GAME_NAME = { ride: 'Kart Rush', delve: 'Deep Dungeon', fort: 'Tower Defense', brawl: 'Brawl', blade: 'Blade Forge', fling: 'Monster Arena', pot: 'Potion Pot', angler: 'Giant Catch', sky: 'Shadow Skies', pinball: 'Crystal Pinball' }
export const ACT_NAME = {
  siege: 'Siege', boss: 'Monthly Boss', trail: 'Treasure Trail', tourney: 'Tournament', craft: 'Craft Orders', board: 'Mission Board', garden: 'Homestead', fish: 'Fishing',
  ring: 'Monster Arena', merchant: 'Merchant', shop: 'Ticket Shop', cp: 'Card Puzzle', duel: 'Crystal Duel', gate: 'Digital Gate', bench: 'Workshop',
}
/** what each activity is, in one short Thai line under its name */
export const ACT_LINE = {
  siege: 'ป้องกันเมือง 3 คืนติด', boss: 'รุมบอสตัวเดียวทั้งเดือน', trail: 'หาเบาะแส แล้วเลือกประตูให้ถูก', tourney: 'แข่งแบบแพ้คัดออก', craft: 'ตีดาบ 3 เล่มให้ถูกใจลูกค้า', board: 'ส่งทีมออกไปทำภารกิจ', garden: 'ที่ดินของเรา ปลูกผักและสร้างบ้าน', fish: 'ตกปลาที่ท่าน้ำของเรา',
  ring: 'เลี้ยงมอนแล้วพาไปสู้', merchant: 'ต่อรองราคาและเปิดร้าน', shop: 'ใช้ตั๋วแลกของ', cp: 'ใช้การ์ดผ่านด่านให้ทันเทิร์น', bench: 'ใช้ของที่ได้จากเกม',
}
/** rarity by step, the same words everywhere */
export const RARITY_NAME = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', legendary: 'Legendary', legend: 'Legendary', immortal: 'Immortal' }
export const MEDAL_NAME = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' }
