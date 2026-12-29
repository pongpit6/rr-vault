/**
 * What makes the first lands full (owner 29 Dec 2026): things by GPT, own designs, set by hand and then fitted to the ground
 * (never on a road, a story place or in front of a house), and marks that lie flat on the ground. Looks only, but for the
 * foot of the big ones. They are put in after the trees, so the old maps keep theirs; a tree in the way steps aside.
 */
/** [width, height, half width of the foot, depth of the foot] in px; foot 0 = walk through */
export const DPROP = {
  wreckcar: [92, 72, 44, 24], hollow: [59, 44, 27, 14], mushr: [50, 43, 18, 9], fern: [48, 35, 0, 0], armsig: [32, 63, 7, 6], sleepers: [55, 38, 25, 12], stumplamp: [40, 42, 15, 9], birdbox: [26, 68, 5, 5], root: [84, 46, 0, 0],
  berry: [47, 42, 18, 11], mile: [34, 32, 14, 9], picnic: [58, 35, 0, 0], car0: [58, 46, 0, 0], car1: [58, 46, 0, 0], carf0: [40, 36, 0, 0], carf1: [40, 48, 0, 0], buffer: [48, 35, 20, 8], n_logs: [60, 36, 0, 0],
  n_rubble: [60, 32, 0, 0], switch: [26, 32, 0, 0], splint: [38, 22, 0, 0], chips: [38, 20, 0, 0], halt: [72, 58, 0, 0], crossx: [36, 58, 5, 5], shipbow: [97, 86, 46, 22], nets: [81, 62, 34, 7], tidepool: [60, 35, 26, 16],
  castle: [46, 44, 17, 11], parasol: [66, 67, 8, 8], traps: [48, 40, 21, 12], bigshell: [44, 38, 18, 10], rope: [38, 27, 0, 0], upboat: [63, 42, 29, 13], jetlamp: [22, 60, 5, 5], fishrack: [61, 50, 26, 8], bubbles: [31, 20, 0, 0],
  locosnow: [106, 82, 50, 26], igloo: [84, 57, 38, 24], icehole: [56, 38, 24, 14], snowlamp: [24, 68, 6, 6], n_pillar: [36, 57, 14, 8], pillar0: [44, 26, 0, 0], ball: [34, 33, 0, 0], firewood: [50, 38, 23, 11],
  kettle: [46, 42, 16, 9], skis: [32, 43, 9, 6], iceflower: [34, 32, 0, 0], bluemush: [46, 54, 17, 9], minecart: [55, 48, 25, 12], stalag: [50, 50, 22, 11], minelamp: [28, 40, 7, 6], stonehead: [66, 63, 28, 18],
  pillars: [62, 66, 25, 12], thorns: [56, 42, 22, 11], basin: [47, 34, 20, 11], support: [77, 70, 0, 0], camp: [50, 32, 0, 0], roots: [39, 60, 0, 0], oldbooks: [42, 31, 14, 8], fountain: [88, 84, 42, 32], kiosk: [64, 75, 28, 20],
  lugcart: [55, 46, 25, 11], flowercart: [68, 55, 28, 12], strclock: [34, 63, 8, 7], teatab: [60, 41, 24, 11], planter: [50, 34, 23, 9], pump: [38, 42, 14, 9], veg: [70, 41, 0, 0], glasshouse: [73, 66, 33, 22],
  newsstand: [59, 56, 26, 12], bunting: [90, 62, 0, 0], n_target: [34, 41, 11, 8],
}
/** [thing, x, y] in cells */
export const DECOR = {
  town: [['fountain', 17.6, 12.2], ['lugcart', 19.9, 7.2], ['strclock', 12, 13.4], ['flowercart', 20.4, 14.4], ['teatab', 26.4, 14.6], ['planter', 13.3, 6.6], ['pump', 3.6, 15.4], ['veg', 3.2, 20.5], ['glasshouse', 15.4, 30], ['newsstand', 25.7, 28.8], ['bunting', 15, 22.4], ['bunting', 19.6, 36.1], ['bunting', 9.4, 31], ['wreckcar', 3.6, 28.8], ['sleepers', 8.6, 28.6], ['armsig', 29.4, 10.6], ['fern', 2.8, 17], ['mushr', 25.6, 4.6], ['stumplamp', 28.7, 13.7], ['birdbox', 4.4, 11.2], ['picnic', 26, 20.2], ['berry', 30.6, 29], ['flowercart', 9.7, 36.2], ['planter', 14.8, 35.4], ['teatab', 25, 36.1], ['veg', 31, 21.4], ['hollow', 6.6, 5], ['mile', 20, 20.4], ['fern', 13.4, 18.4], ['planter', 23.5, 22.6]],
  edge: [['wreckcar', 26.4, 12.6], ['armsig', 9.4, 8.6], ['sleepers', 8.8, 11.8], ['hollow', 3.8, 5.4], ['mushr', 11.4, 5], ['fern', 20, 5.7], ['fern', 3, 12], ['fern', 15, 12], ['stumplamp', 16, 10.6], ['birdbox', 22.8, 10.2], ['berry', 29.6, 11.5], ['mile', 18.8, 10], ['root', 7, 4.4], ['picnic', 9, 17.8], ['crossx', 12.5, 11.5], ['fern', 22.7, 18.2], ['mushr', 19.2, 15.9], ['berry', 24.8, 13.2]],
  village: [['root', 23.6, 8], ['hollow', 5.4, 16], ['mushr', 10.4, 5], ['fern', 17.4, 5.2], ['stumplamp', 10.8, 7.6], ['birdbox', 18.6, 8], ['picnic', 9.2, 14.4], ['basin', 18.6, 12.2], ['veg', 4.4, 8.4], ['berry', 22.6, 17.2], ['fern', 25, 13.4], ['teatab', 11.6, 12.6], ['mile', 16.8, 14.4], ['bunting', 20.4, 8.6]],
  stream: [['root', 10.4, 16.6], ['hollow', 22.4, 5.6], ['mushr', 3.4, 6.6], ['fern', 14, 6.4], ['fern', 18.8, 7.5], ['stumplamp', 22.4, 11.9], ['birdbox', 6, 8], ['berry', 12, 17.8], ['mile', 23.2, 12.4], ['picnic', 10, 7.8], ['armsig', 5, 14.8], ['sleepers', 7.2, 14.4], ['basin', 22.4, 15.6], ['fern', 29.8, 7.1], ['mushr', 29.7, 17.6], ['crossx', 23.5, 14.8]],
  fork: [['wreckcar', 7.2, 5.8], ['root', 19, 9.4], ['hollow', 22.6, 5.4], ['mushr', 12.4, 6], ['fern', 4, 9], ['fern', 29.8, 9.1], ['stumplamp', 12.2, 13.7], ['armsig', 20.4, 10.2], ['sleepers', 5.2, 15.1], ['mile', 17.7, 10.2], ['pillars', 26.4, 14.6], ['stonehead', 19.8, 3.6], ['berry', 13.1, 19.4], ['fern', 6.1, 19.6], ['birdbox', 24.6, 13.8], ['picnic', 14.9, 19.6]],
  cave: [['support', 14, 14.8], ['minecart', 15.4, 12.8], ['stalag', 9.2, 14.4], ['stalag', 19.5, 3.9], ['minelamp', 11, 11.2], ['bluemush', 4.6, 6.5], ['bluemush', 14, 13], ['bluemush', 19.7, 7.6], ['roots', 8.4, 4.3], ['roots', 18.4, 3.6], ['camp', 17.6, 11.7], ['oldbooks', 19.8, 4.8]],
  deep: [['stonehead', 14.6, 9.4], ['pillars', 28.1, 11.5], ['pillars', 18, 6.4], ['thorns', 4.4, 9.4], ['thorns', 24.8, 16.6], ['bluemush', 7, 8.8], ['bluemush', 16.6, 16.3], ['bluemush', 28.3, 16.4], ['bluemush', 12.6, 4.6], ['basin', 14.5, 16.2], ['root', 5.4, 6.4], ['fern', 10.6, 15.2], ['minelamp', 18.4, 12.6], ['wreckcar', 13.6, 20.1], ['roots', 21, 4.4], ['oldbooks', 26, 12.6], ['mushr', 30.2, 8.4], ['fern', 22.6, 9.6], ['hollow', 6, 19.6]],
  tower: [['pillars', 8.4, 14.7], ['pillars', 18.6, 14.8], ['stonehead', 5, 9.6], ['thorns', 5.6, 16], ['thorns', 20.6, 16.4], ['bluemush', 21.6, 7], ['bluemush', 3.4, 12], ['basin', 9.4, 12.4], ['basin', 16.6, 12.4], ['minelamp', 11.4, 15.6], ['minelamp', 15.8, 15.6], ['roots', 17.6, 4.4], ['oldbooks', 15.7, 9.1], ['fern', 4, 14.4]],
  dune: [['shipbow', 25.6, 8.4], ['tidepool', 20, 13.2], ['castle', 14.6, 12.6], ['parasol', 4, 11.6], ['upboat', 9, 4.6], ['traps', 24.7, 12.1], ['bigshell', 2.8, 13], ['rope', 12.6, 11.4], ['jetlamp', 14.6, 7.6], ['nets', 21.2, 7.7], ['fishrack', 4, 8.6], ['bigshell', 29.6, 7.5]],
  port: [['nets', 5.6, 7], ['fishrack', 5.6, 9.8], ['traps', 11.6, 13.7], ['jetlamp', 9.4, 9], ['jetlamp', 24.4, 9], ['jetlamp', 16, 18.9], ['jetlamp', 18, 18.9], ['lugcart', 20, 8.8], ['parasol', 28.6, 9.8], ['upboat', 2.8, 14], ['castle', 26, 14.1], ['bigshell', 31.3, 14.2], ['rope', 22.6, 12], ['kiosk', 10.2, 13.1], ['flowercart', 11.1, 11.1], ['tidepool', 30.6, 9.8], ['shipbow', 29.4, 4.4]],
  flats: [['shipbow', 3.8, 8.1], ['tidepool', 5.6, 17.8], ['parasol', 2.8, 13.9], ['castle', 5, 14.4], ['nets', 32.6, 9.6], ['traps', 33.5, 14.1], ['upboat', 31.4, 13.8], ['bigshell', 13.4, 13.2], ['bigshell', 24.5, 11.6], ['rope', 22, 13.4], ['jetlamp', 16, 10.2], ['jetlamp', 23.6, 10.3], ['fishrack', 32.6, 18.6], ['parasol', 33.9, 4.2]],
  grotto: [['stalag', 11.2, 3.6], ['stalag', 24, 13.6], ['bluemush', 16.7, 3], ['bluemush', 4.4, 13.8], ['bluemush', 12.5, 20.4], ['oldbooks', 8.8, 5.6], ['minelamp', 17.9, 14.9], ['tidepool', 16.7, 20], ['traps', 11.6, 16.8], ['bigshell', 25.1, 13.6], ['roots', 14, 3.4], ['camp', 11.2, 19.8]],
  cape: [['nets', 4, 5.6], ['shipbow', 3.6, 16.2], ['parasol', 7.6, 5.4], ['bigshell', 20.6, 13.1], ['tidepool', 20.6, 8.1], ['rope', 10.6, 14.4], ['jetlamp', 10.1, 10.6], ['jetlamp', 18.6, 12.4], ['traps', 20.4, 10.2], ['lugcart', 11.4, 9], ['fishrack', 7, 14.6], ['castle', 7.8, 16.1]],
  pass: [['locosnow', 8, 16.6], ['snowlamp', 15.5, 5.6], ['snowlamp', 27.4, 8.6], ['firewood', 22, 4.4], ['igloo', 28.5, 12.2], ['iceflower', 3.4, 11.4], ['iceflower', 13.4, 16.6], ['iceflower', 26.6, 12.6], ['skis', 11.8, 9.4], ['firewood', 30.6, 17.4], ['kettle', 4, 15]],
  snowst: [['locosnow', 30, 7.4], ['snowlamp', 10.8, 9.6], ['snowlamp', 23.4, 9.6], ['snowlamp', 10.6, 15.4], ['snowlamp', 23.6, 15.4], ['firewood', 13.4, 9.6], ['kettle', 8.6, 11.8], ['igloo', 6.6, 19.6], ['icehole', 23, 19.4], ['skis', 14.6, 10.6], ['iceflower', 4, 11], ['iceflower', 30, 16.6], ['iceflower', 16, 5.2], ['lugcart', 19, 11.8], ['firewood', 30.3, 13.7]],
  lake: [['kettle', 18.9, 24.7], ['skis', 13.5, 21.7], ['snowlamp', 12.8, 22.1], ['firewood', 18.6, 25.6], ['iceflower', 2.8, 11.4], ['iceflower', 27.6, 13.6], ['snowlamp', 28.8, 17.5], ['iceflower', 12.7, 3.2], ['iceflower', 16.2, 14.7]],
  tunnel: [['support', 14.9, 7.4], ['roots', 16.5, 4.8], ['support', 14.9, 17.2], ['stalag', 12.2, 21.8], ['stalag', 3.2, 12.8], ['stalag', 26.6, 11.6], ['minecart', 4.4, 12], ['camp', 13.8, 21.6]],
  peak: [['locosnow', 7, 18], ['snowlamp', 11, 11.5], ['snowlamp', 19.6, 11.5], ['firewood', 18, 9.5], ['igloo', 24.8, 10], ['kettle', 13, 9.9], ['iceflower', 4, 9.4], ['iceflower', 21.6, 16.6], ['iceflower', 26, 14.8], ['skis', 22.6, 6.4], ['pillars', 8.4, 6.4], ['firewood', 22, 18.8]],
}
/** marks of public/sprites/dw_marks16.png (8 a row, 48 x 34 px) by ground and kind of cell */
export const MARKS = {
  path: { '.': [0, 3, 2, 1, 3, 0], ',': [4, 24, 25, 5, 4], '#': [6, 7, 6] }, deep: { '.': [16, 18, 19, 17, 16], ',': [17, 20, 19], '#': [6, 16] }, cave: { ',': [20, 21, 22, 23, 20] },
  sand: { '.': [8, 9, 8, 10, 11], ',': [8, 9, 4], '#': [6, 9, 6] }, snow: { '.': [12, 13, 14, 12], ',': [12, 13], '#': [6, 12], i: [15] },
}
/**
 * The hand car of the forest (lib/dg/rails.js). n: points, e: [from, to, points between, open after this step], at: where the
 * car stands, halts: where there is a platform, heaps: what lies on the rails (gathered by running into it), hedges: the
 * clearings that only the car reaches.
 */
