/** headings are written "ENGLISH · ไทย": [English, Thai], or null when there is no English in front */
export const splitTitle = (t) => { if (typeof t !== 'string') return null; const i = t.indexOf(' · '); return i > 0 && /^[\p{Extended_Pictographic}\uFE0F ]*[A-Z][A-Za-z0-9 &'’.+/-]*$/u.test(t.slice(0, i)) ? [t.slice(0, i), t.slice(i + 3)] : null }
