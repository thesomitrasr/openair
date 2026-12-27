// The person's AI models, added once here and used by every app. Apps never see a key.
import { readFileSync, writeFileSync, renameSync } from 'node:fs'; import { randomBytes } from 'node:crypto'; import path from 'node:path'; import { vault } from './vault.mjs';
export const KINDS = {
  local: { name: 'On this computer', online: false, base: 'http://127.0.0.1:11434/v1', hint: 'Ollama, LM Studio or llama.cpp. Nothing leaves this computer, and no key is needed.' },
  claude: { name: 'Claude', online: true, needsKey: true, model: 'claude-opus-5-6', hint: 'By Anthropic, with your API key.' },
  gemini: { name: 'Gemini', online: true, needsKey: true, base: 'https://generativelanguage.googleapis.com/v1beta/openai', hint: 'By Google, with your API key.' },
  openai: { name: 'OpenAI', online: true, needsKey: true, base: 'https://api.openai.com/v1', hint: 'With your API key.' },
  openrouter: { name: 'OpenRouter', online: true, needsKey: true, base: 'https://openrouter.ai/api/v1', hint: 'Many models with one key.' },
  other: { name: 'Another server', online: true, asksBase: true, hint: 'Any server that speaks the OpenAI chat format. On your home network, http is fine. On the internet it has to be https.' },
  agent: { name: 'My own AI agent', online: true, noModel: true, hint: 'No key. OpenAir or another agent connected over MCP does the thinking. It has to be running and waiting for requests.' },
};
const CLAUDE = process.env.OPENAIR_TEST_CLAUDE || 'https://api.anthropic.com'; // fixed here, so a setting elsewhere on the computer can't send the key to another place
const HOME = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[\w-]+\.local)$/i, SELF = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/i;
const oops = (m, status = 400) => Object.assign(new Error(m), { status });
function goodBase(b) { let u; try { u = new URL(b); } catch { throw oops('That is not a web address.'); } if (u.username || u.password) throw oops('Put the key in its own field, not in the address.'); if (u.protocol === 'https:' || u.protocol === 'http:' && HOME.test(u.hostname)) return u.toString().replace(/\/$/, ''); throw oops('On the internet the address has to start with https.'); }

