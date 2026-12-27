// Starts everything TheOpenAir Meet needs on one Windows computer, without Docker: the database, the call server,
// the server behind the pages, the front door and, when picked, the captions helper. No packages needed.
import { spawn, execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs'; import net from 'node:net'; import os from 'node:os'; import path from 'node:path';

const secret = () => randomBytes(32).toString('hex'), pause = ms => new Promise(r => setTimeout(r, ms));
export const PORTS = { gateway: 8783, wifi: 8443, backend: 8793, db: 8794, calls: 7880, callsTcp: 7881, callsUdp: 7882, captions: 8795 };

/** The address of this computer in the home network. */
export function homeAddress(list = os.networkInterfaces()) {
  const all = Object.entries(list).flatMap(([name, a]) => (a || []).filter(x => x.family === 'IPv4' && !x.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address)).map(x => ({ name, address: x.address })));
  // Docker, WSL and virtual machines have private addresses too, which no phone can reach.
  return (all.find(a => !/vethernet|wsl|docker|virtual|vmware|hyper-v|tailscale|zerotier|^br-|^veth/i.test(a.name)) || {}).address || '';
}
/** Secrets of this computer's own server: made once, kept in the person's own folder. */
export function secrets(data) {
  const f = path.join(data, 'server.json');
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const s = { setup: secret().slice(0, 12), token: secret(), django: secret(), db: secret(), calls: secret() };
  fs.mkdirSync(data, { recursive: true }); fs.writeFileSync(f, JSON.stringify(s), { mode: 0o600 }); return s;
}
const portFree = p => new Promise(done => { const s = net.createServer().once('error', () => done(false)).once('listening', () => s.close(() => done(true))).listen(p, '127.0.0.1'); });

/**
 * root: the folder with openair/ and src/. runtime: the folder with py, pg, livekit, py-site and agents-site.
 * run(file, args): how to start a program, so that a test can put something in front of it.
 * options: { wifi, speech: {url, key, model, name}, ai: {url, key, model, name} }
 */
