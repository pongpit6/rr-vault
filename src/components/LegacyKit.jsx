import { En } from './EnTitle'
import { useStore } from '../store'
import { Chip, Chips, Info } from './IconChips'
import { PROJECTS, hasProject, SHOWCASE_SLOTS, GOLD_ITEMS, LEGACY_WEEK, LEGACY_TIERS, LEGACY_ETERNAL, legacyTotal, legacyWeekLeft, legacyInfo, buildSlots, BUILD_SLOTS, BUILD_SLOTS_INSTITUTE } from '../lib/legacy'
import { weekKey } from '../lib/town'
import { STANCE_BY_ID } from '../lib/combatStats'
import { withNpc, npcService, FESTIVAL_KEEPSAKE } from '../lib/services'
import { EQ_BY_ID, RARITY } from '../lib/equip'
import { EqIcon } from './EquipKit'

/** town projects (Town → buildings): five one-time builds behind land levels */
export function ProjectsCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const town = rpg.town?.town || {}, land = rpg.town?.landLv || 1, f = rpg.farm || {}
  const kills = Object.values(f.kills || {}).reduce((a, b) => a + b, 0), bossKills = Object.values(f.bossKills || {}).reduce((a, b) => a + b, 0)
  const seen = Object.entries(f.eq?.seen || {}).filter(([, r]) => r >= 0).sort((a, b) => b[1] - a[1])
  return (
    <section className="px-card p-3" data-testid="town-projects">
      <div className="font-semibold text-sm"><En t="🏗️ Town Projects" th="โครงการใหญ่ของเมือง" /> <Chip e="🏘" v={`Lv ${land}`} tip={`ระดับเมืองตอนนี้ ${land}`} /> <Info label="โครงการเมือง">สร้างครั้งเดียว ไม่บังคับ ไม่จำเป็นต่อเนื้อเรื่องหลัก</Info></div>
      <div className="mt-2 space-y-1.5">{PROJECTS.map((p) => {
        const built = hasProject(town, p.id), need = built ? '' : land < p.land ? `ต้องระดับเมือง ${p.land}` : rpg.wallet.fiat < withNpc(p.fiat, 'banker', rpg.town) ? `ขาด ${(withNpc(p.fiat, 'banker', rpg.town) - rpg.wallet.fiat).toLocaleString()} FIAT` : ''
        return (
          <div key={p.id} className={`px-inner p-2 flex items-center gap-2 text-[12px] ${built ? 'bg-emerald-50' : ''}`} data-testid={`project-${p.id}`}>
            <span className="text-xl">{p.icon}</span>
            <div className="flex-1 min-w-0"><b>{p.name}</b>{built && <span className="text-emerald-700"> · สร้างแล้ว</span>}<div className="text-[11px] text-slate-600">{p.what}</div>{!built && <Chips className="mt-0.5" size={12} items={[{ e: '💵', v: withNpc(p.fiat, 'banker', rpg.town).toLocaleString(), tip: `ราคา FIAT${npcService('banker', rpg.town) ? ` (นายธนาคารลด ${npcService('banker', rpg.town)}%)` : ''}`, tone: 'cost' }, { e: '🏘', v: `Lv ${p.land}+`, tip: `ต้องระดับเมือง ${p.land}`, tone: land >= p.land ? 'gain' : 'warn' }]} />}</div>
            {!built && <button className={`px-btn !py-0.5 !px-2 text-[11px] ${need ? '' : 'ready'}`} disabled={!!need} data-testid={`project-build-${p.id}`}
              onClick={() => showToast(rpg.buildProject(p.id) ? `สร้าง${p.name}แล้ว` : 'ยังสร้างไม่ได้')}>{need || 'สร้าง'}</button>}
          </div>)
      })}</div>
      {hasProject(town, 'archive') && (
        <div className="px-inner p-2 mt-2 text-[11px] grid grid-cols-2 gap-x-3" data-testid="archive-stats">
          <b className="col-span-2 text-[12px]">📜 บันทึกหอจดหมายเหตุ</b>
          <span>ต่อสู้ทั้งหมด {(f.runs || 0).toLocaleString()} ครั้ง</span><span>ปราบมอนสเตอร์ {kills.toLocaleString()} ตัว</span>
          <span>ปราบหัวหน้า/บอส {bossKills.toLocaleString()} ครั้ง</span><span>สายพันธุ์ในสมุด {Object.keys(f.dex || {}).length}</span>
          <span>หลอม GOLD แล้ว {f.goldMade || 0}</span><span>อุปกรณ์ที่เคยพบ {seen.length} แบบ</span>
        </div>)}
      {hasProject(town, 'fame') && (
        <div className="px-inner p-2 mt-2 text-[11px]" data-testid="fame-hall"><b className="text-[12px]">🏛️ หอเกียรติยศ</b>
          {(rpg.party || []).filter((p) => p.joined || p.id === 'knight').map((p) => <div key={p.id}>{p.name} · เลเวล {p.lv || 1}{p.title ? ` · ${p.title}` : ''}</div>)}
          {legacyInfo(legacyTotal(f)).got.length > 0 && <div>ฉายาจากงานวิจัยมรดก: {legacyInfo(legacyTotal(f)).got.map((t) => t.reward).join(' · ')}</div>}
        </div>)}
      {hasProject(town, 'museum') && (
        <div className="px-inner p-2 mt-2 text-[11px]" data-testid="showcase"><b className="text-[12px]">🖼️ ตู้จัดแสดง {(town.showcase || []).length}/{SHOWCASE_SLOTS}</b> <span className="text-slate-500">แตะเพื่อวางหรือเก็บ · ตั้งโชว์เท่านั้น ไม่เพิ่มพลัง</span>
          <div className="flex flex-wrap gap-1 mt-1">{seen.slice(0, 60).map(([b, r]) => {
            const on = (town.showcase || []).includes(b)
            return <button key={b} type="button" title={`${EQ_BY_ID[b]?.name} · ${RARITY[r]?.name}`} aria-pressed={on} onClick={() => rpg.setShowcase(b)} data-testid="showcase-item"
              className={`p-0.5 border ${on ? 'border-amber-500 bg-amber-50' : 'border-transparent opacity-60'}`}><EqIcon b={b} r={r} size={28} /></button>
          })}</div>
        </div>)}
    </section>
  )
}

