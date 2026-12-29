/** what the hero and pet look like right now: outfit stage (1–6, from the rank), worn skin, pet growth (1–3) */
let heroStage = 1, heroSkin = null, petStage = 1
export const setHeroStage = (n) => { heroStage = Math.max(1, Math.min(6, n || 1)) }
export const stageNow = () => heroStage
export const setHeroSkin = (id) => { heroSkin = id || null }
export const setPetStage = (n) => { petStage = Math.max(1, Math.min(3, n || 1)) }
/** 'hero_idle' → the worn skin's sheet, else this rank's outfit sheet */
export const heroSheet = (name) => (!name.startsWith('hero_') ? name : heroSkin ? `${heroSkin}_${name.slice(5)}` : heroStage > 1 ? `hero${heroStage}_${name.slice(5)}` : name)
/** 'pet_fox' → 'pet_fox_2' / 'pet_fox_3' as the pet grows */
export const petSprite = (name) => (petStage > 1 && /^pet_[a-z]+$/.test(name || '') ? `${name}_${petStage}` : name)
/** the big picture of what the hero wears now (sprites/big/lead_*), or null when that look has none */
const STAGE_LV = [0, 0, 5, 10, 20, 30, 50]
export const heroPic = () => { if (heroSkin) return /^bday\d$/.test(heroSkin) ? `big/lead_bday_${heroSkin.slice(4)}` : /^(skin|grad)_/.test(heroSkin) ? `big/lead_${heroSkin}` : null; return STAGE_LV[heroStage] ? `big/lead_outfit_${STAGE_LV[heroStage]}` : null }
