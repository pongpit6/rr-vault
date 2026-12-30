/** How the ground of each land looks and sounds: its tile sheet, what lies in the pools, blades and marks on the open ground, the colours of the night. Looks only; the rules of the ground are in lib/walk/lands.js. */
const G = (tile, liquid, back, blades, marks, leaves, o = {}) => ({ tile: `dw_t_${tile}`, liquid: `dw_t_${liquid}`, back, blades, marks, leaves, dark: '14,16,52', foot: 'grass', map: {}, grit: null, ...o })
/** map: the colours of the round map in the corner, for '.', ',', '#', '~', '=' */
export const GROUND = {
  path: G('path', 'water', '#2f6b36', ['#5fbf56', '#2f7d3a'], { '.': [0, 2, 3, 7], ',': [4], '#': [6] }, ['#6fbf4f', '#4c9440'], { map: { '.': '#3f9a48', ',': '#d79a66', '#': '#9aa3b5', '~': '#2f7fd6', '=': '#8a5a34' } }),
  meadow: G('path', 'water', '#3f8a3d', ['#8fd45f', '#3f8f42'], { '.': [0, 2, 3, 7], ',': [4] }, ['#b6e36a', '#5fae3f'], { map: { '.': '#5cb352', ',': '#dca873', '~': '#3d92e0', '=': '#8a5a34' } }),
  deep: G('deep', 'water', '#0b2f2c', ['#167a68', '#0b3f3b'], { '.': [16, 17, 18, 19], ',': [20, 4, 17] }, ['#2f8f6f', '#1f6f57'], { dark: '4,16,34', map: { '.': '#14574c', ',': '#8a6244', '~': '#1f5fa8', '=': '#8a5a34' } }),
  mine: G('cave', 'water', '#10131f', null, {}, ['#64748b', '#334155'], { dark: '3,5,16', foot: 'stone', grit: ['#4b5872', '#7a89a4'], map: { '.': '#171c2e', ',': '#64748f', '~': '#1f5fa8', '=': '#8a5a34' } }),
  swamp: G('swamp', 'murk', '#231f33', ['#7f8d6f', '#3c4350'], {}, ['#8b7fa8', '#5d6b52'], { dark: '18,8,34', map: { '.': '#4c5560', ',': '#7a5a55', '~': '#4a3a78', '=': '#8a6a44' } }),
  desert: G('sand', 'oasis', '#c39a56', ['#f7dfa0', '#d9b26a'], {}, ['#e8c987', '#b98a4a'], { dark: '30,14,40', foot: 'dirt', map: { '.': '#efcf86', ',': '#b98d55', '~': '#2aa6c4', '=': '#8a5a34' } }),
  snow: G('snow', 'ice', '#a9c4dc', ['#ffffff', '#cfe4f4'], {}, ['#ffffff', '#cfe4f4'], { dark: '10,20,58', map: { '.': '#eef6fc', ',': '#9db7cf', '~': '#74bfe6', '=': '#8a6a44' } }),
  volcano: G('ash', 'lava', '#241a1d', ['#7b6a6a', '#2e2529'], {}, ['#f97316', '#7f1d1d'], { dark: '24,4,8', foot: 'dirt', map: { '.': '#64565a', ',': '#8f3f2a', '~': '#f2701a', '=': '#4b5563' } }),
  shadow: G('hall', 'murk', '#130d22', null, {}, ['#8b5cf6', '#4c1d95'], { dark: '8,3,28', foot: 'stone', grit: ['#3a2c5c', '#6a5890'], map: { '.': '#1d1533', ',': '#7360a0', '~': '#3b2c66', '=': '#5b4a80' } }),
}
export const groundOf = (m) => GROUND[m?.set] || GROUND.path
