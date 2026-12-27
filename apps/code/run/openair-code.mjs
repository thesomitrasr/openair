#!/usr/bin/env node
// Starts TheOpenAir Code and opens it in the browser. Own work of Timidlly.
// openair-code [folder or file]   --no-open: only show the address   --port 8780
import { spawn } from 'node:child_process'; import { randomBytes } from 'node:crypto'; import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'; import { homedir, platform } from 'node:os'; import path from 'node:path';
const here = import.meta.dirname, args = process.argv.slice(2), take = n => { const i = args.indexOf(n); return i < 0 ? '' : args.splice(i, 2)[1]; }, flag = n => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1); };
const port = +take('--port') || +process.env.PORT || 8780, quiet = flag('--no-open'), target = args.find(a => !a.startsWith('-'));
const data = process.env.OPENAIR_CODE_DATA || path.join(homedir(), '.openair-code'); mkdirSync(data, { recursive: true, mode: 0o700 });
const key = name => { const f = path.join(data, name); if (!existsSync(f)) writeFileSync(f, randomBytes(32).toString('base64url'), { mode: 0o600 }); return readFileSync(f, 'utf8').trim(); };
const door = key('window.key'), assistant = key('assistant.key'), folder = path.resolve(target || process.cwd());
if (!existsSync(folder)) { console.error('There is no such folder: ' + folder); process.exit(1); }
const dir = statSync(folder).isDirectory() ? folder : path.dirname(folder), url = `http://127.0.0.1:${port}/?tkn=${door}&folder=${encodeURIComponent(dir)}`;
const show = () => { console.log(`TheOpenAir Code is open. The link works for you only, so keep it to yourself:\n${url}`); if (quiet) return; const how = platform() === 'darwin' ? ['open', url] : platform() === 'win32' ? ['explorer.exe', url] : ['xdg-open', url]; const p = spawn(how[0], [how[1]], { stdio: 'ignore', detached: true }); p.on('error', () => { }); p.unref(); };
const running = await fetch(`http://127.0.0.1:${port}/version`).then(r => r.ok, () => false);
if (running) { show(); process.exit(0); }
const node = [path.join(here, 'node'), path.join(here, 'node.exe')].find(existsSync) || process.execPath;
const p = spawn(node, [path.join(here, 'out/server-main.js'), '--host', '127.0.0.1', '--port', String(port), '--connection-token-file', path.join(data, 'window.key'), '--accept-server-license-terms', '--server-data-dir', data, '--telemetry-level', 'off'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, OPENAIR_CODE_MCP_KEY: assistant, OPENAIR_CODE_MCP_PORT: String(port + 15) } });
let up = false; p.stdout.on('data', d => { if (!up && /listening on|started/i.test(d)) { up = true; show(); } });
p.on('exit', c => process.exit(c ?? 1)); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => p.kill());
