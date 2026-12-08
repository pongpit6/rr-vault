/**
 * Crystal Duel: every card's ability as a list of normalized effects.
 * Source: Work's R3 Final catalogue (8 Dec 2026). 741 cards carry `compiledEffect` (event · op · target · n · conditions);
 * 85 carry a named `simEffect` (+ `effectParameters`), translated here to the same shape or to a `special` handler
 * that engine.js runs by name. When a card has both, the simEffect wins (it is what Work's simulator ran).
 *
 * Effect shape: { ev, op, n, target, cond: [[kind, arg]], stat (static aura), injured (n when the target is hurt), min,
 *                 first (once per round), special, p (parameters) }
 */
const E = (ev, op, n, target = null, more = {}) => ({ ev, op, n, target, cond: [], ...more })
const UNDEAD = 'อันเดด', BEAST = 'สัตว์ป่า', DRAGON = 'มังกร'

const SIM = {
  plain: () => [],
  splash: () => [E('attack', 'hit', 1, 'nearEnemy')],
  outerSplash: () => [E('attack', 'hit', 1, 'nearEnemy', { cond: [['outer']] })],
  ninjaDamage: () => [{ ev: 'attack', special: 'ninja', cond: [] }],
  questEntry: () => [E('entry', 'questStep', 1)],
  power2: () => [E('static', 'buff', 2, 'self', { stat: true })],
  reaction2: () => [E('reaction', 'reaction', 2)],
  buff3: () => [E('active', 'buff', 3, 'ally')],
  deathDraw: () => [E('death', 'draw', 1)],
  drawQuest: () => [{ ev: 'quest', trigger: 'drawQuest', n: 2, reward: { op: 'shield', n: 2, target: 'ally' }, cond: [] }],
  deployQuest: () => [{ ev: 'quest', trigger: 'deployQuest', n: 2, reward: { op: 'draw', n: 1 }, cond: [] }],
  killQuest: () => [{ ev: 'quest', trigger: 'killQuest', n: 2, reward: { op: 'draw', n: 2 }, cond: [] }],
  freezeThisRound: () => [E('attack', 'freeze', 0, 'enemyLane', { first: true })],
  healNeighbor: () => [E('entry', 'heal', 1, 'nearAlly')],
  killShield: () => [E('kill', 'shield', 1, 'self')],
  freeMove: () => [E('static', 'freeMove', 0)],
  buffEntry: () => [E('entry', 'buff', 1, 'nearAlly')],
  endHeal: (p) => [E('end', 'heal', p?.endHealAmount ?? 1, 'nearAlly')],
  armor: () => [E('static', 'armor', 1, 'self', { min: 1 })],
  pack: () => [E('static', 'buff', 1, 'self', { stat: true, cond: [['otherTribeSelf']] })],
  moveHeal: () => [E('move', 'heal', 1, 'self', { first: true })],
  web: () => [{ ev: 'static', special: 'web', cond: [] }],
  drawEntry: () => [E('entry', 'draw', 1)], // a pet uses it on attach (engine maps entry → attach for attachments)
  armorCenter: (p) => [E('static', 'armor', 1, 'self', { min: 1, cond: [['center']] }), E('static', 'buff', p?.centerGuardPower ?? 0, 'self', { stat: true, cond: [['center']] })],
  selfShieldEntry: () => [E('entry', 'shield', 1, 'self')],
  freezeAttack: () => [E('attack', 'freeze', 1, 'enemyLane')],
  petGuard: (p) => [E('static', 'armor', 1, 'self', { min: 1, cond: [['hasPet']] }), E('static', 'buff', p?.petPower ?? 1, 'self', { stat: true, cond: [['hasPet']] })],
  graveShieldEntry: () => [E('entry', 'shield', 1, 'self', { cond: [['grave', 2]] })],
  healEntry: () => [E('entry', 'heal', 2, 'ally')],
  middlePower: () => [E('static', 'buff', 1, 'self', { stat: true, cond: [['center']] })],
  pingEntry: () => [E('entry', 'hit', 1, 'enemyLane')],
  centerShieldEntry: () => [E('entry', 'shield', 2, 'nearAlly', { cond: [['center']] })],
  caravanTrader: () => [{ ev: 'static', special: 'merchant', cond: [] }],
  moveReady: (p) => [E('attach', 'maxHp', p?.petHp ?? 0, 'self'), { ev: 'move', special: 'moveReady', first: true, cond: [] }],
  bunnyTrail: () => [{ ev: 'attach', special: 'bunny', cond: [] }, E('move', 'buff', 1, 'self', { first: true })],
  guardItem: (p) => [E('attach', 'shield', p?.equipShield ?? 2, 'self'), E('counter', 'heal', p?.healAfter ?? 1, 'self', { first: true })],
  hp2: () => [E('attach', 'maxHp', 2, 'self')],
  rallyAttack: (p) => [{ ev: 'active', special: 'rally', n: p?.rallyPower ?? 2, cond: [] }],
  hitAll: () => [E('active', 'hit', 1, 'allEnemies')],
  heal3: () => [E('active', 'heal', 3, 'ally')],
  hit3: (p) => [E('active', 'hit', 3, 'enemy', { undead: p?.purgeUndead ?? 0 })],
  meteorBanish: () => [E('active', 'hit', 4, 'enemy', { banish: true })],
  hawk: () => [E('active', 'hit', 1, 'enemy', { injured: 2 })],
  recall2: (p, card) => [E('active', 'recall', 2, null, card.id === 'skin_dark' ? { tribe: UNDEAD } : p?.recallTribe ? { tribe: p.recallTribe } : {})],
  trail: () => [{ ev: 'active', special: 'trail', cond: [] }],
  contested1: () => [E('static', 'buff', 1, 'ownLane', { stat: true, cond: [['contested']] })],
  move: (p, card) => (card.type === 'สนาม' ? [{ ev: 'entry', special: 'forestMove', cond: [] }] : [E('active', 'move', 0, 'ally')]),
  freezeEntry: () => [E('entry', 'freeze', 1, 'enemyLane')],
  discount: (p, card) => [E(card.type === 'สนาม' ? 'entry' : 'active', 'discount', 1, null, { min: 1 })],
  endFieldHeal: () => [E('end', 'heal', 1, 'ownLane', { cond: [['contested']] })],
  drawCenter: () => [E('entry', 'draw', 2, null, { cond: [['center']] })],
  reviveCenter: () => [{ ev: 'entry', special: 'tavern', cond: [['center']] }],
  forgeGym: () => [E('static', 'buff', 2, 'ownLane', { stat: true, cond: [['contested'], ['attached']] })],
  hit2: () => [E('active', 'hit', 2, 'enemy')],
  rangerMove: (p) => [{ ev: 'active', special: 'ranger', n: p?.rangerBeastPower ?? 2, cond: [] }],
  scholarStudy: (p) => [{ ev: 'active', special: 'scholar', p: { minMana: p?.scholarMinMana ?? 2, minPlays: p?.scholarMinPlays ?? 1, bonus: p?.spellsForBonus ?? 1 }, cond: [] }],
  forgeCover: (p) => [{ ev: 'active', special: 'cover', who: 'equip', n: p?.coverPower ?? 2, cond: [] }],
  hunterCover: () => [{ ev: 'active', special: 'cover', who: 'pet', n: 1, cond: [] }],
  glowCover: () => [{ ev: 'active', special: 'cover', who: 'glow', n: 1, cond: [] }],
  nomadMove: (p) => [{ ev: 'active', special: 'nomad', p: { shield: p?.nomadShield ?? 2, power: p?.nomadPower ?? 1 }, cond: [] }],
  quest2: () => [E('active', 'questStep', 2)],
  hitTribe: () => [E('active', 'hit', 1, 'enemy', { cond: [['tribe', BEAST]] })],
  hawkDragon: () => [E('active', 'hit', 2, 'enemy', { injured: 3, cond: [['tribe', DRAGON]] })],
  draw1: () => [E('active', 'draw', 1)],
}
export const SIM_KINDS = Object.keys(SIM)

/** compiledEffect → normalized effect */
function fromCompiled(ce) {
  if (ce.event === 'quest') return { ev: 'quest', trigger: ce.trigger, n: ce.n, reward: ce.reward, cond: ce.conditions || [] }
  return {
    ev: ce.event, op: ce.op, n: ce.n ?? 0, target: ce.target || null, cond: (ce.conditions || []).map(([k, v]) => [k, v == null ? undefined : isNaN(+v) ? v : +v]),
    stat: !!ce.static || ce.event === 'static', injured: ce.injured ?? null, min: ce.min ?? null,
  }
}

const cache = new Map()
/** the normalized effects of a card (array) */
export function effectsOf(card) {
  if (!card) return []
  if (cache.has(card.id)) return cache.get(card.id)
  let fx
  if (card.simEffect && SIM[card.simEffect]) fx = SIM[card.simEffect](card.effectParameters, card)
  else if (card.compiledEffect) fx = [fromCompiled(card.compiledEffect)]
  else fx = []
  // R3 text-only adjustments that the handlers above take from the card (skull mage glow: draw only with another undead)
  cache.set(card.id, fx)
  return fx
}
export const TRIBE = { UNDEAD, BEAST, DRAGON }
