/* Pixel-art UI icons (PixelLab), one atlas. Same names and props as lucide-react, so screens import from here. */
export { Bitcoin } from 'lucide-react' // a brand mark stays as it is
import { useState } from 'react'
import { isGv } from '../lib/gvSheets'

const COLS = 12 // the atlas only grows at the bottom; its height comes from the image itself
const URL = './icons-px.png?v=16'
const IDX = {"LayoutDashboard":0,"Wallet":1,"Sprout":2,"LineChart":3,"Swords":4,"Settings":5,"Settings2":6,"Plus":7,"AlertTriangle":8,"TriangleAlert":9,"Archive":10,"ArrowDown":11,"ArrowLeftRight":12,"ArrowRightLeft":13,"ArrowUpCircle":14,"Award":15,"Baby":16,"Backpack":17,"Banknote":18,"BarChart3":19,"Beer":20,"Bell":21,"BellRing":22,"Bike":23,"Book":24,"BookOpen":25,"Briefcase":26,"Building2":27,"Bus":28,"Cake":29,"CalendarClock":30,"CalendarDays":31,"Camera":32,"Car":33,"Castle":34,"Check":35,"ChevronDown":36,"ChevronLeft":37,"ChevronRight":38,"ChevronUp":39,"CircleDollarSign":40,"Cloud":41,"CloudOff":42,"Coffee":43,"Coins":44,"Copy":45,"CreditCard":46,"Delete":47,"Download":48,"Droplet":49,"Dumbbell":50,"Ellipsis":51,"ExternalLink":52,"Eye":53,"EyeOff":54,"Film":55,"Fingerprint":56,"Flag":57,"Flame":58,"Fuel":59,"Gamepad2":60,"Gem":61,"Ghost":62,"Gift":63,"GraduationCap":64,"Hammer":65,"HandCoins":66,"HeartPulse":67,"History":68,"House":69,"ImagePlus":70,"Images":71,"Info":72,"KeyRound":73,"Landmark":74,"Laptop":75,"Lightbulb":76,"ListFilter":77,"Loader2":78,"Lock":79,"LogIn":80,"LogOut":81,"Mail":82,"Map":83,"MapPin":84,"MessageCircle":85,"Minus":86,"Moon":87,"Music":88,"Pause":89,"PawPrint":90,"Pencil":91,"Percent":92,"PiggyBank":93,"Pill":94,"Plane":95,"Play":96,"Plug":97,"Popcorn":98,"Radio":99,"Receipt":100,"RefreshCw":101,"Repeat":102,"RotateCcw":103,"Scale":104,"ScanLine":105,"ScrollText":106,"Search":107,"Shield":108,"ShieldCheck":109,"Shirt":110,"ShoppingBag":111,"ShoppingCart":112,"Smartphone":113,"Smile":114,"Sofa":115,"Sparkles":116,"Star":117,"Stethoscope":118,"Store":119,"Sun":120,"Tag":121,"Target":122,"Trash2":123,"TrendingDown":124,"TrendingUp":125,"Trophy":126,"Tv":127,"Undo2":128,"Upload":129,"Users":130,"Utensils":131,"Vault":132,"Volume2":133,"Wifi":134,"Wrench":135,"X":136,"Zap":137,"g_weapon":138,"g_armor":139,"g_boots":140,"g_satchel":141,"g_ring":142,"g_chest":143,"hb_read":144,"hb_exercise":145,"hb_meditate":146,"hb_sleep":147,"hb_nocarb":148,"hb_vocab":149,"hb_nospend":150,"hb_rest":151,"cd_fit":152,"cd_ok":153,"cd_worn":154,"sk_slash":155,"sk_storm":156,"sk_shield":157,"sk_heal":158,"sk_ward":159,"sk_fireball":160,"sk_meteor":161,"sk_arrow":162,"sk_eagle":163,"sk_streak3":164,"sk_streak30":165,"mb_nospend":166,"mb_read":167,"mb_exercise":168,"mb_meditate":169,"mb_ontime":170,"mb_nocarb":171,"mb_vocab":172,"mb_save":173,"hb_squat":174,"tro_slime_g":175,"tro_rabbit":176,"tro_mushroom":177,"tro_bee":178,"tro_boar":179,"tro_crow":180,"tro_sprout":181,"tro_snail":182,"tro_scarecrow":183,"tro_king_slime":184,"tro_wolf":185,"tro_spider":186,"tro_treant":187,"tro_owlbear":188,"tro_goblin":189,"tro_fox_fire":190,"tro_beetle":191,"tro_bat":192,"tro_bandit":193,"tro_ent":194,"tro_mole":195,"tro_rockling":196,"tro_cave_bat":197,"tro_skeleton":198,"tro_gem_crab":199,"tro_worm":200,"tro_kobold":201,"tro_ooze":202,"tro_iron_golem":203,"tro_crystal_wyrm":204,"tro_frog":205,"tro_leech":206,"tro_croc":207,"tro_wisp":208,"tro_lizard":209,"tro_mosquito":210,"tro_hag":211,"tro_toad_king":212,"tro_hydra_jr":213,"tro_bog_lord":214,"tro_scorpion":215,"tro_mummy":216,"tro_cactus":217,"tro_vulture":218,"tro_sandworm":219,"tro_djinn":220,"tro_jackal":221,"tro_beetle_s":222,"tro_pharaoh":223,"tro_sphinx":224,"tro_yeti_jr":225,"tro_ice_slime":226,"tro_penguin":227,"tro_snow_wolf":228,"tro_frost_bird":229,"tro_snowman":230,"tro_ice_imp":231,"tro_mammoth":232,"tro_frost_knight":233,"tro_ice_dragon":234,"tro_lava_slime":235,"tro_salamander":236,"tro_imp":237,"tro_magma_golem":238,"tro_fire_bat":239,"tro_hellhound":240,"tro_ember":241,"tro_fire_crab":242,"tro_efreet":243,"tro_red_dragon":244,"tro_ghost":245,"tro_gargoyle":246,"tro_vampire_bat":247,"tro_armor":248,"tro_shadow_cat":249,"tro_book_mimic":250,"tro_chest_mimic":251,"tro_wraith":252,"tro_death_knight":253,"tro_shadow_lord":254,"mat_herb":255,"mat_fruit":256,"mat_wood":257,"mat_fiber":258,"mat_stone":259,"mat_iron":260,"mat_crystal":261,"mat_hide":262,"mat_feather":263,"mat_cloth":264,"mat_dye":265,"mat_ink":266,"mat_page":267,"mat_star":268,"dc_tree":269,"dc_bench":270,"dc_lamp":271,"dc_flowers":272,"dc_banner":273,"dc_well":274,"dc_fountain":275,"dc_statue":276,"cr_garden":277,"cr_totem":278,"cr_tapestry":279,"cr_lamp":280,"cr_hero":281,"rl_sword":282,"rl_shield":283,"rl_flask":284,"rl_dust":285,"rl_badge":286,"rl_map":287,"rl_bag":288,"rl_cloak":289,"rl_snack":290,"rl_glasses":291,"tro_ladybug":292,"tro_frog_g":293,"tro_mole_m":294,"tro_duck":295,"tro_worm_m":296,"tro_deer":297,"tro_mushroom_p":298,"tro_monkey":299,"tro_raccoon":300,"tro_pixie":301,"tro_drill":302,"tro_bat_g":303,"tro_slime_r":304,"tro_dwarf":305,"tro_spider_c":306,"tro_turtle_s":307,"tro_eel":308,"tro_bog_zombie":309,"tro_dragonfly":310,"tro_snake_s":311,"tro_camel":312,"tro_lizard_d":313,"tro_tumble":314,"tro_cobra":315,"tro_sand_golem":316,"tro_seal":317,"tro_owl_s":318,"tro_ice_golem":319,"tro_fox_s":320,"tro_walrus":321,"tro_phoenix_s":322,"tro_rock_turtle":323,"tro_fire_snake":324,"tro_demon_jr":325,"tro_ash_wolf":326,"tro_banshee":327,"tro_skull_mage":328,"tro_candle":329,"tro_doll":330,"tro_lich":331,"mat_shard":332,"mat_mcrystal":333,"fx_enh":334,"g_shadow":335,"em_angpao":336,"em_basket":337,"em_boom":338,"em_candle":339,"em_crown":340,"em_desert":341,"em_dragon":342,"em_fiat":343,"em_fireworks":344,"em_fog":345,"em_forest":346,"em_gold":347,"em_handshake":348,"em_hourglass":349,"em_lantern":350,"em_leaf":351,"em_lotus":352,"em_meadow":353,"em_mine":354,"em_moneybag":355,"em_party":356,"em_rain":357,"em_sign":358,"em_snow":359,"em_splash":360,"em_storm":361,"em_swamp":362,"em_temple":363,"em_tower":364,"em_village":365,"em_volcano":366,"em_xmas":367,"em_dawn":368,"em_day":369,"em_dusk":370,"em_night":371,"em_fullmoon":372,"em_glow":373,"em_nighthunt":374,"em_glowpaw":375,"em_glowbook":376,"gr_weapon0":377,"gr_weapon1":378,"gr_weapon2":379,"gr_weapon3":380,"gr_weapon4":381,"gr_armor0":382,"gr_armor1":383,"gr_armor2":384,"gr_armor3":385,"gr_armor4":386,"gr_boots0":387,"gr_boots1":388,"gr_boots2":389,"gr_boots3":390,"gr_boots4":391,"gr_satchel0":392,"gr_satchel1":393,"gr_satchel2":394,"gr_satchel3":395,"gr_satchel4":396,"gr_ring0":397,"gr_ring1":398,"gr_ring2":399,"gr_ring3":400,"gr_ring4":401,"em_card":402,"em_album":403,"em_cardshop":404,"em_cardpack":405,"em_cardglow":406,"em_sunday":407,"em_sell":408,"ft_ball":409,"ft_yinyang":410,"el_wood":411,"el_fire":412,"el_earth":413,"el_metal":414,"el_water":415,"tr_back":416,"tr_wands":417,"tr_cups":418,"tr_swords":419,"tr_pent":420,"pl_sun":421,"pl_moon":422,"pl_mars":423,"pl_merc":424,"pl_jup":425,"pl_venus":426,"pl_sat":427,"pl_rahu":428,"zd_rat":429,"zd_ox":430,"zd_tiger":431,"zd_rabbit":432,"zd_dragon":433,"zd_snake":434,"zd_horse":435,"zd_goat":436,"zd_monkey":437,"zd_rooster":438,"zd_dog":439,"zd_pig":440,"ev_alert":441,"ev_blade":442,"ev_chart":443,"ev_clash":444,"ev_guide":445,"ev_half":446,"ev_harmony":447,"ev_noble":448,"ev_peach":449,"ev_punish":450,"ev_repeat":451,"ev_study":452,"ev_travel":453,"ev_triad":454,"ev_vault":455,"ev_void":456,"lg_quake":457,"lg_dawn":458,"lg_tome":459,"lg_trail":460,"pr_bunting":461,"pr_cart":462,"pr_crown":463,"pr_goldarch":464,"pr_lantern":465,"pr_confetti":466,"ms_1":467,"ms_2":468,"ms_3":469,"qb_board":470,"npc_up":471,"qb_scroll":472,"qb_week":473,"qb_stamp":474,"ph_1":475,"ph_2":476,"ph_3":477,"ph_4":478,"fin_vault":479,"fin_key":480,"fin_fall":481,"fin_card":482,"drop_deer":483,"drop_mushroom_p":484,"drop_monkey":485,"drop_skeleton":486,"drop_gem_crab":487,"drop_worm":488,"drop_ooze":489,"drop_drill":490,"drop_bat_g":491,"drop_slime_r":492,"drop_spider_c":493,"drop_iron_golem":494,"drop_crystal_wyrm":495,"drop_leech":496,"drop_hag":497,"drop_toad_king":498,"drop_turtle_s":499,"drop_bog_lord":500,"drop_scorpion":501,"drop_cactus":502,"drop_sandworm":503,"drop_djinn":504,"drop_jackal":505,"drop_camel":506,"drop_cobra":507,"drop_sand_golem":508,"drop_sphinx":509,"drop_penguin":510,"drop_snowman":511,"drop_ice_imp":512,"drop_mammoth":513,"drop_seal":514,"drop_owl_s":515,"drop_fox_s":516,"drop_walrus":517,"drop_ice_dragon":518,"drop_salamander":519,"drop_imp":520,"drop_phoenix_s":521,"drop_efreet":522,"drop_red_dragon":523,"drop_vampire_bat":524,"drop_armor":525,"drop_shadow_cat":526,"drop_chest_mimic":527,"drop_wraith":528,"drop_banshee":529,"drop_lich":530,"drop_shadow_lord":531,"drop_core_knight":532,"drop_core_warden":533,"drop_aran":534,"drop_bee":535,"drop_spider":536,"drop_owlbear":537,"it_heat":538,"it_hammer":539,"it_ball":540,"it_treat":541,"it_bowl":542,"it_lantern":543,"it_pick":544,"it_rod":545,"e1f39f":546,"e1f3a3":547,"e1f41f":548,"e1f9ed":549,"e1f9f1":550,"e1f372":551,"e1f420":552,"e1faa8":553,"e1f4a1":554,"e1f4d8":555,"e1f50d":556,"e2757":557,"e23f1":558,"e1f4a8":559,"e2620":560,"e1f3f7":561,"e1f41b":562,"e1f527":563,"e1f30a":564,"e1f3d5":565,"e1f93a":566,"e1f95a":567,"e1f3ec":568,"e1faa1":569,"e1f573":570,"e1fab4":571,"e1f94b":572,"e270d":573,"e1f4a0":574,"e1f977":575,"e1f479":576,"e1f4dd":577,"e26fa":578,"e1f3fa":579,"e1f3df":580,"e26d1":581,"e1f42a":582,"e1f4cb":583,"e1f300":584,"e1f64f":585,"e1f9ff":586,"e2754":587,"e1f3d7":588,"e1f5bc":589,"e1f421":590,"e1f37c":591,"e1f4cd":592,"e1f3b2":593,"e2753":594,"e1f463":595,"e1f4ac":596,"e1f48d":597,"e1f914":598,"e1f396":599,"e274c":600,"e1f536":601,"e1f47b":602,"e1f52c":603,"e1f58b":604,"e1f343":605,"e1faa2":606,"e1fab2":607,"e1f575":608,"e1f4ca":609,"e1f92b":610,"e1f443":611,"e1f9ca":612,"e1f9d7":613,"e1f417":614,"e1f912":615,"e1f448":616,"e1f4e2":617,"e1f6e0":618,"e1f605":619,"e1f60e":620,"e1f49d":621,"e1f34e":622,"e1f5dd":623,"e1f60c":624,"e1f4d5":625,"e1f4be":626,"e1f5c2":627,"e1f334":628,"e1f992":629,"e1f38c":630,"e1f480":631,"e23e9":632,"e267b":633,"e1f44d":634,"e1f446":635,"e1fad8":636,"e1f7eb":637,"e1f6bf":638,"e2716":639,"e1f62e":640,"e1f531":641,"e1f9e4":642,"e1f45c":643,"e1f397":644,"e1f4ff":645,"e1fa84":646,"e1f9fd":647,"e1f5e3":648,"e1f6b6":649,"e1f610":650,"e1f90d":651,"e1f604":652,"e1f620":653,"e1f4cc":654,"e1f494":655,"e1f4ab":656,"e1f648":657,"e1f4f4":658,"e1f529":659,"e1fae7":660,"e1f511":661,"e1f4e1":662,"e1f380":663,"e1f359":664,"e1f6cf":665,"e1f506":666,"e1f4f6":667,"e27a1":668,"e1f4e3":669,"e1f36f":670,"e1f324":671,"e1f38b":672,"e1f41d":673,"e1f570":674,"e1f375":675,"e1f490":676,"e1f32c":677,"e1fab6":678,"e1f335":679,"e1f344":680,"e1f9b4":681,"e1f418":682,"e26ea":683,"e1f3ef":684,"e2708":685,"e1f497":686,"e1f9e9":687,"e1f3aa":688,"e1f64c":689,"e1f9b5":690,"e1f47a":691,"e1f987":692,"e1f369":693,"e1f99c":694,"e1f400":695,"e1f621":696,"e1f504":697,"e26f1":698,"e1f31e":699,"e2692":700,"e1fab5":701,"e1fa79":702,"e1faa4":703,"e1f500":704,"e1f3f3":705,"e1f3ad":706,"e1f523":707,"e1f522":708,"e1f956":709,"e1f48a":710,"e1f43a":711,"e1f9d1":712,"e1f517":713,"e1f4bf":714,"e1f690":715,"e1f989":716,"e1f310":717,"e1f916":718,"it_mute":719,"it_nomusic":720,"it_cards":721,"ch_fan":722,"ch_rate":723,"ch_power":724,"ch_pierce":725,"ch_home":726,"ch_storm":727,"el_leaf":728,"sh_bolt":729,"sh_fire":730,"sh_ice":731,"sh_foe":732,"it_slash":733,"pl_1":734,"pl_2":735,"pl_3":736,"pl_bulb":737,"pl_tree":738,"pl_vine":739,"pl_seed":740,"pl_cut":741,"pl_seeds":742,"pl_can":743,"pl_basket":744,"pl_wilt":745,"pl_sign":746,"pl_ripe":747,"pl_pot":748,"pl_potsprout":749,"pl_potbud":750,"pl_house":751,"rs_B":752,"rs_S":753,"rs_R":754,"rs_T":755,"rs_C":756,"rs_P":757,"rs_X":758,"rs_E":759,"rs_G":760,"rs_H":761,"drop_dwarf":762,"st_atk":763,"st_spd":764,"st_def":765,"st_luk":766,"st_mana":767}

