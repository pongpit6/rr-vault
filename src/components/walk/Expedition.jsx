import { useState } from 'react'
import { MAPS } from '../../lib/walk/lands'
import {
  ROUTES,
  ROLES,
  TIERS,
  has,
  mark,
  eventOf,
  activeEvent,
  finishEvent,
  chain,
  progress,
} from '../../lib/walk/expedition'
import { benefit, cross } from './routes'
import './expedition.css'

function Puzzle({ id, onDone, short }) {
  const [at, setAt] = useState(0),
    [miss, setMiss] = useState(false)
  const glyphs = ['◆', '☀', '▲', '☾'],
    seed = MAPS[id].seed
  const order = Array.from({ length: short ? 2 : 4 }, (_, i) => (i * 3 + seed + Math.floor(i / 2)) % 4)
  const hit = (i) => {
    if (order[at] !== i) {
      setAt(0)
      setMiss(true)
      return
    }
    if (at + 1 === order.length) {
      onDone()
      return
    }
    setAt(at + 1)
    setMiss(false)
  }
  return (
    <>
      <p>{miss ? 'ลองอีกครั้ง · ' : ''}แตะตามลำดับจากซ้ายไปขวา</p>
      <div className="ex-code">
        {order.map((n, i) => (
          <b key={i} data-state={at === i ? 'now' : at > i ? 'done' : ''}>
            {glyphs[n]}
          </b>
        ))}
      </div>
      <div className="ex-keys">
        {glyphs.map((_, i) => {
          const k = (i + at) % 4
          return (
            <button key={i} onClick={() => hit(k)}>
              {glyphs[k]}
            </button>
          )
        })}
      </div>
    </>
  )
}
export function Expedition({ s, id, w, e, party, apply, point, challenge, cancel }) {
  const [action, view, find, role] = ROUTES[id],
    land = MAPS[id].land,
    n = chain(w),
    score = progress(w, id)
  const q = eventOf(id, w),
    task = activeEvent(w, id),
    { air, assist, tracks } = benefit(s, id, w, party)
  const direct = (slot) => point(s.points[slot])
  const done = (k, msg) => apply(mark(w, id, k), msg + ' · สำรวจ ' + progress({ ...w, ...mark(w, id, k) }, id) + '%')
  const complete = () => {
    const patch = finishEvent(w, id, q)
    if (patch) apply(patch, 'จบเหตุการณ์ · ' + q.title + (has(w, id, 'find') ? '' : ' · ได้เบาะแส ' + find))
    else cancel()
  }
  const go = () => {
    if (!cross(s, e.slot)) {
      cancel('ทางอีกฝั่งยังมีสิ่งกีดขวาง')
      return
    }
    apply({}, 'ข้ามทางลัดแล้ว')
  }
  const step = task?.ready
    ? 'กลับไปส่งงาน'
    : task?.kind === 'fight'
      ? 'ชนะการต่อสู้ในแมพนี้'
      : task
        ? 'ตามไปยังจุดนัดพบ'
        : q.title
  const btn = (title, fn, key) => (
    <button type="button" className="ex-action" onClick={fn} data-testid={'survey-' + key}>
      {title}
    </button>
  )
  const output = () => {
    if (e && (!s.ents.some((a) => a.key === e.key) || (e.route === 'event' && !e.key.endsWith(q.key))))
      return <p>จุดสำรวจเปลี่ยนไปแล้ว ลองกลับเข้าแผนที่อีกครั้ง</p>
    if (e?.route === 'find')
      return (
        <>
          <h3>{find}</h3>
          <p>ของสะสมประจำ{MAPS[id].th} · เก็บในสมุดสำรวจ</p>
          {btn('บันทึกของที่พบ', () => done('find', 'พบ' + find), 'collect')}
        </>
      )
    if (e?.route === 'task' && task)
      return (
        <>
          <h3>{e.th}</h3>
          <p>{q.title}</p>
          {btn(
            e.act,
            task.kind === 'escort'
              ? complete
              : () => apply({ questTrail: { ...task, ready: true } }, 'กลับไปส่งงานที่เครื่องหมาย ✓', s.points[2]),
            'task'
          )}
        </>
      )
    if (e?.route === 'gate' || e?.route === 'back')
      return has(w, id, 'gate') ? (
        <>
          <h3>ทางลัด · {MAPS[id].th}</h3>
          <p>เดินทางไปอีกฝั่งของแมพได้ทันที</p>
          {btn('ใช้ทางลัด', go, 'cross')}
        </>
      ) : (
        <>
          <h3>{action}</h3>
          <p>{assist ? ROLES[role] + ' ช่วยปลดกลไกให้สั้นลง' : 'ปลดกลไกด้วยตัวเองได้'} · เปิดทางลัดไปกลับถาวร</p>
          <Puzzle id={id} short={assist} onDone={() => done('gate', 'เปิดทางลัดถาวรแล้ว')} />
        </>
      )
    if (e?.route === 'event' && q.available) {
      const accept = () =>
        apply({ questTrail: { key: q.key, kind: q.kind, map: id } }, q.desc, q.kind === 'fight' ? null : s.points[4])
      return (
        <>
          <h3>{q.title}</h3>
          <p>{q.desc}</p>
          {task?.ready ? (
            btn('ส่งงาน', complete, 'finish')
          ) : q.kind === 'lock' ? (
            <Puzzle id={id} onDone={complete} />
          ) : task ? (
            <>
              {task.kind !== 'fight' && btn('ติดตามจุดหมาย', () => direct(4), 'follow')}
              {btn('ยกเลิกภารกิจนี้', () => apply({ questTrail: null }, 'ยกเลิกแล้ว'), 'drop')}
            </>
          ) : (
            <>
              {w.questTrail && <p>มีงานค้างอยู่ที่{MAPS[w.questTrail.map]?.th} รับงานนี้แทนได้</p>}
              {btn(w.questTrail ? 'เปลี่ยนงาน' : 'รับงาน', accept, 'accept')}
            </>
          )}
          <small>ผ่านได้โดยไม่ต้องรับงาน · เปลี่ยนทุกวันตามเวลาไทย</small>
        </>
      )
    }
    if (e?.route === 'view' && !has(w, id, 'view'))
      return (
        <>
          <h3>{view}</h3>
          <p>
            จากที่นี่มองเห็นร่องรอยของ{find} และทางข้ามเก่า {action}เพื่อเปิดทางกลับ
          </p>
          {btn('บันทึกจุดชมวิว', () => done('view', 'บันทึก ' + view), 'record')}
        </>
      )
    const list = [
      ['view', view, 3],
      ['gate', action, 0],
      ['event', q.available ? step : 'เหตุการณ์วันนี้สำเร็จแล้ว', task && !task.ready && task.kind !== 'fight' ? 4 : 2],
      ['find', score >= 25 ? find : 'ของสะสมลับ', 4],
    ]
    return (
      <>
        <div className="ex-summary">
          <strong>{score}%</strong>
          <div>
            <b>{MAPS[id].th}</b>
            <small>
              {air.kind} ·{' '}
              {air.trace ? 'มองเห็นรอยเท้าไกลขึ้น' : air.sight < 1 ? 'ศัตรูมองเห็นคุณได้ใกล้ขึ้น' : 'ระยะมองเห็นปกติ'}
            </small>
          </div>
        </div>
        <progress value={score} max="100" aria-label="สำรวจแล้ว" />
        <div className="ex-list">
          {list.map(([k, th, i]) => {
            const found = has(w, id, k),
              active = k === 'event' && q.available,
              locked = k === 'find' && task && !task.ready && task.kind !== 'fight'
            return (
              <button
                type="button"
                data-testid={'guide-' + k}
                key={k}
                disabled={locked || (!active && found && k !== 'gate') || !s.points[i]}
                onClick={() => direct(i)}
              >
                <b>{found ? '✓' : '◇'}</b>
                <span>
                  {th}
                  {active && q.phase === 1 ? ' · รอบพิเศษ' : ''}
                </span>
                <small>{locked ? 'ทำงานก่อน' : active || !found || k === 'gate' ? 'นำทาง ›' : 'บันทึกแล้ว'}</small>
              </button>
            )
          })}
        </div>
        <p>
          {score === 100
            ? '★ ฉายา · ผู้พิชิต' + MAPS[id].th
            : score >= 75
              ? 'เหลืออีกหนึ่งจุดเพื่อรับฉายาประจำแมพ'
              : score >= 50
                ? 'นักแกะรอย · ค้นพบครึ่งหนึ่งแล้ว'
                : score >= 25
                  ? 'นักสำรวจ · เปิดชื่อของสะสมแล้ว'
                  : 'แตะรายการเพื่อนำทางไปยังจุดสำรวจ'}
        </p>
        {s.survey && <small>เปิดเส้นทางแล้ว · จุดสีทองชี้ไปยังของลับและงานที่รับ</small>}
        {land && (
          <>
            <h3>Hunt Chain · {n}/15</h3>
            <p>ชนะต่อเนื่องข้ามแมพได้ ถอยหรือแพ้เริ่มใหม่ สู้กับเงาใช้ HP และของจริง ได้เฉพาะตรา ไม่มี EXP หรือของดรอป</p>
            {Object.entries(TIERS).map(([level, name]) => (
              <div className="ex-tier" key={level}>
                <b>{level}</b>
                <span>{name}</span>
                {+level >= 8 && n >= +level && challenge ? (
                  <button onClick={() => challenge(+level)} data-testid={'echo-' + level}>
                    {has(w, id, 'echo' + level) ? '✓ ท้าซ้ำ' : 'ท้าสู้'}
                  </button>
                ) : (
                  <small>{n >= +level ? 'เปิดแล้ว' : 'อีก ' + (+level - n)}</small>
                )}
              </div>
            ))}
          </>
        )}
        <details>
          <summary>วิธีเล่นและความสามารถทีม</summary>
          <p>สะบัดจอยแล้วปล่อย หรือกด Q เพื่อพุ่งหลบ วงฟ้าเต็มใน 2.4 วินาที</p>
          {land && (
            <>
              <p>
                เปิดย่องเบาในทางลัด เข้าด้านหลังแล้วแตะซุ่มโจมตีหรือกด E เพื่อเริ่มก่อนและรับมานาเพิ่ม 1 หนีแนวแดงก่อนมอนพุ่ง
                หลบวงม่วงเพื่อไม่ให้เดินช้า
              </p>
              <p>ฮีโร่ช่วยเปิดทาง ไพร์แก้ผนึก ลูน่าชี้ของลับ ฟินเตือนการซุ่มโจมตี สัตว์เลี้ยงตามกลิ่นที่ซ่อนให้ไกลขึ้น</p>
            </>
          )}
          <p>{tracks ? 'จุดสีทองชี้ไปยังเบาะแสใกล้ตัว' : 'ฝนและหิมะช่วยเผยร่องรอย'} · ทุกจุดทำได้ทุกเวลา</p>
        </details>
        <details>
          <summary>
            สมุดสำรวจทั้งหมด · {Object.keys(ROUTES).filter((k) => progress(w, k) === 100).length}/
            {Object.keys(ROUTES).length}
          </summary>
          {Object.keys(ROUTES).map((k) => (
            <div className="ex-tier" key={k}>
              <span>{MAPS[k].th}</span>
              <b>{progress(w, k)}%</b>
            </div>
          ))}
        </details>
      </>
    )
  }
  return <section className="ex-book">{output()}</section>
}