/** GOLD collectibles (Collection → achievements): status only, no combat effect */
export function GoldCollectCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const own = rpg.goldCollect || {}, n = GOLD_ITEMS.filter((x) => own[x.id]).length
  return (
    <section className="px-card p-3" data-testid="gold-collect">
      <div className="font-semibold text-sm">🏆 GOLD Collection {n}/{GOLD_ITEMS.length} <span className="text-[11px] font-normal text-slate-500">ของสะสมล้วน ๆ ไม่เพิ่มพลัง ไม่ซื้อก็ไม่เสียอะไร</span></div>
      {rpg.cosmetics?.[FESTIVAL_KEEPSAKE.id] && <div className="text-[11px] mt-1 text-amber-700" data-testid="festival-keepsake">{FESTIVAL_KEEPSAKE.icon} {FESTIVAL_KEEPSAKE.name} · ได้จากการจัดเทศกาลเมืองครั้งแรก</div>}
      <div className="grid grid-cols-2 gap-1.5 mt-2">{GOLD_ITEMS.map((x) => {
        const has = !!own[x.id]
        return (
          <button key={x.id} type="button" disabled={has || rpg.wallet.gold < x.gold} data-testid={`gold-item-${x.id}`}
            onClick={() => showToast(rpg.buyGoldItem(x.id) ? `ได้${x.name}แล้ว` : 'GOLD ไม่พอ')}
            className={`px-inner p-1.5 flex items-center gap-1.5 text-left text-[11px] ${has ? 'bg-amber-50' : ''}`}>
            <span className={`text-lg ${has ? '' : 'grayscale opacity-60'}`}>{x.icon}</span>
            <span className="flex-1 min-w-0"><b>{x.name}</b><span className="block text-slate-500">{has ? 'สะสมแล้ว' : `${x.gold} GOLD`}</span></span>
          </button>)
      })}</div>
    </section>
  )
}

