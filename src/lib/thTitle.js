/** "ENERGY · พลังกายและมานา" → "พลังกายและมานา": theme ก drops the small English labels in front of Thai card titles */
export const thTitle = (t) => { if (typeof t !== 'string') return t; const i = t.indexOf(' · '); return i > 0 && /^[A-Z0-9 &'.-]+$/.test(t.slice(0, i)) ? t.slice(i + 3) : t }
