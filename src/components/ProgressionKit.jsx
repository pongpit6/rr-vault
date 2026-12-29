import { En } from './EnTitle'
import { useStore } from '../store'
import { MASTERY, MASTERY_COST, MASTERY_LV, MASTERY_NAME, tierValue, grandMaster, ACADEMY, academyGate } from '../lib/mastery'
import { researchNext, researchTier, RESEARCH_NAME, RESEARCH_FX } from '../lib/research'
import { V2_CAP } from '../lib/services'
import { discounted, academyDiscount, researchDiscount } from '../lib/legacy'
import { Help } from './IconChips'
import { Dots } from './Dots'

/** Skill Mastery under a Rank-5 skill (mastery.js): two branches, tiers I–III, one active (switching is free) */
export function MasteryPanel({ t, rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, cur = f.mastery?.[t.id] || {}, M = MASTERY[t.id]
  if (!M || (f.skills?.[t.id] || 0) < 5) return null
  const lv = rpg.party?.find((p) => p.id === t.member)?.lv || 1, pts = (rpg.memberPts?.[t.member] || 0) + rpg.freePts
  return (
    <div className="px-inner px-2 py-1.5 -mt-1 ml-6 text-xs bg-amber-50/60" data-testid={`mastery-${t.id}`}>
      <div className="font-semibold text-[11px] text-amber-800">Mastery {grandMaster(f.mastery, t.id) ? '· Grand Master ✦' : ''} <span className="font-normal text-slate-500">เรียนได้ทั้ง 2 สาย ใช้ได้ทีละสาย สลับฟรี</span></div>
      {['a', 'b'].map((br) => {
        const B = M[br], tier = cur[br] || 0, next = tier + 1, on = cur.on === br
        const need = next <= 3 ? (lv < MASTERY_LV[next] ? `ต้องเลเวล ${MASTERY_LV[next]}` : pts < MASTERY_COST[next] ? `ขาดแต้ม ${MASTERY_COST[next] - pts}` : '') : ''
        return (
          <div key={br} className={`flex items-center gap-2 mt-1 ${on ? '' : 'opacity-80'}`}>
            <div className="flex-1 min-w-0">
              <b>{B.name}</b> {tier ? `ขั้น ${MASTERY_NAME[tier]}` : ''}{on && tier ? <span className="text-emerald-700"> · ใช้งานอยู่</span> : ''}
              <div className="text-[10px] text-slate-600">{B.what} +{tierValue(B, tier || 1)}{B.unit}{tier ? '' : ' (ขั้น I)'}{tier && tier < 3 ? ` → ขั้น ${MASTERY_NAME[next]} +${tierValue(B, next)}${B.unit}` : ''}{next <= 3 ? ` · ขั้น ${MASTERY_NAME[next]} ใช้ ${MASTERY_COST[next]} แต้ม` : ' · เต็มแล้ว'}</div>
            </div>
            {tier > 0 && !on && <button className="px-btn !py-0.5 !px-2 text-[11px]" onClick={() => rpg.setMasteryBranch(t.id, br)} data-testid={`mastery-on-${t.id}-${br}`}>ใช้สายนี้</button>}
            {next <= 3 && <button className={`px-btn !py-0.5 !px-2 text-[11px] ${need ? '' : 'ready'}`} disabled={!!need} data-testid={`mastery-up-${t.id}-${br}`}
              onClick={() => showToast(rpg.learnMastery(t.id, br) ? `${B.name} ขั้น ${MASTERY_NAME[next]}` : 'ยังเรียนไม่ได้')}>{need || 'เรียน'}</button>}
          </div>
        )
      })}
    </div>
  )
}

/** Academy (mastery.js ACADEMY): party courses paid with free skill points + FIAT; one advanced and one combo active */
export function AcademyCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, ac = f.academy || {}, joined = (rpg.party || []).filter((p) => p.joined).map((p) => p.id)
  return (
    <section className="px-card p-3" data-testid="academy">
      <div className="ac-top"><img src="./sprites/gv/b_academy.png" alt="" /><b className="text-[16px]"><En t="Academy" th="โรงเรียนวิชาของทีม" /></b></div>
      <Help label="เรียนยังไง" testid="academy-how" className="mb-2">เรียนด้วยแต้มสกิลอิสระ {rpg.freePts} แต้ม + FIAT · เรียนเก็บไว้ได้ทุกวิชา แต่เปิดใช้พร้อมกันได้ วิชาขั้นสูง 1 + สกิลประสาน 1 · รวมกับระบบเสริมอื่นแล้วไม่เกิน พลัง +{V2_CAP.power}% และโอกาสชนะเฉพาะประเภท +{V2_CAP.kind} แต้ม</Help>
      {['adv', 'combo'].map((kind) => (
        <div key={kind} className="mb-2">
          <div className="text-xs font-semibold">{kind === 'adv' ? <En t="Advanced Classes" th="วิชาขั้นสูง" /> : <En t="Team Skills" th="สกิลประสาน" />}</div>
          {(() => {
            const all = ACADEMY.filter((c) => c.kind === kind).map((c) => {
              const learnt = !!ac.learnt?.[c.id], price = discounted(c.fiat, academyDiscount(rpg.town?.town))
              return { c, learnt, price, on: ac[kind] === c.id, gate: learnt ? null : academyGate(c, { level: rpg.level, skills: f.skills, mastery: f.mastery, joined }) || (rpg.freePts < c.sp ? `ขาดแต้มอิสระ ${c.sp - rpg.freePts}` : rpg.wallet.fiat < price ? 'FIAT ไม่พอ' : null) }
            })
            const Row = ({ c, learnt, price, on, gate }) => (
              <div className={`lq-course ${gate ? 'shut' : ''}`} data-testid={`course-${c.id}`}>
                <span><b>{c.name}</b>{on ? <em> ใช้งานอยู่</em> : ''}<small>{c.what}</small><small>{c.sp} แต้ม · {price.toLocaleString()} FIAT · เลเวล {c.lv}+</small></span>
                {learnt
                  ? (!on && <button className="px-btn text-[13px]" onClick={() => rpg.setCourse(c.id)} data-testid={`course-on-${c.id}`}>ใช้วิชานี้</button>)
                  : gate ? <i data-testid={`course-gate-${c.id}`}>{gate}</i> : <button className="px-btn ready text-[13px]" onClick={() => showToast(rpg.learnCourse(c.id) ? `เรียน ${c.name} แล้ว` : 'ยังเรียนไม่ได้')} data-testid={`course-learn-${c.id}`}>เรียน</button>}
              </div>)
            const now = all.filter((x) => x.learnt || !x.gate), later = all.filter((x) => !x.learnt && x.gate).sort((x, y) => x.c.lv - y.c.lv)
            return <>
              {now.map((x) => <Row key={x.c.id} {...x} />)}
              {!now.length && <p className="text-[12px] text-slate-500 my-1">ยังไม่มีวิชาที่เรียนได้ตอนนี้ วิชาแรกเปิดที่เลเวล {later[0]?.c.lv}</p>}
              {later.length > 0 && <details className="lq-later" data-testid={`course-later-${kind}`}><summary>อีก {later.length} วิชาที่ยังเรียนไม่ได้</summary>{later.map((x) => <Row key={x.c.id} {...x} />)}</details>}
            </>
          })()}
        </div>
      ))}
    </section>
  )
}

