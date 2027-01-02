import { PROP, MAPS } from '../../lib/walk/lands'
import { sites, ROUTES, eventOf, activeEvent, has, progress, chain, climate } from '../../lib/walk/expedition'
import { findPath, walkable } from '../../lib/walk/grid'

// A point is a marker, never an obstacle. Include NPCs and structures when locating it.
export function addRoutes(s, id, w, ents, folk, extra, level = 1) {
  const [action, view, find] = ROUTES[id]
  const terrain = extra.filter((e) => PROP[e.k]?.a)
  const layout = [id, level, ...terrain.map((e) => e.k + e.x + ',' + e.y), ...folk.map((e) => e.id)].join('/')
  if (s.routeKey !== layout) {
    const blocked = [
      ...terrain.map((e) => ({
        x: e.x / 32,
        y: (e.y - PROP[e.k].b / 2) / 32 - 0.1,
        w: PROP[e.k].a / 16,
        h: PROP[e.k].b / 32,
      })),
      ...ents.filter((e) => e.solid).map((e) => ({ x: e.x / 32, y: (e.y - 6) / 32, w: e.solid / 16, h: 0.5 })),
      ...folk.map((e) => ({ x: e.x / 32, y: e.y / 32 - 0.1, w: 0.7, h: 0.35 })),
    ]
    s.points = sites(id, [...ents, ...folk, ...terrain], blocked, level)
    s.routeKey = layout
  }
  const points = s.points,
    q = eventOf(id, w),
    task = activeEvent(w, id)
  s.hunt = chain(w)
  s.survey = progress(w, id) >= 50
  s.escortTrail = task?.kind === 'escort'
  const add = (i, route, th, act, prop, mark, tag = '') => {
    if (points[i])
      ents.push({
        ...points[i],
        route,
        slot: i,
        th,
        act,
        prop,
        mark,
        key: ['trail', id, i, act, tag].join(':'),
        wide: 26,
        near: 4,
        h: 36,
      })
  }
  const pass = has(w, id, 'gate')
  add(0, 'gate', pass ? 'ทางลัด' : action, pass ? 'ข้ามทางลัด' : action, pass ? 'gl_sun1' : 'gl_sun0', pass ? '↔' : '◇')
  if (pass) add(1, 'back', 'ทางลัด', 'ย้อนทางลัด', 'gl_sun1', '↔')
  if (q.available && points[2]) {
    add(
      2,
      'event',
      q.title,
      task?.ready ? 'ส่งงาน' : task ? 'ดูเบาะแส' : 'ดูเหตุการณ์',
      null,
      task?.ready ? '✓' : '!',
      q.key
    )
    const pic = {
      fight: 'npc_merchant',
      follow: 'mon_rabbit',
      escort: 'npc_guard',
      herb: 'wk_scout',
      lock: 'chest_closed',
      either: 'claws',
    }[q.kind]
    Object.assign(
      ents.at(-1),
      q.kind === 'either' ? { prop: 'claws' } : { pic, w: 40, h: q.kind === 'lock' || q.kind === 'follow' ? 36 : 46 }
    )
  }
  if (task && !task.ready && !['fight', 'lock'].includes(task.kind)) {
    const name = { herb: 'เก็บใบยา', follow: 'ตรวจโพรง', escort: 'ส่งคาราวาน', either: 'สับคันโยก' }[task.kind]
    add(4, 'task', name, name, task.kind === 'herb' ? 'herb' : 'paws', '★', q.key)
  } else if (!has(w, id, 'find')) add(4, 'find', find, 'ค้นหา', 'tornbush', null)
  add(3, 'view', view, has(w, id, 'view') ? 'ดูบันทึก' : 'สำรวจ', 'tablet', has(w, id, 'view') ? null : '✦')
}
export function cross(s, i) {
  const dest = s.points[i === 0 ? 1 : 0]
  if (!dest || !walkable(s.m, dest.x, dest.y, s.shut) || !findPath(s.m, [s.me.x, s.me.y], [dest.x, dest.y], s.shut))
    return false
  s.let()
  Object.assign(s.me, { ...dest, go: null, gx: 0, gy: 0 })
  s.trail = Array.from({ length: 80 }, () => [dest.x, dest.y])
  s.safe = 1.5
  s.cam = null
  s.ms = {}
  s.md = {}
  return true
}
export function benefit(s, id, w, party) {
  const air = climate(MAPS[id], Date.now(), s.sand)
  return {
    air,
    assist: party.includes(ROUTES[id][3]),
    tracks: s.survey || chain(w) >= 3 || air.trace || party.includes('ranger') || s.loot.pet?.enabled,
  }
}
