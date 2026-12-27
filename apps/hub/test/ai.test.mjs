// The AI models part: adding, keeping keys safe, running for an app. Fake AI servers stand in for real ones.
import http from 'node:http'; import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import { spawn } from 'node:child_process'; import { mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs'; import { tmpdir } from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const dir = mkdtempSync(path.join(tmpdir(), 'hubai-')), here = path.dirname(new URL(import.meta.url).pathname), H = 'http://127.0.0.1:8796', KEY = 'sk-secret-do-not-leak-1234567890'; let hub, fake, claude, browser, page, seen = [], out = '', slow = false, closed = 0;
const body = q => new Promise(r => { let s = ''; q.on('data', d => s += d); q.on('end', () => r(s ? JSON.parse(s) : {})); });
const api = (p, b) => fetch(H + '/api/ai' + p, b && { method: 'POST', body: JSON.stringify(b) }).then(async r => ({ s: r.status, j: await r.text().then(t => { try { return JSON.parse(t); } catch { return t; } }) }));
before(async () => {
  fake = http.createServer(async (q, s) => { const b = await body(q); seen.push({ url: q.url, auth: q.headers.authorization, b }); if (q.url.endsWith('/models')) return s.end(JSON.stringify({ data: [{ id: 'tiny' }, { id: 'big' }] })); if (q.headers.authorization === 'Bearer bad') { s.statusCode = 401; return s.end('{}'); }
    if (b.tools) { s.setHeader('Content-Type', 'application/json'); return s.end(JSON.stringify({ choices: [{ message: { tool_calls: [{ id: 't' }] } }] })); }
    s.setHeader('Content-Type', 'text/event-stream'); s.on('close', () => closed++); for (const t of ['Nam', 'aste ', 'दुनिया']) { s.write(`data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`); await new Promise(r => setTimeout(r, slow ? 1500 : 20)); } s.end('data: [DONE]\n\n'); }).listen(8794, '127.0.0.1');
  claude = http.createServer(async (q, s) => { const b = await body(q); seen.push({ claude: true, key: q.headers['x-api-key'] || (q.headers.authorization || '').slice(7), b }); s.setHeader('Content-Type', 'text/event-stream'); const e = (t, d) => s.write(`event: ${t}\ndata: ${JSON.stringify({ type: t, ...d })}\n\n`);
    e('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: b.model, content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } }); e('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }); e('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Hola' } }); e('content_block_stop', { index: 0 }); e('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 1 } }); e('message_stop', {}); s.end(); }).listen(8793, '127.0.0.1');
  hub = spawn(process.execPath, [path.join(here, '../hub.mjs')], { env: { ...process.env, OPENAIR_VAULT: 'file', OPENAIR_TEST_CLAUDE: 'http://127.0.0.1:8793', OPENAIR_HOME: dir + '/files', OPENAIR_CONFIG: dir + '/conf', OPENAIR_APPS: path.join(here, 'apps'), OPENAIR_PORT: '8796', OPENAIR_OPEN: 'true' }, stdio: ['ignore', 'pipe', 'pipe'] }); hub.stdout.on('data', d => out += d); hub.stderr.on('data', d => out += d); await new Promise(r => hub.stdout.once('data', r));
  const { chromium } = createRequire(process.env.PW + '/')('playwright-core'); browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] }); page = await browser.newPage(); await page.goto('http://127.0.0.1:8799/'); await page.waitForSelector('[data-openair=connected]');
});
after(async () => { await browser?.close(); hub?.kill(); fake.close(); claude.close(); });
const ask = o => page.evaluate(async o => { const p = []; try { const r = await OpenAir.ai(o, t => p.push(t)); return { ...r, p }; } catch (e) { return { bad: e.message }; } }, o);
test('with no model an app is told so and carries on', async () => { assert.equal((await page.evaluate(() => OpenAir.aiInfo())).ready, false); assert.match((await ask({ prompt: 'hi' })).bad, /No AI model is set/); });
let mine, online;
test('a model is added on the Hub\'s own page', async () => {
  const p = await browser.newPage({ colorScheme: 'light', viewport: { width: 390, height: 800 } }); await p.goto(H + '/'); await p.click('#aib'); await p.selectOption('[name=kind]', 'other'); await p.fill('[name=base]', 'http://127.0.0.1:8794/v1'); await p.fill('[name=key]', KEY); await p.locator('[name=key]').blur(); await p.waitForSelector('#ainames option', { state: 'attached' }); assert.ok(!await p.locator('[name=kind]').evaluate(e => e.form.scrollWidth > e.form.clientWidth + 1));
  await p.fill('[name=model]', 'tiny'); await p.click('#aiform button:text("Add")'); await p.waitForSelector('#ailist li'); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/ai.png' }); await p.click('#ailist button:text("Test")'); await p.waitForFunction(() => /Namaste/.test(document.getElementById('toast').textContent)); await p.close();
  const s = (await api('')).j; mine = s.list[0]; assert.equal(s.main, mine.id); assert.equal(mine.hasKey, true);
});
test('an app gets the answer in pieces and never the key', async () => {
  const r = await ask({ system: 'Translate to Hindi.', prompt: 'hello world' }); assert.equal(r.text, 'Namaste दुनिया'); assert.deepEqual(r.p, ['Nam', 'aste ', 'दुनिया']); assert.equal(seen.at(-1).auth, 'Bearer ' + KEY); assert.equal(seen.at(-1).b.messages[0].role, 'system');
  assert.match((await page.evaluate(() => OpenAir.aiInfo())).says, /Nothing leaves/);
});
test('the key is encrypted on disk, private, and shown nowhere', async () => {
  for (const f of readdirSync(dir + '/conf')) if (statSync(dir + '/conf/' + f).isFile()) { assert.ok(!readFileSync(dir + '/conf/' + f, 'utf8').includes(KEY), f); if (/key|models/.test(f)) assert.equal(statSync(dir + '/conf/' + f).mode & 0o77, 0, f); }
  assert.ok(!JSON.stringify([(await api('')).j, await (await fetch(H + '/api/state')).json()]).includes('sk-secret')); assert.ok(!out.includes('sk-secret'));
});
test('a website, a plain http server on the internet and a key in the address are refused', async () => {
  assert.equal((await fetch(H + '/api/ai', { headers: { Origin: 'https://evil.example' } })).status, 403); assert.equal((await fetch(H + '/api/ai/add', { method: 'POST', body: '{}', headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
  for (const base of ['http://example.com/v1', 'https://user:pw@example.com/v1', 'file:///etc/passwd']) assert.equal((await api('/add', { kind: 'other', base, model: 'x' })).s, 400, base); assert.equal((await api('/add', { kind: 'claude' })).s, 400);
});
test('each app can have its own model, Claude\'s own format included, and an online one says so', async () => {
  online = (await api('/add', { kind: 'claude', key: 'ck' })).j; await api('/choose', { app: 'notes', id: online.id }); assert.match((await page.evaluate(() => OpenAir.aiInfo())).says, /leaves this device/);
  assert.equal((await ask({ messages: [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }], images: [{ type: 'image/png', data: 'iVBORw0KGgo=' }] })).text, 'Hola'); const c = seen.at(-1); assert.equal(c.key, 'ck'); assert.equal(c.b.messages[2].content[0].type, 'image'); assert.equal(c.b.messages.length, 3);
  await api('/choose', { app: 'notes', id: 'none' }); assert.match((await ask({ prompt: 'x' })).bad, /No AI model/); await api('/choose', { app: 'notes', id: '' });
});
test('a wrong key gives a plain message', async () => { const m = (await api('/add', { kind: 'other', name: 'Bad one', base: 'http://127.0.0.1:8794/v1', model: 'tiny', key: 'bad' })).j; await api('/choose', { app: 'notes', id: m.id }); assert.equal((await ask({ prompt: 'x' })).bad, 'Bad one did not accept the key.'); await api('/remove', { id: m.id }); assert.equal((await ask({ prompt: 'x' })).text, 'Namaste दुनिया'); });
test('the person\'s own agent can be the model', async () => {
  const k = readFileSync(dir + '/conf/key', 'utf8'), rpc = (name, args) => fetch(H + '/mcp', { method: 'POST', headers: { Authorization: 'Bearer ' + k }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }).then(r => r.json()).then(r => r.result.content[0].text);
  const m = (await api('/add', { kind: 'agent' })).j; await api('/choose', { app: 'notes', id: m.id }); const w = rpc('wait_for_request', {}), r = ask({ prompt: 'translate cat' }), t = await w; assert.match(t, /translate cat/); await rpc('answer_request', { id: /Request (\w+)/.exec(t)[1], text: 'billi' }); assert.equal((await r).text, 'billi'); await api('/remove', { id: m.id });
});
test('Stop ends an answer and the AI server is let go', async () => { slow = true; const n = closed, r = ask({ prompt: 'long' }); await new Promise(r => setTimeout(r, 500)); await fetch(H + '/api/stop', { method: 'POST' }); assert.equal((await r).bad, 'Stopped'); slow = false; await new Promise(r => setTimeout(r, 1700)); assert.ok(closed > n); });
test('an app\'s own server can use the OpenAI format with the AI key only', async () => {
  const k = readFileSync(dir + '/conf/ai-key', 'utf8'), go = (key, b) => fetch(H + '/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: JSON.stringify(b) }); assert.equal((await go('no', {})).status, 401);
  assert.ok((await (await go(k, { model: 'notes', stream: false, tools: [{}], messages: [{ role: 'user', content: 'x' }] })).json()).choices[0].message.tool_calls); assert.match(await (await go(k, { model: 'notes', stream: true, messages: [{ role: 'user', content: 'x' }] })).text(), /दुनिया/);
  await api('/choose', { app: 'notes', id: online.id }); assert.equal((await (await go(k, { model: 'notes', messages: [{ role: 'user', content: 'x' }] })).json()).choices[0].message.content, 'Hola'); await api('/choose', { app: 'notes', id: '' }); assert.equal((await fetch(H + '/mcp', { method: 'POST', headers: { Authorization: 'Bearer ' + k }, body: '{}' })).status, 401);
});
test('when the last key is removed nothing of it stays', async () => { for (const m of (await api('')).j.list) await api('/remove', { id: m.id }); assert.deepEqual(readdirSync(dir + '/conf').filter(f => /vault/.test(f)), []); });
