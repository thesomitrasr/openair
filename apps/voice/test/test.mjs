// Checks the rules that matter, with the test sound in place of the voice engine: node --test test/test.mjs
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import * as consent from '../consent.mjs';
import { readWav, writeWav } from '../wav.mjs';

const home = mkdtempSync(join(tmpdir(), 'voice-')), PORT = 18784, URL_ = `http://127.0.0.1:${PORT}`; let app, key;
/** Something like speech: a hum that comes and goes. */
const hum = (seconds, loud = 9000, rate = 24000) => writeWav(Array.from({ length: seconds * rate }, (_, i) => loud * Math.max(0, Math.sin(i / rate * 9)) * Math.sin(2 * Math.PI * 140 * i / rate)), rate);
const start = () => new Promise(r => { app = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT, OPENAIR_VOICE_HOME: home, OPENAIR_VOICE_ENGINE: 'test', OPENAIR_HUB: 'http://127.0.0.1:1' } }); app.stdout.once('data', () => setTimeout(r, 300)); app.stderr.pipe(process.stderr); });
before(async () => { await start(); key = readFileSync(join(home, 'key'), 'utf8').trim(); });
after(() => { app.kill(); rmSync(home, { recursive: true }); });
const api = async (method, path, body, headers = { 'X-OpenAir': 'voice' }) => { const r = await fetch(`${URL_}/api/${path}`, { method, headers, body: body && !Buffer.isBuffer(body) ? JSON.stringify(body) : body }); return { status: r.status, ...await r.json() }; };
const raw = (path, headers, method = 'GET') => new Promise(r => http.request({ port: PORT, path, method, headers }, a => { a.resume(); r(a.statusCode); }).end());
let n = 0; const agent = async (name, args = {}, token = key) => { const r = await fetch(URL_ + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: args } }) }); const j = await r.json(); return { status: r.status, error: j.result?.isError, text: j.result?.content[0].text || '' }; };
/** The app only takes a recording that could have been made since it showed the text, so the tests put the clock forward. */
const later = 60_000;

test('a voice needs a fresh text, read aloud, long and loud enough, and each text works once', () => {
  const ask = (language = 'en', name = 'Asha') => consent.ask({ app: 'TheOpenAir Voice', name, language }), t = Date.now() + later;
  assert.match(ask().passage, /My name is Asha.*my own voice.*I agree/s); assert.match(ask('hi').passage, /मेरा नाम Asha है.*सहमति/s);
  assert.notDeepEqual(ask().words, ask().words); assert.throws(() => ask('en', ' '), /name/); assert.throws(() => ask('xx'), /English or Hindi/);
  const c = ask();
  assert.throws(() => consent.accept('other', hum(15), t), /too old/);
  assert.throws(() => consent.accept(c.id, hum(15)), /not recorded just now/);
  assert.throws(() => consent.accept(c.id, hum(5), t), /too short/);
  assert.throws(() => consent.accept(c.id, hum(15, 100), t), /too quiet/);
  assert.throws(() => consent.accept(c.id, hum(15, 90000), t), /too loud/);
  assert.throws(() => consent.accept(c.id, Buffer.from('ID3 not a wav file, but something else entirely'), t), /not a WAV/);
  assert.throws(() => consent.accept(c.id, hum(15), t + consent.VALID), /too old/);
  const d = ask(); assert.equal(consent.accept(d.id, hum(15), t).passage, d.passage);
  assert.throws(() => consent.accept(d.id, hum(15), t), /too old/);
});

test('other websites, other names and other computers are refused', async () => {
  assert.equal(await raw('/', { Host: 'evil.example' }), 421);
  assert.equal(await raw('/api/state', { Host: `127.0.0.1:${PORT}`, 'Sec-Fetch-Site': 'cross-site' }), 403);
  assert.equal(await raw('/api/state', { Host: `127.0.0.1:${PORT}`, Origin: 'https://evil.example' }), 403);
  assert.equal(await raw('/api/stop', { Host: `127.0.0.1:${PORT}` }, 'POST'), 403);
  assert.equal(await raw('/..%2fserver.mjs', { Host: `127.0.0.1:${PORT}` }), 404);
  assert.equal(await raw('/brand/..%2f..%2fserver.mjs', { Host: `127.0.0.1:${PORT}` }), 404);
  assert.equal((await agent('list_voices', {}, 'x'.repeat(64))).status, 401);
});

