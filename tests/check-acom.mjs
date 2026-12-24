// A-Com USB link: connect, talk, disconnect, connect again without a new pick, pulled out, busy port, nothing picked.
import './dg_fakeserial.js'
import { createLink, usbHelp } from '../src/lib/dg/acom.js'
let bad = 0, n = 0; const ok = (t, c, x = '') => { n++; if (!c) { bad++; console.log('FAIL', t, x) } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), log = [], link = createLink((m) => log.push(m)), w = globalThis
const texts = (d) => log.filter((m) => m.dir === d).map((m) => m.text)
w.__acomMode = 'nopick'; let e = await link.connect('usb').catch((x) => x)
ok('nothing picked is said in words', e?.name === 'NotFoundError' && /ยังไม่ได้เลือกพอร์ต/.test(usbHelp(e))); ok('not connected', link.state().kind === null)
w.__acomMode = 'ok'; await link.connect('usb'); ok('connected', link.state().kind === 'usb' && w.__acomBaud === 9600); ok('the port is named', texts('sys').some((t) => t.includes('2341:8036')))
await link.send('v1-0000'); await wait(250); ok('sent', w.__acomSent.join('') === 'V1-0000\n', w.__acomSent); ok('answer line by line', texts('in').join('|') === 'got 1 V1-0000|s:0000 r:FFFF', texts('in'))
await link.disconnect(); ok('port really closed', !w.__acomOpen()); const picks = w.__acomPicks
await link.connect('usb'); ok('second connect asks nothing', link.state().kind === 'usb' && w.__acomPicks === picks)
await link.send('V1-0000'); await wait(250); ok('talks after reconnect', texts('in').length === 4)
{ const k = texts('in').length; w.__acomSay('t\nt\nt\nr:1234\nt\n'); await wait(60); ok('waiting is said once', texts('in').slice(k).join('|') === 't|r:1234|t', texts('in').slice(k)) }
w.__acomPull(); await wait(100); ok('pulled out is noticed', link.state().kind === null && texts('sys').includes('A-Com หลุดจาก USB'), texts('sys'))
await link.disconnect(); w.__acomMode = 'busy'; e = await link.connect('usb').catch((x) => x); ok('busy port is said in words', /โปรแกรมหรือแท็บอื่น/.test(usbHelp(e)), e)
w.__acomMode = 'ok'; await link.connect('usb', { pick: true }); ok('pick another port', w.__acomPicks === picks + 1 && link.state().kind === 'usb'); await link.disconnect()
console.log(`acom: ${n - bad}/${n}`); process.exit(bad ? 1 : 0)
