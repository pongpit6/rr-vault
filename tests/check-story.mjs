import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MAP_LORE, MON_LORE, STORY } from '../src/lib/farmLore.js'
import { CORE_LORE, CORE_STORY, CORE_STEPS, CORE_CAST } from '../src/lib/crystalLore.js'
import { MAP_NIGHT, MON_GLOW_LORE, MOON_LEGEND } from '../src/lib/glowLore.js'
import { MAT_LORE, TROPHY_LORE } from '../src/lib/itemLore.js'
import { TAROT_LORE } from '../src/lib/fortune/tarotLore.js'
import { TAROT_LORE_V2 } from '../src/lib/fortune/tarotLoreV2.js'
import { DM_TEXT, GOD_TEXT, EL_ADVICE } from '../src/lib/fortune/baziText.js'
import { natal, rate } from '../src/lib/fortune/bazi.js'
import { eventsOf } from '../src/lib/fortune/baziReact.js'
import { baziTopics } from '../src/lib/fortune/baziTopics.js'
import { MAIN_TEXT, SUB_FOCUS, PAIR_TEXT } from '../src/lib/fortune/taksaText.js'
import { taksaMainTopics, taksaTopics } from '../src/lib/fortune/taksaTopics.js'
import { CYCLE } from '../src/lib/fortune/taksa.js'