test('from voice to clip, the assistant switch, the mark, and deleting', async () => {
  assert.match((await agent('list_voices')).text, /no voice yet/);
  const c = await api('POST', 'consent', { name: 'Asha', language: 'en' });
  assert.match((await api('POST', `voices?consent=${c.id}`, hum(12))).error, /Tick the box/);
  assert.match((await api('POST', `voices?consent=${c.id}&mine=yes`, hum(12))).error, /not recorded just now/);
  // Waiting 12 seconds here would only test the clock: write the voice down as the app does.
  app.kill(); const wav = hum(12);
  const v = { id: 'v1', name: 'Asha', language: 'en', passage: c.passage, words: c.words, seconds: 12, assistant: false, at: Date.now() };
  writeFileSync(join(home, 'list.json'), JSON.stringify({ voices: [v] })); writeFileSync(join(home, 'voices/v1.wav'), wav); await start();

  assert.match((await agent('speak', { text: 'Hello' })).text, /No voice may be used/);
  assert.match((await api('POST', 'speak', { voice: 'v1', text: ' ' })).error, /Write what/);
  assert.match((await api('POST', 'speak', { voice: 'v1', text: 'a'.repeat(2001) })).error, /too long/);
  assert.match((await api('POST', 'speak', { voice: 'v1', text: 'Hi', language: 'xx' })).error, /language/);
  const clip = await api('POST', 'speak', { voice: 'v1', text: 'नमस्ते, the shop opens at nine.', language: 'hi' });
  assert.equal(clip.status, 200); assert.equal(clip.by, 'you'); assert.equal(clip.test, true);
  const f = readFileSync(join(home, 'clips', clip.id + '.wav')); assert.ok(readWav(f).seconds > 1); assert.match(f.toString('latin1'), /Made with AI in TheOpenAir Voice/);
  if (process.platform !== 'win32') { assert.equal(statSync(home).mode & 0o77, 0); assert.equal(statSync(join(home, 'clips', clip.id + '.wav')).mode & 0o77, 0); }
  assert.equal((await api('POST', 'check/file', f)).made, true); assert.equal((await api('POST', 'check/file', hum(1))).made, false);

  await api('PATCH', 'voices/v1', { assistant: true });
  assert.match((await agent('list_voices')).text, /^Asha\n/);
  const made = await agent('speak', { text: 'Good morning' }); assert.match(made.text, /Made clip \w+/); assert.match(made.text, /not speech/);
  assert.match((await agent('list_clips')).text, /Good morning/); assert.match((await agent('save_clip', { clip: clip.id })).text, /Hub is not running/);
  assert.match((await agent('play_clip', { clip: clip.id })).text, /isn't open/);
  assert.equal((await agent('delete_clip', { clip: clip.id })).text, 'Deleted.'); assert.equal((await api('POST', 'check/file', f)).made, true, 'still known after it is deleted');

  const long = api('POST', 'speak', { voice: 'v1', text: 'word '.repeat(300) }); await new Promise(r => setTimeout(r, 300));
  assert.equal((await api('GET', 'state')).job.voice, 'Asha'); await api('POST', 'stop'); assert.match((await long).error, /Stopped/);
  assert.equal((await api('GET', 'state')).job, null);
  assert.equal((await api('POST', 'speak', { voice: 'v1', text: 'It goes on' })).status, 200);

  await api('DELETE', 'voices/v1'); const s = await api('GET', 'state');
  assert.deepEqual([s.voices.length, s.clips.length, readdirSync(join(home, 'voices')).length, readdirSync(join(home, 'clips')).length], [0, 0, 0, 0]);
});
