// Runs before each page and frame, apart from the page's own code. It asks the browser which privacy switches hold here, and notices login forms.
const { contextBridge, ipcRenderer } = require('electron');
const BLUR = __BLUR__;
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
