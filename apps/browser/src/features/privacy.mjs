// Every way a site or this browser itself could follow the person, each with its own switch. One more switch turns off all of them.
export const POINTS = [
  ['trackers', true, 'Trackers and ads', 'Requests to known trackers, analytics and ad companies.'],
  ['beacons', true, 'Reports sent in the background', 'Pings and beacons, which pages use to report what you do, also when you leave.'],
  ['cookies', true, 'Cookies from other companies', 'Only the site you opened can keep cookies.'],
  ['tags', true, 'Tags on links', 'Parts such as fbclid and utm that say who clicked what.'],
  ['referrer', true, 'The page you came from', 'Other sites get only the site\'s name.'],
  ['device', true, 'Your device\'s fingerprint', 'Pictures, sound, graphics card and processor details that make a device stand out are blurred.'],
  ['address', true, 'Your network address in calls', 'Video calls can\'t read the addresses inside your network.'],
  ['ask', true, 'Tell sites not to track', 'Sends the Global Privacy Control signal, which is binding in some places.'],
  ['scripts', false, 'All programs from other companies', 'The strongest one. Many sites will look broken until you allow them.'],
  ['forget', false, 'Site data after the last tab closes', 'Signs you out of a site when you close its last tab.'],
  ['quiet', false, 'This browser\'s own list updates', 'The only thing it sends by itself: every 4 days it gets fresh blocking lists from easylist.to. Off means older lists.'],
];
const FIRST = Object.fromEntries(POINTS.map(([k, v]) => [k, v]));
export const points = settings => ({ on: k => settings.get('point:' + k) ?? FIRST[k], all: () => POINTS.map(([k, , name, what]) => ({ k, name, what, on: settings.get('point:' + k) ?? FIRST[k] })) });

/** Runs in the page before its own code. Small, steady changes: the same inside one site until the browser restarts, different on every other site. */
export const BLUR = (seed, G = globalThis) => {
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
};

export default {
  id: 'privacy',
  start(c) {
    const p = points(c.settings), own = []; c.points = p; c.own = own; const seeds = new Map(), boot = c.random(4).readUInt32LE();
    c.seed = site => { if (!seeds.has(site)) seeds.set(site, (boot ^ [...site].reduce((h, x) => Math.imul(h ^ x.charCodeAt(0), 16777619) >>> 0, 2166136261)) >>> 0); return seeds.get(site); };
    c.noteOwn = (url, why) => { let host = url; try { host = new URL(url).host; } catch { /* keep */ } own.unshift({ host, why, at: Date.now() }); own.length = Math.min(own.length, 200); };
    c.on('close-tab', async t => { if (!p.on('forget') || t.private || t.onion || !t.url) return; const site = c.siteOf(t.url); if (!site || c.tabs().some(x => x !== t && x.space === t.space && c.siteOf(x.url) === site)) return; const s = t.view.webContents.session; for (const k of await s.cookies.get({})) { const d = k.domain.replace(/^\./, ''); if (c.siteOf('https://' + d) === site) await s.cookies.remove(`http${k.secure ? 's' : ''}://${d}${k.path}`, k.name).catch(() => {}); } await s.clearStorageData({ origin: new URL(t.url).origin }).catch(() => {}); });
    return {
      act: {
        points: () => ({ list: p.all(), own: own.slice(0, 40), all: p.all().every(x => x.on) }), point: (k, on) => { if (!(k in FIRST)) throw new Error('No such switch'); c.settings.set('point:' + k, !!on === FIRST[k] ? null : !!on); c.recheck(); },
        everyPoint: on => { for (const k in FIRST) c.settings.set('point:' + k, on ? (FIRST[k] ? null : true) : null); c.recheck(); },
      },
    };
  },
};