/** legacy research (Party → skills): give free skill points, up to 10 a week; titles only */
export function LegacyCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, total = legacyTotal(f), left = legacyWeekLeft(f, weekKey()), info = legacyInfo(total)
  const give = (n) => { const k = rpg.legacyGive(n); showToast(k ? `ใส่แต้มให้งานวิจัยมรดก ${k} แต้ม` : 'แต้มอิสระไม่พอ หรือใส่ครบโควตาสัปดาห์นี้แล้ว') }
  return (
    <section className="px-card p-3" data-testid="legacy">
      <div className="font-semibold text-sm"><En t="📚 Legacy Research" th="งานวิจัยมรดก" /> <Info label="งานวิจัยมรดกคืออะไร" testid="legacy-how">ที่ใช้แต้มสกิลอิสระที่เหลือ ใส่ได้สัปดาห์ละ {LEGACY_WEEK} แต้ม เพื่อแลกฉายาและเกียรติประวัติ · ใส่แล้วเอาคืนไม่ได้ และไม่ได้ FIAT GOLD หรือพลัง · แนะนำให้เหลือแต้มไว้ใช้ราว 100</Info></div>
      <div className="text-[12px] mt-1">ใส่ไปแล้ว <b className="num">{total}</b> แต้ม · สัปดาห์นี้เหลือ {left} · แต้มอิสระ {rpg.freePts}</div>
      <div className="flex flex-wrap gap-1 mt-1 text-[10px]">{LEGACY_TIERS.map((t) => <span key={t.sp} className={`px-1.5 py-0.5 border ${total >= t.sp ? 'bg-amber-100 border-amber-400 font-bold' : 'border-slate-200 text-slate-500'}`}>{t.name} {t.sp} · {t.reward}</span>)}</div>
      {info.eternal > 0 && <div className="text-[11px] text-amber-700 mt-1">เกียรติประวัติ Eternal ×{info.eternal} (ทุก {LEGACY_ETERNAL} แต้มหลัง Legendary)</div>}
      <div className="text-[11px] text-slate-500 mt-1">{info.next ? `ขั้นถัดไป ${info.next.name}: อีก ${info.next.sp - total} แต้ม` : `Eternal ถัดไปที่ ${info.nextEternal}`}</div>
      <div className="grid grid-cols-2 gap-2 mt-2">
        <button className="px-btn justify-center !py-1 text-[12px]" disabled={!left || rpg.freePts < 1} onClick={() => give(1)} data-testid="legacy-give-1">ใส่ 1 แต้ม</button>
        <button className="px-btn justify-center !py-1 text-[12px]" disabled={!left || rpg.freePts < 1} onClick={() => give(left)} data-testid="legacy-give-all">ใส่ที่เหลือทั้งหมด ({Math.min(left, rpg.freePts)})</button>
      </div>
    </section>
  )
}

/** build slots (Party → skills): save and switch the free choices in one tap */
export function BuildsCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, n = buildSlots(rpg.town?.town)
  return (
    <section className="px-card p-3" data-testid="builds">
      <div className="font-semibold text-sm"><En t="💾 Saved Builds" th="ชุดจัดทีมที่บันทึกไว้" /> <Info label="ชุดจัดทีมเก็บอะไรบ้าง" testid="build-how">{n} ช่อง{n === BUILD_SLOTS ? ` · สร้างสถาบันนักผจญภัยได้อีก ${BUILD_SLOTS_INSTITUTE} ช่อง` : ''} · จำสายสกิลขั้นสูง วิชา Academy ท่าทีปาร์ตี้ ทหารเงาที่ออกรบ และของติดตัวไว้ให้ (ไม่รวมแต้มค่าสถานะ) · สลับฟรี</Info></div>
      <div className="space-y-1.5 mt-2">{Array.from({ length: n }, (_, i) => { const b = f.builds?.[i]
        return (
          <div key={i} className="px-inner p-1.5 flex items-center gap-2 text-[11px]" data-testid={`build-${i}`}>
            <span className="flex-1 min-w-0"><b>{b ? b.name : `ช่องที่ ${i + 1} (ว่าง)`}</b>{b && <span className="block text-slate-500 truncate">ท่าที {STANCE_BY_ID[b.b.stance]?.name || b.b.stance} · เงา {b.b.shadows.length} · ของติดตัว {b.b.relics.length} · บันทึก {new Date(b.at).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short' })}</span>}</span>
            {b && <button className="px-btn !py-0.5 !px-2 text-[11px] ready" data-testid={`build-load-${i}`} onClick={() => showToast(rpg.loadBuild(i) ? `ใช้ชุด ${b.name} แล้ว` : 'ใช้ไม่ได้')}>ใช้</button>}
            <button className="px-btn !py-0.5 !px-2 text-[11px]" data-testid={`build-save-${i}`} onClick={() => { const name = window.prompt('ตั้งชื่อชุดนี้', b?.name || `ชุดที่ ${i + 1}`); if (name != null && rpg.saveBuild(i, name)) showToast('บันทึกชุดแล้ว') }}>{b ? 'บันทึกทับ' : 'บันทึก'}</button>
          </div>)
      })}</div>
    </section>
  )
}
