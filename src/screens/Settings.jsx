import { canBuzz } from '../lib/pageFx'
import { Emo, Search } from '../components/px'
import { previewSfx, sfx } from '../lib/sfx'
import { AUTO_DARK_DEFAULT, useActiveTheme } from '../lib/theme'
import { ACCENTS, DEFAULT_ACCENT, accentColors, applyAccent } from '../lib/accent'
import { InsightsToggle } from '../components/Insights'
import { useEffect, useRef, useState } from 'react'
import { Camera, Pencil, LogOut, Download, Upload, ChevronRight, Plus, Trash2, Check, RefreshCw } from '../components/px'
import { Avatar, Button, Sheet, Label, IconBadge, IconPicker, ColorPicker, Segmented } from '../components/ui'
import AvatarEditor from '../components/AvatarEditor'
import AuthPanel from '../components/AuthPanel'
import { LockSettings } from '../components/Lock'
import EmailAuto from '../components/EmailAuto'
import GameSettings from '../components/GameSettings'
import FinanceSettings from '../components/FinanceSettings'
import Fold from '../components/Fold'
import { useStore, useProfile } from '../store'
import { DEFAULT_SETTINGS, journeyOf } from '../lib/defaults'
import { useVault } from '../lib/useVault'
import { ICON_KEYS, COLORS } from '../lib/icons'
import { todayBkk } from '../lib/bkkDate'

function Row({ icon, color = '#38bdf8', title, sub, right, onClick }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 p-4 text-left hover:bg-slate-900/[.025] transition first:rounded-t-[20px] last:rounded-b-[20px]">
      <IconBadge name={icon} color={color} size={36} icon={17} />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium">{title}</div>
        {sub && <div className="text-xs text-slate-500 truncate">{sub}</div>}
      </div>
      {right ?? <ChevronRight size={16} className="text-slate-400" />}
    </button>
  )
}

