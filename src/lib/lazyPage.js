/** React.lazy for whole pages: an app that was open during a new release asks for files that no longer exist, so reload once and try again. */
import { lazy } from 'react'
const KEY = 'vault:reload-at'
export function lazyPage(load) {
  const page = lazy(() => load().catch((e) => {
    let at = 0; try { at = Number(sessionStorage.getItem(KEY)) || 0 } catch { /* private mode */ }
    if (navigator.onLine === false || Date.now() - at < 60_000) throw e
    try { sessionStorage.setItem(KEY, String(Date.now())) } catch { /* private mode */ }
    location.reload(); return new Promise(() => {})
  }))
  page.preload = () => load().catch(() => {})
  return page
}
