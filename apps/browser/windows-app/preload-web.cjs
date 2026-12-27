// Runs before each page and frame, apart from the page's own code. It asks the browser which privacy switches hold here, and notices login forms.
const { contextBridge, ipcRenderer } = require('electron');
const BLUR = seed => { const BLUR = (seed, G = globalThis) => {
  const mark = Symbol.for('oa'); if (!G.HTMLCanvasElement || G.HTMLCanvasElement.prototype.toDataURL[mark]) return; // done already
  let n = seed >>> 0; const rnd = () => { n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) >>> 0; }, again = () => { n = seed >>> 0; };
  const names = new WeakMap(), real = G.Function.prototype.toString, as = (f, was) => { names.set(f, real.call(was)); try { Object.defineProperty(f, 'name', { value: was.name, configurable: true }); Object.defineProperty(f, 'length', { value: was.length, configurable: true }); } catch { /* fine */ } return f; };
  const wrap = (o, k, make) => { const d = o && Object.getOwnPropertyDescriptor(o, k); if (d && typeof d.value === 'function') Object.defineProperty(o, k, { ...d, value: as(make(d.value), d.value) }); }, give = (o, k, v) => { const d = o && Object.getOwnPropertyDescriptor(o, k); if (d?.get) Object.defineProperty(o, k, { ...d, get: as(function () { d.get.call(this); return v; }, d.get) }); };
  wrap(G.Function.prototype, 'toString', was => function toString() { return names.get(this) || was.call(this); });
  const speck = d => { again(); const c = Math.min(40, Math.ceil(d.length / 400)); for (let i = 0; i < c; i++) { const at = rnd() % (d.length >> 2) * 4, ch = rnd() % 3; if (d[at + 3]) d[at + ch] ^= 1; } };
  const C = G.CanvasRenderingContext2D?.prototype, H = G.HTMLCanvasElement?.prototype; let get, put; if (C) { get = C.getImageData; put = C.putImageData; }
  const blurred = c => { try { if (!c.width || !c.height || c.width * c.height > 4e6) return c; const o = G.document.createElement('canvas'); o.width = c.width; o.height = c.height; const x = o.getContext('2d'); x.drawImage(c, 0, 0); const d = get.call(x, 0, 0, o.width, o.height); speck(d.data); put.call(x, d, 0, 0); return o; } catch { return c; } };
  wrap(C, 'getImageData', was => function (...a) { const d = was.apply(this, a); speck(d.data); return d; }); wrap(H, 'toDataURL', was => function (...a) { return was.apply(blurred(this), a); }); wrap(H, 'toBlob', was => function (...a) { return was.apply(blurred(this), a); });
  for (const L of [G.WebGLRenderingContext, G.WebGL2RenderingContext]) { wrap(L?.prototype, 'getParameter', was => function (p) { return p === 37445 ? 'Google Inc.' : p === 37446 ? 'ANGLE (Generic)' : was.call(this, p); }); wrap(L?.prototype, 'readPixels', was => function (...a) { const r = was.apply(this, a), d = a[6]; if (d?.length) speck(d); return r; }); }
  wrap(G.AudioBuffer?.prototype, 'getChannelData', was => { const seen = new WeakMap(); return function (i) { const d = was.call(this, i), s = seen.get(this) || new Set(); if (!s.has(i)) { s.add(i); seen.set(this, s); again(); for (let j = 0; j < Math.min(60, d.length); j++) { const at = rnd() % d.length; d[at] += d[at] * 1e-7 * (rnd() % 9 - 4); } } return d; }; });
  wrap(G.AnalyserNode?.prototype, 'getFloatFrequencyData', was => function (d) { was.call(this, d); again(); for (let j = 0; j < 20 && d.length; j++) d[rnd() % d.length] += (rnd() % 9 - 4) * 1e-4; });
  give(G.Navigator.prototype, 'hardwareConcurrency', 4); give(G.Navigator.prototype, 'deviceMemory', 8); for (const k of ['connection', 'getBattery']) try { delete G.Navigator.prototype[k]; } catch { /* fine */ }
  wrap(G.NavigatorUAData?.prototype, 'getHighEntropyValues', () => async function () { return this.toJSON(); });
  Object.defineProperty(H.toDataURL, mark, { value: true });
  const inner = w => { try { if (w && w.HTMLCanvasElement) BLUR(seed, w); } catch { /* another site's frame */ } }, F = G.HTMLIFrameElement?.prototype; // a fresh empty frame would show the true picture
  for (const k of ['contentWindow', 'contentDocument']) { const d = F && Object.getOwnPropertyDescriptor(F, k); if (d?.get) Object.defineProperty(F, k, { ...d, get: as(function () { const v = d.get.call(this); inner(k === 'contentWindow' ? v : v?.defaultView); return v; }, d.get) }); }
}; BLUR(seed); };
const top_ = window === window.top; let R = {}; try { R = ipcRenderer.sendSync('rules', location.href, top_) || {}; } catch { /* the browser is closing */ }
try {
  if (R.ask) contextBridge.executeInMainWorld({ func: () => { try { Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true, configurable: true, enumerable: true }); } catch { /* already there */ } } });
  if (R.blur !== undefined) contextBridge.executeInMainWorld({ func: BLUR, args: [R.blur] });
} catch { /* an old page */ }
if (top_ && /^https?:/.test(location.href) && R.forms) {
  const see = e => e.offsetParent !== null && !e.disabled, tell = (n, d) => ipcRenderer.send('page', n, d); let was = '', held = null, due = null;
  const look = () => { due = null; const p = [...document.querySelectorAll('input[type=password]')].some(see), d = [...document.querySelectorAll('input:not([type=password])')].filter(e => see(e) && /mail|phone|tel|street|address|city|zip|postal|pin.?code/i.test([e.autocomplete, e.name, e.id, e.type].join())).length > 1, now = `${p}${d}`; if (now !== was) { was = now; tell('page-form', { pass: p, details: d }); } if (held && !p) send(); };
  const soon = () => { due ||= setTimeout(look, 400); }, send = () => { if (held && Date.now() - held.at < 30000) { const { at, ...x } = held; tell('page-login', x); } held = null; };
  const hold = () => { const all = [...document.querySelectorAll('input')], p = all.filter(e => e.type === 'password' && e.value).at(-1); if (!p) return; const u = all.slice(0, all.findIndex(e => e.type === 'password')).reverse().find(e => /^(text|email|tel)$/.test(e.type) && e.value); held = { user: u ? u.value : '', pass: p.value, url: location.href, at: Date.now() }; soon(); }; // kept only until the form is gone, which means the login worked
  addEventListener('submit', e => e.isTrusted && hold(), true); addEventListener('click', e => e.isTrusted && e.target.closest?.('button,[type=submit],[role=button]') && hold(), true); addEventListener('keydown', e => e.isTrusted && e.key === 'Enter' && e.target.matches?.('input') && hold(), true); addEventListener('pagehide', send);
  addEventListener('DOMContentLoaded', () => { look(); new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'type'] }); });
}
