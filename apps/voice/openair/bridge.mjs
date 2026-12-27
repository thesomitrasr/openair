// Lets TheOpenAir assistant and other AI agents use an app that has its own server, over MCP. Own work of Timidlly.
//
// The app's page (openair-app.js) keeps one line open to /__openair/events. A call that arrives on /mcp goes
// down that line, the page does it, and its answer goes back to the agent. Used by the Meet and Voice apps.
import { randomUUID } from 'node:crypto';
import { mcp, readBody } from './connect/mcp-server.mjs';

const el = { element: { type: 'integer', description: 'The number that look gave it' } };
const obj = (properties = {}, required = []) => ({ type: 'object', properties, required });
// The same names as on Android, so an agent has nothing new to learn.
export const CONTROL = [
  { name: 'look', description: 'What is on the screen of this app now: every button and field with a number, and the text.', annotations: { readOnlyHint: true } },
  { name: 'tap', description: 'Tap a button, link or box by its number from look. Gives back the new screen.', inputSchema: obj(el, ['element']) },
  { name: 'type_text', description: 'Write in a field by its number from look. Never passwords, PINs, card numbers or codes.', inputSchema: obj({ ...el, text: { type: 'string' }, add: { type: 'boolean', description: 'Add to what is there instead of replacing it' }, enter: { type: 'boolean', description: 'Press Enter afterwards' } }, ['element', 'text']) },
  { name: 'choose', description: 'Pick an option in a drop-down list, by its words.', inputSchema: obj({ ...el, option: { type: 'string' } }, ['element', 'option']) },
  { name: 'scroll', description: 'Scroll the screen.', inputSchema: obj({ direction: { type: 'string', enum: ['up', 'down'] } }, ['direction']) },
  { name: 'press_key', description: 'Press a key, such as Enter, Escape, Tab or Control+a.', inputSchema: obj({ key: { type: 'string' } }, ['key']) },
];

/**
 * slug, name, version, token: who this is, and the key an agent needs.
 * tools: the app's own tools, for the page to answer. One with `run` is answered here instead, page or no page.
 * allowed(req): may this visitor's page be used by OpenAir? Only the owner's page may.
 */
export function bridge({ slug, name, version, token, tools, allowed, hosts = [], instructions = '', timeout = 45_000 }) {
  const pages = new Set(), calls = new Map();
  let stoppedAt = 0, lastTry = 0;
  const STOPPED = 'The person pressed Stop. Stop working and tell them you have stopped.';

  function ask(tool, args, control) {
    const now = Date.now(), quiet = now - lastTry > 10_000;
    lastTry = now;
    if (stoppedAt && !quiet) return Promise.reject(new Error(STOPPED));
    stoppedAt = 0;
    if (!pages.size) return Promise.reject(new Error(`${name} isn't open. Ask the person to open it in their browser and sign in.`));
    const id = randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => end(new Error(`${name} didn't answer in time. Use look to see what is on the screen.`)), timeout);
      const end = (error, result) => { clearTimeout(timer); calls.delete(id); error ? reject(error) : resolve(result); };
      calls.set(id, { end, taken: false });
      send('call', { id, tool: tool.name, title: tool.title || tool.name.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase()), args, control });
    });
  }
  const send = (event, data) => { for (const p of pages) p.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); };
  const list = [
    ...tools.map(({ run, ...t }) => ({ ...t, run: run || (a => ask(t, a, false)) })),
    ...CONTROL.map(t => ({ ...t, run: a => ask(t, a, true) })),
  ];
  const answerMcp = mcp({ name: `openair-${slug}`, title: name, version, token, tools: list, hosts, instructions });

  /** Answers /mcp and /__openair/*. Gives back false for every other address. */
  return async function handle(req, res) {
    const path = req.url.split('?')[0];
    if (path === '/mcp') { await answerMcp(req, res); return true; }
    if (!path.startsWith('/__openair/')) return false;
    const reply = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(body === undefined ? '' : JSON.stringify(body)); return true; };
    // Another website can't send with this header check, and can't read the answers.
    if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') return reply(403, { error: 'Only from this app.' });
    if (!await allowed(req)) return reply(403, { error: 'Only for the owner.' });
    const what = path.slice('/__openair/'.length);
    if (req.method === 'GET' && what === 'hello') return reply(200, { app: slug });
    if (req.method === 'GET' && what === 'events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
      res.write(': open\n\n'); pages.add(res);
      const beat = setInterval(() => res.write(': here\n\n'), 20_000);
      req.on('close', () => { clearInterval(beat); pages.delete(res); });
      return true;
    }
    if (req.method !== 'POST') return reply(404, { error: 'Not here.' });
    if (what === 'stop') {
      stoppedAt = lastTry = Date.now();
      for (const c of [...calls.values()]) c.end(new Error(STOPPED));
      send('stop', {}); return reply(200, {});
    }
    let body; try { body = JSON.parse((await readBody(req)).toString('utf8')); } catch { return reply(400, { error: 'Not JSON.' }); }
    const call = calls.get(body?.id);
    if (what === 'take') { const yours = !!call && !call.taken; if (yours) call.taken = true; return reply(200, { yours }); }
    if (what === 'answer') {
      if (call) body.error !== undefined ? call.end(new Error(String(body.error))) : call.end(null, body.result);
      return reply(200, {});
    }
    return reply(404, { error: 'Not here.' });
  };
}