export const RAILS = {
  edge: { n: [[3.2, 13.4], [17, 13.4], [28.4, 16.4], [28, 3.6]], e: [[0, 1, []], [1, 2, [[19, 13.4], [22, 16.4]]], [1, 3, [[20, 13.4], [21.6, 11.6], [21.6, 5], [23, 3.6]]]], at: 0, halts: [0, 2, 3], heaps: [['logs', 23.8, 16.4], ['rubble', 21.6, 5.8]], hedges: [[25, 14, 6, 1], [25, 15, 1, 5]], chests: [['c53', 29, 18]] },
  stream: { n: [[3.6, 12.1], [18.4, 12.1], [28.8, 13.6], [26.4, 3.4]], e: [[0, 1, [], 4], [1, 2, [[19.6, 12.1], [21.4, 13.6]]], [1, 3, [[20.4, 10.4], [20.4, 5], [22, 3.4]]]], at: 0, halts: [0, 2, 3], heaps: [['logs', 11.4, 12.1], ['rubble', 20.4, 6.2]] },
  fork: { n: [[3.4, 17.8], [9, 17.8], [28.4, 17.8], [10.8, 4.6]], e: [[0, 1, []], [1, 2, []], [1, 3, [[10.8, 15.6]]]], at: 0, halts: [0, 2, 3], heaps: [['logs', 14.2, 17.8], ['rubble', 24, 17.8]], hedges: [[25, 15, 7, 1], [25, 16, 1, 5]], chests: [['c54', 29.4, 19.6]] },
  deep: { n: [[3.6, 17.6], [21.4, 17.6], [30.6, 19.2], [31.6, 4.6]], e: [[0, 1, []], [1, 2, [[23.6, 17.6], [25, 19.2]]], [1, 3, [[23.4, 15.6], [23.4, 14.4], [30, 14.4], [31.6, 12.6]]]], at: 0, halts: [0, 2, 3], heaps: [['logs', 11, 17.6], ['rubble', 27, 19.2]], hedges: [[25, 17, 8, 1], [25, 18, 1, 4]], chests: [['c55', 29, 20.6]] },
}
/** snowballs to throw (lib/dg/snowball.js) and what they break: gathered by a hit, there again after a while */
export const BALLS = {
  pass: { at: [[26.4, 17]], hit: [['pillar', 12.8, 13.4], ['target', 12.6, 16.4], ['pillar', 19.4, 18.9]] },
  snowst: { at: [[9.4, 18.8]], hit: [['target', 17.4, 18.6], ['target', 28.8, 20.4], ['pillar', 4, 20.4]] },
  lake: { at: [[18.4, 21.8]], hit: [['pillar', 13.2, 4.6], ['target', 28.6, 12.4], ['pillar', 3.4, 9]] },
  peak: { at: [[7.6, 12.6]], hit: [['target', 24, 16], ['pillar', 21.4, 13.2], ['target', 5.4, 16.2]] },
}
