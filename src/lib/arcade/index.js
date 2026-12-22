/** All arcade games by id, and which activity opens which one. */
import * as siege from './siege'
import * as boss from './boss'
import * as duel from './duel'
import * as dungeon from './dungeon'
import * as forge from './forge'
import * as garden from './garden'
import * as caravan from './caravan'
import * as shop from './shop'
import * as angler from './angler'
import * as sky from './sky'
import * as pinball from './pinball'
import * as ring from './ring'
export const GAMES = { siege, boss, duel, dungeon, forge, garden, caravan, shop, angler, sky, pinball, ring }
export const GAME_OF = { siege: 'siege', boss: 'boss', tourney: 'duel', trail: 'dungeon', craft: 'forge', garden: 'garden', board: 'caravan', merchant: 'shop' }
