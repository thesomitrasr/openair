// How a post reaches each network. "auto" networks are sent by the app over the network's own official door.
// "hand" networks give no such door without a paid or approved developer account, so the app gets the post ready and the person, or the assistant on their phone, shares it.
const enc = new TextEncoder(), graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });
export const count = s => [...graphemes.segment(s)].length;
const F = (key, label, more = {}) => ({ key, label, ...more });
const IMAGES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/** said: words for the person. again: safe to try once more, because nothing was posted. unsure: it may have been posted. gone: the account's key no longer works. */
export class NetworkError extends Error { constructor(said, { again = false, unsure = false, gone = false, wait = 0 } = {}) { super(said); Object.assign(this, { again, unsure, gone, wait }); } }

async function call(net, url, o = {}, { posts = false } = {}) {
  let r; try { r = await net.fetch(url, { redirect: 'error', signal: AbortSignal.timeout(60000), ...o }); }
  catch (e) {
    const code = e.cause?.code || '';
    // Never reached the network: safe to try again. Broke off later: a post may have arrived.
    if (/ENOTFOUND|ECONNREFUSED|EAI_AGAIN|ENETUNREACH|UND_ERR_CONNECT_TIMEOUT|EHOSTUNREACH/.test(code) || !posts) throw new NetworkError('The network can\'t be reached right now.', { again: true });
    throw new NetworkError('The connection broke off while sending. Look at the account before you send it again.', { unsure: true });
  }
  const t = await r.text().catch(() => { if (posts) throw new NetworkError('The answer broke off. Look at the account before you send it again.', { unsure: true }); return ''; });
  let b = {}; try { b = t ? JSON.parse(t) : {}; } catch { /* not JSON */ }
  if (r.ok) return b;
  const why = String(b.message || b.description || b.error_description || b.error?.message || (typeof b.error === 'string' ? b.error : '') || '').slice(0, 300);
  if (r.status === 429) throw new NetworkError('The network asks to slow down.', { again: true, wait: Math.min(3600, +r.headers.get('retry-after') || +b.retry_after || +b.parameters?.retry_after || 60) * 1000 });
  if (r.status === 401 || b.error === 'ExpiredToken' || b.error === 'InvalidToken' || b.error?.code === 190) throw new NetworkError('The network no longer accepts this account\'s key. Connect the account again.', { gone: true });
  if (r.status >= 500) throw new NetworkError('The network has a problem of its own (' + r.status + ').', posts ? { unsure: true } : { again: true });
  throw new NetworkError(why ? 'The network said: ' + why : 'The network said no (' + r.status + ').');
}
const json = (o, headers = {}) => ({ method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(o) });
const bearer = t => ({ Authorization: 'Bearer ' + t });
const blob = f => new Blob([f.data()], { type: f.type });
function site(v) { let u; try { u = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v); } catch { throw new NetworkError('That isn\'t a web address.'); } if (u.protocol !== 'https:' || u.username || !u.hostname.includes('.')) throw new NetworkError('It has to be a full https address.'); return u.origin; }

