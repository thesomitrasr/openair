// A real call between two browsers, run by an agent over MCP. Needs a running app and Playwright with Chromium:
//   OPENAIR_MEET_TOKEN=... EMAIL=... PASSWORD=... [CHROMIUM=/path] node openair/test-call.mjs [http://localhost:8783]
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.argv[2] || 'http://localhost:8783', { OPENAIR_MEET_TOKEN: token, EMAIL, PASSWORD, CHROMIUM } = process.env;
let n = 0;
const rpc = (method, params, key = token, extra = {}) => fetch(base + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key, ...extra }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method, params }) });
const call = async (name, args = {}) => { const { result: r } = await (await rpc('tools/call', { name, arguments: args })).json(); return { failed: r.isError, text: r.content[0].text }; };
const ok = async (name, args) => { const r = await call(name, args); assert(!r.failed, `${name}: ${r.text}`); console.log('ok', name); return r.text; };

assert.equal((await rpc('tools/list', {}, 'wrong')).status, 401);
assert.equal((await rpc('tools/list', {}, token, { Origin: 'https://example.com' })).status, 403);
const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
try {
  const permissions = ['camera', 'microphone'];
  const owner = await (await browser.newContext({ permissions })).newPage(), guest = await (await browser.newContext({ permissions, viewport: { width: 360, height: 780 } })).newPage();
  await owner.goto(base + '/sign-in');
  await owner.getByLabel('Email').fill(EMAIL); await owner.getByLabel('Password').fill(PASSWORD);
  await owner.getByRole('button', { name: 'Sign in' }).click(); await owner.waitForURL(base + '/');
  await owner.waitForSelector('html[data-openair=connected]', { state: 'attached' });
  await guest.goto(base);
  assert.equal(await guest.evaluate(() => fetch('/__openair/events').then(r => r.status)), 403, 'a guest page must not be controlled');

  const quiet = JSON.parse(await ok('start_meeting'));
  assert.equal(quiet.camera + quiet.microphone, 'offoff', 'nothing is on unless asked for');
  await guest.goto(quiet.link); await guest.getByRole('textbox').first().fill('Ravi');
  await guest.getByRole('button', { name: /^Join/ }).last().click();
  await ok('set_camera', { on: true }); await ok('set_microphone', { on: true });
  await ok('raise_hand', { up: true }); await ok('send_message', { text: 'Hello from the test' });
  const plays = () => { const v = [...document.querySelectorAll('video')].filter(v => v.videoWidth && v.currentTime > 0); const a = [...document.querySelectorAll('audio')].filter(a => a.currentTime > 0); return v.length >= 2 && a.length >= 1; };
  await guest.waitForFunction(plays, null, { timeout: 15_000 }); await owner.waitForFunction(plays, null, { timeout: 15_000 });
  console.log('ok sound and picture both ways');
  const status = JSON.parse(await ok('meeting_status'));
  assert.equal(status.others_in_the_meeting[0].name, 'Ravi'); assert(status.hand_raised);
  assert(JSON.parse(await ok('read_messages')).messages.some(m => m.text === 'Hello from the test'));
  const button = /\[(\d+)\] button "Open the chat"/.exec(await ok('look'));
  assert.match(await ok('tap', { element: +button[1] }), /Hello from the test/);
  await owner.evaluate(() => { for (const e of document.documentElement.children) e.shadowRoot?.getElementById('s')?.click(); });
  await owner.waitForTimeout(300);
  assert.match((await call('set_camera', { on: false })).text, /pressed Stop/); console.log('ok Stop');
} finally { await browser.close(); }