/** research tiers of one species, inside the monster book (research.js) */
export function ResearchBox({ mon, rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, t = researchTier(f, mon.id), n0 = researchNext(f, mon.id), n = n0 && { ...n0, fiat: discounted(n0.fiat, researchDiscount(rpg.town?.town)) }
  if (mon.map === 'core') return null
  return (
    <div className="px-inner p-2 text-[11px]" data-testid="research">
      <div className="font-semibold"><En t="Species Research" th="งานวิจัยสายพันธุ์" /> {t ? `· ขั้น ${t} ${RESEARCH_NAME[t]}` : ''}</div>
      <div className="text-slate-600"><Dots>ขั้น 1 สำรวจ: ตรานักสำรวจ · ขั้น 2 วิเคราะห์: โอกาสชนะตัวนี้ +{RESEARCH_FX[2].pts} แต้ม · ขั้น 3 เชี่ยวชาญ: เพิ่มเป็น +{RESEARCH_FX[3].pts} แต้ม และได้ EXP จากตัวนี้ +{RESEARCH_FX[3].xp}% (นับรวมในเพดานโอกาสชนะเฉพาะประเภท)</Dots></div>
      {n ? (
        <div className="flex items-center gap-2 mt-1">
          <span className="flex-1">ขั้น {n.tier}: ล่า {n.kills}/{n.gate} · ของประจำตัว {n.have}/{n.trophy} · {n.fiat.toLocaleString()} FIAT</span>
          <button className={`px-btn !py-0.5 !px-2 text-[11px] ${n.killsOk && n.have >= n.trophy && rpg.wallet.fiat >= n.fiat ? 'ready' : ''}`} disabled={!(n.killsOk && n.have >= n.trophy && rpg.wallet.fiat >= n.fiat)}
            onClick={() => showToast(rpg.researchUp(mon.id) ? `วิจัย${mon.name} ขั้น ${n.tier}` : 'ยังวิจัยไม่ได้')} data-testid="research-up">วิจัย</button>
        </div>
      ) : <div className="text-emerald-700 mt-1">วิจัยครบแล้ว</div>}
    </div>
  )
}