export function PxIcon({ name, size = 24, className = '', style, title }) {
  if (isGv(name)) return <img src={`./sprites/${name}.png`} alt={title || ''} aria-hidden={title ? undefined : true} title={title} width={size} height={size} className={`inline-block shrink-0 align-middle ${className}`} style={{ width: size, height: size, objectFit: 'contain', imageRendering: size >= 56 ? 'pixelated' : 'auto', ...style }} />
  const i = IDX[name] ?? 0
  return (
    <span role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} title={title} className={`px-ic inline-block shrink-0 align-middle ${className}`}
      style={{ width: size, height: size, backgroundImage: `url(${URL})`, backgroundSize: `${COLS * size}px auto`, backgroundPosition: `-${(i % COLS) * size}px -${Math.floor(i / COLS) * size}px`, imageRendering: 'pixelated', ...style }} />
  )
}
const make = (name) => { const C = (p) => <PxIcon name={name} size={p.size} className={p.className} style={p.style} title={p['aria-label']} />; C.displayName = name; return C }

/** arrows are drawn as pixel steps in the text colour: from the atlas they fell apart into loose dots at small sizes */
const arrow = (d) => function Arrow({ size = 24, className = '', style, 'aria-label': label }) { return <svg viewBox="0 0 14 14" width={size} height={size} className={`inline-block shrink-0 align-middle ${className}`} style={style} shapeRendering="crispEdges" fill="currentColor" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}><path d={d} /></svg> }

