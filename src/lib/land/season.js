/** The three seasons of the year here (Bangkok calendar), read from the clock: every plant likes one of them and grows a fifth faster in it. Nothing is ever out of season. */
import { HERBS } from '../herbFish'
export const SEASONS = { hot: { th: 'ฤดูร้อน', en: 'Hot Season', say: 'แดดดี พืชที่ชอบแดดโตไวขึ้น 20%' }, rain: { th: 'ฤดูฝน', en: 'Rainy Season', say: 'ดินชุ่ม พืชที่ชอบน้ำโตไวขึ้น 20%' }, cool: { th: 'ฤดูหนาว', en: 'Cool Season', say: 'อากาศเย็น พืชที่ชอบเย็นโตไวขึ้น 20%' } }
export const FAST = 1.2
export const seasonAt = (t) => { const m = new Date(+t + 7 * 36e5).getUTCMonth(); return m >= 2 && m <= 4 ? 'hot' : m >= 5 && m <= 9 ? 'rain' : 'cool' }
const VEG = { radish: 'cool', lettuce: 'cool', kangkong: 'rain', carrot: 'cool', cucumber: 'rain', cabbage: 'cool', tomato: 'cool', chili: 'hot', eggplant: 'rain', corn: 'hot', strawberry: 'cool', pumpkin: 'rain', sunflower: 'hot', glowmush: 'rain', crystalbean: 'hot', lotus: 'rain', cactuspear: 'hot', iceberry: 'cool', firepepper: 'hot', moonmelon: 'cool' }
const HERB_IN = Object.fromEntries(HERBS.map((h, i) => [h.id, ['hot', 'rain', 'cool'][i % 3]]))
export const likes = (k) => VEG[k] || HERB_IN[k] || 'rain'
/** how fast a plant grows that was sown at a moment: the season of its sowing stays with it, so nothing ripe is ever unripe again */
export const paceOf = (k, t) => (likes(k) === seasonAt(t) ? FAST : 1)
