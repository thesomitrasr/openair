// Runs all the time inside the engine. The app tells it which switches hold; its own screens ask it for what they show.
import { start as startLab } from './lab-back.js'; import { start as startDev } from './dev-back.js';
let cfg = { beacons: true, scripts: false, free: [], web3: 0 }, port = null, seq = 1; const waiting = new Map(), own = browser.runtime.getURL('');
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
/** The page a request belongs to: the address in the window, not the frame's own. */
export const top = d => d.type === 'main_frame' ? d.url : d.frameAncestors?.length ? d.frameAncestors.at(-1).url : d.documentUrl || d.originUrl || '';
const near = h => /^(localhost|.*\.localhost|.*\.local|127\..*|10\..*|192\.168\..*|169\.254\..*|172\.(1[6-9]|2\d|3[01])\..*|\[.*\])$/.test(h);

browser.webRequest.onBeforeRequest.addListener(d => {
  if (d.type === 'main_frame') return {}; const at = top(d);
  if (cfg.web3) { // web3 sites come from inside the phone. No other page may reach them there, and they must not reach the home network because of it
    const to = new URL(d.url), from = d.originUrl || at, by = /^http/.test(from) ? new URL(from) : null, inner = u => u.port === String(cfg.web3) && u.hostname.startsWith('127.');
    if (by?.host !== to.host && (inner(to) || by && inner(by) && near(to.hostname))) return { cancel: true };
  }
  if (cfg.free.includes(hostOf(at))) return {};
  if (cfg.beacons && ['beacon', 'ping', 'csp_report'].includes(d.type)) { say('stopped', { host: hostOf(d.url), at }); return { cancel: true }; }
  if (cfg.scripts && d.type === 'script' && d.thirdParty) { say('stopped', { host: hostOf(d.url), at }); return { cancel: true }; }
  return {};
}, { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, ['blocking']);

/* ---- the app ---- */
const post = m => port?.postMessage({ j: JSON.stringify(m) }); // as one text: the engine can't carry mixed lists
const say = (name, data = {}) => { try { post({ name, data }); } catch { /* it is starting again */ } };
/** Asks the app to do something only it can: an exact request, a hash, a file. */
export const app = (name, data = {}) => new Promise((yes, no) => { if (!port) return no(new Error('The app is not ready. Try again.')); const id = seq++; waiting.set(id, { yes, no }); post({ id, name, data }); });
async function active() { const [t] = await browser.tabs.query({ active: true }); return t; }
const parts = {};
function connect() {
  port = browser.runtime.connectNative('app');
  port.onMessage.addListener(async got => {
    const m = JSON.parse(got.j);
    if (m.re) { const w = waiting.get(m.re); waiting.delete(m.re); if (w) m.no ? w.no(new Error(m.no)) : w.yes(m.ok); return; }
    if (m.name === 'config') { cfg = { ...cfg, ...m.data }; return; }
    try { const f = asked[m.name]; if (!f) throw new Error('Not known: ' + m.name); post({ re: m.id, ok: await f(m.data || {}) ?? null }); } catch (e) { post({ re: m.id, no: String(e?.message || e) }); }
  });
  port.onDisconnect.addListener(() => { port = null; for (const w of waiting.values()) w.no(new Error('The app closed.')); waiting.clear(); setTimeout(connect, 500); });
  say('ready');
}
/* ---- what the app asks of the open page ---- */
const READ = `(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:n=>{const p=n.parentElement;return!p||p.closest('script,style,noscript,code,pre,textarea,svg,[translate=no]')||!/\\p{L}{2}/u.test(n.data)||p.offsetParent===null&&getComputedStyle(p).position!=='fixed'?2:1}}),l=[];while(w.nextNode()&&l.length<1500)l.push(w.currentNode);if(window.__oaT)window.__oaT.l.forEach((n,i)=>n.data=window.__oaT.o[i]);window.__oaT={l,o:l.map(n=>n.data)};return l.map(n=>n.data.trim())})()`;
const inPage = async code => { const t = await active(); if (!t) throw new Error('No page is open.'); return (await browser.tabs.executeScript(t.id, { code }))[0]; };
const asked = {
  labOff: () => parts.lab.act.closed(), devOff: () => parts.dev.act.closed(),
  read: () => inPage(READ), write: ({ list }) => inPage(`(()=>{const x=window.__oaT;if(x)for(const[i,v]of ${JSON.stringify(list)}){const n=x.l[i];if(n){const o=x.o[i];n.data=/^\\s*/.exec(o)[0]+v+/\\s*$/.exec(o)[0]}}return!!x})()`), original: () => inPage('(()=>{const x=window.__oaT;if(x)x.l.forEach((n,i)=>n.data=x.o[i]);return true})()'),
};
/* ---- our own screens ---- */
export const push = (to, name, data) => browser.runtime.sendMessage({ to, name, data }).catch(() => {}); // nobody is looking
browser.runtime.onMessage.addListener((m, from) => {
  if (!m?.ask) return parts.dev?.heard(m, from); if (!from.url?.startsWith(own) || !Object.hasOwn(parts, m.ask)) return; const f = parts[m.ask].act; if (!Object.hasOwn(f, m.name)) return Promise.resolve({ no: 'Not known' });
  return (async () => { try { return { ok: await f[m.name](...m.args) ?? null }; } catch (e) { return { no: String(e?.message || e) }; } })();
});
const tools = { app, push, active, top }; parts.lab = startLab(tools); parts.dev = startDev(tools); connect();
