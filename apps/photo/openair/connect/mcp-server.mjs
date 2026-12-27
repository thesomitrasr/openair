// A small MCP server over HTTP for TheOpenAir apps. No dependencies. Node 20 or later. Own work of Timidlly.
// Speaks MCP 2026-07-28 and the older versions with a handshake, like TheOpenAir on Android.
//
//   import http from 'node:http'; import { mcp } from './mcp-server.mjs';
//   const answer = mcp({ name: 'openair-pdf', title: 'TheOpenAir PDF', version: '0.1', token, tools: [
//     { name: 'count_pages', description: '...', inputSchema: {type:'object',properties:{}}, annotations: {readOnlyHint:true},
//       run: async args => 'text, or {text, image:{data,mimeType}}' } ] });
//   http.createServer((q, s) => q.url === '/mcp' ? answer(q, s) : ...).listen(8771, '127.0.0.1');
import { timingSafeEqual, createHash } from 'node:crypto';

const NEWEST = '2026-07-28';
const OLDER = ['2025-11-25', '2025-06-18', '2025-03-26'];
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
export const localHost = h => /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(h || '');

export async function readBody(req, max = 2 << 20) {
  const parts = []; let n = 0;
  for await (const p of req) { n += p.length; if (n > max) throw Object.assign(new Error('Too large'), { status: 413 }); parts.push(p); }
  return Buffer.concat(parts);
}
const decoded = v => { const m = /^=\?base64\?(.*)\?=$/.exec(v || ''); return m ? Buffer.from(m[1], 'base64').toString('utf8') : v; };

export function mcp({ name, title, version, token, tools, instructions = '', hosts = [] }) {
  if (!token || token.length < 32) throw new Error('Give the MCP server a random token of 32 characters or more.');
  const list = async () => typeof tools === 'function' ? await tools() : tools;
  const info = { name, title, version };
  return async function answer(req, res) {
    const send = (status, body, headers = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers }); res.end(body === undefined ? '' : JSON.stringify(body)); };
    const fail = (status, id, code, message, data) => send(status, { jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data && { data }) } }, status === 401 ? { 'WWW-Authenticate': 'Bearer' } : {});
    if (!localHost(req.headers.host) && !hosts.includes((req.headers.host || '').split(':')[0])) return fail(403, null, -32000, 'This host name is not allowed.');
    if (req.headers.origin) return fail(403, null, -32000, 'Requests from web pages are not allowed.');
    if (req.method !== 'POST') return send(405, undefined, { Allow: 'POST' });
    const auth = /^Bearer (.+)$/i.exec(req.headers.authorization || '');
    if (!auth || !same(auth[1].trim(), token)) return fail(401, null, -32000, `This needs the key from ${title}.`);
    let m;
    try { m = JSON.parse((await readBody(req)).toString('utf8')); } catch (e) { return fail(e.status || 400, null, -32700, 'That is not a JSON object.'); }
    if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return fail(400, m?.id, -32600, 'That is not a JSON-RPC request.');
    if (!('id' in m)) return send(202);
    const p = m.params || {}, stated = p._meta?.['io.modelcontextprotocol/protocolVersion'] || '', header = req.headers['mcp-protocol-version'] || '';
    const modern = !!stated || header === NEWEST;
    if (modern) {
      if ((stated || header) !== NEWEST) return fail(400, m.id, -32022, 'Unsupported protocol version', { supported: [NEWEST], requested: stated || header });
      if (header !== stated || req.headers['mcp-method'] !== m.method || (m.method === 'tools/call' && decoded(req.headers['mcp-name']) !== p.name)) return fail(400, m.id, -32020, 'Header mismatch');
    } else if (header && !OLDER.includes(header)) return fail(400, m.id, -32022, 'Unsupported protocol version', { supported: [NEWEST, ...OLDER], requested: header });
    const cached = modern ? { ttlMs: 0, cacheScope: 'private' } : {};
    let r;
    if (m.method === 'initialize' && !modern) r = { protocolVersion: OLDER.includes(p.protocolVersion) ? p.protocolVersion : OLDER[0], capabilities: { tools: {} }, serverInfo: info, instructions };
    else if (m.method === 'ping' && !modern) r = {};
    else if (m.method === 'server/discover') r = { supportedVersions: [NEWEST], capabilities: { tools: {} }, instructions, ...cached };
    else if (m.method === 'tools/list') r = { tools: (await list()).map(({ run, ...t }) => ({ inputSchema: { type: 'object', properties: {} }, ...t })), ...cached };
    else if (m.method === 'tools/call') {
      const t = (await list()).find(t => t.name === p.name);
      if (!t) return fail(200, m.id, -32602, 'Unknown tool: ' + String(p.name).slice(0, 80));
      try {
        const o = await t.run(p.arguments || {});
        const text = typeof o === 'string' ? o : o?.text ?? JSON.stringify(o ?? null);
        r = { content: [{ type: 'text', text }, ...(o?.image ? [{ type: 'image', ...o.image }] : [])], isError: false };
      } catch (e) { r = { content: [{ type: 'text', text: e.message || 'It did not work.' }], isError: true }; }
    } else return fail(modern ? 404 : 200, m.id, -32601, 'Method not found');
    if (modern) r = { ...r, resultType: 'complete', _meta: { 'io.modelcontextprotocol/serverInfo': info } };
    send(200, { jsonrpc: '2.0', id: m.id, result: r });
  };
}
