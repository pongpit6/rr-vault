/**
 * A-Com link for Digital Gate (owner 21 Dec 2026: use every ACom Wiki function inside LifeQuest, without opening the site).
 * Same transports as ACom Wiki (acomwiki.mintmaker.net) and the DMComm project (github.com/dmcomm, MIT):
 *  - USB (A-Com / PCom): Web Serial at 9600 baud, one DigiROM command per line, replies read line by line
 *  - BTCom: Bluetooth LE UART service, writes in 20-byte chunks, replies by notification
 *  - WiFiCom: wificom.dev API (send_digirom, last_output polled every 2 s) with the player's OWN application id and key
 * BTCom/WiFiCom can resend the last command every 4 s (some devices need the code to be waiting when they connect).
 * The command lists themselves are private data (dg_game.packs 'acom/devices.json'), not in this file.
 */
export const BAUD = 9600
export const BLE = { service: '6e400001-b5a3-f393-e0a9-e50e24dcca9e', rx: '6e400002-b5a3-f393-e0a9-e50e24dcca9e', tx: '6e400003-b5a3-f393-e0a9-e50e24dcca9e', chunk: 20 }
export const REPEAT_MS = 4000
export const WIFI_POLL_MS = 2000
export const WIFI_API = 'https://wificom.dev/api/v2/application'
const WIFI_KEY = 'lq.dg.wificom' // { apiKey, appUuid } on this device only

export const support = () => ({
  usb: typeof navigator !== 'undefined' && 'serial' in navigator,
  bt: typeof navigator !== 'undefined' && !!navigator.bluetooth,
  wifi: true,
})