export default function Settings() {
  const profile = useProfile()
  const put = useStore((s) => s.put)
  const session = useStore((s) => s.session)
  const sync = useStore((s) => s.sync)
  const privacy = useStore((s) => s.ui.privacy)
  const setUi = useStore((s) => s.setUi)
  const signOut = useStore((s) => s.signOut)
  const syncNow = useStore((s) => s.syncNow)
  const items = useStore((s) => s.items)
  const restoreMany = useStore((s) => s.restoreMany)
  const showToast = useStore((s) => s.showToast)
  const [avatarOpen, setAvatarOpen] = useState(false)
  const [nameEdit, setNameEdit] = useState(null)
  const [catsOpen, setCatsOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [installOpen, setInstallOpen] = useState(false)
  const [lockOpen, setLockOpen] = useState(false)
  const [slipOpen, setSlipOpen] = useState(false)
  const [mailOpen, setMailOpen] = useState(false)
  const lock = useStore((s) => s.ui.lock)
  const fileRef = useRef(null)
  const [find, setFind] = useState('')
  const want = find.trim().toLowerCase(), hit = (words) => !want || words.toLowerCase().includes(want)

  const exportJson = () => {
    const data = Object.values(items).filter((i) => !i.deleted)
    const blob = new Blob([JSON.stringify({ app: 'rr-vault', version: 1, exportedAt: new Date().toISOString(), items: data }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `lifequest-backup-${todayBkk()}.json`
    a.click()
  }
  const importJson = async (e) => {
    const file = e.target.files?.[0]; if (!file) return
    try {
      const j = JSON.parse(await file.text())
      if (!Array.isArray(j.items)) throw new Error('ไฟล์ไม่ถูกต้อง')
      restoreMany(j.items)
      showToast(`นำเข้า ${j.items.length} รายการแล้ว`)
    } catch (err) { showToast('นำเข้าไม่สำเร็จ ตรวจว่าเป็นไฟล์สำรองของแอปนี้ · ' + err.message) }
    e.target.value = ''
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold pt-2">ตั้งค่า <span className="text-[11px] font-normal text-slate-500 align-middle" data-testid="build-stamp">เวอร์ชัน {__BUILD__}</span>
        <button className="ml-2 align-middle text-[11px] font-normal px-2 py-0.5 rounded border border-slate-300 text-slate-500" data-testid="force-update"
          onClick={async () => { try { for (const r of await navigator.serviceWorker?.getRegistrations?.() || []) await r.unregister(); for (const k of await caches.keys()) if (k !== 'vault-share') await caches.delete(k) } catch { /* offline or unsupported */ } location.reload() }}>อัปเดตแอปเดี๋ยวนี้</button></h1>

      <section className="hero p-5 flex items-center gap-4">
        <button onClick={() => setAvatarOpen(true)} className="relative">
          <Avatar size={76} />
          <span className="absolute bottom-0 right-0 w-7 h-7 rounded-full grid place-items-center bg-white text-slate-700 border border-slate-200 shadow"><Camera size={14} /></span>
        </button>
        <div className="flex-1 min-w-0">
          <div className="text-xs text-white/60">ผู้กล้าแห่ง LifeQuest</div>
          <div className="text-lg font-semibold truncate">{profile.name}</div>
          <div className="text-xs text-white/60 truncate">{session?.user?.email || 'ยังไม่ได้เข้าสู่ระบบ (เก็บในเครื่อง)'}</div>
        </div>
        <button onClick={() => setNameEdit(profile.name)} className="p-2 rounded-full hover:bg-slate-900/[.06]"><Pencil size={18} /></button>
      </section>

      <div className="relative"><Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" /><input className="field !pl-10" placeholder="ค้นหาการตั้งค่า เช่น เงินเดือน สี PIN" value={find} onChange={(e) => setFind(e.target.value)} data-testid="settings-find" /></div>
      <div className="grid lg:grid-cols-2 gap-3 items-start" data-testid="settings-grid">
      {hit('ซิงก์ ข้อมูล เข้าสู่ระบบ ออกจากระบบ sync login') && <div className="lg:col-span-2">
      <section className="card divide-y divide-slate-100">
        {session ? (
          <>
            <Row icon="vault" color="#10b981" title="ซิงก์ข้ามอุปกรณ์เปิดอยู่"
              sub={sync.state === 'error' ? `ซิงก์ไม่สำเร็จ ลองเช็กอินเทอร์เน็ตแล้วกดซิงก์อีกครั้ง (${sync.error})` : sync.at ? `ซิงก์ล่าสุด ${new Date(sync.at).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok' })}` : 'กำลังเชื่อมต่อ…'}
              right={<RefreshCw size={16} className={sync.state === 'syncing' ? 'animate-spin text-sky' : 'text-slate-500'} />} onClick={syncNow} />
            <Row icon="more" color="#fb7185" title="ออกจากระบบ" sub="ข้อมูลยังอยู่บนคลาวด์ เข้าสู่ระบบใหม่เมื่อไรก็ได้" right={<LogOut size={16} className="text-rose" />}
              onClick={() => confirm('ออกจากระบบและล้างข้อมูลในเครื่องนี้?') && signOut()} />
          </>
        ) : (
          <Row icon="vault" color="#38bdf8" title="เข้าสู่ระบบเพื่อซิงก์" sub="ใช้ข้อมูลเดียวกันทั้งมือถือและคอม พร้อมสำรองบนคลาวด์" onClick={() => setAuthOpen(true)} />
        )}
      </section>

      </div>}
      {hit('เงินเดือน วันเงินเดือนออก อากาศ จังหวัด เมือง') && <Fold id="pay" icon="briefcase" color="#10b981" title="เงินเดือนและเมือง" sub="วันเงินเดือนออก จำนวน อากาศจริงในเมือง" force={!!want}><LifeCard /></Fold>}
      {hit('การแบ่งเงิน phase สำรองฉุกเฉิน dca กระสุน หนี้ดอกเบี้ยสูง ปลายทาง waterfall หมวดจำเป็น') && <Fold id="split" icon="scale" color="#0ea5e9" title="การแบ่งเงิน" sub="เป้าเงินสำรอง DCA และปลายทางของแต่ละส่วน" force={!!want}><FinanceSettings /></Fold>}
      {hit('บันทึกรายการ สลิป k plus อีเมล หมวดหมู่ ตัวช่วยตั้งค่า') && <Fold id="record" icon="receipt" color="#f59e0b" title="การบันทึกรายการ" sub="สลิป อีเมล K PLUS หมวดหมู่" force={!!want}>
      <section className="card divide-y divide-slate-100">
        <Row icon="scan" color="#10b981" title="นำเข้าสลิป K PLUS" sub={`เตือนทุกวัน ${(useStore.getState().items.settings?.data?.slipSummaryTime ?? '20:00') || 'ปิดอยู่'} · วิธีใช้`} onClick={() => setSlipOpen(true)} />
        <Row icon="receipt" color="#0ea5e9" title="บันทึกอัตโนมัติจากอีเมล K PLUS" sub={useStore.getState().items.settings?.data?.emailAuto?.off ? 'ปิดอยู่' : 'อ่านอีเมลแจ้งผลจากกสิกรแล้วบันทึกให้เอง'} onClick={() => setMailOpen(true)} />
        <Row icon="tag" color="#fbbf24" title="หมวดหมู่รายรับ-รายจ่าย" sub="เพิ่ม แก้ไข หรือลบหมวดหมู่ และเลือกไอคอน" onClick={() => setCatsOpen(true)} />
        <Row icon="sparkles" color="#14b8a6" title="ตั้งค่าเริ่มต้นใหม่ (ตัวช่วยทีละขั้น)" sub="เงินสด บัตร ผ่อนผ่านบัตร และการแบ่งเงิน" onClick={() => setUi({ onboardingOpen: true })} />
      </section>
      </Fold>}
      {hit('ความปลอดภัย pin face id ล็อก ซ่อนตัวเลข ติดตั้งลงมือถือ') && <Fold id="safe" icon="shield" color="#10b981" title="ความปลอดภัยและเครื่อง" sub="ซ่อนตัวเลข ล็อกแอป ติดตั้งลงมือถือ" force={!!want}>
      <section className="card divide-y divide-slate-100">
        <Row icon="sparkles" color="#a78bfa" title="ซ่อนตัวเลข" sub="เหมาะกับการเปิดแอปในที่สาธารณะ"
          right={<div className={`w-11 h-6 rounded-full p-0.5 transition ${privacy ? 'bg-ac' : 'bg-slate-900/10'}`}><div className={`w-5 h-5 rounded-full bg-white transition ${privacy ? 'translate-x-5' : ''}`} /></div>}
          onClick={() => setUi({ privacy: !privacy })} />
        <Row icon="shield" color="#10b981" title="ล็อกแอปด้วย PIN / Face ID" sub={lock?.enabled ? `เปิดอยู่${lock.bio ? ' · ใช้ไบโอเมตริกซ์ได้' : ''}` : 'ปิดอยู่ · แนะนำให้เปิดเพื่อความปลอดภัย'} onClick={() => setLockOpen(true)} />
        <Row icon="phone" color="#10b981" title="ติดตั้งลงมือถือ" sub="Android และ iPhone" onClick={() => setInstallOpen(true)} />
      </section>
      </Fold>}
      {hit('หน้าตาแอป ธีม สี กลางคืน พิกเซล ข้อคิด') && <Fold id="look" icon="sparkles" color="#a78bfa" title="หน้าตาแอป" sub="ธีม สี และการ์ดข้อคิด" force={!!want}><div className="space-y-3"><ThemePicker /><AccentPicker /><section className="card"><InsightsToggle /></section></div></Fold>}
      {hit('เกม สูตร โกง ความเร็ว เสียง เพลง') && <Fold id="game" icon="target" color="#fb7185" title="เกม" sub="ความเร็ว เวลาในเกม สูตรทดลอง" force={!!want}><GameSettings /></Fold>}
      {hit('สำรองข้อมูล ส่งออก นำเข้า json กู้คืน') && <Fold id="backup" icon="vault" color="#14b8a6" title="สำรองข้อมูล" sub="ส่งออกและกู้คืนจากไฟล์" force={!!want}>
      <section className="card divide-y divide-slate-100">
        <Row icon="cash" color="#38bdf8" title="ส่งออกข้อมูล (JSON)" sub="ดาวน์โหลดไฟล์สำรองทั้งหมด" right={<Download size={16} className="text-slate-500" />} onClick={exportJson} />
        <Row icon="receipt" color="#14b8a6" title="นำเข้าข้อมูล" sub="กู้คืนจากไฟล์สำรอง" right={<Upload size={16} className="text-slate-500" />} onClick={() => fileRef.current?.click()} />
      </section>
      </Fold>}
      </div>
      <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={importJson} />

      <div className="text-center text-xs text-slate-500 pt-2 pb-6">LifeQuest · {journeyOf(profile.name)} · v3</div>

      <AvatarEditor open={avatarOpen} onClose={() => setAvatarOpen(false)}
        onSave={(avatar) => put('profile', { ...profile, avatar })} onReset={() => put('profile', { ...profile, avatar: null })} />

      <Sheet open={nameEdit !== null} onClose={() => setNameEdit(null)} title="ชื่อที่แสดง"
        footer={<Button className="w-full" onClick={() => { if (nameEdit.trim()) put('profile', { ...profile, name: nameEdit.trim() }); setNameEdit(null) }}><Check size={18} /> บันทึก</Button>}>
        <input className="field" value={nameEdit || ''} onChange={(e) => setNameEdit(e.target.value)} autoFocus />
      </Sheet>

      <Sheet open={authOpen} onClose={() => setAuthOpen(false)} title="เข้าสู่ระบบเพื่อซิงก์">
        <AuthPanel onDone={() => setAuthOpen(false)} />
      </Sheet>

      <Sheet open={installOpen} onClose={() => setInstallOpen(false)} title="ติดตั้งลงมือถือ">
        <div className="space-y-4 text-sm">
          <div className="card p-4">
            <div className="font-semibold mb-1"> iPhone / iPad (Safari)</div>
            <ol className="list-decimal pl-5 text-slate-600 space-y-1">
              <li>เปิดเว็บนี้ด้วย <b>Safari</b></li>
              <li>แตะปุ่ม <b>แชร์</b> (สี่เหลี่ยมที่มีลูกศรชี้ขึ้น)</li>
              <li>เลือก <b>“เพิ่มไปยังหน้าจอโฮม”</b> แล้วแตะ “เพิ่ม”</li>
            </ol>
          </div>
          <div className="card p-4">
            <div className="font-semibold mb-1">🤖 Android (Chrome)</div>
            <ol className="list-decimal pl-5 text-slate-600 space-y-1">
              <li>เปิดเว็บนี้ด้วย <b>Chrome</b></li>
              <li>แตะเมนู <b>⋮</b> มุมขวาบน</li>
              <li>เลือก <b>“ติดตั้งแอป”</b> หรือ “เพิ่มลงในหน้าจอหลัก”</li>
            </ol>
          </div>
          <div className="text-xs text-slate-500">ติดตั้งแล้วจะเปิดแบบเต็มจอเหมือนแอปทั่วไป และใช้งานแบบออฟไลน์ได้</div>
        </div>
      </Sheet>

      <CategoryManager open={catsOpen} onClose={() => setCatsOpen(false)} />
      <LockSettings open={lockOpen} onClose={() => setLockOpen(false)} />
      <SlipSettings open={slipOpen} onClose={() => setSlipOpen(false)} />
      <EmailAuto open={mailOpen} onClose={() => setMailOpen(false)} />
    </div>
  )
}

function CategoryManager({ open, onClose }) {
  const { categories, txns } = useVault()
  const put = useStore((s) => s.put)
  const remove = useStore((s) => s.remove)
  const [kind, setKind] = useState('expense')
  const [edit, setEdit] = useState(null)
  const list = categories.filter((c) => c.kind === kind)

  const save = () => {
    if (!edit.name.trim()) return
    put('category', { ...edit, name: edit.name.trim(), kind: edit.kind || kind, order: edit.order ?? categories.length + 1 })
    setEdit(null)
  }
  const used = edit?.id && txns.some((t) => t.category === edit.id)

  return (
    <>
      <Sheet open={open && !edit} onClose={onClose} title="หมวดหมู่">
        <Segmented value={kind} onChange={setKind} options={[{ value: 'expense', label: 'รายจ่าย' }, { value: 'income', label: 'รายรับ' }]} />
        <div className="mt-3 -mx-2">
          {list.map((c) => (
            <button key={c.id} onClick={() => setEdit({ ...c })} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-slate-900/[.04] text-left">
              <IconBadge name={c.icon} color={c.color} size={36} icon={17} />
              <span className="flex-1 text-sm">{c.name}</span>
              <Pencil size={15} className="text-slate-500" />
            </button>
          ))}
        </div>
        <Button variant="ghost" className="w-full mt-2" onClick={() => setEdit({ name: '', icon: 'tag', color: '#38bdf8', kind })}><Plus size={16} /> เพิ่มหมวดหมู่</Button>
      </Sheet>
      <Sheet open={open && !!edit} onClose={() => setEdit(null)} title={edit?.id ? 'แก้ไขหมวดหมู่' : 'เพิ่มหมวดหมู่'}
        footer={<div className="flex gap-2">
          {edit?.id && <Button variant="danger" onClick={() => { remove(edit.id, { label: used ? 'ลบหมวดแล้ว (รายการเดิมยังอยู่)' : 'ลบหมวดแล้ว' }); setEdit(null) }}><Trash2 size={17} /></Button>}
          <Button className="flex-1" onClick={save} disabled={!edit?.name?.trim()}><Check size={18} /> บันทึก</Button>
        </div>}>
        {edit && (
          <>
            <div className="flex items-center gap-3 mb-4">
              <IconBadge name={edit.icon} color={edit.color} size={52} icon={24} />
              <input className="field text-lg" placeholder="ชื่อหมวด" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus={!edit.id} />
            </div>
            <Label>สี</Label>
            <ColorPicker value={edit.color} onChange={(color) => setEdit({ ...edit, color })} colors={COLORS} />
            <Label className="mt-4">ไอคอน</Label>
            <IconPicker value={edit.icon} onChange={(icon) => setEdit({ ...edit, icon })} color={edit.color} keys={ICON_KEYS} />
          </>
        )}
      </Sheet>
    </>
  )
}

function SlipSettings({ open, onClose }) {
  const settings = useStore((s) => s.items.settings?.data) || {}
  const put = useStore((s) => s.put)
  const setUi = useStore((s) => s.setUi)
  const [perm, setPerm] = useState(() => ('Notification' in window ? Notification.permission : 'unsupported'))
  const time = settings.slipSummaryTime ?? '20:00'
  return (
    <Sheet open={open} onClose={onClose} title="นำเข้าสลิป K PLUS"
      footer={<Button className="w-full" onClick={() => { onClose(); setUi({ slipOpen: true }) }}>นำเข้าสลิปตอนนี้</Button>}>
      <div className="space-y-4 text-sm">
        <div className="card p-4 space-y-2">
          <div className="font-semibold">เตือนให้นำเข้าสลิปทุกวัน</div>
          <div className="flex items-center gap-2">
            <span className="text-slate-600 flex-1">เวลา</span>
            <input type="time" value={time} onChange={(e) => put('settings', { ...settings, slipSummaryTime: e.target.value })} className="field !w-auto !py-1.5" />
            {time && <button onClick={() => put('settings', { ...settings, slipSummaryTime: '' })} className="text-xs text-slate-500 underline">ปิด</button>}
          </div>
          {perm !== 'granted' && perm !== 'unsupported' && (
            <Button variant="ghost" className="w-full !py-2" onClick={async () => setPerm(await Notification.requestPermission())}>อนุญาตให้ LifeQuest แจ้งเตือน</Button>
          )}
          <div className="text-xs text-slate-500">ถ้าวันนั้นนำเข้าสลิปแล้วจะไม่เตือนซ้ำ · แอปบนเว็บเตือนได้เฉพาะตอนที่ยังเปิดค้างไว้เบื้องหลัง ถ้าปัดปิดแอปไปแล้วจะไม่เตือน (ตั้งนาฬิกาปลุกในมือถือเวลาเดียวกันแทนได้)</div>
        </div>
        <div className="card p-4">
          <div className="font-semibold mb-1">วิธีใช้</div>
          <ol className="list-decimal pl-5 text-slate-600 space-y-1.5">
            <li>ในแอป K PLUS เปิด <b>“บันทึกสลิปอัตโนมัติ”</b> ไว้ สลิปจะเข้าอัลบั้ม K PLUS ทุกครั้งที่โอนหรือสแกนจ่าย</li>
            <li>ตอนเย็นกด <b>“นำเข้าสลิปวันนี้”</b> ที่หน้าแรก แล้วเลือกรูปล่าสุดในอัลบั้ม K PLUS ได้เลยหลายรูป ไม่ต้องคัด</li>
            <li>ระบบอ่าน QR และยอดเงินในเครื่อง เก็บเฉพาะสลิปของวันนั้น ตรวจหมวดแล้วกด <b>“บันทึกทั้งหมด”</b></li>
          </ol>
          <div className="text-xs text-slate-500 mt-3 space-y-1">
            <div>• โอนเติมเงินเข้า <b>Bitkub</b> จะลงเป็น “ย้ายเข้ากระเป๋าลงทุน” ไม่นับเป็นรายจ่าย</div>
            <div>• สลิปเดิมนำเข้าซ้ำไม่ได้ (เช็กจากเลขที่รายการ) เลือกรูปเยอะเกินไม่เป็นไร</div>
            <div>• ร้านที่เคยเลือกหมวดแล้ว ครั้งหน้าระบบจะจำให้</div>
            <div>• อีกทาง: เลือกสลิปในแกลเลอรี → แชร์ → <b>LifeQuest</b> (ต้องติดตั้งแอปลงหน้าจอก่อน)</div>
          </div>
        </div>
      </div>
    </Sheet>
  )
}

const THEMES = [
  { id: 'pixel', name: 'Pixel Quest', sub: 'สว่าง · ขอบพิกเซล · ฉากหลังเกม', page: '#eef6f3', card: '#ffffff', ink: '#0f172a', sky: ['#7dd3fc', '#e0f2fe'] },
  { id: 'pixel-night', name: 'Pixel Night', sub: 'โทนมืด · ดันเจี้ยนยามค่ำ', page: '#0b1220', card: '#131d31', ink: '#334155', sky: ['#0b1736', '#27407a'] },
  { id: 'minimal', name: 'Minimal', sub: 'เรียบ ๆ แบบเดิม ไม่มีฉากหลัง', page: '#f4f7f9', card: '#ffffff', ink: '#e2e8f0', sky: null },
]
function ThemePicker() {
  const theme = useStore((s) => s.ui.theme) || 'pixel'
  const backdropOff = useStore((s) => s.ui.backdropOff)
  const sfxOn = useStore((s) => s.ui.sfx ?? true), buzzOn = useStore((s) => s.ui.buzz !== false)
  const setUi = useStore((s) => s.setUi)
  const auto = { ...AUTO_DARK_DEFAULT, ...(useStore((s) => s.ui.autoDark) || {}) }
  const active = useActiveTheme()
  const setAuto = (p) => setUi({ autoDark: { ...auto, ...p } })
  return (
    <section className="card p-4 space-y-3" data-testid="theme-picker">
      <div className="flex items-baseline justify-between">
        <div className="font-semibold">ธีมของแอป</div>
        {auto.on && theme !== 'pixel-night' && <div className="text-[11px] text-slate-500">ธีมที่เลือก = ใช้ตอนกลางวัน</div>}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {THEMES.map((t) => {
          const on = theme === t.id
          const px = t.id !== 'minimal'
          return (
            <button key={t.id} onClick={() => setUi({ theme: t.id })} data-testid={`theme-${t.id}`} aria-pressed={on}
              className={`text-left p-2 rounded-2xl border-2 transition ${on ? 'ring-2 ring-[var(--ac-soft)]' : 'border-slate-200'}`} style={on ? { borderColor: 'var(--ac-mid)' } : undefined}>
              <div className="h-16 relative overflow-hidden" style={{ background: t.page, borderRadius: px ? 0 : 10 }}>
                {t.sky && <div className="absolute inset-x-0 top-0 h-7" style={{ background: `linear-gradient(${t.sky[0]}, ${t.sky[1]})`, opacity: 0.8 }} />}
                {t.sky && <div className="absolute inset-x-0 top-6 h-1.5" style={{ background: '#22c55e' }} />}
                <div className="absolute left-2 right-2 bottom-2 h-6" style={{ background: 'linear-gradient(125deg,var(--ac1),var(--ac2))', border: px ? `2px solid ${t.ink === '#e2e8f0' ? '#0f172a' : '#0f172a'}` : 0, borderRadius: px ? 0 : 8, boxShadow: px ? '2px 2px 0 #0f172a' : 'none' }} />
              </div>
              <div className="text-xs font-bold mt-1.5">{t.name}</div>
              <div className="text-[10px] text-slate-500 leading-tight">{t.sub}</div>
            </button>
          )
        })}
      </div>
      <div className="rounded-2xl border border-slate-200 p-3 space-y-2.5" data-testid="auto-dark">
        <button onClick={() => setAuto({ on: !auto.on })} className="w-full flex items-center gap-3 text-left text-sm" data-testid="auto-dark-toggle" aria-pressed={auto.on}>
          <Emo e="🌙" size={20} />
          <span className="flex-1">มืดอัตโนมัติ<span className="block text-[11px] text-slate-500">
            {auto.on ? (active === 'pixel-night' && theme !== 'pixel-night' ? `ตอนนี้เป็นโหมดกลางคืน · กลับเป็นธีมกลางวันเวลา ${auto.to} น.` : `จะเปลี่ยนเป็น Pixel Night เวลา ${auto.from} น.`) : 'สลับเป็น Pixel Night ตอนค่ำ แล้วกลับเป็นธีมเดิมตอนเช้า'}
          </span></span>
          <span className={`w-10 h-[22px] rounded-full p-0.5 shrink-0 ${auto.on ? 'bg-ac' : 'bg-slate-900/10'}`}><span className={`block w-[18px] h-[18px] rounded-full bg-white transition ${auto.on ? 'translate-x-[18px]' : ''}`} /></span>
        </button>
        {auto.on && (
          <div className="grid grid-cols-2 gap-2 pl-9">
            <label className="text-[11px] text-slate-500">เริ่มมืด
              <input type="time" value={auto.from} onChange={(e) => e.target.value && setAuto({ from: e.target.value })} className="field !py-1.5 mt-0.5 num" data-testid="auto-dark-from" />
            </label>
            <label className="text-[11px] text-slate-500">กลับสว่าง
              <input type="time" value={auto.to} onChange={(e) => e.target.value && setAuto({ to: e.target.value })} className="field !py-1.5 mt-0.5 num" data-testid="auto-dark-to" />
            </label>
          </div>
        )}
      </div>
      {active !== 'minimal' && (
        <button onClick={() => setUi({ backdropOff: !backdropOff })} className="w-full flex items-center gap-3 text-left text-sm py-1">
          <span className="flex-1">ฉากเกมจาง ๆ หลังแต่ละหน้า<span className="block text-[11px] text-slate-500">หน้าแรก = หมู่บ้าน · รายการ = ตลาด · เงิน = คลังสมบัติ · ลงทุน = หอคอยนักเวท · ตั้งค่า = โรงตีเหล็ก</span></span>
          <span className={`w-10 h-[22px] rounded-full p-0.5 shrink-0 ${!backdropOff ? 'bg-ac' : 'bg-slate-900/10'}`}><span className={`block w-[18px] h-[18px] rounded-full bg-white transition ${!backdropOff ? 'translate-x-[18px]' : ''}`} /></span>
        </button>
      )}
      {canBuzz() && <button onClick={() => { const v = !buzzOn; setUi({ buzz: v }); if (v) navigator.vibrate?.(30) }} className="w-full flex items-center gap-3 text-left text-sm py-1" data-testid="buzz-toggle">
        <span className="flex-1">สั่นเบา ๆ ในเกม<span className="block text-[11px] text-slate-500">ตอนโจมตี โดนตี และได้รางวัล</span></span>
        <span className={`w-10 h-[22px] rounded-full p-0.5 shrink-0 ${buzzOn ? 'bg-ac' : 'bg-slate-900/10'}`}><span className={`block w-[18px] h-[18px] rounded-full bg-white transition ${buzzOn ? 'translate-x-[18px]' : ''}`} /></span></button>}
      <button onClick={() => { const v = !sfxOn; setUi({ sfx: v }); if (v) previewSfx('levelup') }} className="w-full flex items-center gap-3 text-left text-sm py-1" data-testid="sfx-toggle">
        <span className="flex-1">เสียงเอฟเฟกต์ 8-bit<span className="block text-[11px] text-slate-500">บันทึกรายการ ติ๊กนิสัย เปลี่ยนหน้า และทุกเกม เสียงเพลงมีปุ่มแยก</span></span>
        <span className={`w-10 h-[22px] rounded-full p-0.5 shrink-0 ${sfxOn ? 'bg-ac' : 'bg-slate-900/10'}`}><span className={`block w-[18px] h-[18px] rounded-full bg-white transition ${sfxOn ? 'translate-x-[18px]' : ''}`} /></span>
      </button>
    </section>
  )
}

function AccentPicker() {
  const settings = useStore((s) => s.items.settings?.data) || {}
  const put = useStore((s) => s.put)
  const cur = settings.accent || DEFAULT_ACCENT
  const isCustom = typeof cur === 'object'
  const [draft, setDraft] = useState(null) // [hex, hex] while editing custom colours
  const save = (accent) => { sfx('click'); put('settings', { ...settings, id: 'settings', accent }) }
  const openCustom = () => setDraft(isCustom ? [...cur.custom] : [...accentColors(cur)])
  const setC = (i, v) => { const d = [...draft]; d[i] = v; setDraft(d); applyAccent({ custom: d }) }
  const cancel = () => { setDraft(null); applyAccent(cur) }
  return (
    <section className="card p-4 space-y-3" data-testid="accent-picker">
      <div className="flex items-baseline justify-between">
        <div className="font-semibold">สีหลัก</div>
        <div className="text-[11px] text-slate-500">ปุ่ม · แท็บ · ลิงก์ · การ์ดยอดเงิน</div>
      </div>
      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
        {ACCENTS.map((a) => {
          const on = !isCustom && cur === a.id && !draft
          return (
            <button key={a.id} onClick={() => { setDraft(null); save(a.id) }} aria-pressed={on} data-testid={`accent-${a.id}`}
              className={`flex flex-col items-center gap-1 p-1.5 rounded-2xl border-2 transition ${on ? 'border-slate-900/70' : 'border-transparent hover:bg-slate-900/[.03]'}`}>
              <span className="relative w-10 h-10 rounded-full grid place-items-center" style={{ background: `linear-gradient(135deg, ${a.a[0]}, ${a.a[1]})` }}>
                {on && <Check size={18} className="text-white drop-shadow" strokeWidth={3} />}
              </span>
              <span className="text-[10px] leading-tight text-center">{a.name}</span>
            </button>
          )
        })}
        <button onClick={openCustom} aria-pressed={isCustom} data-testid="accent-custom"
          className={`flex flex-col items-center gap-1 p-1.5 rounded-2xl border-2 transition ${(isCustom || draft) ? 'border-slate-900/70' : 'border-transparent hover:bg-slate-900/[.03]'}`}>
          <span className="w-10 h-10 rounded-full grid place-items-center" style={{ background: isCustom ? `linear-gradient(135deg, ${cur.custom[0]}, ${cur.custom[1]})` : 'conic-gradient(#f43f5e,#f59e0b,#84cc16,#10b981,#0ea5e9,#8b5cf6,#ec4899,#f43f5e)' }}>
            {isCustom && !draft ? <Check size={18} className="text-white drop-shadow" strokeWidth={3} /> : <Pencil size={15} className="text-white drop-shadow" />}
          </span>
          <span className="text-[10px] leading-tight">กำหนดเอง</span>
        </button>
      </div>
      {draft && (
        <div className="rounded-2xl border border-slate-200 p-3 space-y-3" data-testid="accent-custom-panel">
          <div className="grid grid-cols-2 gap-2">
            {draft.map((c, i) => (
              <label key={i} className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="color" value={c} onChange={(e) => setC(i, e.target.value)} className="w-10 h-10 rounded-lg border border-slate-200 p-0.5 bg-white cursor-pointer" />
                <span><span className="block text-[11px] text-slate-500">{i ? 'สีที่ 2 (ปลาย)' : 'สีที่ 1 (ต้น)'}</span><span className="num uppercase text-xs">{c}</span></span>
              </label>
            ))}
          </div>
          <div className="text-[11px] text-slate-500">แอปจะปรับความเข้มให้อ่านตัวหนังสือได้เสมอ ถ้าเลือกสีอ่อนมาก ปุ่มจะเข้มกว่าสีที่เลือกเล็กน้อย</div>
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1 !py-2" onClick={cancel}>ยกเลิก</Button>
            <Button className="flex-1 !py-2" onClick={() => { save({ custom: draft }); setDraft(null) }}><Check size={16} /> ใช้สีนี้</Button>
          </div>
        </div>
      )}
      {/* live preview */}
      <div className="flex items-center gap-2 flex-wrap pt-1">
        <span className="grad-bg text-white text-xs font-semibold px-3 py-1.5 rounded-xl">ปุ่มหลัก</span>
        <span className="ui-pick-on text-white text-xs px-3 py-1.5 rounded-xl">ตัวเลือก</span>
        <span className="ui-link text-xs font-medium">ดูทั้งหมด ›</span>
        <span className="w-10 h-[22px] rounded-full p-0.5 bg-ac"><span className="block w-[18px] h-[18px] rounded-full bg-white translate-x-[18px]" /></span>
        <span className="flex-1 min-w-16 h-2 rounded-full bg-slate-900/[.06] overflow-hidden"><span className="block h-full w-2/3 grad-bg rounded-full" /></span>
      </div>
      <div className="text-[11px] text-slate-500">สีเขียว/แดงของกำไร-ขาดทุนและรายรับ-รายจ่ายยังคงเดิม · ซิงก์ไปทุกเครื่องในบัญชีนี้</div>
    </section>
  )
}

/** Payday (for the monthly "split your salary" prompt) and the province the town's real weather comes from. */
function LifeCard() {
  const settings = useStore((s) => s.items.settings?.data) || {}
  const put = useStore((s) => s.put)
  const pd = { day: 28, amount: 0, ...(settings.payday || {}) }
  const wx = { ...DEFAULT_SETTINGS.weather, ...(settings.weather || {}) }
  const savePd = (p) => put('settings', { ...settings, id: 'settings', payday: { ...pd, ...p } })
  const saveWx = (p) => put('settings', { ...settings, id: 'settings', weather: { ...wx, ...p } })
  const [q, setQ] = useState('')
  const [hits, setHits] = useState([])
  useEffect(() => {
    const t = q.trim()
    if (t.length < 2) { setHits([]); return }
    const id = setTimeout(async () => {
      try {
        const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(t)}&count=6&language=th&countryCode=TH`)
        const j = await r.json()
        setHits((j.results || []).map((x) => ({ name: x.name, admin: x.admin1, lat: x.latitude, lon: x.longitude })))
      } catch { setHits([]) }
    }, 300)
    return () => clearTimeout(id)
  }, [q])
  return (
    <section className="card p-4 space-y-4" data-testid="life-card">
      <div>
        <div className="font-semibold">วันเงินเดือนออก</div>
        <div className="text-[11px] text-slate-500 mb-2">ถึงวันนี้แอปจะชวนบันทึกรายรับและแบ่งเงินตามแผนในครั้งเดียว</div>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] text-slate-500">ทุกวันที่
            <select value={pd.day} onChange={(e) => savePd({ day: +e.target.value })} className="field !py-2 mt-0.5 num" data-testid="payday-day">
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          <label className="text-[11px] text-slate-500">จำนวน (บาท)
            <input type="number" inputMode="decimal" value={pd.amount || ''} onChange={(e) => savePd({ amount: +e.target.value || 0 })} placeholder="เช่น 15000" className="field !py-2 mt-0.5 num" data-testid="payday-amount" />
          </label>
        </div>
      </div>
      <div>
        <div className="font-semibold">อากาศจริงในเมือง</div>
        <div className="text-[11px] text-slate-500 mb-2">ฉากเกมใช้สภาพอากาศจริงของที่นี่ · ตอนนี้: <b className="text-slate-700">{wx.province}</b></div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาจังหวัด/อำเภอ เช่น กาญจนบุรี" className="field !py-2" data-testid="wx-search" />
        {hits.length > 0 && (
          <div className="mt-1.5 rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            {hits.map((h, i) => (
              <button key={i} onClick={() => { saveWx({ province: h.name, lat: h.lat, lon: h.lon }); setQ(''); setHits([]) }} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-900/[.03]">
                {h.name}{h.admin && h.admin !== h.name ? <span className="text-xs text-slate-500"> · {h.admin}</span> : null}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
