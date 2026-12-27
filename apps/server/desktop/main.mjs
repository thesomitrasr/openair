// TheOpenAir Server as a program of its own for trying it on a Windows, Linux or Mac computer: checks Docker, starts the server there and shows it. Own work of Timidlly.
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, session, shell } from 'electron';
import { spawn } from 'node:child_process'; import { randomBytes } from 'node:crypto'; import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import { homedir } from 'node:os';
const HERE = import.meta.dirname, NAME = 'TheOpenAir Server', VERSION = '0.1.0', DATA = process.env.OPENAIR_SERVER_DATA || path.join(homedir(), '.openair-server'), SOURCE = process.env.OPENAIR_SERVER_SOURCE || path.join(HERE, '../source'), SITE = 'http://127.0.0.1:8782', ENV = path.join(DATA, 'server.env'), DOCKER = process.env.OPENAIR_DOCKER || 'docker', DOCKER_PAGE = 'https://www.docker.com/products/docker-desktop/';
app.setName(NAME); app.setAppUserModelId('com.timidlly.openair.server'); app.setPath('userData', path.join(DATA, 'window')); app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('disable-background-networking');
// Right after Docker Desktop is installed, programs that are already open don't know its folder yet.
if (process.platform === 'win32') process.env.PATH += ';' + path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Docker\\Docker\\resources\\bin');
let win, busy = false, up = false, leaving = false; const at = f => path.join(DATA, f), page = m => win && !win.isDestroyed() && win.webContents.send('say', m);
/** Runs Docker and gives {code, text}. Lines go to the window when they should be seen. */
const docker = (args, { seen = false, limit = 30000 } = {}) => new Promise(done => {
  let text = '', p; try { p = spawn(DOCKER, args, { cwd: SOURCE, windowsHide: true, env: { ...process.env, BUILDKIT_PROGRESS: 'plain', COMPOSE_ANSI: 'never' } }); } catch (e) { return done({ code: 'missing', text: e.message }); }
  const timer = limit && setTimeout(() => p.kill(), limit), add = d => { text = (text + d).slice(-20000); if (seen) page({ line: String(d) }); }; p.stdout.on('data', add); p.stderr.on('data', add);
  p.on('error', e => { clearTimeout(timer); done({ code: e.code === 'ENOENT' ? 'missing' : 'failed', text: e.message }); }); p.on('close', code => { clearTimeout(timer); done({ code, text }); });
});
const compose = (...a) => ['compose', '-f', path.join(SOURCE, 'compose.yaml'), '--env-file', ENV, ...a], answers = () => fetch(SITE, { signal: AbortSignal.timeout(4000) }).then(r => r.status < 500, () => false);
class Stop extends Error { constructor(m, more = {}) { super(m); this.more = more; } }
/** The two secrets are made once. An earlier copy that was started with start.bat has its own, and its data opens only with those. */
async function secrets() {
  if (existsSync(ENV)) return; const old = await docker(['inspect', 'openair-server-server-1', '--format', '{{range .Config.Env}}{{println .}}{{end}}']); let db = randomBytes(32).toString('hex'), key = randomBytes(32).toString('hex');
  if (old.code === 0) { db = /^DATABASE_URL=postgres:\/\/dokploy:([0-9a-f]+)@/m.exec(old.text)?.[1] || ''; key = /^BETTER_AUTH_SECRET=([0-9a-f]+)/m.exec(old.text)?.[1] || ''; }
  else if ((await docker(['volume', 'inspect', 'openair-server_postgres'])).code === 0) db = '';
  if (!db || !key) throw new Stop('There is data of an earlier TheOpenAir Server on this computer, and this program can\'t open it. Start that copy once with its start.bat, then press Try again.');
  writeFileSync(ENV, `OPENAIR_DB_PASSWORD=${db}\nOPENAIR_SIGNIN_KEY=${key}\n`, { mode: 0o600 });
}
async function begin() {
  if (busy) return; busy = true; page({ step: 'docker', state: 'on' });
  try {
    const v = await docker(['version', '--format', '{{.Server.Os}}']);
    if (v.code === 'missing') throw new Stop('Docker Desktop is not installed. TheOpenAir Server runs your sites inside it. Install it, open it once, then press Try again.', { link: 'Get Docker Desktop' });
    if (v.code !== 0) throw new Stop('Docker Desktop is not running. Open it, wait until it says it is running, then press Try again.');
    if (!/linux/.test(v.text)) throw new Stop('Docker Desktop is set to Windows containers. Right-click its icon beside the clock, choose "Switch to Linux containers", then press Try again.');
    page({ step: 'docker', state: 'ok' }); page({ step: 'start', state: 'on' }); await secrets();
    if (!/^active/.test((await docker(['info', '--format', '{{.Swarm.LocalNodeState}}'])).text.trim())) { const s = await docker(['swarm', 'init', '--advertise-addr', '127.0.0.1']); if (s.code !== 0) throw new Stop('Docker could not get ready to run your sites. ' + s.text.slice(-300)); }
    const made = existsSync(at('made')) && readFileSync(at('made'), 'utf8') === VERSION && (await docker(['image', 'inspect', 'openair/server:latest'])).code === 0; page({ first: !made });
    const r = await docker(compose('up', '-d', ...(made ? [] : ['--build'])), { seen: true, limit: 0 }); if (r.code !== 0) throw new Stop('The server did not start. The lines below say why.', { open: true }); writeFileSync(at('made'), VERSION);
    page({ step: 'start', state: 'ok' }); page({ step: 'open', state: 'on' }); let ok = false; for (let i = 0; i < 90 && !(ok = await answers()); i++) await new Promise(r => setTimeout(r, 2000)); if (!ok) throw new Stop('The server started but doesn\'t answer yet. Press Try again in a minute.');
    up = true; win.loadURL(SITE);
  } catch (e) { page({ stop: e.message, ...e.more }); } finally { busy = false; }
}
function open() {
  const dark = nativeTheme.shouldUseDarkColors; win = new BrowserWindow({ width: 1320, height: 860, minWidth: 360, minHeight: 480, title: NAME, icon: path.join(HERE, 'icon.png'), backgroundColor: dark ? '#071814' : '#F4F6F5', webPreferences: { preload: path.join(HERE, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } });
  if (process.platform !== 'darwin') win.removeMenu();
  const ours = u => u.startsWith(SITE + '/') || u === SITE, out = u => { if (/^(https?|mailto):/i.test(u)) shell.openExternal(u); };
  win.webContents.setWindowOpenHandler(({ url }) => { if (ours(url)) win.loadURL(url); else out(url); return { action: 'deny' }; }); win.webContents.on('will-navigate', (e, url) => { if (!ours(url)) { e.preventDefault(); out(url); } });
  win.on('close', e => { if (leaving) return; if (!up) { if (busy && dialog.showMessageBoxSync(win, { type: 'question', buttons: ['Close', 'Stay'], defaultId: 1, cancelId: 1, message: 'It is still getting ready. Close anyway?' }) === 1) e.preventDefault(); return; }
    const a = dialog.showMessageBoxSync(win, { type: 'question', buttons: ['Keep it running', 'Stop it', 'Stay here'], defaultId: 0, cancelId: 2, message: 'Keep the server running after this window closes?', detail: 'Your sites and databases run in Docker either way. "Stop it" stops only this control screen.' }); if (a === 2) return e.preventDefault(); if (a === 1) { e.preventDefault(); leaving = true; win.hide(); docker(compose('stop'), { limit: 60000 }).then(() => app.quit()); } });
  win.loadFile(path.join(HERE, 'page.html')); win.webContents.once('did-finish-load', begin);
}
const mine = e => e.senderFrame?.url.startsWith('file:'); ipcMain.on('again', e => mine(e) && begin()); ipcMain.on('docker', e => mine(e) && shell.openExternal(DOCKER_PAGE));
/** Shows this app in TheOpenAir Hub, as every TheOpenAir app does when it starts. Its tools are in the source's own openair.app.json. */
function joinHub() {
  if (!app.isPackaged || process.env.OPENAIR_APPS) return; try {
    const d = path.join(process.env.OPENAIR_CONFIG || path.join(homedir(), '.config', 'openair-hub'), 'apps', 'server'); mkdirSync(d, { recursive: true, mode: 0o700 }); copyFileSync(path.join(HERE, 'icon.png'), path.join(d, 'icon.png'));
    const { url, ...a } = JSON.parse(readFileSync(path.join(SOURCE, 'openair.app.json'), 'utf8')); writeFileSync(path.join(d, 'openair.app.json'), JSON.stringify({ ...a, icon: 'icon.png', run: [process.execPath] }));
  } catch (e) { console.error('The Hub was not told: ' + e.message); }
}
if (!app.requestSingleInstanceLock()) app.quit();
else { app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } }); app.on('window-all-closed', () => leaving || app.quit());
  app.whenReady().then(() => { mkdirSync(DATA, { recursive: true, mode: 0o700 }); Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null); session.defaultSession.setSpellCheckerEnabled(false);
    const may = (what, from) => /^(clipboard-read|clipboard-sanitized-write|fullscreen)$/.test(what) && String(from || '').startsWith(SITE); session.defaultSession.setPermissionRequestHandler((c, what, yes, d) => yes(may(what, d.requestingUrl))); session.defaultSession.setPermissionCheckHandler((c, what, from) => may(what, from)); joinHub(); open(); });
}