const json = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'))
const world = json('src/lib/worldLore.json')
const cards = json('src/lib/fortune/tarotCards.json')
const tarotTopics = json('src/lib/fortune/tarotTopics.json')
const keys = value => Object.keys(value).sort()
const paragraphs = text => text.split('\n\n').filter(p => p.trim()).length
assert.deepEqual(keys(MAP_LORE), keys(MAP_NIGHT), 'day and night places must match')
assert.deepEqual(keys(MAP_LORE), keys(STORY), 'every hunt map needs its chapters')
assert.deepEqual(keys(MON_LORE), keys(MON_GLOW_LORE), 'all creatures need night lore')
assert.deepEqual(keys(MON_LORE), keys(TROPHY_LORE), 'every trophy needs its creature')
// V2 currently covers 105 creatures; extend as remaining regions are authored.
const expandedMonsters = ['slime_g', 'rabbit', 'mushroom', 'bee', 'boar', 'crow', 'sprout', 'snail', 'scarecrow', 'king_slime', 'wolf', 'spider', 'treant', 'owlbear', 'goblin', 'fox_fire', 'beetle', 'bat', 'bandit', 'ent', 'mole', 'rockling', 'cave_bat', 'skeleton', 'gem_crab', 'worm', 'kobold', 'ooze', 'iron_golem', 'crystal_wyrm', 'frog', 'leech', 'croc', 'wisp', 'lizard', 'mosquito', 'hag', 'toad_king', 'turtle_s', 'eel', 'bog_zombie', 'dragonfly', 'snake_s', 'hydra_jr', 'bog_lord', 'scorpion', 'mummy', 'cactus', 'vulture', 'sandworm', 'djinn', 'jackal', 'beetle_s', 'pharaoh', 'sphinx', 'camel', 'lizard_d', 'tumble', 'cobra', 'sand_golem', 'ladybug', 'frog_g', 'mole_m', 'duck', 'worm_m', 'deer', 'mushroom_p', 'monkey', 'raccoon', 'pixie', 'drill', 'bat_g', 'slime_r', 'dwarf', 'spider_c', 'yeti_jr', 'ice_slime', 'penguin', 'snow_wolf', 'frost_bird', 'snowman', 'ice_imp', 'mammoth', 'seal', 'owl_s', 'ice_golem', 'fox_s', 'walrus', 'frost_knight', 'ice_dragon', 'lava_slime', 'salamander', 'imp', 'magma_golem', 'fire_bat', 'hellhound', 'ember', 'fire_crab', 'phoenix_s', 'rock_turtle', 'fire_snake', 'demon_jr', 'ash_wolf', 'efreet', 'red_dragon', 'ghost', 'gargoyle', 'vampire_bat', 'armor', 'shadow_cat', 'book_mimic', 'chest_mimic', 'wraith', 'banshee', 'skull_mage', 'candle', 'doll', 'lich', 'death_knight', 'shadow_lord', 'core_knight', 'core_warden', 'aran']
const expandedBosses = new Set(['scarecrow', 'king_slime', 'bandit', 'ent', 'iron_golem', 'crystal_wyrm', 'toad_king', 'bog_lord', 'pharaoh', 'sphinx', 'frost_knight', 'ice_dragon', 'red_dragon', 'shadow_lord', 'core_warden', 'aran'])
assert.deepEqual([...expandedMonsters].sort(), keys(MON_LORE), 'V2 must cover every creature ID exactly once')
const creatureStories = []
for (const id of expandedMonsters) {
  assert.ok(MON_LORE[id] && MON_GLOW_LORE[id] && TROPHY_LORE[id], id + ' all three stories required')
  assert.ok(paragraphs(MON_LORE[id]) >= (expandedBosses.has(id) ? 5 : 3), id + ' normal story length')
  assert.ok(paragraphs(MON_GLOW_LORE[id]) >= 3 && paragraphs(MON_GLOW_LORE[id]) <= 5, id + ' glow story length')
  assert.ok(paragraphs(TROPHY_LORE[id]) >= 1 && paragraphs(TROPHY_LORE[id]) <= 3, id + ' trophy story length')
  creatureStories.push(MON_LORE[id], MON_GLOW_LORE[id], TROPHY_LORE[id])
}
assert.equal(new Set(creatureStories).size, expandedMonsters.length * 3, 'expanded creature stories must be distinct')
for (const [id, text] of Object.entries(MAP_LORE)) {
  assert.equal(world.places[id], text, 'atlas and hunting geography drifted: ' + id)
  assert.equal(STORY[id].length, 3, 'chapter count must match existing unlocks')
  assert.ok(paragraphs(text) >= 4, id + ' region history needs four paragraphs')
  assert.ok(paragraphs(MAP_NIGHT[id]) >= 4, id + ' night story needs four paragraphs')
  assert.ok(STORY[id].every(chapter => paragraphs(chapter) >= 6 && paragraphs(chapter) <= 10), id + ' each chapter needs six to ten paragraphs')
}
assert.equal(world.places.core, CORE_LORE, 'core atlas and hunt lore must agree')
assert.equal(CORE_STORY.length, 4)
assert.equal(CORE_STEPS.length, 4)
assert.equal(CORE_CAST.length, 4)
assert.ok(CORE_STORY.every(chapter => paragraphs(chapter) >= 6), 'all four core chapters need six paragraphs')
assert.ok(paragraphs(MOON_LEGEND) >= 4)
assert.equal(Object.values(STORY).flat().length, 24)
assert.equal(new Set([...Object.values(STORY).flat(), ...CORE_STORY]).size, 28)
assert.ok(Object.values(world.npcs).every(text => paragraphs(text) >= 4), 'all NPC lore entries need four paragraphs')
assert.ok(Object.values(world.party).every(text => paragraphs(text) >= 4), 'all party biographies need four paragraphs')
assert.equal(world.npcs.farmer, world.npcs.npc_farmer, 'farmer aliases must match')
assert.equal(world.npcs.smith, world.npcs.npc_smith, 'smith aliases must match')
assert.deepEqual(keys(TAROT_LORE), cards.map(card => card.id).sort(), 'all 78 cards need both stories')
assert.ok(Object.values(TAROT_LORE).every(pair => pair.length === 2), 'traditional and game stories stay separate')
assert.deepEqual(keys(TAROT_LORE_V2), cards.map(card => card.id).sort(), 'V2 must cover all 78 cards')
const narrativeTexts = []
for (const [id, story] of Object.entries(TAROT_LORE_V2)) {
  assert.ok(TAROT_LORE[id], 'unknown tarot card: ' + id)
  assert.deepEqual(keys(story), ['reversed', 'upright'])
  for (const orientation of [story.upright, story.reversed]) {
    assert.deepEqual(keys(orientation), ['lifequest', 'rws'])
    const rwsParagraphs = orientation.rws.split('\n\n').filter(p => p.trim()).length
    const lifeParagraphs = orientation.lifequest.split('\n\n').filter(p => p.trim()).length
    assert.ok(rwsParagraphs >= 3 && rwsParagraphs <= 5, id + ' RWS needs 3–5 paragraphs')
    assert.ok(lifeParagraphs >= 4 && lifeParagraphs <= 6, id + ' LifeQuest needs 4–6 paragraphs')
    narrativeTexts.push(orientation.rws, orientation.lifequest)
  }
  assert.notEqual(story.upright.rws, story.reversed.rws, id + ' RWS must change with direction')
  assert.notEqual(story.upright.lifequest, story.reversed.lifequest, id + ' LifeQuest story must change with direction')
}
assert.equal(narrativeTexts.length, 312, '78 cards × two orientations × two story types')
assert.equal(new Set(narrativeTexts).size, 312, 'all tarot narratives must be distinct')
assert.deepEqual(keys(tarotTopics), cards.map(card => card.id).sort())
for (const [id, { upright, reversed }] of Object.entries(tarotTopics)) {
  for (const orientation of [upright, reversed]) {
    assert.equal(orientation.length, 4, id + ' must have all four topics')
    for (const entry of orientation) assert.equal(entry.length, 2)
  }
  upright.forEach((entry, i) => assert.notDeepEqual(entry, reversed[i], id + ' orientation must change advice'))
}
assert.equal(DM_TEXT.length, 10)
assert.equal(GOD_TEXT.length, 10)
assert.equal(EL_ADVICE.length, 5)
for (const id of CYCLE) {
  assert.equal(typeof MAIN_TEXT[id], 'string')
  assert.deepEqual(keys(SUB_FOCUS[id]), ['love', 'money', 'work'])
  assert.deepEqual(keys(PAIR_TEXT[id]), CYCLE.map(String).sort(), 'missing pair for main planet ' + id)
}
const topicKeys = ['work', 'money', 'love', 'health']
for (const main of CYCLE) {
  assert.deepEqual(taksaMainTopics(main).map(row => row.id), topicKeys)
  for (const sub of CYCLE) {
    const rows = taksaTopics(main, sub, 4)
    assert.deepEqual(rows.map(row => row.id), topicKeys)
    assert.ok(rows.every(row => row.headline && row.advice && row.reason.includes('เสวย') && row.reason.includes('แทรก')))
  }
}
assert.notEqual(taksaTopics(1, 4, 4)[0].headline, taksaTopics(8, 4, 4)[0].headline, 'same sub planet must respond to a change in the pair')

