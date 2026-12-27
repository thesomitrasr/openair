import { test } from 'node:test'; import assert from 'node:assert/strict'; import { mkdtempSync, readFileSync, readdirSync } from 'node:fs'; import { tmpdir } from 'node:os'; import path from 'node:path';
import { start } from '../server.mjs'; import { fakes, png } from './fakes.mjs'; import { facets, networks, check } from '../lib/networks.mjs'; import { picture } from '../lib/pictures.mjs';
const fresh = () => mkdtempSync(path.join(tmpdir(), 'oas-')), T = '123456:' + 'A'.repeat(35);
async function open(o = {}) {
  const net = fakes(), dir = o.dir || fresh(), s = await start({ dir, port: 0, net, timer: false, ...o }), base = s.url.slice(0, -1); let cookie = '';
  const call = async (p, b, h = {}) => { const r = await fetch(base + p, b === undefined ? { headers: { cookie, ...h } } : { method: 'POST', headers: { origin: base, cookie, 'content-type': 'application/json', ...h }, body: Buffer.isBuffer(b) ? b : JSON.stringify(b) }); const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; return { status: r.status, body: await r.json().catch(() => null) }; };
  const join = async (network, values) => { const r = await call('/api/accounts', { network, values }); assert.equal(r.status, 200, r.body.error); return r.body; };
  const wait = async id => { for (let i = 0; i < 100; i++) { const p = s.store.post(id); if (p.state !== 'sending' && p.state !== 'scheduled') return p; await new Promise(r => setTimeout(r, 10)); } return s.store.post(id); };
  return { ...s, net, dir, base, call, join, wait, bsky: () => join('bluesky', { handle: '@asha.bsky.social', password: 'good-pass' }), masto: () => join('mastodon', { server: 'social.example', token: 'tok' }), tele: () => join('telegram', { token: T, chat: '@ashanews' }) };
}

