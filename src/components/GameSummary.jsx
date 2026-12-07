/** W13 (GPT UX review): a one-line game status on Home, high on the screen; tapping opens the game. Existing cards stay. */
export function GameSummaryStrip({ rpg, onOpen }) {
  if (!rpg?.wallet) return null
  const f = rpg.farm || {}, w = rpg.weekly || {}
  const ready = [
    rpg.collectReady && 'เก็บรายได้เมือง',
    (w.requests || []).some((r) => !f.requests?.[r.id] && (f.bag?.[r.k] || 0) >= r.qty) && 'ส่งของให้พ่อค้า',
    w.hunt && f.thunt?.id !== w.hunt.id && 'คดีล่าสมบัติ',
    w.scout && f.scout?.id !== w.scout.id && 'สัตว์เลี้ยงสำรวจ',
    !rpg.town?.policy && 'เลือกนโยบายเมือง',
  ].filter(Boolean)
  return (
    <button onClick={onOpen} data-testid="home-game-summary" className="w-full card px-4 py-2.5 flex items-center gap-3 text-left active:scale-[.99] transition">
      <span className="text-xl">⚔️</span>
      <span className="flex-1 min-w-0 text-xs">
        <span className="font-semibold text-sm">เกม · Lv {rpg.level}</span>
        <span className="text-slate-500"> · พลังกาย {rpg.staminaLeft ?? 0} · {Math.round(rpg.wallet.fiat).toLocaleString()} FIAT · {rpg.wallet.gold} GOLD</span>
        <span className="block truncate text-emerald-700">{ready.length ? `พร้อมทำ: ${ready.join(' · ')}` : 'วันนี้ไม่มีอะไรค้าง'}</span>
      </span>
    </button>
  )
}
