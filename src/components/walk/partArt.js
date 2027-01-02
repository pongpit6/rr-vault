import { PIECES, lit } from '../../lib/walk/parts'
import { motionOn } from '../../lib/juice'
const { document } = globalThis

// Boss sheets move individual pieces between wind-up, strike, stagger and defeat.
// Standing positions also drive the touch targets in Stage.
const poses = {
  'king_slime:crown': [[64, 15], [66, 58], [76, 57], [78, 94]],
  'king_slime:jelly': [[90, 83], [104, 110], [91, 98], [43, 109]],
  'ent:branch': [[25, 20], [29, 96], [21, 78], [26, 98]],
  'ent:bark': [[65, 72], [73, 94], [60, 75], [67, 93]],
  'crystal_wyrm:fang': [[78, 33], [93, 82], [70, 41], [94, 104]],
  'crystal_wyrm:scale': [[39, 38], [55, 54], [41, 29], [54, 79]],
  'bog_lord:staff': [[37, 31], [38, 98], [29, 82], [21, 104]],
  'bog_lord:moss': [[81, 48], [61, 53], [62, 47], [81, 97]],
  'sphinx:claw': [[94, 68], [86, 111], [93, 91], [96, 115]],
  'sphinx:wing': [[32, 43], [43, 60], [46, 68], [45, 84]],
  'ice_dragon:horn': [[85, 23], [83, 54], [66, 31], [73, 80]],
  'ice_dragon:wing': [[24, 48], [39, 53], [23, 57], [31, 78]],
  'red_dragon:horn': [[62, 14], [72, 34], [54, 24], [87, 91]],
  'red_dragon:scale': [[65, 75], [60, 76], [57, 81], [53, 97]],
  'shadow_lord:claw': [[45, 56], [79, 91], [39, 87], [54, 100]],
  'shadow_lord:cape': [[34, 92], [36, 86], [33, 75], [46, 100]],
}
// In standing sprite coordinates, including the margins that sway during an idle loop.
const outlines = {
  pitch: [[95,13],[128,13],[128,54],[108,54],[105,49],[100,52],[95,48]],
  pole: [[42,111],[56,111],[64,107],[66,111],[82,111],[82,128],[42,128]],
  jelly: [[128,64],[109,64],[109,73],[99,76],[105,83],[96,88],[103,97],[112,94],[116,102],[128,102]],
  knife: [[94,65],[94,34],[128,34],[128,88],[104,82],[105,73],[98,75]],
  boot: [[28,100],[42,102],[47,97],[55,99],[56,121],[28,121]],
  branch: [[0,57],[27,57],[26,69],[31,75],[26,79],[27,96],[36,107],[22,128],[0,128]],
  fist: [[0,63],[18,63],[29,66],[34,62],[37,68],[37,112],[0,112]],
  fang: [[80,50],[86,54],[91,50],[100,52],[111,48],[113,64],[92,64],[85,59]],
  head: [[14,18],[58,18],[56,37],[60,44],[54,52],[51,48],[46,50],[32,43]],
  tail: [[-4,48],[32,48],[32,80],[23,88],[28,94],[22,99],[21,128],[-4,128]],
  staff: [[0,72],[20,72],[24,80],[34,78],[35,103],[27,125],[0,125]],
  crook: [[21,62],[42,59],[41,75],[48,79],[42,91],[30,94],[22,86]],
  'sphinx:claw': [[85,108],[95,110],[98,106],[103,108],[108,105],[123,105],[122,128],[87,128]],
  'sphinx:wing': [[13,31],[52,36],[52,57],[45,59],[54,65],[46,67],[53,76],[43,77],[43,85],[12,85]],
  sword: [[53,81],[60,84],[65,82],[90,95],[90,101],[74,101],[58,96],[57,92],[52,90]],
  shield: [[91,41],[122,41],[122,94],[90,94],[93,89],[86,83],[91,73],[86,62]],
  'ice_dragon:horn': [[49,7],[106,7],[106,37],[89,36],[87,31],[81,35],[68,30],[58,36],[49,28]],
  'ice_dragon:wing': [[0,17],[37,17],[38,39],[32,47],[39,51],[32,59],[37,72],[0,80]],
  smoke: [[15,70],[40,70],[54,86],[63,82],[64,88],[78,90],[93,85],[91,128],[15,128]],
  'red_dragon:horn': [[46,0],[99,0],[99,21],[81,23],[76,18],[73,26],[66,23],[61,27],[48,21]],
  blade: [[69,88],[76,90],[80,88],[119,100],[119,119],[85,105],[73,97],[71,93],[68,95]],
  'shadow_lord:claw': [[36,76],[45,76],[51,80],[55,79],[54,86],[49,95],[40,98],[36,92]],
  cape: [[0,55],[29,55],[33,64],[26,72],[34,74],[29,86],[36,86],[31,103],[36,108],[35,128],[0,128]],
}
const crown = [
  [[34,12],[94,12],[94,54],[34,54]],
  [[37,0],[91,0],[91,30],[37,30]],
  [[36,38],[97,38],[97,87],[36,87]],
  [[46,18],[108,18],[108,96],[82,82],[46,55]],
  [[52,63],[106,63],[106,115],[52,115]],
]
function trace(g, p, x, y, frame) {
  const loc = PIECES[p.fx], edge = outlines[p.fx] || outlines[p.id]
  const points = p.id === 'crown' ? crown[frame] : edge ? edge.map(([a,b]) => [a + x - loc.x, b + y - loc.y]) :
    [[-14,-8],[-7,-8],[-5,-15],[9,-12],[12,-6],[15,4],[7,7],[4,14],[-10,10],[-9,4],[-16,0]].map(([a,b]) => [x + a, y + b])
  g.beginPath()
  for (const [a, b] of points) g.lineTo(a, b)
  g.closePath()
}
// The round blue edge that was hidden behind the crown.
function cap(g, frame) {
  if (frame === 2) return
  g.save()
  if (frame === 3) { g.translate(67, 70); g.rotate(0.6); g.translate(-64, -54) }
  if (frame === 4) { g.translate(78, 109); g.scale(1.4, 1.5); g.translate(-64, -54) }
  if (frame === 1) { g.translate(64, 30); g.scale(0.82, 1); g.translate(-64, -54) }
  for (const [x, y, color] of [[36,54,'#142642'],[41,52,'#142642'],[46,50,'#142642'],[53,49,'#142642'],[40,56,'#1674b0'],[44,54,'#1674b0'],[48,52,'#239bd2'],[54,51,'#5adfff']]) {
    g.fillStyle = color; g.fillRect(x, y, 128 - 2 * x, 59 - y)
  }
  g.fillStyle = '#bbffff'; g.fillRect(52, 52, 8, 3); g.fillRect(60, 52, 5, 2)
  g.restore()
}
export const partPosition = (p, frame) => poses[p.fx]?.[frame - 1] || [PIECES[p.fx].x, PIECES[p.fx].y]
let layer
export function drawParts(g, u, v, im, frame, size, aim, time) {
  // Do the cuts on a small transparent layer so the chipped edge only colours opaque pixels.
  if (!layer) {
    const c = document.createElement('canvas'); c.width = c.height = 128
    layer = c.getContext('2d'); layer.imageSmoothingEnabled = false
  }
  const a = layer, paint = (ctx) => ctx.drawImage(im, frame * im.height, 0, im.height, im.height, 0, 0, 128, 128)
  a.clearRect(0, 0, 128, 128); paint(a)
  for (const p of u.parts) {
    const [x, y] = partPosition(p, frame), hot = lit(u, p)
    a.save(); trace(a, p, x, y, frame)
    if (!p.hp) {
      a.globalCompositeOperation = 'source-atop'
      if (p.id !== 'crown') {
        a.lineWidth = 6; a.strokeStyle = '#211628'; a.stroke()
        a.lineWidth = 2; a.strokeStyle = p.id === 'jelly' ? '#68f7ff' : '#cf9563'; a.stroke()
      }
      if (p.id === 'sword' || p.id === 'blade') {
        // The blade crosses the greaves. Keep the leg visible behind the broken blade.
        a.fillStyle = '#211932'; a.fill()
        a.clip(); a.fillStyle = '#414054'; a.fillRect(x + 6, y - 7, 11, 15)
        a.fillStyle = '#6a7185'; a.fillRect(x + 6, y - 2, 10, 3)
      } else if (p.id === 'crown' || outlines[p.fx] || outlines[p.id]) {
        a.globalCompositeOperation = 'destination-out'; a.fill()
      } else {
        // Beneath a plate leave the dark lining and a few exposed seams.
        a.fillStyle = '#24182e'; a.fill(); a.clip()
        a.fillStyle = '#503648'; a.fillRect(x - 14, y + 3, 30, 12); a.fillRect(x - 7, y - 4, 18, 8)
        a.fillStyle = '#80505b'; a.fillRect(x - 15, y + 7, 12, 3); a.fillRect(x + 4, y + 1, 11, 3)
        a.fillStyle = '#1c1228'; a.fillRect(x, y - 7, 3, 9); a.fillRect(x - 4, y + 1, 6, 3)
      }
      a.globalCompositeOperation = 'source-over'
      if (p.id === 'crown') cap(a, frame)
    } else {
      if (hot) { a.save(); a.clip(); a.filter = 'brightness(1.7) sepia(1) saturate(3)'; paint(a); a.restore() }
      if (p.hp * 2 < p.max) {
        a.beginPath(); a.moveTo(x + 4, y - 14); a.lineTo(x - 5, y); a.lineTo(x + 2, y + 2); a.lineTo(x - 4, y + 13)
        a.moveTo(x - 1, y - 6); a.lineTo(x - 8, y - 8); a.lineTo(x - 11, y - 5)
        a.lineWidth = 5; a.strokeStyle = '#210e30'; a.stroke(); a.lineWidth = 2; a.strokeStyle = '#ffbd71'; a.stroke()
      }
    }
    a.restore()
  }
  g.save(); g.scale(size / 128, size / 128); g.translate(-64, -128); g.drawImage(a.canvas, 0, 0)
  for (const p of u.parts) {
    const [x, y] = partPosition(p, frame), dt = time - (v.shard?.t ?? -1)
    if (!p.hp && v.shard?.id === p.id && dt < 0.52 && motionOn().full) {
      g.save(); g.translate((x < 64 ? -1 : 1) * dt * 48, 300 * dt * dt - dt * 62); g.globalAlpha *= 1 - dt / 0.52
      trace(g, p, x, y, frame); g.clip(); paint(g); g.restore()
    } else if (p.hp && (lit(u, p) || aim?.part === p.id)) {
      const picked = aim?.part === p.id
      for (const d of [-1, 1]) {
        g.beginPath(); g.moveTo(x + d * 22, y - 8); g.lineTo(x + d * 13, y); g.lineTo(x + d * 22, y + 8)
        g.lineWidth = 7; g.strokeStyle = '#24132f'; g.stroke()
        g.lineWidth = 4; g.strokeStyle = picked ? '#fffbe6' : '#ffb32e'; g.stroke()
      }
    }
  }
  g.restore()
}