test('one post goes to every kind of network, with pictures', async () => {
  const a = await open(); const acc = [await a.bsky(), await a.masto(), await a.tele(), await a.join('discord', { hook: 'https://discord.com/api/webhooks/12/abc' }), await a.join('facebook', { token: 'pagetok' })];
  const f = (await a.call('/api/files?name=cat.png', png)).body; assert.equal(f.type, 'image/png');
  const p = (await a.call('/api/posts/now', { text: 'Hello #world from @leo.bsky.social https://example.com.', targets: acc.map(x => ({ account: x.id })), files: [{ id: f.id, alt: 'A cat' }] })).body, d = await a.wait(p.id);
  assert.equal(d.state, 'done', JSON.stringify(d.targets)); assert.ok(d.targets.every(t => t.link.startsWith('https://')));
  const rec = a.net.posted('createRecord')[0].body.record; assert.equal(rec.facets.length, 3); assert.equal(rec.embed.images[0].alt, 'A cat'); assert.deepEqual(rec.embed.images[0].aspectRatio, { width: 1, height: 1 });
  assert.equal(a.net.posted('/api/v1/statuses')[0].body.media_ids[0], '7'); assert.equal(a.net.posted('sendPhoto').length, 1); await a.close();
});
test('Bluesky marks are counted in bytes', () => { const s = 'नमस्ते 👋 https://a.example/x, #दिवाली', f = facets(s), b = Buffer.from(s); assert.equal(b.subarray(f[0].index.byteStart, f[0].index.byteEnd).toString(), 'https://a.example/x'); assert.equal(b.subarray(f[1].index.byteStart, f[1].index.byteEnd).toString(), '#दिवाली'); });
test('a planned post waits for its time, goes once, and late ones are never sent', async () => {
  const a = await open(), t = await a.tele(), at = Date.now() + 3600e3, p = (await a.call('/api/posts', { text: 'Later', at, state: 'scheduled', targets: [{ account: t.id }] })).body;
  await a.send.tick(at - 1000); assert.equal(a.net.posted('sendMessage').length, 0);
  await Promise.all([a.send.tick(at + 1000), a.send.tick(at + 1000)]); await a.send.tick(at + 2000); assert.equal(a.net.posted('sendMessage').length, 1); assert.equal(a.store.post(p.id).state, 'done');
  const q = (await a.call('/api/posts', { text: 'Old', at, state: 'scheduled', targets: [{ account: t.id }] })).body; await a.send.tick(at + 2 * 3600e3); assert.equal(a.store.post(q.id).state, 'missed'); assert.equal(a.net.posted('sendMessage').length, 1); await a.close();
});
test('trouble: tries again only when nothing can have been posted', async () => {
  const a = await open(), t = await a.tele(), m = await a.masto(), at = Date.now();
  const lost = Object.assign(new TypeError('fetch failed'), { cause: { code: 'UND_ERR_SOCKET' } }), down = Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } });
  a.net.rules.push(['sendMessage', lost]); const p = (await a.call('/api/posts/now', { text: 'One', targets: [{ account: t.id }] })).body; assert.equal((await a.wait(p.id)).targets[0].state, 'unsure'); await a.send.tick(at + 1e6); assert.equal(a.net.posted('sendMessage').length, 1);
  a.net.rules.push(['sendMessage', down]); const q = (await a.call('/api/posts/now', { text: 'Two', targets: [{ account: t.id }] })).body; await new Promise(r => setTimeout(r, 80)); assert.equal(a.store.post(q.id).targets[0].state, 'waiting'); a.store.run('UPDATE targets SET next=0'); await a.send.tick(); assert.equal(a.store.post(q.id).state, 'done'); assert.equal(a.net.posted('sendMessage').length, 3);
  a.net.rules.push(['/api/v1/statuses', lost]); const r = (await a.call('/api/posts/now', { text: 'Three', targets: [{ account: m.id }] })).body; await new Promise(r => setTimeout(r, 80)); a.store.run('UPDATE targets SET next=0'); await a.send.tick(); const k = a.net.posted('/api/v1/statuses'); assert.equal(k.length, 2); assert.equal(k[0].key, k[1].key); assert.equal(a.store.post(r.id).state, 'done');
  a.net.rules.push(['/api/v1/statuses', new Response('{"error":"The access token was revoked"}', { status: 401 })]); const s = (await a.call('/api/posts/now', { text: 'Four', targets: [{ account: m.id }, { account: t.id }] })).body; assert.equal((await a.wait(s.id)).state, 'partly'); assert.match(a.store.accounts().find(x => x.id === m.id).problem, /Connect the account again/); await a.close();
});
test('stopping in the middle of a send never sends twice', async () => {
  const a = await open(), t = await a.tele(), p = a.store.savePost({ text: 'x', state: 'scheduled', at: Date.now(), targets: [{ account: t.id }] }); a.store.run(`UPDATE posts SET state='sending'`); a.store.run(`UPDATE targets SET state='sending'`); await a.close();
  const b = await open({ dir: a.dir }); await b.send.tick(); assert.equal(b.net.seen.length, 0); assert.equal(b.store.post(p).targets[0].state, 'unsure'); await b.close();
});
test('what doesn\'t fit is told before it is planned', async () => {
  const a = await open(), b = await a.bsky(), i = await a.join('instagram', { handle: '@asha' });
  const r = await a.call('/api/posts', { text: 'x'.repeat(301), at: Date.now() + 1e6, state: 'scheduled', targets: [{ account: b.id }, { account: i.id }] }); assert.equal(r.status, 400); assert.match(r.body.error, /1 characters too long for Bluesky/); assert.match(r.body.error, /Instagram needs a picture/);
  assert.equal((await a.call('/api/posts', { text: 'x', at: Date.now() - 1e6, state: 'scheduled', targets: [{ account: b.id }] })).status, 400); assert.equal(check(networks.mastodon, 'https://' + 'a'.repeat(600), []).length, 0); assert.equal(check(networks.bluesky, '👩‍👩‍👧‍👦'.repeat(300), []).length, 0); await a.close();
});
test('networks shared by hand wait for the person', async () => { const a = await open(), w = await a.join('whatsapp', { handle: 'Me' }), p = (await a.call('/api/posts/now', { text: 'Hi', targets: [{ account: w.id }] })).body, d = await a.wait(p.id); assert.equal(d.state, 'partly'); assert.equal(d.targets[0].state, 'hand'); await a.call('/api/posts/shared', { id: p.id, account: w.id }); assert.equal(a.store.post(p.id).state, 'done'); assert.equal(a.net.seen.length, 0); await a.close(); });
test('keys are never readable in the data folder or in answers', async () => {
  const a = await open(); await a.masto(); await a.tele(); const all = JSON.stringify([(await a.call('/api/start')).body, (await a.call('/api/posts')).body]); assert.ok(!all.includes(T) && !all.includes('"tok"')); await a.close();
  for (const f of readdirSync(a.dir)) if (/social\.db/.test(f)) assert.ok(!readFileSync(path.join(a.dir, f)).includes(T));
});
test('other websites and other computers stay out', async () => {
  const a = await open(); assert.equal((await a.call('/api/posts', { text: 'x', state: 'draft' }, { origin: 'https://evil.example' })).status, 403); assert.equal((await a.call('/api/start', undefined, { 'sec-fetch-site': 'cross-site' })).status, 403);
  const http = await import('node:http'); const get = (h, p = '/api/start') => new Promise(r => http.get({ port: a.port, path: p, headers: h }, x => { x.resume(); r(x.statusCode); })); assert.equal(await get({ host: 'evil.example' }), 403); assert.equal(await get({ host: '127.0.0.1', 'x-forwarded-for': '1.2.3.4' }), 401);
  for (const p of ['/../server.mjs', '/%2e%2e/server.mjs', '/openair/../server.mjs', '/openair/..%2f..%2fetc/passwd']) assert.equal(await get({ host: '127.0.0.1' }, p), 404);
  await assert.rejects(start({ dir: a.dir + 'x', port: 0, host: '0.0.0.0' }), /password/); await a.close();
});
test('a password locks everything, and guessing is slow', async () => {
  const a = await open(); assert.equal((await a.call('/api/password', { password: 'short' })).status, 400); assert.equal((await a.call('/api/password', { password: 'long enough 1' })).status, 200); assert.equal((await a.call('/api/start')).status, 200); await a.call('/api/logout', {}); assert.equal((await a.call('/api/start')).status, 401); assert.equal((await a.call('/api/login', { password: 'no' })).status, 401); assert.equal((await a.call('/api/login', { password: 'long enough 1' })).status, 429); await new Promise(r => setTimeout(r, 1050)); assert.equal((await a.call('/api/login', { password: 'long enough 1' })).status, 200); assert.equal((await a.call('/api/start')).status, 200); await a.close();
});
test('the assistant drafts, plans and sends with the key only', async () => {
  const a = await open(); await a.tele(); const rpc = async (name, args, key = a.key) => { const r = await fetch(a.base + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: name === 'list' ? 'tools/list' : 'tools/call', params: name === 'list' ? {} : { name, arguments: args } }) }); return { status: r.status, ...(await r.json()) }; };
  assert.equal((await rpc('list', {}, 'x'.repeat(40))).status, 401); const l = (await rpc('list')).result.tools; assert.ok(l.find(t => t.name === 'publish_now').annotations.destructiveHint); assert.ok(l.every(t => !t.run));
  const id = (await rpc('write_draft', { text: 'From the assistant', accounts: ['telegram'] })).result.content[0].text.split(': ')[1]; assert.equal(a.net.posted('sendMessage').length, 0); assert.equal(a.store.post(id).by, 'assistant');
  assert.ok((await rpc('schedule_post', { id, at: '2099-01-01T09:00' })).result.isError); assert.ok(!(await rpc('schedule_post', { id, at: '2099-01-01T09:00:00+05:30' })).result.isError); assert.equal(a.store.post(id).state, 'scheduled'); const r = await rpc('publish_now', { id }); assert.match(r.result.content[0].text, /done/); assert.equal(a.net.posted('sendMessage').length, 1); await a.close();
});
test('pictures are known by their bytes', async () => { const a = await open(); assert.equal((await a.call('/api/files?name=a.png', Buffer.from('<svg onload=alert(1)>'))).status, 400); assert.equal(picture(png).w, 1); const jpg = Buffer.from('ffd8ffe000104a46494600010100000100010000ffc0001108001000200301220002110103110100ffd9', 'hex'); assert.deepEqual([picture(jpg).w, picture(jpg).h], [32, 16]); await a.close(); });