export function models(dir, { onChange = () => {} } = {}) {
  const file = path.join(dir, 'models.json'), safe = vault(dir); let s = { list: [], main: '', apps: {} }; try { s = { ...s, ...JSON.parse(readFileSync(file, 'utf8')) }; } catch { /* none yet */ }
  const save = () => { writeFileSync(file + '.new', JSON.stringify(s, null, 1), { mode: 0o600 }); renameSync(file + '.new', file); onChange(); };
  const leaves = m => m.kind === 'agent' || !SELF.test(m.base ? new URL(m.base).hostname : 'x');
  const show = m => ({ id: m.id, name: m.name, kind: m.kind, model: m.model || '', base: m.kind === 'local' || m.kind === 'other' ? m.base : '', online: leaves(m), hasKey: !!m.key });
  const pick = app => s.list.find(m => m.id === (s.apps[app] || s.main)) || (s.apps[app] === 'none' ? null : s.list.find(m => m.id === s.main)) || null;
  const queue = []; // for "my own AI agent"
  async function client(m) { const A = (await import('./vendor/anthropic.mjs')).default; return [new A({ apiKey: await safe.unseal(m.id, m.key), baseURL: CLAUDE }), A]; }
  const headers = async m => ({ 'Content-Type': 'application/json', ...(m.key && { Authorization: 'Bearer ' + await safe.unseal(m.id, m.key) }) });
  const told = (m, status) => oops(status === 401 || status === 403 ? `${m.name} did not accept the key.` : status === 404 ? `${m.name} has no model called ${m.model}.` : status === 429 ? `${m.name} is busy, or your limit is used up.` : `${m.name} answered with an error (${status}).`, 502);
  async function call(m, body, signal) { // the OpenAI chat format, for everything but Claude
    let r; try { r = await fetch(m.base + '/chat/completions', { method: 'POST', signal, redirect: 'error', headers: await headers(m), body: JSON.stringify({ ...body, model: m.model }) }); }
    catch (e) { if (signal?.aborted) throw e; throw oops(m.kind === 'local' ? `No AI answers at ${m.base}. Start Ollama or LM Studio.` : `${m.name} can't be reached.`, 502); }
    if (!r.ok) { r.body?.cancel(); throw told(m, r.status); } return r;
  }
  return {
    state: async () => ({ list: s.list.map(show), main: s.main, apps: s.apps, kinds: KINDS, strong: s.list.some(m => m.key) ? await safe.strong().catch(() => true) : true }),
    info(app) { const m = pick(app); return m ? { ready: true, name: m.name, model: m.model || '', online: leaves(m), says: leaves(m) ? `Uses ${m.name}. What you send it leaves this device.` : `Uses ${m.name}, on this device. Nothing leaves it.` } : { ready: false, says: 'No AI model is set. Add one in TheOpenAir Hub, under AI models.' }; },
    async add({ kind, name, model, base, key }) {
      const k = KINDS[kind]; if (!k) throw oops('Pick a kind of model.'); if (k.needsKey && !key?.trim()) throw oops(`Paste your ${k.name} key.`);
      const m = { id: randomBytes(6).toString('hex'), kind, name: String(name || k.name).trim().slice(0, 40), model: String(model || k.model || '').trim().slice(0, 120) }; if (!k.noModel && !m.model) throw oops('Write the name of the model.');
      if (kind === 'local' || k.asksBase) m.base = goodBase(base || k.base); else if (k.base) m.base = k.base; if (kind === 'local' && !HOME.test(new URL(m.base).hostname)) throw oops('That address isn\'t on this computer. Pick "Another server".');
      if (key?.trim()) m.key = await safe.seal(m.id, key.trim()); s.list.push(m); s.main ||= m.id; save(); return show(m);
    },
    remove(id) { s.list = s.list.filter(m => m.id !== id); if (s.main === id) s.main = s.list[0]?.id || ''; for (const a of Object.keys(s.apps)) if (s.apps[a] === id) delete s.apps[a]; if (!s.list.some(m => m.key)) safe.forget(); save(); },
    choose(app, id) { if (id && id !== 'none' && !s.list.some(m => m.id === id)) throw oops('There is no such model.'); if (app) { if (id) s.apps[app] = id; else delete s.apps[app]; } else s.main = id; save(); },
    /** Names a server offers, so nobody has to know them by heart. */
    async names({ kind, base, key }) {
      const k = KINDS[kind]; if (!k || k.noModel) return []; try {
        if (kind === 'claude') { const A = (await import('./vendor/anthropic.mjs')).default, out = []; for await (const m of new A({ apiKey: key, baseURL: CLAUDE, maxRetries: 0 }).models.list()) out.push(m.id); return out; }
        const r = await fetch(goodBase(base || k.base) + '/models', { redirect: 'error', signal: AbortSignal.timeout(6000), headers: key ? { Authorization: 'Bearer ' + key } : {} }); return ((await r.json()).data || []).map(m => String(m.id).replace(/^models\//, '')).slice(0, 400);
      } catch { return []; }
    },
    /** Runs the model an app is set to. say(text) gets the answer as it comes. Gives back the whole answer. */
    async run(app, { system = '', messages, prompt, images = [], max_tokens }, say = () => {}, signal, only) {
      const m = only ? s.list.find(m => m.id === only) : pick(app); if (!m) throw oops('No AI model is set. Add one in TheOpenAir Hub, under AI models.', 409);
      const talk = (messages || [{ role: 'user', content: String(prompt || '') }]).map(x => ({ role: x.role === 'assistant' ? 'assistant' : 'user', content: String(x.content) })); if (!talk.length || !talk.at(-1).content) throw oops('There is nothing to ask.');
      const pics = images.filter(i => /^image\/(png|jpeg|webp|gif)$/.test(i.type) && typeof i.data === 'string').slice(0, 8);
      if (m.kind === 'agent') return new Promise((yes, no) => { const q = { id: randomBytes(4).toString('hex'), app, system, messages: talk, yes: t => { say(t); yes(t); }, no }; queue.push(q); const t = setTimeout(() => { queue.splice(queue.indexOf(q) >>> 0, 1); no(oops('Your AI agent did not answer. Is it running and waiting for requests?', 504)); }, 120000); const end = f => x => { clearTimeout(t); f(x); }; q.yes = end(q.yes); q.no = end(q.no); signal?.addEventListener('abort', () => { const i = queue.indexOf(q); if (i >= 0) queue.splice(i, 1); q.no(oops('Stopped')); }); });
      if (m.kind === 'claude') {
        const [c, A] = await client(m), last = talk.at(-1); if (pics.length) last.content = [...pics.map(i => ({ type: 'image', source: { type: 'base64', media_type: i.type, data: i.data } })), { type: 'text', text: last.content }];
        try {
          const st = c.beta.messages.stream({ model: m.model, max_tokens: Math.max(1024, Math.min(64000, max_tokens || 64000)), ...(system && { system: String(system) }), ...(!/haiku-4|sonnet-4-5|opus-4-[01]/.test(m.model) && { output_config: { effort: 'low' } }), ...(/(fable-5-|opus-5|sonnet-5-)/.test(m.model) && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }), messages: talk }, { signal });
          st.on('text', say); const r = await st.finalMessage(); if (r.stop_reason === 'refusal') throw oops('Claude won\'t help with that request.', 422); return r.content.filter(b => b.type === 'text').map(b => b.text).join('');
        } catch (e) { if (e instanceof A.APIConnectionError && !signal?.aborted) throw oops('Claude can\'t be reached.', 502); if (e instanceof A.APIError && e.status) throw told(m, e.status); throw e; }
      }
      if (pics.length) talk.at(-1).content = [{ type: 'text', text: talk.at(-1).content }, ...pics.map(i => ({ type: 'image_url', image_url: { url: `data:${i.type};base64,${i.data}` } }))];
      const r = await call(m, { stream: true, messages: [...(system ? [{ role: 'system', content: String(system) }] : []), ...talk], ...(max_tokens && { max_tokens }) }, signal); let all = '';
      const add = t => { if (t) { all += t; say(t); } }; if (!(r.headers.get('content-type') || '').includes('event-stream')) { add((await r.json()).choices?.[0]?.message?.content); return all; }
      let buf = ''; const d = new TextDecoder(); for await (const p of r.body) { buf += d.decode(p, { stream: true }); const l = buf.split('\n'); buf = l.pop(); for (const x of l) if (x.startsWith('data:') && !x.includes('[DONE]')) { try { add(JSON.parse(x.slice(5)).choices?.[0]?.delta?.content); } catch { /* half a line */ } } } return all;
    },
    /** For apps that speak the OpenAI format themselves, tools included: http://127.0.0.1:8770/v1 with the Hub's key. */
    async pass(app, body, signal) { const m = pick(app); if (!m) throw oops('No AI model is set in TheOpenAir Hub.', 409); return m.base ? { through: await call(m, body, signal) } : { own: m }; },
    // tools for the person's own agent
    async next() { for (let i = 0; i < 100 && !queue.some(q => !q.taken); i++) await new Promise(r => setTimeout(r, 250)); const q = queue.find(q => !q.taken); if (!q) return 'No request yet. Call wait_for_request again, until the person tells you to stop.'; q.taken = true; return `Request ${q.id} from the app ${q.app}. Answer it with answer_request, with nothing but the answer.\n${q.system ? 'The app says: ' + q.system + '\n' : ''}${q.messages.map(x => `${x.role}: ${x.content}`).join('\n')}`; },
    reply(id, text) { const i = queue.findIndex(q => q.id === id); if (i < 0) throw new Error('That request is over.'); const [q] = queue.splice(i, 1); q.yes(String(text)); return 'Sent. Call wait_for_request for the next one.'; },
    usesAgent: () => s.list.some(m => m.kind === 'agent'),
  };
}
