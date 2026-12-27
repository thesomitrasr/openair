// What keeps people from being followed. Everything here is on until the person allows a site.
import { FiltersEngine, Request } from '@ghostery/adblocker';
import { getDomain, getHostname } from 'tldts';
import { readFileSync } from 'node:fs';

export const siteOf = u => { try { const h = getHostname(u) || ''; return getDomain(u, { allowPrivateDomains: true }) || h; } catch { return ''; } };
const LOCAL = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1|.*\.(local|localhost|test)$)/;
export const isLocal = u => { try { return LOCAL.test(new URL(u).hostname); } catch { return false; } };

// Parts of a link that only say who clicked it and where.
const TAGS = /^(utm_\w+|fbclid|gclid|dclid|gbraid|wbraid|msclkid|yclid|twclid|ttclid|igshid|igsh|mc_eid|mc_cid|_hsenc|_hsmi|vero_id|oly_anon_id|oly_enc_id|wickedid|s_cid|mkt_tok|ml_subscriber|ml_subscriber_hash|rb_clickid|_openstat|srsltid|li_fat_id|epik|si)$/i;
const KEEP_SI = /(^|\.)(youtube\.com|youtu\.be|spotify\.com)$/; // "si" is a share tag only there
export function cleanLink(url) {
  let u; try { u = new URL(url); } catch { return url; } if (!u.search) return url;
  const drop = [...u.searchParams.keys()].filter(k => TAGS.test(k) && (k !== 'si' || KEEP_SI.test(u.hostname))); if (!drop.length) return url;
  const parts = u.search.slice(1).split('&').filter(p => { let k = p.split('=')[0]; try { k = decodeURIComponent(k); } catch { /* keep */ } return !drop.includes(k); }); // the rest stays byte for byte
  u.search = parts.length ? '?' + parts.join('&') : ''; return u.toString();
}
const KIND = { mainFrame: 'main_frame', subFrame: 'sub_frame', stylesheet: 'stylesheet', script: 'script', image: 'image', font: 'font', object: 'object', xhr: 'xmlhttprequest', ping: 'ping', cspReport: 'csp_report', media: 'media', webSocket: 'websocket', other: 'other' };

/** `on(k)` says whether one of the privacy switches is on. In a Tor tab all of them always are. */
export function shield({ engineFile, settings, on, tabOf, onBlock, onOnion }) {
  let engine = FiltersEngine.deserialize(new Uint8Array(readFileSync(engineFile)));
  const allowed = site => settings.get('track:' + site) === true;
  // The page a request belongs to: the address in the window, not the frame's own.
  const top = d => { try { const t = d.frame?.top?.url; if (t && t !== 'about:blank') return t; } catch { /* the frame is gone */ } return tabOf(d.webContentsId)?.url || d.referrer || ''; };
  return {
    allowed, css(url) { if (allowed(siteOf(url)) || !on('trackers')) return ''; const h = getHostname(url) || '', d = getDomain(url) || ''; return engine.getCosmeticsFilters({ url, hostname: h, domain: d, getBaseRules: true, getInjectionRules: false, getExtendedRules: false }).styles || ''; },
    update(text) { const e = FiltersEngine.parse(text, { enableCompression: true }); if (e.getFilters().networkFilters.length < 20000) throw new Error('The new list looks broken, so the old one stays.'); engine = e; return e.serialize(); },
    attach(ses, kind) {
      const tor = kind === 'onion', is = k => tor || on(k);
      ses.webRequest.onBeforeRequest((d, done) => {
        const main = d.resourceType === 'mainFrame', at = main ? d.url : top(d), site = siteOf(at), free = !tor && allowed(site);
        if (!/^(https?|wss?):/.test(d.url)) return done({});
        const onion = /^\w+:\/\/([^/?#]*\.)?onion(:\d+)?([/?#]|$)/i.test(d.url); if (onion && !tor) { if (main) onOnion(d); return done({ cancel: true }); } // the name would leak to whoever looks up names
        if (main && d.url.startsWith('http://') && !onion && !isLocal(d.url) && !settings.get('http:' + siteOf(d.url))) return done({ redirectURL: 'https://' + d.url.slice(7) });
        if (!free) {
          if (is('tags') && (main || d.resourceType === 'subFrame') && d.method === 'GET') { const c = cleanLink(d.url); if (c !== d.url) return done({ redirectURL: c }); }
          if (is('beacons') && (d.resourceType === 'ping' || d.resourceType === 'cspReport')) { onBlock(d, siteOf(d.url) + ' (report)'); return done({ cancel: true }); }
          if (!main && at && is('trackers')) {
            const r = engine.match(Request.fromRawDetails({ url: d.url, sourceUrl: at, type: KIND[d.resourceType] || 'other', requestId: String(d.id), tabId: d.webContentsId || 0 }));
            if (r.redirect) { onBlock(d, siteOf(d.url)); return done({ redirectURL: r.redirect.dataUrl }); }
            if (r.match) { onBlock(d, siteOf(d.url)); return done({ cancel: true }); }
          }
          if (!main && !tor && on('scripts') && d.resourceType === 'script' && at && siteOf(d.url) !== site) { onBlock(d, siteOf(d.url)); return done({ cancel: true }); }
        }
        done({});
      });
      ses.webRequest.onBeforeSendHeaders((d, done) => {
        const h = d.requestHeaders, main = d.resourceType === 'mainFrame', at = main ? d.url : top(d), site = siteOf(at), free = !tor && allowed(site);
        if (!free) {
          if (is('ask')) { h['Sec-GPC'] = '1'; h.DNT = '1'; }
          const third = !!at && siteOf(d.url) !== site;
          if (third && is('cookies')) for (const k of Object.keys(h)) if (/^cookie$/i.test(k)) delete h[k];
          if (is('device')) for (const k of Object.keys(h)) if (/^(sec-ch-ua-(arch|bitness|model|platform-version|full-version|full-version-list|wow64|form-factors)|sec-ch-(dpr|width|viewport-\w+|device-memory|prefers-.*)|device-memory|dpr|viewport-width|downlink|ect|rtt|save-data)$/i.test(k)) delete h[k];
          if (is('referrer')) for (const k of Object.keys(h)) if (/^referer$/i.test(k) && siteOf(h[k]) !== siteOf(d.url)) { try { h[k] = new URL(h[k]).origin + '/'; } catch { delete h[k]; } }
        }
        done({ requestHeaders: h });
      });
      ses.webRequest.onHeadersReceived((d, done) => {
        const h = d.responseHeaders || {}, at = d.resourceType === 'mainFrame' ? d.url : top(d), site = siteOf(at);
        if (tor || !allowed(site)) {
          if (is('cookies') && at && siteOf(d.url) !== site) for (const k of Object.keys(h)) if (/^set-cookie$/i.test(k)) delete h[k];
          for (const k of Object.keys(h)) if (is('beacons') && /^(report-to|nel|reporting-endpoints)$/i.test(k) || is('device') && /^(accept-ch|critical-ch)$/i.test(k)) delete h[k];
        }
        done({ responseHeaders: h });
      });
    },
  };
}
