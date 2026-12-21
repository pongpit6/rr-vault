// A fake A-Com on Web Serial for tests: echoes each command the way DMComm reports a finished exchange.
(() => {
  window.__acomSent = [];
  let ctl;
  const readable = new ReadableStream({ start(c) { ctl = c } });
  const writable = new WritableStream({ write(chunk) {
    const t = new TextDecoder().decode(chunk); window.__acomSent.push(t);
    for (const line of t.split('\n').filter(Boolean)) setTimeout(() => ctl.enqueue(new TextEncoder().encode(`got 1 ${line}\ns:${line.split('-')[1] || ''} r:FFFF\n`)), 120);
  } });
  const port = { async open(o) { window.__acomBaud = o.baudRate }, readable, writable, async close() {} };
  Object.defineProperty(navigator, 'serial', { value: { requestPort: async () => port }, configurable: true });
})();
