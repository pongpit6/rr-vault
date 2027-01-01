/** Rows of four, left to right. Keep the picture stable if a monster moves in the book. */
const tiles = [
  'scarecrow:pitch', 'scarecrow:pole', 'king_slime:crown', 'king_slime:jelly',
  'bandit:knife', 'bandit:boot', 'ent:branch', 'ent:bark',
  'iron_golem:fist', 'iron_golem:plate', 'crystal_wyrm:fang', 'crystal_wyrm:scale',
  'hydra_jr:head', 'hydra_jr:tail', 'bog_lord:staff', 'bog_lord:moss',
  'pharaoh:crook', 'pharaoh:mask', 'sphinx:claw', 'sphinx:wing',
  'frost_knight:sword', 'frost_knight:shield', 'ice_dragon:horn', 'ice_dragon:wing',
  'efreet:ring', 'efreet:smoke', 'red_dragon:horn', 'red_dragon:scale',
  'death_knight:blade', 'death_knight:helm', 'shadow_lord:claw', 'shadow_lord:cape',
]
export function PartPic({ id, size = 26, dim }) {
  const i = tiles.indexOf(id)
  return i < 0 ? null : <span aria-hidden="true" className={dim ? 'dim' : undefined} style={{ display: 'inline-block', flex: 'none', verticalAlign: 'middle', width: size, height: size, imageRendering: 'pixelated', background: `url(./sprites/wk_parts.png) ${-(i % 4) * size}px ${-Math.floor(i / 4) * size}px / ${4 * size}px ${8 * size}px no-repeat` }} />
}
