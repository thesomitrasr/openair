// Uses the AI model the person set in TheOpenAir Hub on this computer. Talks to 127.0.0.1 only, and never sees the model's own key.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
const HUB = 'http://127.0.0.1:' + (+process.env.OPENAIR_HUB_PORT || 8770), CONF = process.env.OPENAIR_CONFIG || path.join(os.homedir(), '.config', 'openair-hub');
const NO = 'No AI model is set. Add one in TheOpenAir Hub, under AI models.', OFF = 'TheOpenAir Hub is not running, so the AI parts wait.';

export async function aiInfo(slug) {
  let s; try { s = await (await fetch(HUB + '/api/ai', { signal: AbortSignal.timeout(4000) })).json(); } catch { return { ready: false, says: OFF }; }
  const own = s.apps?.[slug], m = own === 'none' ? null : s.list?.find(x => x.id === (own || s.main)) || s.list?.find(x => x.id === s.main); if (!m) return { ready: false, says: NO };
  return { ready: true, name: m.name, model: m.model, online: !!m.online, says: m.online ? `Uses ${m.name}. What you send it leaves this device.` : `Uses ${m.name}, on this device. Nothing leaves it.` };
}
/** One answer. Pieces go to say as they come. */
export async function aiRun(slug, { system, prompt }, say, signal) {
  let key; try { key = fs.readFileSync(path.join(CONF, 'ai-key'), 'utf8').trim(); } catch { throw new Error(OFF); }
  let r; try { r = await fetch(HUB + '/v1/chat/completions', { method: 'POST', signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify({ model: slug, stream: true, messages: [...(system ? [{ role: 'system', content: String(system) }] : []), { role: 'user', content: String(prompt) }] }) }); }
  catch { throw new Error(signal.aborted ? 'Stopped' : OFF); }
  if (!r.ok) { let m; try { m = (await r.json()).error.message; } catch { /* below */ } throw new Error(m || 'The AI model did not answer.'); }
  let all = '', buf = '', done = false; const d = new TextDecoder(), add = t => { if (t) { all += t; say(t); } };
  if (!(r.headers.get('content-type') || '').includes('event-stream')) { add((await r.json()).choices?.[0]?.message?.content); return all; }
  try { for await (const p of r.body) { buf += d.decode(p, { stream: true }); const l = buf.split('\n'); buf = l.pop(); for (const x of l) { if (!x.startsWith('data:')) continue; if (x.includes('[DONE]')) { done = true; continue; } let c; try { c = JSON.parse(x.slice(5)); } catch { continue; } if (c.error) throw new Error(c.error.message || 'The AI model stopped.'); add(c.choices?.[0]?.delta?.content); if (c.choices?.[0]?.finish_reason) done = true; } } }
  catch (e) { throw new Error(signal.aborted ? 'Stopped' : /terminated|fetch|network/i.test(e.message) ? 'The answer was cut off.' : e.message); }
  if (!done) throw new Error('The answer was cut off.'); return all;
}
export async function hubPage() { try { await fetch(HUB + '/api/ai', { signal: AbortSignal.timeout(4000) }); return HUB + '/#ai'; } catch { return ''; } }
/** Opens the Hub if it was installed with its own setup file. */
export function startHub() {
  const f = process.platform === 'win32' ? path.join(process.env.LOCALAPPDATA || '', 'Programs', 'TheOpenAir', 'hub', 'TheOpenAir Hub.exe') : process.platform === 'darwin' ? '/Applications/TheOpenAir Hub.app' : '';
  if (!f || !fs.existsSync(f)) return false; const p = process.platform === 'darwin' ? spawn('open', [f], { detached: true, stdio: 'ignore' }) : spawn(f, [], { detached: true, stdio: 'ignore' }); p.on('error', () => {}); p.unref(); return true;
}
