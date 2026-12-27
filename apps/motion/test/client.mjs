// Starts a packed app and talks to it the way the assistant does: over MCP, with the key.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
export async function start(appDir, { size = '1180x760', files = [], folder, env = {}, electron = process.env.ELECTRON } = {}) {
  const data = fs.mkdtempSync('/tmp/oa-data-'); const args = ['-a', '-s', '-screen 0 1400x1000x24', electron, '--no-sandbox', ...(env.GPU ? env.GPU.split(' ') : ['--disable-gpu']), appDir, ...files];
  const c = spawn('xvfb-run', args, { env: { ...process.env, OPENAIR_DATA: data, OPENAIR_SIZE: size, OPENAIR_HOME: folder || data + '/folder', ...env }, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  let log = ''; c.stdout.on('data', d => log += d); c.stderr.on('data', d => log += d);
  let url, key; for (let i = 0; i < 100 && !url; i++) { await new Promise(r => setTimeout(r, 150)); try { url = fs.readFileSync(data + '/address', 'utf8'); key = fs.readFileSync(data + '/agent-key', 'utf8'); } catch {} }
  if (!url) { try { process.kill(-c.pid); } catch {} throw new Error('did not start: ' + log.slice(-1500)); }
  let id = 0; const rpc = async (method, params, k = key) => { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + k }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) }); return { status: r.status, body: await r.json().catch(() => null) }; };
  const call = async (name, args = {}) => { const { body } = await rpc('tools/call', { name, arguments: args }); const x = body.result; if (!x) throw new Error(JSON.stringify(body)); if (x.isError) throw new Error(x.content[0].text); const img = x.content.find(y => y.type === 'image'); if (img) return Buffer.from(img.data, 'base64'); const t = x.content[0].text; try { return JSON.parse(t); } catch { return t; } };
  for (let i = 0; i < 60; i++) { try { await call('look'); break; } catch (e) { await new Promise(r => setTimeout(r, 200)); } }
  return { url, key, rpc, call, data, folder: folder || data + '/folder', log: () => log, shot: async f => { fs.writeFileSync(f, await call('screenshot')); }, stop: () => { try { process.kill(-c.pid, 'SIGTERM'); } catch {} } };
}
export const wait = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, bad = 0; export function ok(name, cond, extra = '') { cond ? pass++ : bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)))); }
export function end() { console.log(`\n${pass} passed, ${bad} failed`); process.exit(bad ? 1 : 0); }
