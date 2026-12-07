import { useState } from 'react'
import { money, pmoney } from '../lib/format'

/**
 * "ส่วนต่างนี้คืออะไร" — asked every time a balance is corrected (owner, 7 Dec 2026).
 * Forgot an expense / forgot an income → saved as a real record in a category; only the number was wrong → a plain correction
 * that is never income, expense or part of a card bill. diff = target − app balance; debt: true for a card or loan.
 */
export default function AdjustReason({ diff, debt = false, categories = [], onPick, onCancel, testid = 'adj-reason' }) {
  const down = diff < 0 // money left the account, or a debt grew
  const kind = down ? 'expense' : 'income'
  const cats = categories.filter((c) => c.kind === kind && c.id !== 'cat-uncat')
  const [reason, setReason] = useState('fix')
  const [cat, setCat] = useState(cats[0]?.id || '')
  const opts = [
    [kind, down ? (debt ? 'ลืมจดรายจ่ายที่รูดบัตร' : 'ลืมจดรายจ่าย') : (debt ? 'ลืมจดเงินคืน/เงินเข้าบัตร' : 'ลืมจดรายรับ'), down ? 'นับเป็นรายจ่ายจริง' : 'นับเป็นรายรับจริง'],
    ['fix', 'แค่แก้ตัวเลขให้ตรง', debt ? 'ไม่นับเป็นรายรับ/รายจ่าย และไม่เข้าบิลบัตร' : 'ไม่นับเป็นรายรับหรือรายจ่าย'],
  ]
  return (
    <div className="mt-3 p-3 rounded-xl border border-amber-200 bg-amber-50 text-sm" data-testid={testid}>
      <div>ส่วนต่าง <b className="num">{diff > 0 ? '+' : '−'}{pmoney(Math.abs(diff))}</b> คืออะไร?</div>
      <div className="mt-2 space-y-1.5">
        {opts.map(([k, l, d]) => (
          <label key={k} className={`flex items-start gap-2 p-2 rounded-lg cursor-pointer ${reason === k ? 'bg-white ring-2 ring-amber-400' : 'bg-white/60'}`} data-testid={`${testid}-${k}`}>
            <input type="radio" className="mt-1" checked={reason === k} onChange={() => setReason(k)} />
            <span><b>{l}</b><span className="block text-[11px] text-slate-500">{d}</span></span>
          </label>
        ))}
      </div>
      {reason !== 'fix' && (
        <select className="field mt-2" value={cat} onChange={(e) => setCat(e.target.value)} data-testid={`${testid}-cat`}>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      )}
      <div className="flex gap-2 mt-3">
        <button type="button" className="flex-1 py-2 rounded-xl bg-emerald-600 text-white font-semibold" onClick={() => onPick(reason, reason === 'fix' ? undefined : cat)} data-testid={`${testid}-ok`}>บันทึก</button>
        {onCancel && <button type="button" className="px-4 py-2 rounded-xl bg-slate-100" onClick={onCancel}>ยกเลิก</button>}
      </div>
    </div>
  )
}
