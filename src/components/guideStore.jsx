/** Opening the game guide from anywhere without loading the guide itself (GameGuide.jsx is loaded on first use). */
import { create } from 'zustand'
export const useGuide = create((set) => ({ open: null, show: (to) => set({ open: to || 'start' }), close: () => set({ open: null }) }))
export function GuideBtn({ to = null, className = '' }) {
  const show = useGuide((s) => s.show)
  return <button type="button" onClick={(e) => { e.stopPropagation(); show(to) }} className={`w-5 h-5 shrink-0 grid place-items-center rounded-full border border-slate-300 text-[11px] font-bold text-slate-500 hover:bg-slate-100 ${className}`} aria-label="เปิดตำราเกม" title="ตำราเกม" data-testid={`guide-btn${to ? `-${to}` : ''}`}>?</button>
}