export async function start({ root, runtime, data, options = {}, node = process.execPath, log = () => {}, step = () => {}, exe = '.exe', run = spawn, file = p => p }) {
  const s = secrets(data), at = (...p) => file(path.join(runtime, ...p)), here = (...p) => file(path.join(root, ...p)), kids = [];
  const wifi = options.wifi ? options.address || homeAddress() : '', out = fs.createWriteStream(path.join(data, 'log.txt'), { flags: 'w' });
  const windows = process.platform === 'win32', kill = (pid, only = []) => new Promise(r => windows ? execFile('taskkill', ['/PID', String(pid), '/T', '/F', ...only], { windowsHide: true }, r) : r(process.kill(pid)));
  // After a crash or a power cut, parts of the last run can still be there. Only a program with the same name is ours.
  const left = path.join(data, 'running.json'), dbFolder = path.join(data, 'database'), db = p => at('pg/bin', p + exe);
  try { for (const { pid, name } of JSON.parse(fs.readFileSync(left, 'utf8'))) if (windows) await kill(pid, ['/FI', `IMAGENAME eq ${name}`]); fs.rmSync(left); } catch { /* it closed well */ }
  if (fs.existsSync(path.join(dbFolder, 'postmaster.pid'))) await new Promise(r => run(db('pg_ctl'), ['stop', '-m', 'fast', '-w', '-t', '20', '-D', file(dbFolder)], { env: process.env, stdio: 'ignore', windowsHide: true }).on('exit', r).on('error', r));
  const taken = []; for (const [name, p] of Object.entries(PORTS)) if (!['callsUdp', 'wifi', 'captions'].includes(name) && !await portFree(p)) taken.push(p);
  if (taken.length) throw new Error(`Another program uses the port ${taken.join(' and ')}. Close it, or restart the computer, then open this app again.`);

  const settings = Object.fromEntries(fs.readFileSync(path.join(root, 'openair/app.env'), 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
  const speech = options.speech || {}, ai = options.ai || {}, hosts = ['localhost', '127.0.0.1', wifi].filter(Boolean).join(',');
  const env = {
    ...process.env, ...settings, PYTHONUTF8: '1', PYTHONNOUSERSITE: '1', PYTHONPATH: '', PYTHONHOME: '',
    DJANGO_CONFIGURATION: 'OpenAirDesktop', DJANGO_SECRET_KEY: s.django, DJANGO_DATA_DIR: file(path.join(data, 'files')), DJANGO_ALLOWED_HOSTS: hosts, PUBLIC_HOSTS: hosts, OPENAIR_HTTPS: 'False', OPENAIR_SETUP_CODE: s.setup, OPENAIR_MEET_TOKEN: s.token,
    DB_HOST: '127.0.0.1', DB_PORT: PORTS.db, DB_NAME: 'postgres', DB_USER: 'openair', DB_PASSWORD: s.db, PGPASSWORD: s.db,
    LIVEKIT_API_KEY: 'openair', LIVEKIT_API_SECRET: s.calls, LIVEKIT_KEYS: `openair: ${s.calls}`, LIVEKIT_API_URL: `http://127.0.0.1:${PORTS.calls}`, LIVEKIT_INTERNAL_URL: `http://127.0.0.1:${PORTS.calls}`,
    BACKEND_PORT: PORTS.backend, BACKEND_URL: `http://127.0.0.1:${PORTS.backend}`, PORT: PORTS.gateway, OPENAIR_HUB: 'http://127.0.0.1:8770',
    SPEECH_URL: speech.url || '', SPEECH_KEY: speech.key || '', SPEECH_MODEL: speech.model || '', SPEECH_NAME: speech.name || '', AI_URL: ai.url || '', AI_KEY: ai.key || '', AI_MODEL: ai.model || '', AI_NAME: ai.name || '', CAPTIONS_PORT: PORTS.captions,
  };
  let stopping = false, failed; const broke = new Promise((_, no) => { failed = no; }); broke.catch(() => {});
  /** A program that keeps running. When it stops by itself, so does the app. */
  const keep = (name, cmd, args, extra = {}) => {
    const k = run(cmd, args, { env: { ...env, ...extra.env }, cwd: extra.cwd, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    const say = d => { out.write(`[${name}] ${d}`); log(name, String(d)); };
    k.stdout.on('data', say); k.stderr.on('data', say); k.on('error', e => failed(e));
    k.on('exit', code => { k.over = true; if (!stopping && !extra.mayEnd) failed(new Error(`${name} stopped (${code}).`)); });
    kids.push(k); k.file = path.basename(cmd); fs.writeFileSync(left, JSON.stringify(kids.filter(x => x.pid && !x.over).map(x => ({ pid: x.pid, name: x.file })))); return k;
  };
  const once = (name, cmd, args, extra = {}) => new Promise((ok, no) => {
    const k = run(cmd, args, { env: { ...env, ...extra.env }, cwd: extra.cwd, stdio: extra.stdio || ['pipe', 'pipe', 'pipe'], windowsHide: true }); let last = '';
    for (const o of [k.stdout, k.stderr]) o?.on('data', d => { last = (last + d).slice(-1500); out.write(`[${name}] ${d}`); });
    k.on('error', no); k.on('exit', code => code === 0 ? ok(last) : no(new Error(`${name} did not work: ${last.trim().split('\n').pop() || code}`)));
  });
  const until = async (name, test, seconds = 60) => { for (let i = 0; i < seconds * 4; i++) { if (await test()) return; await pause(250); } throw new Error(`${name} does not answer.`); };
  const answers = url => fetch(url, { signal: AbortSignal.timeout(2000) }).then(r => r.status < 500, () => false);

  const python = at('py', 'python' + exe), pg = db;
  const backend = { cwd: path.join(root, 'src/backend'), env: { PYTHONPATH: [at('py-site'), here('src/backend')].join(exe ? ';' : ':') } };
  // pg_ctl gives the database fewer rights than an administrator has, which it insists on.
  const pgCtl = (...a) => once('database', pg('pg_ctl'), [...a, '-D', file(dbFolder), '-w', '-l', file(path.join(data, 'database.log'))], { stdio: 'ignore' });
  const stop = async () => {
    if (stopping) return; stopping = true;
    for (const k of kids.reverse()) if (!k.over) { k.stdin?.destroy(); await kill(k.pid); }
    if (fs.existsSync(path.join(dbFolder, 'postmaster.pid'))) await pgCtl('stop', '-m', 'fast').catch(() => {});
    fs.rmSync(left, { force: true }); out.end();
  };
  try {
    await Promise.race([broke, (async () => {
      step('Opening the database');
      if (!fs.existsSync(path.join(dbFolder, 'PG_VERSION'))) {
        fs.rmSync(dbFolder, { recursive: true, force: true }); const pw = path.join(data, 'first'); fs.writeFileSync(pw, s.db, { mode: 0o600 });
        try { await once('database', pg('initdb'), ['-D', file(dbFolder), '-U', 'openair', '-A', 'scram-sha-256', '--pwfile', file(pw), '-E', 'UTF8', '--no-locale']); } finally { fs.rmSync(pw, { force: true }); }
      }
      await pgCtl('start', '-o', `-p ${PORTS.db} -h 127.0.0.1`);
      step('Getting the server ready');
      const manage = here('src/backend/manage.py');
      await once('server', python, [manage, 'migrate', '--noinput'], backend);
      if (!fs.existsSync(path.join(data, 'files/static'))) await once('server', python, [manage, 'collectstatic', '--noinput'], backend);
      const cert = path.join(data, 'wifi');
      if (wifi && (!fs.existsSync(path.join(cert, 'cert.pem')) || fs.readFileSync(path.join(cert, 'address'), 'utf8') !== wifi || Date.now() - fs.statSync(path.join(cert, 'cert.pem')).mtimeMs > 300 * 864e5))
        await once('certificate', python, [here('openair/desktop/certificate.py'), wifi, file(cert)], backend);
      step('Starting the calls');
      const rtc = `{tcp_port: ${PORTS.callsTcp}, udp_port: ${PORTS.callsUdp}, use_external_ip: false, enable_loopback_candidate: true${wifi ? '' : ', ips: {includes: [127.0.0.1/32]}'}}`;
      keep('calls', at('livekit', 'livekit-server' + exe), ['--bind', '127.0.0.1', ...(wifi ? ['--bind', wifi] : []), '--node-ip', wifi || '127.0.0.1', '--config-body', `{port: ${PORTS.calls}, rtc: ${rtc}, webhook: {api_key: openair, urls: ['http://127.0.0.1:${PORTS.backend}/api/v1.0/rooms/webhooks-livekit/']}}`]);
      keep('server', python, [here('openair/desktop/serve.py')], backend);
      keep('front door', node, [path.join(root, 'openair/gateway.mjs')], { env: { ELECTRON_RUN_AS_NODE: '1', ...(wifi && { HTTPS_HOST: wifi, HTTPS_PORT: PORTS.wifi, HTTPS_CERT: path.join(cert, 'cert.pem'), HTTPS_KEY: path.join(cert, 'key.pem') }) } });
      await until('The call server', () => answers(`http://127.0.0.1:${PORTS.calls}/`));
      await until('The server', () => answers(`http://127.0.0.1:${PORTS.gateway}/api/v1.0/config/`));
      // Captions are extra: a call goes on without them.
      if (speech.url) keep('captions', python, [here('src/agents/multi_user_transcriber.py'), 'start'], { cwd: path.join(root, 'src/agents'), mayEnd: true, env: { PYTHONPATH: at('agents-site'), LIVEKIT_URL: `ws://127.0.0.1:${PORTS.calls}` } });
    })()]);
  } catch (e) { await stop(); throw e; }
  const needsPerson = await fetch(`http://127.0.0.1:${PORTS.gateway}/api/v1.0/openair/sign-in/`).then(r => r.json()).then(j => j.needs_first_person, () => false);
  const url = wifi ? `https://${wifi}:${PORTS.wifi}` : `http://localhost:${PORTS.gateway}`;
  return { url, wifi, stop, broke, first: needsPerson ? `${url}/sign-in#setup=${s.setup}` : `${url}/`, cert: wifi ? fs.readFileSync(path.join(data, 'wifi/cert.pem'), 'utf8') : '' };
}
