// all pictures travel in one file; each is cut out once at the start
import atlas from './atlas.png'
import rects from './rects.json'
const url = {}
window.__art = (name) => url[name] || ''
export const artReady = (async () => {
  const im = new Image(); try { im.src = URL.createObjectURL(await (await fetch(atlas)).blob()) } catch { im.src = atlas }
  await im.decode()
  await Promise.all(Object.entries(rects).map(([n, [x, y, w, h]]) => new Promise((ok) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, x, y, w, h, 0, 0, w, h); c.toBlob((b) => { url[n] = URL.createObjectURL(b); ok() }) })))
})()