export const SLOT_ICON = { weapon: 'g_weapon', armor: 'g_armor', boots: 'g_boots', satchel: 'g_satchel', ring: 'g_ring', chest: 'g_chest' }
export const LayoutDashboard = make('LayoutDashboard')
export const Wallet = make('Wallet')
export const Sprout = make('Sprout')
export const LineChart = make('LineChart')
export const Swords = make('Swords')
export const Settings = make('Settings')
export const Settings2 = make('Settings2')
export const Plus = make('Plus')
export const AlertTriangle = make('AlertTriangle')
export const TriangleAlert = make('TriangleAlert')
export const Archive = make('Archive')
export const ArrowDown = make('ArrowDown')
export const ArrowLeftRight = make('ArrowLeftRight')
export const ArrowRightLeft = make('ArrowRightLeft')
export const ArrowUpCircle = make('ArrowUpCircle')
export const Award = make('Award')
export const Baby = make('Baby')
export const Backpack = make('Backpack')
export const Banknote = make('Banknote')
export const BarChart3 = make('BarChart3')
export const Beer = make('Beer')
export const Bell = make('Bell')
export const BellRing = make('BellRing')
export const Bike = make('Bike')
export const Book = make('Book')
export const BookOpen = make('BookOpen')
export const Briefcase = make('Briefcase')
export const Building2 = make('Building2')
export const Bus = make('Bus')
export const Cake = make('Cake')
export const CalendarClock = make('CalendarClock')
export const CalendarDays = make('CalendarDays')
export const Camera = make('Camera')
export const Car = make('Car')
export const Castle = make('Castle')
export const Check = make('Check')
export const ChevronDown = arrow('M2 4h2v2h2v2h2V6h2V4h2v2h-2v2H8v2H6V8H4V6H2z')
export const ChevronLeft = arrow('M8 2h2v2H8v2H6v2h2v2h2v2H8v-2H6V8H4V6h2V4h2z')
export const ChevronRight = arrow('M4 2h2v2h2v2h2v2H8v2H6v2H4v-2h2V8h2V6H6V4H4z')
export const ChevronUp = arrow('M6 4h2v2h2v2h2v2h-2V8H8V6H6v2H4v2H2V8h2V6h2z')
export const CircleDollarSign = make('CircleDollarSign')
export const Cloud = make('Cloud')
export const CloudOff = make('CloudOff')
export const Coffee = make('Coffee')
export const Coins = make('Coins')
export const Copy = make('Copy')
export const CreditCard = make('CreditCard')
export const Delete = make('Delete')
export const Download = make('Download')
export const Droplet = make('Droplet')
export const Dumbbell = make('Dumbbell')
export const Ellipsis = arrow('M1 2h5v5H1zM8 2h5v5H8zM1 9h5v5H1zM8 9h5v5H8z')
export const ExternalLink = make('ExternalLink')
export const Eye = make('Eye')
export const EyeOff = make('EyeOff')
export const Film = make('Film')
export const Fingerprint = make('Fingerprint')
export const Flag = make('Flag')
export const Flame = make('Flame')
export const Fuel = make('Fuel')
export const Gamepad2 = make('Gamepad2')
export const Gem = make('Gem')
export const Ghost = make('Ghost')
export const Gift = make('Gift')
export const GraduationCap = make('GraduationCap')
export const Hammer = make('Hammer')
export const HandCoins = make('HandCoins')
export const HeartPulse = make('HeartPulse')
export const History = make('History')
export const House = make('House')
export const ImagePlus = make('ImagePlus')
export const Images = make('Images')
export const Info = make('Info')
export const KeyRound = make('KeyRound')
export const Landmark = make('Landmark')
export const Laptop = make('Laptop')
export const Lightbulb = make('Lightbulb')
export const ListFilter = make('ListFilter')
export const Loader2 = make('Loader2')
export const Lock = make('Lock')
export const LogIn = make('LogIn')
export const LogOut = make('LogOut')
export const Mail = make('Mail')
export const Map = make('Map')
export const MapPin = make('MapPin')
export const MessageCircle = make('MessageCircle')
export const Minus = make('Minus')
export const Moon = make('Moon')
export const Music = make('Music')
export const Pause = make('Pause')
export const PawPrint = make('PawPrint')
export const Pencil = make('Pencil')
export const Percent = make('Percent')
export const PiggyBank = make('PiggyBank')
export const Pill = make('Pill')
export const Plane = make('Plane')
export const Play = make('Play')
export const Plug = make('Plug')
export const Popcorn = make('Popcorn')
export const Radio = make('Radio')
export const Receipt = make('Receipt')
export const RefreshCw = make('RefreshCw')
export const Repeat = make('Repeat')
export const RotateCcw = make('RotateCcw')
export const Scale = make('Scale')
export const ScanLine = make('ScanLine')
export const ScrollText = make('ScrollText')
export const Search = make('Search')
export const Shield = make('Shield')
export const ShieldCheck = make('ShieldCheck')
export const Shirt = make('Shirt')
export const ShoppingBag = make('ShoppingBag')
export const ShoppingCart = make('ShoppingCart')
export const Smartphone = make('Smartphone')
export const Smile = make('Smile')
export const Sofa = make('Sofa')
export const Sparkles = make('Sparkles')
export const Star = make('Star')
export const Stethoscope = make('Stethoscope')
export const Store = make('Store')
export const Sun = make('Sun')
export const Tag = make('Tag')
export const Target = make('Target')
export const Trash2 = make('Trash2')
export const TrendingDown = make('TrendingDown')
export const TrendingUp = make('TrendingUp')
export const Trophy = make('Trophy')
export const Tv = make('Tv')
export const Undo2 = make('Undo2')
export const Upload = make('Upload')
export const Users = make('Users')
export const Utensils = make('Utensils')
export const Vault = make('Vault')
export const Volume2 = make('Volume2')
export const Wifi = make('Wifi')
export const Wrench = make('Wrench')
export const X = make('X')
export const Zap = make('Zap')

