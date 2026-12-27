// node --test openair/test-translate.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import http from 'node:http';
import { createHmac } from 'node:crypto';
import { online, translator, visitor } from './translate.mjs';

const secret = 's'.repeat(40), b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const pass = (p = {}, s = secret, head = { alg: 'HS256' }) => { const body = `${b64(head)}.${b64({ sub: 'me', exp: Date.now() / 1000 + 60, video: { room: 'r1' }, ...p })}`; return `X-LiveKit-Token ${body}.${createHmac('sha256', s).update(body).digest('base64url')}`; };
const serve = h => new Promise(r => { const s = http.createServer(async (q, a) => { if (!await h(q, a)) { a.writeHead(404); a.end(); } }).listen(0, '127.0.0.1', () => r({ url: `http://127.0.0.1:${s.address().port}`, close: () => s.close() })); });
const post = async (url, body, auth = pass()) => { const r = await fetch(url + '/openair/translate', { method: 'POST', headers: { Authorization: auth }, body: JSON.stringify(body) }); return { status: r.status, ...await r.json() }; };

test('knows an online service from one of your own', () => {
  for (const u of ['http://whisper:8080/v1', 'http://localhost:11434/v1', 'http://192.168.1.4/v1', 'http://10.0.0.2', 'http://172.20.0.3', 'http://[::1]:80', 'http://box.local', 'http://host.docker.internal:8770']) assert.equal(online(u), false, u);
  for (const u of ['https://api.groq.com/openai/v1', 'https://172.217.1.1', 'https://[2606:4700::1]/v1', 'https://api.anthropic.com']) assert.equal(online(u), true, u);
});
test('only a valid pass of the call counts', () => {
  assert.deepEqual(visitor(pass(), secret), { who: 'me', room: 'r1' });
  for (const p of ['', 'Bearer x', pass({}, 'other'), pass({ exp: 1 }), pass({ video: {} }), pass({}, secret, { alg: 'none' }), pass() + 'x']) assert.equal(visitor(p, secret), null);
  assert.equal(visitor(pass(), ''), null);
});
test('asks once for the same line, keeps rooms apart, and lets one line fail alone', async () => {
  let asked = 0; const s = await serve(translator({ AI_URL: 'http://x/v1', AI_MODEL: 'm', LIVEKIT_API_SECRET: secret }, async (m, rules, t) => { asked++; await new Promise(r => setTimeout(r, 20)); if (t === 'bad') throw new Error('no'); assert.match(rules, /Hindi/); return 'HI ' + t; }));
  const error = console.error; console.error = () => {};
  const [a, b] = await Promise.all([post(s.url, { texts: ['one', 'bad'], to: 'hi' }), post(s.url, { texts: ['one'], to: 'hi' })]);
  assert.deepEqual([a.texts, b.texts, asked], [['HI one', null], ['HI one'], 2]);
  await post(s.url, { texts: ['bad'], to: 'hi' }); assert.equal(asked, 3, 'a failed line is tried again'); console.error = error;
  await post(s.url, { texts: ['one'], to: 'hi' }, pass({ video: { room: 'r2' } })); assert.equal(asked, 4);
  assert.equal((await post(s.url, { texts: ['one'], to: 'hi' }, 'x')).status, 401);
  for (const x of [{ texts: ['a'], to: 'xx' }, { texts: ['a'], to: 'constructor' }, { texts: [], to: 'hi' }, { texts: ['a'.repeat(2001)], to: 'hi' }, { texts: 'a', to: 'hi' }]) assert.equal((await post(s.url, x)).status, 400);
  for (let i = 0; i < 12; i++) await post(s.url, { texts: Array(20).fill('one'), to: 'hi' });
  assert.equal((await post(s.url, { texts: ['one'], to: 'hi' })).status, 429); s.close();
});
test('speaks the OpenAI chat format, and drops thinking', async () => {
  let got; const ai = await serve(async (q, a) => { let b = ''; for await (const c of q) b += c; got = { url: q.url, auth: q.headers.authorization, ...JSON.parse(b) }; a.end(JSON.stringify({ choices: [{ message: { content: '<think>hm</think>\nनमस्ते' } }] })); return true; });
  const s = await serve(translator({ AI_URL: ai.url + '/v1/', AI_KEY: 'k', AI_MODEL: 'm', LIVEKIT_API_SECRET: secret }));
  assert.deepEqual((await post(s.url, { texts: ['Hello'], to: 'hi' })).texts, ['नमस्ते']);
  assert.deepEqual([got.url, got.auth, got.model, got.messages[1].content], ['/v1/chat/completions', 'Bearer k', 'm', 'Hello']); s.close(); ai.close();
});
test('says who hears and reads along', async () => {
  const hub = await serve(async (q, a) => { let b = ''; for await (const c of q) b += c; if (q.url !== '/bridge/meet/ai' || !q.headers.host.startsWith('127.0.0.1:') || q.headers.origin !== 'http://127.0.0.1:8783') return false; a.end(q.method === 'GET' ? '{"ready":true,"online":true,"name":"Claude"}' : `{"text":"नम"}\n{"done":"नमस्ते"}\n`); return true; });
  const h = await serve(translator({ OPENAIR_HUB: hub.url, LIVEKIT_API_SECRET: secret }));
  assert.equal((await (await fetch(h.url + '/openair/ai')).json()).translation.by, 'Claude'); assert.deepEqual((await post(h.url, { texts: ['Hello'], to: 'hi' })).texts, ['नमस्ते']); h.close(); hub.close();
  const get = async e => { const s = await serve(translator(e)), j = await (await fetch(s.url + '/openair/ai')).json(); s.close(); return j; };
  const a = await get({ SPEECH_URL: 'https://api.groq.com/openai/v1', AI_URL: 'http://ollama:11434/v1', AI_MODEL: 'm' });
  assert.deepEqual([a.captions, a.translation.online, a.translation.by], [{ online: true, by: 'groq.com' }, false, '']);
  assert.equal((await get({})).translation, null); assert.equal((await get({ OPENAIR_HUB: hub.url })).translation, null, 'no Hub, no translation'); assert.equal((await get({ STT_PROVIDER: 'deepgram' })).captions.by, 'deepgram.com');
});