// ---- Bluesky ----
export function facets(text) {
  const out = [], bytes = s => enc.encode(s).length, add = (i, s, f) => out.push({ index: { byteStart: bytes(text.slice(0, i)), byteEnd: bytes(text.slice(0, i)) + bytes(s) }, features: [f] });
  for (const m of text.matchAll(/https?:\/\/[^\s<>"]+/g)) { const s = m[0].replace(/[.,;:!?)\]}'"]+$/, ''); try { new URL(s); add(m.index, s, { $type: 'app.bsky.richtext.facet#link', uri: s }); } catch { /* no address */ } }
  for (const m of text.matchAll(/(?<=^|\s)#([^\s#\p{P}][^\s#]*)/gu)) { const s = m[1].replace(/\p{P}+$/u, ''); if (s && s.length <= 64 && !/^\d+$/.test(s)) add(m.index, '#' + s, { $type: 'app.bsky.richtext.facet#tag', tag: s }); }
  for (const m of text.matchAll(/(?<=^|\s|\()@([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi)) add(m.index, m[0], { $type: 'app.bsky.richtext.facet#mention', handle: m[1].toLowerCase() });
  return out;
}
const bluesky = {
  id: 'bluesky', name: 'Bluesky', kind: 'auto', limit: 300, files: 4, fileMax: 1e6, types: IMAGES, needs: 'text or file',
  help: 'In Bluesky, open Settings, then Privacy and security, then App passwords, and add one.',
  fields: [F('handle', 'Your handle', { hint: 'name.bsky.social' }), F('password', 'App password', { secret: true }), F('service', 'Server', { value: 'bsky.social', more: true })],
  async connect(v, net) {
    const service = site(v.service || 'bsky.social'), s = await call(net, service + '/xrpc/com.atproto.server.createSession', json({ identifier: v.handle.trim().replace(/^@/, ''), password: v.password.trim() })).catch(e => { throw e.gone ? new NetworkError('Bluesky doesn\'t accept this handle and app password.') : e; });
    return { name: s.handle, handle: '@' + s.handle, secret: { service, did: s.did, refresh: s.refreshJwt } };
  },
  async send({ text, files, secret, keep }, net) {
    // The app password itself is never kept, only the network's own renewable key.
    const s = await call(net, secret.service + '/xrpc/com.atproto.server.refreshSession', { method: 'POST', headers: bearer(secret.refresh) });
    keep({ ...secret, refresh: s.refreshJwt });
    const auth = bearer(s.accessJwt), record = { $type: 'app.bsky.feed.post', text, createdAt: new Date().toISOString() }, marks = [];
    for (const f of facets(text)) { const x = f.features[0]; if (x.handle) { try { f.features = [{ $type: x.$type, did: (await call(net, secret.service + '/xrpc/com.atproto.identity.resolveHandle?handle=' + encodeURIComponent(x.handle))).did }]; } catch { continue; } } marks.push(f); }
    if (marks.length) record.facets = marks;
    if (files.length) { const images = []; for (const f of files) { const b = await call(net, secret.service + '/xrpc/com.atproto.repo.uploadBlob', { method: 'POST', headers: { ...auth, 'Content-Type': f.type }, body: f.data() }); images.push({ alt: f.alt || '', image: b.blob, ...(f.w && f.h ? { aspectRatio: { width: f.w, height: f.h } } : {}) }); } record.embed = { $type: 'app.bsky.embed.images', images }; }
    const r = await call(net, secret.service + '/xrpc/com.atproto.repo.createRecord', json({ repo: secret.did, collection: 'app.bsky.feed.post', record }, auth), { posts: true });
    return { link: `https://bsky.app/profile/${secret.did}/post/${String(r.uri).split('/').pop()}` };
  },
};

// ---- Mastodon ----
const mastodon = {
  id: 'mastodon', name: 'Mastodon', kind: 'auto', limit: 500, files: 4, fileMax: 16e6, types: IMAGES, needs: 'text or file',
  // Mastodon counts every link as 23 characters.
  count: s => count(s.replace(/https?:\/\/[^\s]+/g, 'x'.repeat(23))),
  help: 'On your server, open Preferences, then Development, then New application. Tick write:statuses, write:media and read:accounts. Copy "Your access token".',
  fields: [F('server', 'Your server', { hint: 'mastodon.social' }), F('token', 'Access token', { secret: true })],
  async connect(v, net) { const server = site(v.server), a = await call(net, server + '/api/v1/accounts/verify_credentials', { headers: bearer(v.token.trim()) }); return { name: a.display_name || a.username, handle: `@${a.username}@${new URL(server).host}`, secret: { server, token: v.token.trim() } }; },
  async send({ text, files, secret, id }, net) {
    const auth = bearer(secret.token), media_ids = [];
    for (const f of files) { const b = new FormData(); b.append('file', blob(f), f.name); if (f.alt) b.append('description', f.alt); let m = await call(net, secret.server + '/api/v2/media', { method: 'POST', headers: auth, body: b }); for (let i = 0; !m.url && i < 30; i++) { await new Promise(r => setTimeout(r, net.pause ?? 1000)); m = await call(net, `${secret.server}/api/v1/media/${encodeURIComponent(m.id)}`, { headers: auth }); } media_ids.push(m.id); }
    // The same Idempotency-Key makes the server give back the first post instead of making a second one.
    const r = await call(net, secret.server + '/api/v1/statuses', json({ status: text, media_ids }, { ...auth, 'Idempotency-Key': id }), { posts: true }).catch(e => { if (e.unsure) { e.unsure = false; e.again = true; } throw e; });
    return { link: r.url || '' };
  },
};

// ---- Telegram channel or group ----
const telegram = {
  id: 'telegram', name: 'Telegram channel', kind: 'auto', limit: 4096, limitWithFiles: 1024, files: 10, fileMax: 10e6, types: ['image/jpeg', 'image/png', 'image/webp'], needs: 'text or file',
  help: 'In Telegram, message @BotFather and send /newbot. Add your new bot to your channel as an admin that may post.',
  fields: [F('token', 'Bot token', { secret: true }), F('chat', 'Channel', { hint: '@yourchannel' })],
  api: (t, m) => `https://api.telegram.org/bot${t}/${m}`,
  async connect(v, net) {
    const token = v.token.trim(); if (!/^\d+:[\w-]{30,}$/.test(token)) throw new NetworkError('That doesn\'t look like a bot token.');
    const chat = v.chat.trim().replace(/^https:\/\/t\.me\//, '@'), c = (await call(net, this.api(token, 'getChat'), json({ chat_id: chat }))).result;
    return { name: c.title || c.username || chat, handle: c.username ? '@' + c.username : String(c.id), secret: { token, chat: String(c.id), user: c.username || '' } };
  },
  async send({ text, files, secret }, net) {
    let r;
    if (!files.length) r = await call(net, this.api(secret.token, 'sendMessage'), json({ chat_id: secret.chat, text }), { posts: true });
    else { const b = new FormData(); b.append('chat_id', secret.chat);
      if (files.length === 1) { b.append('photo', blob(files[0]), files[0].name); b.append('caption', text); }
      else { b.append('media', JSON.stringify(files.map((f, i) => ({ type: 'photo', media: 'attach://f' + i, ...(i ? {} : { caption: text }) })))); files.forEach((f, i) => b.append('f' + i, blob(f), f.name)); }
      r = await call(net, this.api(secret.token, files.length === 1 ? 'sendPhoto' : 'sendMediaGroup'), { method: 'POST', body: b }, { posts: true }); }
    const m = [r.result].flat()[0]; return { link: secret.user && m ? `https://t.me/${secret.user}/${m.message_id}` : '' };
  },
};

// ---- Discord channel ----
const discord = {
  id: 'discord', name: 'Discord channel', kind: 'auto', limit: 2000, files: 10, fileMax: 10e6, types: IMAGES, needs: 'text or file',
  help: 'In your Discord server, open the channel\'s settings, then Integrations, then Webhooks. Make one and copy its URL.',
  fields: [F('hook', 'Webhook URL', { secret: true })],
  async connect(v, net) { const m = /^https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/(\d+)\/([\w-]+)$/.exec(v.hook.trim()); if (!m) throw new NetworkError('That isn\'t a Discord webhook URL.'); const hook = `https://discord.com/api/webhooks/${m[1]}/${m[2]}`, w = await call(net, hook); return { name: w.name || 'Discord', handle: '#' + (w.channel_id || m[1]), secret: { hook, guild: w.guild_id || '' } }; },
  async send({ text, files, secret }, net) {
    const body = { content: text, allowed_mentions: { parse: [] }, attachments: files.map((f, i) => ({ id: i, description: f.alt || undefined })) }; let o;
    if (files.length) { const b = new FormData(); b.append('payload_json', JSON.stringify(body)); files.forEach((f, i) => b.append(`files[${i}]`, blob(f), f.name)); o = { method: 'POST', body: b }; } else o = json(body);
    const r = await call(net, secret.hook + '?wait=true', o, { posts: true }); return { link: secret.guild && r.id ? `https://discord.com/channels/${secret.guild}/${r.channel_id}/${r.id}` : '' };
  },
};

// ---- Facebook Page ----
const G = 'https://graph.facebook.com/v26.0';
const facebook = {
  id: 'facebook', name: 'Facebook Page', kind: 'auto', limit: 63206, files: 10, fileMax: 4e6, types: IMAGES, needs: 'text or file',
  help: 'You need your own app on developers.facebook.com with pages_manage_posts and pages_read_engagement. In its Graph API Explorer, pick your Page and copy the Page access token.',
  fields: [F('token', 'Page access token', { secret: true })],
  async connect(v, net) { const t = v.token.trim(), p = await call(net, G + '/me?fields=id,name,category', { headers: bearer(t) }); if (!p.category) throw new NetworkError('That key belongs to a person, not to a Page. Pick your Page first.'); return { name: p.name, handle: 'Page ' + p.id, secret: { token: t, page: p.id } }; },
  async send({ text, files, secret }, net) {
    const auth = bearer(secret.token), up = async (f, more, posts) => { const b = new FormData(); b.append('source', blob(f), f.name); if (f.alt) b.append('alt_text_custom', f.alt); for (const k in more) b.append(k, more[k]); return call(net, `${G}/${secret.page}/photos`, { method: 'POST', headers: auth, body: b }, { posts }); };
    let id;
    if (files.length === 1) { const r = await up(files[0], { message: text }, true); id = r.post_id || r.id; }
    else { const attached_media = []; for (const f of files) attached_media.push({ media_fbid: (await up(f, { published: 'false' })).id }); id = (await call(net, `${G}/${secret.page}/feed`, json({ message: text, ...(attached_media.length ? { attached_media } : {}) }, auth), { posts: true })).id; }
    return { link: 'https://www.facebook.com/' + id };
  },
};

const hand = (id, name, limit, files, needs, open) => ({ id, name, kind: 'hand', limit, files, fileMax: 30e6, types: IMAGES, needs, open, fields: [F('handle', 'Your name there', { hint: '@name' })], async connect(v) { const h = v.handle.trim(); if (!h) throw new NetworkError('Fill in your name there.'); return { name: h, handle: h, secret: {} }; } });
export const networks = Object.fromEntries([bluesky, mastodon, telegram, discord, facebook,
  hand('instagram', 'Instagram', 2200, 10, 'file', 'https://www.instagram.com/'), hand('whatsapp', 'WhatsApp', 65536, 10, 'text or file', 'https://wa.me/?text={text}'), hand('x', 'X', 280, 4, 'text or file', 'https://x.com/intent/post?text={text}'),
  hand('linkedin', 'LinkedIn', 3000, 9, 'text or file', 'https://www.linkedin.com/feed/?shareActive=true&text={text}'), hand('threads', 'Threads', 500, 10, 'text or file', 'https://www.threads.net/intent/post?text={text}'), hand('youtube', 'YouTube post', 1500, 10, 'text or file', 'https://studio.youtube.com/')].map(n => [n.id, n]));

/** What stops this post on this network, in the person's words. Empty when it fits. */
export function check(n, text, files) {
  const max = files.length && n.limitWithFiles || n.limit, used = (n.count || count)(text), out = [];
  if (!text.trim() && !files.length) out.push('Write something or add a picture.');
  else if (n.needs === 'file' && !files.length) out.push(`${n.name} needs a picture.`);
  if (used > max) out.push(`${used - max} characters too long for ${n.name}, which takes ${max}.`);
  if (files.length > n.files) out.push(`${n.name} takes ${n.files} pictures at most.`);
  for (const f of files) { if (!n.types.includes(f.type)) out.push(`${n.name} doesn't take ${f.name}.`); else if (f.size > n.fileMax) out.push(`${f.name} is too big for ${n.name}. The limit is ${n.fileMax / 1e6} MB.`); }
  return out;
}
export const describe = n => ({ id: n.id, name: n.name, kind: n.kind, limit: n.limit, limitWithFiles: n.limitWithFiles, files: n.files, needs: n.needs, help: n.help || '', open: n.open || '', fields: n.fields, links23: n.id === 'mastodon' });
