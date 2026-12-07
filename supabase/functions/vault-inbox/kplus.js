// Reads a K PLUS (KBank) result email into a transaction. Pure function, shared by the edge
// function and the tests. Returns null when the email is not a K PLUS transaction result.
const pad = (n) => String(n).padStart(2, '0')
const num = (s) => (s == null ? null : Number(String(s).replace(/,/g, '')))

export function parseKplus(subject = '', body = '') {
  const all = String(body || '').replace(/\r/g, '').replace(/\u00a0/g, ' ')
  const th = all.split(/Dear Customer/i)[0]
  const f = (re) => { const m = th.match(re); return m ? m[1].trim() : null }
  const dm = th.match(/วันที่ทำรายการ\s*:\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/)
  const amount = num(f(/จำนวนเงิน\s*\(บาท\)\s*:\s*([\d,]+(?:\.\d+)?)/))
  if (!dm || !(amount > 0)) return null
  // a failed or cancelled transaction moved no money
  if (/ไม่สำเร็จ|ล้มเหลว|unsuccessful|failed/i.test(String(subject || '')) || /สถานะ[^:\n]*:\s*(?:ไม่สำเร็จ|ล้มเหลว)/.test(th)) return null
  let y = +dm[3]
  if (y > 2400) y -= 543
  // a real calendar date and time only (31/02 or 99:99 is not a transaction)
  const dd = +dm[1], mo = +dm[2], hh = +dm[4], mi = +dm[5], chk = new Date(Date.UTC(y, mo - 1, dd))
  if (chk.getUTCFullYear() !== y || chk.getUTCMonth() !== mo - 1 || chk.getUTCDate() !== dd || hh > 23 || mi > 59) return null
  const fee = num(f(/ค่าธรรมเนียม\s*\(บาท\)\s*:\s*([\d,]+(?:\.\d+)?)/)) || 0
  const bal = num(f(/ยอด(?:ถอนได้|คงเหลือ|เงินคงเหลือ)[^:\n]*:\s*([\d,]+(?:\.\d+)?)/))
  const from = f(/จากบัญชี\s*:\s*([^\n]+)/) || ''
  const clean = (s) => (s || '').replace(/\s*\(ชื่อบัญชี.*$/, '').replace(/\s+/g, ' ').trim() || null
  const payee = clean(
    f(/ชื่อผู้รับเงิน\s*:\s*([^\n]+)/) || f(/เพื่อเข้าบัญชีบริษัท\s*:\s*([^\n]+)/) || f(/ชื่อบัญชีผู้รับ(?:เงิน)?\s*:\s*([^\n]+)/) ||
    f(/ชื่อบริการ\s*:\s*([^\n]+)/) || f(/ชื่อร้านค้า\s*:\s*([^\n]+)/) || f(/(?:ไปยัง|เข้า)บัญชี[^:\n]*:\s*([^\n]+)/),
  )
  const sub = String(subject || '')
  const type = /promptpay/i.test(sub) || /พร้อมเพย์/.test(th) ? 'promptpay'
    : /bill\s*payment/i.test(sub) || /ชำระค่าสินค้า/.test(th) ? 'bill'
      : /top\s*-?up|เติมเงิน/i.test(sub + th) ? 'topup'
        : /transfer|โอนเงิน/i.test(sub + th) ? 'transfer' : 'other'
  const income = /รับเงิน|เงินเข้า|received|incoming/i.test(sub)
  return {
    date: `${y}-${pad(dm[2])}-${pad(dm[1])}`, time: `${pad(dm[4])}:${dm[5]}`,
    ref: f(/เลขที่รายการ\s*:\s*([A-Za-z0-9][A-Za-z0-9-]*[A-Za-z0-9]|[A-Za-z0-9])/), amount, fee, bal,
    last4: from.replace(/[^0-9]/g, '').slice(-4) || null, payee, type, income,
  }
}

/** do two names look like the same payee? (letters and digits only; one contains the other, or the same first word of 3+ letters) */
export function samePayee(a, b) {
  const n = (x) => String(x || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const x = n(a), y = n(b)
  if (!x || !y) return false
  const cx = x.replace(/ /g, ''), cy = y.replace(/ /g, '')
  if (cx.length >= 3 && cy.length >= 3 && (cx.includes(cy) || cy.includes(cx))) return true
  const wx = x.split(' ')[0], wy = y.split(' ')[0]
  return wx.length >= 3 && wx === wy
}
/**
 * decide what to do with entries typed by hand that have the same account, amount and kind within a day of a bank email:
 * attach only when exactly one is there and its note looks like the same payee; otherwise the email becomes its own entry
 * marked for review (never merged or dropped silently).
 */
export function matchManual(cands, payee) {
  if (!cands.length) return { action: 'new' }
  if (cands.length === 1 && samePayee(payee, cands[0].data?.note || cands[0].data?.counterparty)) return { action: 'attach', id: cands[0].id }
  return { action: 'review', maybe: cands.map((c) => c.id).slice(0, 3) }
}

export const learnKey = (s) => (s ? String(s).toLowerCase().replace(/[0-9x*•.\-_/]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30) : null)

/** Category remembered for this payee: exact key first, then the same first word (4+ letters). */
export function guessCategory(map = {}, payee) {
  const k = learnKey(payee)
  if (!k) return null
  if (map[k]?.category) return map[k].category
  const w = k.split(' ')[0]
  if (w.length < 4) return null
  const hit = Object.entries(map).find(([key]) => key.split(' ')[0] === w)
  return hit?.[1]?.category || null
}

/** which wallet an email belongs to: the wallet mapped to the bank account's last 4 digits, else the default wallet */
export function accountFor(cfg = {}, last4 = null) {
  const m = cfg.byLast4 || {}
  return (last4 && m[last4]) || cfg.account || 'acc-cash'
}
