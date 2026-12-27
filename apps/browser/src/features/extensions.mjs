// Extensions from a folder on this computer. An extension can read the pages it works on, so each one is the person's own choice, and private tabs have none.
import { readFileSync, existsSync } from 'node:fs'; import path from 'node:path';
export const readManifest = dir => { const f = path.join(dir, 'manifest.json'); if (!existsSync(f)) throw new Error('This folder has no manifest.json, so it isn\'t an extension.'); const m = JSON.parse(readFileSync(f, 'utf8')); if (!m.name || !m.version) throw new Error('This extension has no name or version.'); let name = m.name; const k = /^__MSG_(.+)__$/.exec(name)?.[1]; if (k) try { const l = JSON.parse(readFileSync(path.join(dir, '_locales', m.default_locale || 'en', 'messages.json'), 'utf8')); name = Object.entries(l).find(([x]) => x.toLowerCase() === k.toLowerCase())?.[1].message || k; } catch { name = k; } return { name: String(name).slice(0, 80), version: m.version, sites: [...new Set([...(m.content_scripts || []).flatMap(x => x.matches || []), ...(m.host_permissions || []), ...(m.permissions || []).filter(x => /[:*]/.test(x))])].slice(0, 20) }; };
export default {
  id: 'extensions',
  start(c) {
    const list = () => c.settings.get('extensions') || [], live = new Map();
    const load = async (s, dir) => { const e = await s.extensions.loadExtension(dir, { allowFileAccess: false }); live.set(s.storagePath + '\n' + dir, e.id); return e; };
    return {
      session: (s, kind) => { if (kind === 'web') for (const x of list()) if (x.on) load(s, x.dir).catch(e => console.error(`${x.name}: ${e.message}`)); },
      act: {
        extensions: list,
        addExtension: async () => { const dir = await c.pickFolder('Choose the folder of the extension'); if (!dir) return null; const m = readManifest(dir), wide = m.sites.some(x => /<all_urls>|\*:\/\/\*\/|https?:\/\/\*\//.test(x)); const a = await c.sure(`Add ${m.name} ${m.version}?`, wide ? 'It can read and change what you see on every site, passwords you type included. Add it only if you trust who made it.' : `It can read and change pages on: ${m.sites.join(', ') || 'no site by itself'}.`, 'Add it'); if (!a) return null; await load(c.current().view.webContents.session, dir); c.settings.set('extensions', [...list().filter(x => x.dir !== dir), { dir, name: m.name, version: m.version, wide, on: true }]); return m.name; },
        extension: async (dir, what) => { const l = list(), x = l.find(x => x.dir === dir); if (!x) return; const s = c.current().view.webContents.session, id = live.get(s.storagePath + '\n' + dir); if (what === 'on') { await load(s, dir); x.on = true; } else { if (id) s.extensions.removeExtension(id); x.on = false; } c.settings.set('extensions', what === 'remove' ? l.filter(y => y !== x) : l); },
      },
    };
  },
};
