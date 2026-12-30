/** what the hero and pet look like right now: outfit stage (1–6, from the rank), worn skin, pet growth (1–3) */
let heroStage = 1, heroSkin = null, petStage = 1
export const setHeroStage = (n) => { heroStage = Math.max(1, Math.min(6, n || 1)) }
export const stageNow = () => heroStage
export const setHeroSkin = (id) => { heroSkin = id || null }
export const setPetStage = (n) => { petStage = Math.max(1, Math.min(3, n || 1)) }
/** costumes of the party (costumes.js): { hero | healer | mage | ranger: set or null }. They go over outfit and skin; the four's own strips stay when nothing is worn */
let dress = {}; const loaded = new Set()
export const setDress = (d) => { dress = d || {}; if (typeof Image === 'undefined') return; for (const [w, s] of Object.entries(dress)) if (s) for (const p of ['idle', 'walk', 'atk', 'hurt', 'faint', 'win']) { const u = `./sprites/cos/${s}_${w}_${p}.png`; if (!loaded.has(u)) { loaded.add(u); new Image().src = u } } }
export const dressNow = () => dress
const COS = /^(hero|healer|mage|ranger)_(idle|walk|atk|hurt|faint|win|jump|roll)$/, AS = { jump: 'win', roll: 'walk' }
/** 'hero_idle' → the costume's sheet, else the worn skin's, else this rank's outfit sheet; the others have costumes only */
export const heroSheet = (name) => { const m = COS.exec(name), s = m && dress[m[1]]; return s ? `cos/${s}_${m[1]}_${AS[m[2]] || m[2]}` : own(name) }
/** sitting by the fire */
export const sitSheet = (sprite) => (dress[sprite] ? `cos/${dress[sprite]}_${sprite}_sit` : `camp_sit_${own(`${sprite}_idle`).slice(0, -5)}`)
/** the large picture of one of the others, or null while a costume is worn (then the costume's own large picture) */
export const bigPic = (id) => { const w = id === 'knight' ? 'hero' : id; return dress[w] ? `cos/${dress[w]}_${w}_big` : id === 'knight' ? heroPic() : `big/mate_${id}` }
const own = (name) => (!name.startsWith('hero_') ? name : heroSkin ? `${heroSkin}_${name.slice(5)}` : heroStage > 1 ? `hero${heroStage}_${name.slice(5)}` : name)
/** 'pet_fox' → 'pet_fox_2' / 'pet_fox_3' as the pet grows */
export const petSprite = (name) => (petStage > 1 && /^pet_[a-z]+$/.test(name || '') ? `${name}_${petStage}` : name)
/** the big picture of what the hero wears now (sprites/big/lead_*), or null when that look has none */
const STAGE_LV = [0, 0, 5, 10, 20, 30, 50]
export const heroPic = () => { if (heroSkin) return /^bday\d$/.test(heroSkin) ? `big/lead_bday_${heroSkin.slice(4)}` : /^(skin|grad)_/.test(heroSkin) ? `big/lead_${heroSkin}` : null; return STAGE_LV[heroStage] ? `big/lead_outfit_${STAGE_LV[heroStage]}` : null }
