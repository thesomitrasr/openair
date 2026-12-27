// Starts the Hub with a small app in a real browser and drives it over MCP. CHROME=path to Chromium, PW=folder with playwright-core.
import http from 'node:http'; import { mcp } from '../mcp-server.mjs'; import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs'; import { tmpdir } from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const dir = mkdtempSync(path.join(tmpdir(), 'hub-')), here = path.dirname(new URL(import.meta.url).pathname), H = 'http://127.0.0.1:8798';
let own, hub, browser, page, key, id = 1;
async function rpc(method, params = {}, h = {}) {
  const r = await fetch(H + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key, 'MCP-Protocol-Version': '2026-07-28', 'Mcp-Method': method, ...(params.name && { 'Mcp-Name': params.name }), ...h }, body: JSON.stringify({ jsonrpc: '2.0', id: id++, method, params: { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } } }) });
  return { status: r.status, ...(await r.json()) };
}
const call = async (name, args = {}) => { const r = await rpc('tools/call', { name, arguments: args }); return { text: r.result.content[0].text, bad: r.result.isError }; };
before(async () => {
  const answer = mcp({ name: 'own', title: 'Own', version: '1', token: 'x'.repeat(40), tools: [{ name: 'add', description: 'Add', inputSchema: { type: 'object', properties: { a: { type: 'number' }, b: { type: 'number' } } }, run: async ({ a, b }) => String(a + b) }] });
  own = http.createServer((q, s) => q.url === '/mcp' ? answer(q, s) : (s.setHeader('Content-Type', 'text/html'), s.end(`<title>Own</title><button>Hello</button><script src="${H}/openair-app.js"></script><script>OpenAir.connect('own')</script>`))).listen(8797, '127.0.0.1');
  hub = spawn(process.execPath, [path.join(here, '../hub.mjs')], { env: { ...process.env, OPENAIR_HOME: dir + '/files', OPENAIR_CONFIG: dir + '/conf', OPENAIR_APPS: path.join(here, 'apps'), OPENAIR_PORT: '8798', OPENAIR_OPEN: 'true', OWN_KEY: 'x'.repeat(40) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => hub.stdout.once('data', r)); key = readFileSync(dir + '/conf/key', 'utf8');
  const { chromium } = createRequire(process.env.PW + '/')('playwright-core');
  browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
  page = await browser.newPage(); await page.goto('http://127.0.0.1:8799/'); await page.waitForSelector('[data-openair=connected]');
});
after(async () => { await browser?.close(); hub?.kill(); own.close(); });
test('the key file is private and a wrong key, a web page and a strange host are refused', async () => {
  assert.equal(statSync(dir + '/conf/key').mode & 0o777, 0o600);
  assert.equal((await rpc('tools/list', {}, { Authorization: 'Bearer wrong' })).status, 401);
  assert.equal((await rpc('tools/list', {}, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await fetch('http://127.0.0.1:8799/__openair/files', { headers: { Origin: 'https://evil.example' } })).status, 403);
  assert.equal((await fetch('http://127.0.0.1:8799/__openair/files', { headers: { 'Sec-Fetch-Site': 'same-site' } })).status, 403);
  assert.equal((await fetch(H + '/..%2f..%2fpackage.json')).status, 404);
});
test('both the new protocol and the old handshake work', async () => {
  assert.deepEqual((await rpc('server/discover')).result.supportedVersions, ['2026-07-28']);
  const r = await (await fetch(H + '/mcp', { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25' } }) })).json();
  assert.equal(r.result.protocolVersion, '2025-11-25');
  const names = (await rpc('tools/list')).result.tools.map(t => t.name); for (const n of ['look', 'tap', 'type_text', 'notes__save_note']) assert.ok(names.includes(n), n);
});
test('look numbers the elements and never shows a secret', async () => { const l = await call('look', { app: 'notes' }); assert.match(l.text, /field "Note/); assert.match(l.text, /"PIN/); assert.doesNotMatch(l.text, /4321/); });
test('it types, chooses and taps like a person', async () => {
  let l = await call('look', { app: 'notes' }); const n = w => +new RegExp('\\[(\\d+)\\] \\S+ "' + w).exec(l.text)[1];
  l = await call('type_text', { app: 'notes', element: n('Note'), text: 'hello' }); assert.match(l.text, /= "hello"/);
  l = await call('choose', { app: 'notes', element: n('Size'), option: 'large' }); assert.ok(!l.bad, l.text);
  l = await call('tap', { app: 'notes', element: n('Add') }); assert.match(l.text, /hello Large/);
  l = await call('look', { app: 'notes' }); assert.ok((await call('type_text', { app: 'notes', element: n('PIN'), text: '1' })).bad);
});
test('the person\'s touches wait while it works, and Take control gives them back', async () => {
  await call('scroll', { app: 'notes', direction: 'up' }); await page.mouse.click(10, 300); assert.equal(await page.evaluate('touches'), 0);
  await page.getByRole('button', { name: 'Take control' }).click(); await page.mouse.click(10, 300); assert.ok(await page.evaluate('touches') > 0);
  await page.getByRole('button', { name: 'Hand back' }).click();
});
test('an app\'s own tool saves to the shared folder and never replaces a file', async () => {
  assert.equal((await call('notes__save_note', { text: 'a', name: 'n.txt' })).text, 'Saved n.txt'); assert.equal((await call('notes__save_note', { text: 'b', name: 'n.txt' })).text, 'Saved n 2.txt');
  assert.equal(readFileSync(dir + '/files/n.txt', 'utf8'), 'a'); await call('notes__save_note', { text: 'x', name: '../../out.txt' }); assert.ok(!existsSync(dir + '/out.txt'));
});
test('one app can see the others, save a file and open it there', async () => {
  const r = await page.evaluate(async () => { const l = await OpenAir.apps(); const n = await OpenAir.save('hand over.txt', new Blob(['from another app'])); const u = await (await fetch('/__openair/open', { method: 'POST', body: JSON.stringify({ app: 'notes', file: n }) })).json(); return { l, u }; });
  assert.equal(r.l[0].slug, 'notes'); const p2 = await browser.newPage(); await p2.goto(r.u.url);
  assert.equal(await p2.evaluate(() => new Promise(y => OpenAir.onOpen(async f => y(await f.text())))), 'from another app'); await p2.close();
});
test('an app with its own server and its own MCP works through the Hub, and a stranger\'s page does not', async () => {
  const names = (await rpc('tools/list')).result.tools.map(t => t.name); assert.ok(names.includes('own__add'), names.join());
  assert.equal((await call('own__add', { a: 2, b: 3 })).text, '5');
  const p2 = await browser.newPage(); await p2.goto('http://127.0.0.1:8797/'); await p2.waitForSelector('[data-openair=connected]'); assert.match((await call('look', { app: 'own' })).text, /button "Hello/); await p2.close();
  assert.equal((await fetch(H + '/bridge/own/files', { headers: { Origin: 'http://127.0.0.1:8799' } })).status, 403);
});
test('Stop ends the work and the next calls', async () => {
  await page.getByRole('button', { name: 'Stop' }).click(); await new Promise(r => setTimeout(r, 200));
  const r = await call('look', { app: 'notes' }); assert.ok(r.bad); assert.match(r.text, /pressed Stop/);
});
