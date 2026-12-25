/**
 * A heading of the game: English in front, what it means in small Thai letters behind (owner, 25 Dec 2026). "HUNT · ล่าอัตโนมัติ" is split at
 * the first dot; a heading without English in front is shown as it is.
 */
import { splitTitle } from '../lib/thTitle'

export const En = ({ t, th, children }) => <span className="en-t"><span lang="en">{t}</span>{(th || children) && <small>{th || children}</small>}</span>
export function EnTitle({ t }) { const s = splitTitle(t); return s ? <En t={s[0]} th={s[1]} /> : t }