/** an emoji spot that has pixel art: pass the art key (k); falls back to the emoji */
export const hasPx = (k) => k in IDX || isGv(k)
/** draw one atlas icon onto a canvas (for scenes); false until the atlas has loaded or when the icon is missing */
let ATLAS = null
const GVI = {}
export function drawPxIcon(g, name, x, y, size) {
  if (isGv(name)) { let i = GVI[name]; if (!i && typeof Image !== 'undefined') { i = GVI[name] = new Image(); i.src = `./sprites/${name}.png` } if (!i?.complete || !i.naturalWidth) return true; const s = g.imageSmoothingEnabled; g.imageSmoothingEnabled = size < 56; g.drawImage(i, Math.round(x), Math.round(y), size, size); g.imageSmoothingEnabled = s; return true }
  if (!ATLAS && typeof Image !== 'undefined') { ATLAS = new Image(); ATLAS.src = URL }
  const i = IDX[name]
  if (i == null || !ATLAS?.complete || !ATLAS.naturalWidth) return false
  g.drawImage(ATLAS, (i % COLS) * 32, Math.floor(i / COLS) * 32, 32, 32, Math.round(x), Math.round(y), size, size)
  return true
}
/** where an icon lies: { src, box } (Turn3D makes a solid out of it) */
export const atlasCell = (name) => { if (isGv(name)) return { src: `./sprites/${name}.png` }; const i = IDX[name]; return i == null ? null : { src: URL, box: { x: (i % COLS) * 32, y: Math.floor(i / COLS) * 32, w: 32, h: 32 } } }
/** emoji used across the game → its PixelLab icon (keys in the atlas) */
export const EMOJI_PX = {
  '🪙': 'em_gold', '💵': 'em_fiat', '💰': 'em_moneybag', '💸': 'em_moneybag', '🪷': 'em_lotus', '🧧': 'em_angpao', '🎆': 'em_fireworks', '💦': 'em_splash', '🎄': 'em_xmas',
  '🌾': 'em_meadow', '⛏': 'em_mine', '🌲': 'em_forest', '🐸': 'em_swamp', '🏜': 'em_desert', '🏔': 'em_snow', '🌋': 'em_volcano', '🏰': 'Castle', '🐉': 'em_dragon',
  '🕯': 'em_candle', '🪧': 'em_sign', '🛕': 'em_temple', '🏮': 'em_lantern', '🤝': 'em_handshake', '🧺': 'em_basket', '💥': 'em_boom', '🏘': 'em_village', '🎉': 'em_party',
  '⏳': 'em_hourglass', '🍂': 'em_leaf', '👑': 'em_crown', '🗼': 'em_tower', '⛈': 'em_storm', '🌧': 'em_rain', '🌫': 'em_fog', '☁': 'Cloud', '☀': 'Sun',
  '✨': 'Sparkles', '🏪': 'Store', '🐷': 'PiggyBank', '👤': 'g_shadow', '⚔': 'Swords', '🔥': 'Flame', '🛍': 'ShoppingBag', '🥗': 'hb_nocarb', '🏛': 'Landmark',
  '🗽': 'dc_statue', '💎': 'Gem', '🌱': 'Sprout', '🛒': 'ShoppingCart', '⬆': 'ArrowUpCircle', '🎂': 'Cake', '🎁': 'Gift', '🌪': 'sk_storm', '🛡': 'Shield', '☄': 'sk_meteor',
  '🏹': 'sk_arrow', '💪': 'hb_exercise', '🏠': 'House', '🏦': 'Landmark', '📚': 'Book', '🍺': 'Beer', '🏋': 'Dumbbell', '🏫': 'GraduationCap', '🌳': 'dc_tree', '🪑': 'dc_bench',
  '🌷': 'dc_flowers', '🪣': 'dc_well', '🚩': 'dc_banner', '⛲': 'dc_fountain', '🌿': 'cr_garden', '🗿': 'dc_statue', '🎏': 'cr_tapestry', '🔮': 'Sparkles', '🪓': 'Hammer',
  '🎓': 'GraduationCap', '⚖': 'Scale', '💱': 'ArrowLeftRight', '💚': 'sk_heal', '🦅': 'sk_eagle', '🗺': 'Map', '🏅': 'Award', '🗡': 'g_weapon', '📜': 'ScrollText', '📖': 'hb_read', '🧘': 'hb_meditate',
  '🔤': 'hb_vocab', '😴': 'hb_sleep', '🙂': 'Smile', '😪': 'hb_rest', '☕': 'Coffee', '🔒': 'Lock', '🎯': 'Target', '🏆': 'Trophy', '⭐': 'Star', '🌟': 'Star', '📈': 'TrendingUp',
  '📉': 'TrendingDown', '📷': 'Camera', '💳': 'CreditCard', '🔔': 'Bell', '🍀': 'Sprout', '🧪': 'rl_flask', '🎒': 'Backpack', '👕': 'Shirt', '⚡': 'Zap', '🐾': 'PawPrint', '🏃': 'hb_exercise', '🌌': 'Moon', '🌸': 'dc_flowers', '🌥': 'Cloud', '🏖': 'Sun', '➕': 'Plus', '🎃': 'Gift', '🌙': 'em_night', '🌅': 'em_dawn', '🌇': 'em_dusk', '🌕': 'em_fullmoon', '👋': 'Smile', '✅': 'Check', '🥇': 'Award', '🥈': 'Award', '🥉': 'Award', '⛽': 'Fuel', '🛢': 'Droplet', '🛌': 'hb_sleep', '🧾': 'Receipt', '🦸': 'cr_hero', '🍜': 'Utensils',
  // V2 icon chips (16 Dec 2026)
  '⚠': 'AlertTriangle', '🔊': 'Volume2', '📅': 'CalendarDays', '🗓': 'CalendarClock', '🔁': 'Repeat', '↩': 'Undo2', '🏁': 'Flag', '😊': 'Smile', '👥': 'Users', '🕒': 'History',
  '🎮': 'Gamepad2',
  // Crystal Duel board marks
  '💧': 'Droplet', '❤': 'HeartPulse', '❄': 'em_snow', '⚰': 'Ghost', '✋': 'em_card', '🏞': 'em_meadow', '🎴': 'Coins', '🃏': 'em_card', '📦': 'em_cardpack', '🔨': 'Hammer', '📱': 'Smartphone',
  // PixelLab icons of 23 Dec 2026
  '🎟': 'e1f39f', '🎣': 'e1f3a3', '🐟': 'e1f41f', '🧭': 'e1f9ed', '🧱': 'e1f9f1', '🍲': 'e1f372', '🐠': 'e1f420', '🪨': 'e1faa8', '💡': 'e1f4a1', '📘': 'e1f4d8', '🔍': 'e1f50d', '❗': 'e2757', '⏱': 'e23f1', '💨': 'e1f4a8', '☠': 'e2620', '🏷': 'e1f3f7', '🐛': 'e1f41b', '🔧': 'e1f527', '🌊': 'e1f30a', '🏕': 'e1f3d5', '🤺': 'e1f93a', '🥚': 'e1f95a', '🏬': 'e1f3ec', '🪡': 'e1faa1', '🕳': 'e1f573', '🪴': 'e1fab4', '🥋': 'e1f94b', '✍': 'e270d', '💠': 'e1f4a0', '🥷': 'e1f977', '👹': 'e1f479', '📝': 'e1f4dd', '⛺': 'e26fa', '🏺': 'e1f3fa', '🏟': 'e1f3df', '⛑': 'e26d1', '🐪': 'e1f42a', '📋': 'e1f4cb', '🌀': 'e1f300', '🙏': 'e1f64f', '🧿': 'e1f9ff', '❔': 'e2754', '🏗': 'e1f3d7', '🖼': 'e1f5bc', '🐡': 'e1f421', '🍼': 'e1f37c', '📍': 'e1f4cd', '🎲': 'e1f3b2', '❓': 'e2753', '👣': 'e1f463', '💬': 'e1f4ac', '💍': 'e1f48d', '🤔': 'e1f914', '🎖': 'e1f396', '❌': 'e274c', '🔶': 'e1f536', '👻': 'e1f47b', '🔬': 'e1f52c', '🖋': 'e1f58b', '🍃': 'e1f343', '🪢': 'e1faa2', '🪲': 'e1fab2', '🕵': 'e1f575', '📊': 'e1f4ca', '🤫': 'e1f92b', '👃': 'e1f443', '🧊': 'e1f9ca', '🧗': 'e1f9d7', '🐗': 'e1f417', '🤒': 'e1f912', '👈': 'e1f448', '📢': 'e1f4e2', '🛠': 'e1f6e0', '😅': 'e1f605', '😎': 'e1f60e', '💝': 'e1f49d', '🍎': 'e1f34e', '🗝': 'e1f5dd', '😌': 'e1f60c', '📕': 'e1f4d5', '💾': 'e1f4be', '🗂': 'e1f5c2', '🌴': 'e1f334', '🦒': 'e1f992', '🎌': 'e1f38c', '💀': 'e1f480', '⏩': 'e23e9', '♻': 'e267b', '👍': 'e1f44d', '👆': 'e1f446', '🫘': 'e1fad8', '🟫': 'e1f7eb', '🚿': 'e1f6bf', '✖': 'e2716', '😮': 'e1f62e', '🔱': 'e1f531', '🧤': 'e1f9e4', '👜': 'e1f45c', '🎗': 'e1f397', '📿': 'e1f4ff', '🪄': 'e1fa84', '🧽': 'e1f9fd', '🗣': 'e1f5e3', '🚶': 'e1f6b6', '😐': 'e1f610', '🤍': 'e1f90d', '😄': 'e1f604', '😠': 'e1f620', '📌': 'e1f4cc', '💔': 'e1f494', '💫': 'e1f4ab', '🙈': 'e1f648', '📴': 'e1f4f4', '🔩': 'e1f529', '🫧': 'e1fae7', '🔑': 'e1f511', '📡': 'e1f4e1', '🎀': 'e1f380', '🍙': 'e1f359', '🛏': 'e1f6cf', '🔆': 'e1f506', '📶': 'e1f4f6', '➡': 'e27a1', '📣': 'e1f4e3', '🍯': 'e1f36f', '🌤': 'e1f324', '🎋': 'e1f38b', '🐝': 'e1f41d', '🕰': 'e1f570', '🍵': 'e1f375', '💐': 'e1f490', '🌬': 'e1f32c', '🪶': 'e1fab6', '🌵': 'e1f335', '🍄': 'e1f344', '🦴': 'e1f9b4', '🐘': 'e1f418', '⛪': 'e26ea', '🏯': 'e1f3ef', '✈': 'e2708', '💗': 'e1f497', '🧩': 'e1f9e9', '🎪': 'e1f3aa', '🙌': 'e1f64c', '🦵': 'e1f9b5', '👺': 'e1f47a', '🦇': 'e1f987', '🍩': 'e1f369', '🦜': 'e1f99c', '🐀': 'e1f400', '😡': 'e1f621', '🔄': 'e1f504', '⛱': 'e26f1', '🌞': 'e1f31e', '⚒': 'e2692', '🪵': 'e1fab5', '🩹': 'e1fa79', '🪤': 'e1faa4', '🔀': 'e1f500', '🏳': 'e1f3f3', '🎭': 'e1f3ad', '🔣': 'e1f523', '🔢': 'e1f522', '🥖': 'e1f956', '💊': 'e1f48a', '🐺': 'e1f43a', '🧑': 'e1f9d1', '🔗': 'e1f517', '💿': 'e1f4bf', '🚐': 'e1f690', '🦉': 'e1f989', '🌐': 'e1f310', '🤖': 'e1f916',
}
const EMO_RE = /([\u{1F1E6}-\u{1F1FF}]{2}|\p{Extended_Pictographic}\uFE0F?)/u
export const emoKey = (e) => (e ? EMOJI_PX[String(e).replace(/\uFE0F/g, '')] || (IDX[e] != null || isGv(e) ? e : undefined) : undefined)
/** '🇹🇭' → 'th' (two regional-indicator letters); Windows has no flag glyphs, so flags are drawn as images */
export const flagCode = (e) => {
  const cps = [...String(e || '')].map((c) => c.codePointAt(0))
  return cps.length === 2 && cps.every((c) => c >= 0x1f1e6 && c <= 0x1f1ff) ? cps.map((c) => String.fromCharCode(c - 0x1f1e6 + 97)).join('') : null
}
/** a country's own flag (its official symbol, not redrawn) */
export function FlagImg({ e, code, size = 22, className = '', text = '' }) {
  const cc = code || flagCode(e), [bad, setBad] = useState(false), h = Math.round(size * 0.72)
  if (!cc) return null
  // no picture (offline, or the flag site is blocked): the currency or country letters instead of an empty box
  if (bad) return <span role="img" aria-label={text || cc.toUpperCase()} className={`inline-grid place-items-center align-middle rounded-[3px] bg-slate-700 font-bold ${className}`} style={{ width: size, height: h, fontSize: Math.max(8, Math.round(size * 0.36)), lineHeight: 1, color: '#fff' }}>{text || cc.toUpperCase()}</span>
  return <img src={`https://flagcdn.com/w80/${cc}.png`} alt={cc.toUpperCase()} width={size} height={h} onError={() => setBad(true)} className={`inline-block align-middle object-cover rounded-[3px] border border-slate-900/10 ${className}`} style={{ width: size, height: h }} />
}
export function Emo({ k, e, size = 22, className = '' }) {
  const key = k && hasPx(k) ? k : emoKey(e)
  if (!key && flagCode(e)) return <FlagImg e={e} size={size} className={className} />
  return key ? <PxIcon name={key} size={size} className={className} /> : <span className={className}>{e}</span>
}
/** a line of text where every emoji that has pixel art becomes the icon */
export function EmoText({ text, size = 14 }) {
  if (text == null) return null
  const s = String(text)
  if (!EMO_RE.test(s)) return s
  return s.split(new RegExp(EMO_RE.source, 'gu')).map((part, i) => {
    const key = i % 2 ? emoKey(part) : null
    if (i % 2 && !key && flagCode(part)) return <FlagImg key={i} e={part} size={size + 2} className="mx-[1px] -mt-[2px]" />
    return key ? <PxIcon key={i} name={key} size={size} className="mx-[1px] -mt-[2px]" /> : part
  })
}
