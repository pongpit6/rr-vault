// A fake A-Com on Web Serial for tests: echoes each command the way DMComm reports a finished exchange.
// Like the real thing it cannot close while its streams are in use, remembers picked ports, and can be pulled out.
(() => {
  const w = globalThis; w.__acomSent = []; w.__acomPicks = 0; w.__acomMode = 'ok'; // ok | nopick | busy
  let ctl, open = false; const known = [];
  const port = {
    readable: null, writable: null, getInfo: () => ({ usbVendorId: 0x2341, usbProductId: 0x8036 }),
    async open(o) {
      if (w.__acomMode === 'busy') throw new DOMException('Failed to open serial port.', 'NetworkError');
      if (open) throw new DOMException('The port is already open.', 'InvalidStateError');
      open = true; w.__acomBaud = o.baudRate; let mine;
      port.readable = new ReadableStream({ start(c) { mine = ctl = c } });
      port.writable = new WritableStream({ write(chunk) {
        const t = new TextDecoder().decode(chunk); w.__acomSent.push(t);
        for (const line of t.split('\n').filter(Boolean)) setTimeout(() => { try { mine.enqueue(new TextEncoder().encode(`got 1 ${line}\ns:${line.split('-')[1] || ''} r:FFFF\n`)) } catch { /* closed */ } }, 120);
      } });
    },
    async close() { if (port.readable?.locked || port.writable?.locked) throw new TypeError('Cannot cancel a locked stream'); open = false },
  };
  w.__acomPull = () => { ctl.error(new DOMException('The device has been lost.', 'NetworkError')) };
  w.__acomSay = (t) => ctl.enqueue(new TextEncoder().encode(t));
  w.__acomOpen = () => open;
  Object.defineProperty(navigator, 'serial', { value: {
    getPorts: async () => known.slice(),
    requestPort: async () => { w.__acomPicks++; if (w.__acomMode === 'nopick') throw new DOMException('No port selected by the user.', 'NotFoundError'); if (!known.length) known.push(port); return port },
  }, configurable: true });
})();
