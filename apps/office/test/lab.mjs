// Runs our readers and writers in a real browser window (Electron), for the tests.  ELECTRON=path to electron
import { chromium } from 'playwright-core'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import { build } from 'esbuild';
export async function lab() {
  const dir = fs.mkdtempSync('/tmp/oa-lab-'); await build({ entryPoints: ['test/lab-page.js'], bundle: true, outfile: dir + '/lab.js', format: 'iife', logLevel: 'error' });
  fs.writeFileSync(dir + '/index.html', '<!doctype html><meta charset=utf-8><body><script src=lab.js></script>'); fs.writeFileSync(dir + '/package.json', '{"main":"m.js"}'); fs.writeFileSync(dir + '/m.js', `const {app,BrowserWindow}=require('electron');app.whenReady().then(()=>new BrowserWindow({show:false,width:1200,height:900}).loadFile('index.html'))`);
  const port = 20000 + Math.floor(Math.random() * 20000), c = spawn('xvfb-run', ['-a', process.env.ELECTRON || process.env.HOME + '/el/electron', '--no-sandbox', '--disable-gpu', '--js-flags=--max-old-space-size=8192', '--remote-debugging-port=' + port, '--user-data-dir=' + dir + '/data', dir], { stdio: 'ignore', detached: true });
  let b; for (let i = 0; i < 60 && !b; i++) { await new Promise((r) => setTimeout(r, 250)); b = await chromium.connectOverCDP('http://127.0.0.1:' + port).catch(() => null); } if (!b) throw new Error('no browser');
  let page; for (let i = 0; i < 40 && !page; i++) { page = b.contexts()[0]?.pages()[0]; if (!page) await new Promise((r) => setTimeout(r, 250)); } await page.waitForFunction(() => window.LAB); page.on('pageerror', (e) => console.log('PAGE', e.message));
  return { page, file: (f) => fs.readFileSync(f).toString('base64'), stop: () => { try { process.kill(-c.pid); } catch { /* gone */ } } };
}