/** a DigiROM looks like V1-0000, C1-..., X2-...@..., with optional '-' separated packets; we only trim and upper-case */
export const cleanCode = (s) => String(s || '').trim().replace(/\s+/g, '').replace(/^([a-z0-9]+)-/i, (m) => m.toUpperCase())
export const looksLikeCode = (s) => /^[A-Z0-9]{1,3}[0-9]?(-[0-9A-Fa-f@^#~+!?xX-]+)+$/.test(cleanCode(s))

export const wifiConfig = () => { try { return JSON.parse(localStorage.getItem(WIFI_KEY) || '{}') } catch { return {} } }
export const saveWifiConfig = (c) => { try { localStorage.setItem(WIFI_KEY, JSON.stringify({ apiKey: String(c.apiKey || '').trim(), appUuid: String(c.appUuid || '').trim() })) } catch { /* private mode */ } }

/** listen only: nothing is sent to the toy. One command for each kind of prong signal (DMComm). `I` asks the link itself for its version. */
export const LISTEN = [['V0', 'จอขาวดำ'], ['C0', 'จอสี (Color)'], ['X0', 'Pendulum X']]
/** ports the owner has already picked for this site: no chooser is needed for them again */
export const knownPorts = async () => { try { return support().usb ? await navigator.serial.getPorts() : [] } catch { return [] } }
const hex = (n) => (n == null ? '????' : n.toString(16).padStart(4, '0').toUpperCase())
export const portName = (p) => { const i = p?.getInfo?.() || {}; return i.usbVendorId == null ? 'พอร์ตอนุกรม' : `USB ${hex(i.usbVendorId)}:${hex(i.usbProductId)}` }
/** what to tell the owner when the USB link fails, in plain words */
export const usbHelp = (e) => {
  if (e?.name === 'NotFoundError') return 'ยังไม่ได้เลือกพอร์ต ถ้าหน้าต่างเลือกพอร์ตไม่ขึ้น ให้เปิดหน้านี้ใน Chrome หรือ Edge บน PC ถ้าขึ้นแต่รายการว่าง ลองเปลี่ยนสาย USB เป็นเส้นที่ส่งข้อมูลได้ แล้วเสียบใหม่'
  if (e?.name === 'NetworkError' || e?.name === 'InvalidStateError') return 'เปิดพอร์ตไม่ได้ อาจมีโปรแกรมหรือแท็บอื่นใช้ A-Com อยู่ ปิดตัวนั้นก่อนแล้วกดใหม่'
  if (e?.name === 'SecurityError') return 'เบราว์เซอร์ไม่อนุญาตให้หน้านี้ใช้ USB ตรวจสิทธิ์ "พอร์ตอนุกรม" ของเว็บนี้'
  return e?.message || String(e)
}

/**
 * One link at a time. onLog({ dir: 'in'|'out'|'sys'|'err', text, via, at }) receives everything for the monitor.
 * Returns { connect(kind), disconnect(), send(code, { repeat }), stopRepeat(), state() }.
 */
export function createLink(onLog = () => {}) {
  let kind = null, port = null, writer = null, reader = null, pipes = [], bt = null, rxChar = null, txChar = null
  let repeatTimer = null, repeatBusy = false, pollTimer = null, lastSig = '', sent = 0
  const log = (dir, text, extra = {}) => onLog({ dir, text: String(text), via: kind, at: Date.now(), ...extra })

  async function readUsb() {
    let buf = '', idle = false // while it listens it says 't' (nothing yet) every few seconds: once is enough
    const got = (l) => { const t = l.trim(); if (!t) return; if (t === 't') { if (idle) return; idle = true } else idle = false; log('in', t) }
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        buf += value
        const lines = buf.split(/\r?\n/); buf = lines.pop()
        lines.forEach(got)
      }
    } catch (e) { if (kind === 'usb') log('err', 'USB: ' + (e.message || e)) }
    if (buf.trim()) log('in', buf.trim())
    if (kind === 'usb') { log('sys', 'A-Com หลุดจาก USB'); await api.disconnect() } // pulled out: say so, never stay "connected"
  }

  async function wifiReq(endpoint, body) {
    const r = await fetch(`${WIFI_API}/${endpoint}`, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    let j = {}; try { j = await r.json() } catch { /* empty */ }
    if (!r.ok) throw new Error(j.error || j.message || `WiFiCom ${r.status}`)
    return j
  }
  async function wifiPoll(check) {
    const c = wifiConfig()
    try {
      const r = await wifiReq('last_output', { api_key: c.apiKey, application_uuid: c.appUuid })
      if (check) log('sys', `WiFiCom ออนไลน์ล่าสุด ${r.last_online_ago_seconds ?? '?'} วินาทีที่แล้ว`)
      if (r.last_output) { const sig = r.last_code_sent_at + '|' + r.last_output; if (sig !== lastSig) { lastSig = sig; log('in', r.last_output) } }
      return true
    } catch (e) { log('err', 'WiFiCom: ' + e.message); return false }
  }

  async function write(code, again) {
    if (kind === 'usb') { await writer.write(code + '\n') }
    else if (kind === 'bt') { const b = new TextEncoder().encode(code + '\n'); for (let i = 0; i < b.length; i += BLE.chunk) await rxChar.writeValue(b.slice(i, i + BLE.chunk)) }
    else if (kind === 'wifi') { const c = wifiConfig(); await wifiReq('send_digirom', { api_key: c.apiKey, application_uuid: c.appUuid, comment: 'Sent from LifeQuest Digital Gate', digirom: code }); if (!again) lastSig = '' }
    else throw new Error('ยังไม่ได้เชื่อมต่อ')
    sent++; log('out', code, { again: !!again })
  }

  const api = {
    state: () => ({ kind, sent, repeating: !!repeatTimer }),
    async connect(k, { pick = false } = {}) {
      await api.disconnect()
      if (k === 'usb') {
        if (!support().usb) throw new Error('เบราว์เซอร์นี้ต่อ USB ไม่ได้ ใช้ Chrome หรือ Edge บน PC')
        const known = pick ? [] : await knownPorts()
        const chosen = known.length === 1 ? known[0] : await navigator.serial.requestPort()
        await chosen.open({ baudRate: BAUD }); port = chosen
        const enc = new TextEncoderStream(); const up = enc.readable.pipeTo(port.writable).catch(() => {}); writer = enc.writable.getWriter()
        const dec = new TextDecoderStream(); const down = port.readable.pipeTo(dec.writable).catch(() => {}); pipes = [up, down]; reader = dec.readable.getReader()
        kind = 'usb'; log('sys', `เชื่อมแล้ว · ${portName(port)} · 9600`); readUsb()
      } else if (k === 'bt') {
        if (!support().bt) throw new Error('เบราว์เซอร์นี้ใช้ Bluetooth ไม่ได้')
        bt = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: [BLE.service] })
        bt.addEventListener('gattserverdisconnected', () => { if (kind === 'bt') { log('sys', 'BTCom หลุดการเชื่อมต่อ'); api.stopRepeat(); kind = null } })
        const srv = await (await bt.gatt.connect()).getPrimaryService(BLE.service)
        rxChar = await srv.getCharacteristic(BLE.rx)
        try { txChar = await srv.getCharacteristic(BLE.tx); await txChar.startNotifications(); txChar.addEventListener('characteristicvaluechanged', (e) => log('in', new TextDecoder().decode(e.target.value).trim())) } catch { log('sys', 'BTCom นี้ไม่ส่งข้อมูลกลับ (ส่งได้อย่างเดียว)') }
        kind = 'bt'; log('sys', 'เชื่อม BTCom แล้ว')
      } else if (k === 'wifi') {
        const c = wifiConfig(); if (!c.apiKey || !c.appUuid) throw new Error('ใส่ API key และ Application ID ของ WiFiCom ก่อน')
        kind = 'wifi'; log('sys', 'กำลังตรวจ WiFiCom…')
        if (!(await wifiPoll(true))) { kind = null; throw new Error('ต่อ WiFiCom ไม่ได้') }
        pollTimer = setInterval(() => wifiPoll(false), WIFI_POLL_MS)
      } else throw new Error('ไม่รู้จักช่องทาง ' + k)
    },
    async disconnect() {
      api.stopRepeat(); clearInterval(pollTimer); pollTimer = null
      const was = kind; kind = null
      try { await reader?.cancel() } catch { /* closed */ }
      // both pipes must end before the port can close, or the next connect finds it still open
      try { await writer?.close() } catch { /* closed */ }
      await Promise.race([Promise.all(pipes), new Promise((ok) => setTimeout(ok, 1500))]); pipes = []
      try { await port?.close() } catch { /* closed */ }
      try { bt?.gatt?.connected && bt.gatt.disconnect() } catch { /* closed */ }
      port = writer = reader = bt = rxChar = txChar = null
      if (was) onLog({ dir: 'sys', text: 'ตัดการเชื่อมต่อแล้ว', via: was, at: Date.now() })
    },
    /** send one command; repeat=true resends every 4 s on BTCom/WiFiCom (as ACom Wiki) until stopRepeat or another send */
    async send(raw, { repeat = false } = {}) {
      const code = cleanCode(raw); if (!code) return
      api.stopRepeat()
      await write(code, false)
      if (repeat && (kind === 'bt' || kind === 'wifi')) {
        repeatTimer = setInterval(async () => { if (repeatBusy || !kind) return; repeatBusy = true; try { await write(code, true) } catch (e) { log('err', e.message) } finally { repeatBusy = false } }, REPEAT_MS)
        log('sys', `ส่งซ้ำทุก ${REPEAT_MS / 1000} วินาที`)
      }
    },
    stopRepeat() { if (repeatTimer) { clearInterval(repeatTimer); repeatTimer = null } },
  }
  return api
}
