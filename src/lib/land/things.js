/**
 * What can stand on the land. w, h = squares it takes (its foot is the lower middle), need = materials of the bag, fiat = what the carpenter gets, at = vegetables picked before it is offered.
 * use = the page or deed it opens, one = there is only one of it. Decoration counts for how pretty the land is: every kind once (see grace()).
 */
const T = (id, th, en, prop, w, h, need, fiat, o = {}) => ({ id, th, en, prop, w, h, need, fiat, at: 0, ...o })
export const THINGS = [
  T('house', 'บ้าน', 'House', 'ld_house1', 4, 2, {}, 0, { use: 'house', one: 1, given: 1, fx: 'นอนพักแล้ว HP เต็ม' }),
  T('board', 'กระดานคำสั่งซื้อ', 'Orders', 'ld_board', 2, 1, {}, 0, { use: 'orders', one: 1, given: 1, fx: 'ชาวเมืองมาสั่งของที่นี่' }),
  T('stall', 'รถเข็นขายของ', 'Market Cart', 'ld_cart', 3, 1, {}, 0, { use: 'sell', one: 1, given: 1, fx: 'ขายผลผลิตส่วนที่เหลือ' }),
  T('kitchen', 'ครัวกลางแจ้ง', 'Kitchen', 'ld_kitchen', 3, 2, { wood: 6, stone: 6 }, 40, { use: 'cook', one: 1, fx: 'ทำอาหารไว้รักษาแผลตอนออกล่า' }),
  T('bin', 'ถังหมักปุ๋ย', 'Compost Bin', 'ld_bin', 1, 1, { wood: 5, fiber: 3 }, 30, { use: 'compost', one: 1, fx: 'ผักเหลือและซากมอนกลายเป็นปุ๋ย' }),
  T('tank', 'บ้านตู้ปลา', 'Tank House', 'ld_tank', 3, 2, { wood: 10, stone: 12 }, 120, { use: 'tank', one: 1, fx: 'ตู้ปลา กล่องปลา และคอกเพาะ' }),
  T('green', 'เรือนกระจก', 'Greenhouse', 'ld_green', 3, 2, { wood: 8, stone: 6, iron: 4 }, 120, { use: 'green', one: 1, fx: 'ผสมดอกไม้และชั้นโชว์ดอกไม้' }),
  T('well', 'บ่อน้ำ', 'Well', 'ld_well', 1, 1, { stone: 16, wood: 4 }, 150, { at: 25, reach: 4, fx: 'แปลงในระยะ 4 ช่องไม่แห้งเลย' }),
  T('scarecrow', 'หุ่นไล่กา', 'Scarecrow', 'ld_scarecrow', 1, 1, { wood: 4, fiber: 4, cloth: 1 }, 60, { at: 15, reach: 4, fx: 'ดูแลพืชครั้งแรกให้เอง ในระยะ 4 ช่อง' }),
  T('path', 'ทางหิน', 'Stone Path', 'ld_path', 1, 1, { stone: 1 }, 0, { flat: 1, many: 1 }),
  T('fence', 'รั้วไม้', 'Fence', 'ld_fence', 1, 1, { wood: 1 }, 0, { many: 1 }),
  T('fencev', 'รั้วไม้แนวตั้ง', 'Side Fence', 'ld_fencev', 1, 1, { wood: 1 }, 0, { many: 1 }),
  T('bed', 'แปลงดอกไม้', 'Flower Bed', 'ld_bed', 1, 1, { herb: 2, stone: 2 }, 15, { deco: 1 }),
  T('box', 'กระบะดอกไม้', 'Flower Box', 'ld_box', 1, 1, { wood: 2, herb: 2 }, 15, { deco: 1 }),
  T('pots', 'กระถางสมุนไพร', 'Herb Pots', 'ld_pots', 1, 1, { stone: 3, herb: 3 }, 20, { deco: 1 }),
  T('bench', 'ม้านั่ง', 'Bench', 'ld_bench', 1, 1, { wood: 4, cloth: 1 }, 25, { deco: 1 }),
  T('lantern', 'โคมสวน', 'Garden Lamp', 'ld_lantern', 1, 1, { wood: 2, iron: 2 }, 30, { deco: 1, lit: 1 }),
  T('bath', 'อ่างน้ำนก', 'Bird Bath', 'ld_bath', 1, 1, { stone: 6 }, 35, { deco: 1, at: 10 }),
  T('picnic', 'โต๊ะปิกนิก', 'Picnic Table', 'ld_picnic', 2, 1, { wood: 6, cloth: 2 }, 45, { deco: 1, at: 15 }),
  T('toymill', 'กังหันลมสี', 'Pinwheel', 'ld_toymill', 1, 1, { wood: 3, dye: 2 }, 40, { deco: 1, at: 25 }),
  T('arch', 'ซุ้มกุหลาบ', 'Rose Arch', 'ld_arch', 2, 1, { wood: 6, fruit: 4, fiber: 4 }, 60, { deco: 1, at: 40, open: 1 }),
  T('apple', 'ต้นแอปเปิล', 'Apple Tree', 'ld_apple', 1, 1, { wood: 6, fruit: 8 }, 80, { deco: 1, at: 40, daily: { fruit: 2 }, fx: 'เก็บผลไม้ได้วันละ 2' }),
]
export const THING = Object.fromEntries(THINGS.map((t) => [t.id, t]))
/** the house grows: what the next one costs and what it gives */
export const HOUSE = [null,
  { prop: 'ld_house1', w: 4, th: 'กระท่อมเก่า', fx: 'ชาวเมืองสั่งของได้ 2 คนพร้อมกัน' },
  { prop: 'ld_house2', w: 4, th: 'บ้านหลังคาฟาง', need: { wood: 20, stone: 15 }, fiat: 400, fx: 'สั่งของพร้อมกัน 3 คน อาหารหม้อละ 2 จาน' },
  { prop: 'ld_house3', w: 4, th: 'บ้านสองชั้น', need: { wood: 45, stone: 40, iron: 12 }, fiat: 1800, fx: 'สั่งของพร้อมกัน 4 คน เมล็ดกลับมาบ่อยขึ้น 10%' },
]
/** pieces of land: x, y, w, h in squares; the first is given to him, the others cost FIAT */
export const LOTS = {
  a: { r: [12, 5, 15, 11], th: 'ลานหน้าบ้าน', fiat: 0 },
  b: { r: [3, 5, 9, 11], th: 'ทุ่งตะวันตก', fiat: 300 },
  c: { r: [27, 5, 9, 11], th: 'ตลิ่งแม่น้ำ', fiat: 700 },
  d: { r: [12, 16, 15, 9], th: 'เนินใต้', fiat: 1500 },
  e: { r: [3, 16, 9, 9], th: 'ริมบึง', fiat: 2600 },
  f: { r: [12, 25, 24, 8], th: 'ชายป่าใต้', fiat: 4500 },
}
/** what lies on wild ground: how many blows, and what is in it */
export const ROUGH = {
  weed: { th: 'วัชพืช', prop: 'ld_weed', hits: 1, give: { fiber: 1 }, tool: 'sickle' }, thistle: { th: 'พงหนาม', prop: 'ld_thistle', hits: 1, give: { fiber: 1 }, tool: 'sickle' }, bramble: { th: 'พุ่มเบอร์รี', prop: 'ld_bramble', hits: 2, give: { fruit: 2 }, tool: 'sickle', solid: 1 },
  branch: { th: 'กิ่งไม้', prop: 'ld_branch', hits: 1, give: { wood: 1 }, tool: 'axe' }, stump: { th: 'ตอไม้', prop: 'ld_stump', hits: 3, give: { wood: 4 }, tool: 'axe', solid: 1 },
  pebbles: { th: 'กองหิน', prop: 'ld_pebbles', hits: 1, give: { stone: 1 }, tool: 'pick' }, rock: { th: 'ก้อนหิน', prop: 'ld_rock', hits: 3, give: { stone: 4 }, tool: 'pick', solid: 1 },
}
