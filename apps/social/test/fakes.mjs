// Stand-ins for the networks, so that tests send nothing to anybody.
export function fakes() {
  const seen = [], rules = []; // rules: [match, answer] put in by a test, used once
  const ok = (b, h = {}) => new Response(JSON.stringify(b), { status: 200, headers: h });
  const fetch = async (url, o = {}) => {
    const u = new URL(url), h = new Headers(o.headers), b = o.body instanceof FormData ? o.body : typeof o.body === 'string' ? JSON.parse(o.body) : o.body; seen.push({ url: String(url), path: u.pathname, body: b, auth: h.get('authorization'), key: h.get('idempotency-key') });
    const i = rules.findIndex(r => String(url).includes(r[0])); if (i >= 0) { const [, a] = rules.splice(i, 1)[0]; if (a instanceof Error) throw a; return typeof a === 'function' ? a() : a; }
    const p = u.pathname;
    if (p.endsWith('createSession')) return b.password === 'good-pass' ? ok({ handle: 'asha.bsky.social', did: 'did:plc:asha', accessJwt: 'a1', refreshJwt: 'r1' }) : new Response(JSON.stringify({ error: 'AuthenticationRequired', message: 'Invalid identifier or password' }), { status: 401 });
    if (p.endsWith('refreshSession')) return ok({ accessJwt: 'a2', refreshJwt: 'r' + Math.random() });
    if (p.endsWith('uploadBlob')) return ok({ blob: { $type: 'blob', ref: { $link: 'bafy' }, mimeType: 'image/png', size: 1 } });
    if (p.endsWith('resolveHandle')) return ok({ did: 'did:plc:leo' });
    if (p.endsWith('createRecord')) return ok({ uri: 'at://did:plc:asha/app.bsky.feed.post/3kabc', cid: 'c' });
    if (p.endsWith('verify_credentials')) return ok({ username: 'asha', display_name: 'Asha' });
    if (p === '/api/v2/media') return ok({ id: '7', url: null }); if (p === '/api/v1/media/7') return ok({ id: '7', url: 'x' });
    if (p === '/api/v1/statuses') return ok({ id: '1', url: 'https://social.example/@asha/1' });
    if (p.endsWith('/getChat')) return ok({ ok: true, result: { id: -100123, title: 'Asha news', username: 'ashanews' } });
    if (p.endsWith('/sendMessage') || p.endsWith('/sendPhoto')) return ok({ ok: true, result: { message_id: 42 } }); if (p.endsWith('/sendMediaGroup')) return ok({ ok: true, result: [{ message_id: 43 }, { message_id: 44 }] });
    if (p.startsWith('/api/webhooks/')) return ok(o.method === 'POST' ? { id: '9', channel_id: '8' } : { name: 'Shop', channel_id: '8', guild_id: '7' });
    if (p.endsWith('/me')) return ok({ id: '55', name: 'Asha Shop', category: 'Shop' }); if (p.endsWith('/photos')) return ok({ id: 'ph1', post_id: '55_1' }); if (p.endsWith('/feed')) return ok({ id: '55_2' });
    return new Response('{}', { status: 404 });
  };
  return { fetch, pause: 1, seen, rules, posted: s => seen.filter(x => x.url.includes(s)) };
}
export const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
