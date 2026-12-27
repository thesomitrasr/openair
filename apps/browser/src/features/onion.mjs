// Opens .onion sites, and any other site through Tor, in tabs that can only use Tor. It uses the Tor that already runs on this computer: Tor Browser, or the tor service.
import net from 'node:net';
const speaks = port => new Promise(r => { const s = net.connect({ host: '127.0.0.1', port }); let t = ''; const end = x => { s.destroy(); r(x); }; s.setTimeout(1500, () => end(false)); s.on('error', () => end(false)); s.on('connect', () => s.write('GET / HTTP/1.0\r\n\r\n')); s.on('data', d => { t += d; if (/tor/i.test(t)) end(true); else if (t.length > 4000) end(false); }); s.on('close', () => end(/tor/i.test(t))); }); // Tor answers a web request on this port by saying that it is Tor
export async function findTor(ports = [9150, 9050]) { for (const p of ports) if (await speaks(p)) return p; return 0; }
export const isOnion = u => { try { return new URL(u).hostname.endsWith('.onion'); } catch { return false; } };
export default {
  id: 'onion',
  start(c) {
    let port = 0; const ports = () => (process.env.OA_TOR ? [+process.env.OA_TOR] : c.settings.get('tor:port') ? [+c.settings.get('tor:port'), 9150, 9050] : [9150, 9050]);
    c.describe(t => ({ onion: !!t.onion })); const shut = 'socks5://127.0.0.1:1'; // no Tor, no connection: never the open internet
    const rules = async s => { port = await findTor(ports()); if (s.oaTor === port && port) return port; s.oaTor = port; await s.setProxy({ mode: 'fixed_servers', proxyRules: port ? `socks5://127.0.0.1:${port}` : shut, proxyBypassRules: '<-loopback>' }); await s.closeAllConnections(); return port; };
    const NEED = 'Tor isn\'t running. Start Tor Browser and leave it open, then try again. You can get it from torproject.org.';
    return {
      session: (s, kind) => { if (kind === 'onion') s.setProxy({ mode: 'fixed_servers', proxyRules: shut, proxyBypassRules: '<-loopback>' }); },
      address: t => { const m = /^(?:https?:\/\/)?((?:[a-z0-9-]+\.)*[a-z2-7]{56}\.onion)(:\d+)?([/?#]\S*)?$/i.exec(t); if (m) return `${/^https:/i.test(t) ? 'https' : 'http'}://${m[1].toLowerCase()}${m[2] || ''}${m[3] || '/'}`; if (/^(?:https?:\/\/)?[a-z0-9-]+\.onion(\/|$)/i.test(t)) throw new Error('This .onion address isn\'t complete. A full one has 56 letters and numbers before .onion.'); return ''; },
      act: { tor: async () => ({ port: await findTor(ports()), mine: c.settings.get('tor:port') || '' }), torPort: p => c.settings.set('tor:port', +p > 0 && +p < 65536 ? +p : null), viaTor: async url => { const s = c.sessionOf('onion'); if (!await rules(s)) throw new Error(NEED); return c.newTab(url || '', { onion: true }); } },
      /** Called before a page opens anywhere. An .onion page never opens in a normal tab, where its name would leak to the internet provider. */
      before: async (url, t) => { if (t.onion) { const s = t.view.webContents.session; if (!await rules(s)) throw new Error(NEED); return false; } if (!isOnion(url)) return false; const s = c.sessionOf('onion'); if (!await rules(s)) throw new Error(NEED); c.newTab(url, { onion: true, near: t }); return true; },
    };
  },
};
