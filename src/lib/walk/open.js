/** One way into the walking hunt from any page: openWalk('town' | 'forest' | null = where he stood last). WalkDoor in VaultRpg listens. */
let on = null
export const onWalk = (fn) => { on = fn; return () => { if (on === fn) on = null } }
export const openWalk = (start = null, at = null) => on?.({ start, at })
/** his own land (components/land). spot = where to begin: null the gate or where he stood last, 'fish' the landing, 'bed' his beds */
export const openLand = (spot = null) => on?.({ land: 1, spot })
