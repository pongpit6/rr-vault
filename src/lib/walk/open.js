/** One way into the walking hunt from any page: openWalk('town' | 'forest' | null = where he stood last). WalkDoor in VaultRpg listens. */
let on = null
export const onWalk = (fn) => { on = fn; return () => { if (on === fn) on = null } }
export const openWalk = (start = null) => on?.({ start })