const readings = []
for (const birth of [{ date: '1992-03-11', time: '09:30' }, { date: '1990-01-01', unknownTime: true }]) {
  const N = natal(birth)
  for (const period of ['วัน', 'ยาม', 'ปี', 'เสาโชค']) for (let c = 0; c < 60; c++) {
    const events = eventsOf(N, c, period)
    const rows = baziTopics(N, rate(N, c, { label: period }), c, events, period)
    assert.deepEqual(rows.map(row => row.id), topicKeys)
    assert.ok(rows.every(row => row.headline && row.advice))
    for (const row of rows) if (row.reason?.startsWith('จุดที่เห็นในผัง: ')) assert.ok(events.some(e => row.reason.includes(e.title)))
    readings.push({ events, rows })
  }
}
assert.ok(readings.some(({ rows }) => rows[2].reason?.includes('ชงกิ่งวันเกิด') && rows[2].headline.startsWith('ระวัง')))
assert.ok(readings.some(({ rows }) => rows[1].reason?.includes('คลังทรัพย์')))
assert.ok(readings.some(({ rows }) => rows[3].headline === 'ยังไม่มีประเด็นสุขภาพเด่น'))

const all = { world, MAP_LORE, MAP_NIGHT, MOON_LEGEND, CORE_LORE, CORE_STORY, MON_LORE, MON_GLOW_LORE, STORY, MAT_LORE, TROPHY_LORE, TAROT_LORE, TAROT_LORE_V2, tarotTopics, DM_TEXT, GOD_TEXT, EL_ADVICE, MAIN_TEXT, SUB_FOCUS, PAIR_TEXT }
let strings = 0
function walk(value) {
  if (typeof value === 'string') {
    assert.ok(value.trim(), 'empty reading')
    assert.ok(!/undefined|\[object Object\]|ร่างเง้า/.test(value), 'broken copy: ' + value)
    strings++
  } else for (const item of Object.values(value)) walk(item)
}
walk(all)
console.log(`Story coverage passed: ${strings} text fields; shared geography, ${expandedMonsters.length} V2 creature/trophy/night sets, 28 main/core chapters, 8 night chapters and 64 planet pairs`)
