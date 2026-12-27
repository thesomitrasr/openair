// Keeps the person's AI keys encrypted on this computer. The key that opens them lives in the system's own password store:
// Keychain on a Mac, Windows' data protection, or the Secret Service on Linux. Without one, a private file is used, and strong() says so.
import { execFile } from 'node:child_process'; import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto'; import { existsSync, readFileSync, writeFileSync, chmodSync, unlinkSync } from 'node:fs'; import path from 'node:path'; import { platform } from 'node:os';
const run = (c, a, input) => new Promise((y, n) => { const p = execFile(c, a, { timeout: 60000, windowsHide: true }, (e, o) => e ? n(e) : y(String(o).trim())); p.stdin?.on('error', () => {}); p.stdin?.end(input || ''); });
export function vault(dir) {
  const file = path.join(dir, 'vault'), who = ['service', 'theopenair-hub', 'dir', dir]; let key = null, kind = '';
  const good = b => { const k = Buffer.from(b || '', 'base64'); return k.length === 32 ? k : null; };
  const ps = (verb, v) => run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Add-Type -AssemblyName System.Security;$i=[Convert]::FromBase64String([Console]::In.ReadToEnd());[Convert]::ToBase64String([Security.Cryptography.ProtectedData]::${verb}($i,$null,'CurrentUser'))`], v);
  const stores = { // each gives the saved key, or saves a new one
    darwin: { get: () => run('security', ['find-generic-password', '-s', 'theopenair-hub', '-a', dir, '-w']), set: k => run('security', ['-i'], `add-generic-password -U -s theopenair-hub -a "${dir.replace(/["\\\\]/g, '\\\\$&')}" -w ${k}\n`) },
    win32: { get: async () => existsSync(file) ? ps('Unprotect', readFileSync(file, 'utf8')) : '', set: async k => writeFileSync(file, await ps('Protect', k)) },
    linux: { get: () => run('secret-tool', ['lookup', ...who]), set: k => run('secret-tool', ['store', '--label=TheOpenAir AI keys', ...who], k) },
  };
  const where = file + '.where'; let opening = null; // which of the two holds the key, so a locked store is never mistaken for an empty one
  const open = () => opening ||= find().catch(e => { opening = null; throw e; });
  async function find() {
    const s = process.env.OPENAIR_VAULT === 'file' ? null : stores[platform()], plainFile = file + '.key', known = existsSync(where) ? readFileSync(where, 'utf8') : '';
    if (known === 'system') { key = good(await s?.get().catch(() => '')); if (!key) throw Object.assign(new Error('This computer\'s password store is locked or gone. Unlock it and try again, or remove the model and add it again.'), { status: 503 }); kind = 'system'; return key; }
    if (!known && s) { try { const k = good(await s.get().catch(() => '')) || randomBytes(32); await s.set(k.toString('base64')); const back = good(await s.get()); if (back?.equals(k)) { writeFileSync(where, 'system'); kind = 'system'; return key = k; } } catch { /* no store here */ } }
    if (!existsSync(plainFile)) writeFileSync(plainFile, randomBytes(32).toString('base64'), { mode: 0o600 }); try { chmodSync(plainFile, 0o600); } catch { /* Windows */ } writeFileSync(where, 'file');
    key = good(readFileSync(plainFile, 'utf8')); kind = 'file'; if (!key) throw new Error('The key store is damaged. Remove your AI models and add them again.'); return key;
  }
  return {
    async seal(id, text) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', await open(), iv); c.setAAD(Buffer.from(id)); const e = Buffer.concat([c.update(text, 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), e]).toString('base64'); },
    async unseal(id, v) { const b = Buffer.from(v, 'base64'), d = createDecipheriv('aes-256-gcm', await open(), b.subarray(0, 12)); d.setAAD(Buffer.from(id)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); },
    /** After the last key is gone, the next one starts fresh. */
    forget() { for (const f of [where, file, file + '.key']) if (existsSync(f)) unlinkSync(f); key = opening = null; },
    async strong() { await open(); return kind === 'system'; },
  };
}
