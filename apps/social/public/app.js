// The screens of TheOpenAir Social. No framework. Own work of Timidlly.
const $ = (s, r = document) => r.querySelector(s), UI = window.OpenAirUI;
/** h('button.oa-btn', {onclick}, 'Text'): text always goes in as text, never as HTML. */
function h(tag, props, ...kids) { const [t, ...c] = tag.split('.'), e = document.createElement(t); if (c.length) e.className = c.join(' '); if (props && (props.nodeType || Array.isArray(props) || typeof props !== 'object')) { kids.unshift(props); props = null; } for (const [k, v] of Object.entries(props || {})) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e[k] = v; else if (k in e && !/^(list|form)$/.test(k)) e[k] = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false && k !== '')); return e; }
async function api(path, body) { const r = await fetch('/api/' + path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), b = await r.json().catch(() => ({})); if (r.status === 401 && path !== 'login') { login(); throw new Error('Sign in first.'); } if (!r.ok) throw new Error(b.error || 'It didn\'t work.'); return b; }
const act = f => async e => { const b = e?.currentTarget; if (b?.tagName === 'BUTTON') b.disabled = true; try { await f(e); } catch (x) { UI.toast(x.message); } finally { if (b) b.disabled = false; } };
const I = { write: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', posts: 'M5 5h14M5 12h14M5 19h9', people: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', pic: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9h.01', x: 'M6 6l12 12M18 6L6 18', warn: 'M12 8v5M12 16.5h.01M12 3l10 18H2z', ok: 'M5 12l5 5 9-10', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', phone: 'M8 3h8v18H8zM11 18h2' };
const icon = k => UI.icon(I[k]), SHORT = { bluesky: 'Bs', mastodon: 'Ma', telegram: 'Tg', discord: 'Di', facebook: 'Fb', instagram: 'Ig', whatsapp: 'Wa', x: 'X', linkedin: 'in', threads: 'Th', youtube: 'Yt' };
const badge = (n, big) => h('span.badge' + (big ? '.big' : ''), { ariaHidden: 'true' }, SHORT[n] || '?');
const day = t => new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }), clock = t => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const localValue = t => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
const STATE = { draft: 'Draft', scheduled: 'On the calendar', sending: 'Sending', done: 'Shared', partly: 'Needs you', failed: 'Not sent', missed: 'Missed' };
const GO = { waiting: 'waiting', sending: 'sending', sent: 'shared', failed: 'not sent', unsure: 'not sure it arrived', hand: 'ready for you to share' };

let S = null, posts = [], view = 'write', D = blank(), month = new Date(), picked = null, tab = 'all';
function blank() { return { id: null, text: '', at: null, on: new Set(), own: {}, files: [] }; }
const net = id => S.networks.find(n => n.id === id), chars = new Intl.Segmenter('en', { granularity: 'grapheme' });
const count = (n, s) => [...chars.segment(n.links23 ? s.replace(/https?:\/\/\S+/g, 'x'.repeat(23)) : s)].length;

async function load() { [S, posts] = await Promise.all([api('start'), api('posts')]); }
const needs = () => posts.filter(p => ['partly', 'failed', 'missed'].includes(p.state)).length;
function nav() {
  $('#nav').hidden = false;
  $('#nav').replaceChildren(...[['write', 'Write', 'write'], ['calendar', 'Calendar', 'cal'], ['posts', 'Posts', 'posts'], ['accounts', 'Accounts', 'people']].map(([v, name, i]) => h('button', { 'aria-current': view === v ? 'page' : undefined, onclick: () => go(v) }, icon(i), name, v === 'posts' && needs() ? h('em', { ariaLabel: needs() + ' need you' }, String(needs())) : null)));
}
function go(v) { view = v; draw(); scrollTo(0, 0); $('#main').focus({ preventScroll: true }); history.replaceState(null, '', '#' + v); }
function draw() { nav(); $('#main').replaceChildren(...[({ write, calendar, posts: postList, accounts })[view]()].flat().filter(Boolean)); if (view === 'write') paint(); }

/* ---- Write ---- */
function write() {
  if (!S.accounts.length) return [h('h1', 'Write a post'), h('div.oa-card.empty', h('h2', 'Connect your first account'), h('p.oa-muted', 'Then you write once here, and it goes to all of them.'), h('button.oa-btn', { onclick: () => go('accounts') }, 'Connect an account'))];
  const text = h('textarea.oa-field', { id: 'text', ariaLabel: 'Your post', placeholder: 'What do you want to say?', value: D.text, oninput: e => { D.text = e.target.value; paint(); } });
  const file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', multiple: true, hidden: true, onchange: e => { addFiles([...e.target.files]); e.target.value = ''; } });
  text.onpaste = e => { const f = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/')); if (f.length) { e.preventDefault(); addFiles(f); } };
  return [h('h1', D.id ? 'Change the post' : 'Write a post'), h('div.two',
    h('div.stack',
      h('section.oa-card.stack', h('h2', 'Share it to'), h('div.chips', S.accounts.map(a => h('button.chip', { type: 'button', ariaPressed: String(D.on.has(a.id)), onclick: e => { D.on.has(a.id) ? D.on.delete(a.id) : D.on.add(a.id); e.currentTarget.ariaPressed = String(D.on.has(a.id)); paint(); } }, badge(a.network), h('span', net(a.network).name + ' ' + (a.network === 'facebook' ? a.name : a.handle || a.name)))))),
      h('section.oa-card.stack', { ondragover: e => e.preventDefault(), ondrop: e => { e.preventDefault(); addFiles([...e.dataTransfer.files]); } }, text, h('div.pics', { id: 'pics' }), h('div.oa-row', h('button.oa-btn.quiet.small', { onclick: () => file.click() }, icon('pic'), 'Add pictures'), file, h('span.count', { id: 'count' }))),
      helper(text),
      h('section.oa-card.stack', h('h2', 'When'), h('div.chips', quick().map(([n, t]) => h('button.chip.plain', { onclick: () => { D.at = t; $('#at').value = localValue(t); paint(); } }, n))),
        h('label.oa-label', 'Day and time', h('input.oa-field', { type: 'datetime-local', id: 'at', value: D.at ? localValue(D.at) : '', min: localValue(Date.now()), oninput: e => { D.at = e.target.value ? new Date(e.target.value).getTime() : null; paint(); } })), h('small.oa-muted', 'Your own time zone: ' + Intl.DateTimeFormat().resolvedOptions().timeZone + '. The app has to be running at that time.')),
      h('div.bar', h('button.oa-btn', { id: 'plan', onclick: act(() => keep('scheduled')) }, 'Put on the calendar'), h('button.oa-btn.quiet', { id: 'now', onclick: act(now) }, 'Share now'), h('button.oa-btn.quiet', { onclick: act(() => keep('draft')) }, 'Keep as draft'))),
    h('div.stack', { id: 'looks' }))];
}
/* Help from the person's own AI model, the one they set in the Hub. It only suggests: nothing changes until they press "Use this". */
let ai = null;
async function model() { try { ai = window.OpenAir?.aiInfo && /^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? await OpenAir.aiInfo() : { ready: false, says: 'Your AI model works when you open this app on your own computer.' }; } catch { ai = { ready: false, says: 'TheOpenAir Hub is not running, so the AI parts wait.' }; } return ai; }
function helper(text) {
  const box = h('section.oa-card.stack', { id: 'ai' }, h('h2', 'Help from AI')); let stop = null;
  const show = i => {
    if (!i.ready) return box.replaceChildren(h('h2', 'Help from AI'), h('p.oa-muted', { style: 'margin:0' }, i.says || 'No AI model is set yet.'), /^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? h('div.oa-row', h('a.oa-btn.quiet.small', { href: 'http://127.0.0.1:8770/#ai', target: '_blank', rel: 'noopener' }, 'Add an AI model'), h('button.oa-btn.quiet.small', { onclick: async () => show(await model()) }, 'Look again')) : '');
    const idea = h('input.oa-field', { ariaLabel: 'What should the post say?', placeholder: 'What should the post say?' }), out = h('div.stack');
    const run = async (what, words) => {
      if (stop) return; const n = chosen().map(a => net(a.network)), limit = Math.min(...n.map(x => D.files.length && x.limitWithFiles || x.limit), 2000);
      stop = new AbortController(); const view = h('p', { ariaLive: 'polite', style: 'white-space:pre-wrap;margin:0' }, 'Thinking...'), end = h('button.oa-btn.quiet.small', { onclick: () => stop?.abort() }, 'Stop'); out.replaceChildren(view, end); let got = '';
      try {
        const r = await OpenAir.ai({ system: `You help a person write a post for ${n.map(x => x.name).join(', ') || 'social media'}. ${what} Keep it under ${limit} characters. Write in the person's own voice and in the language they use, unless asked for another. Don't make up facts, prices, names or links. Give only the text of the post, with no quotes around it and no comments.`, prompt: words, max_tokens: 1200, signal: stop.signal }, t => { got += t; view.textContent = got; });
        const t = (r.text || got).trim(); view.textContent = t;
        end.replaceWith(h('div.oa-row', h('button.oa-btn.small', { onclick: () => { D.text = t; text.value = t; out.replaceChildren(); paint(); } }, 'Use this'), h('button.oa-btn.quiet.small', { onclick: () => out.replaceChildren() }, 'Not this')));
      } catch (x) { out.replaceChildren(h('div.warn', icon('warn'), h('span', stop.signal.aborted ? 'Stopped.' : x.message))); } finally { stop = null; }
    };
    const change = (name, what) => h('button.chip.plain', { onclick: () => D.text.trim() ? run(what, D.text) : UI.toast('Write something first.') }, name);
    box.replaceChildren(h('h2', 'Help from AI'), h('small.oa-muted', i.says), h('div.oa-row', h('div.oa-grow', idea), h('button.oa-btn.quiet', { onclick: () => idea.value.trim() ? run('Write the post from their idea.', idea.value) : idea.focus() }, 'Write it')),
      h('div.chips', change('Shorter', 'Make their post shorter and keep its meaning.'), change('Fix mistakes', 'Correct only spelling and grammar.'), change('Friendlier', 'Make their post warmer.'), change('In Hindi', 'Translate their post to natural, everyday Hindi.'), change('In English', 'Translate their post to natural, everyday English.')), out);
    idea.onkeydown = e => { if (e.key === 'Enter' && idea.value.trim()) run('Write the post from their idea.', idea.value); };
  };
  if (ai) show(ai); model().then(i => { if (box.isConnected || !ai) show(i); }); return box;
}
function quick() { const n = new Date(), at = (d, H) => { const t = new Date(n); t.setDate(t.getDate() + d); t.setHours(H, 0, 0, 0); return t.getTime(); }; return [['In an hour', Math.ceil((Date.now() + 36e5) / 3e5) * 3e5], n.getHours() < 18 && ['Tonight at 7', at(0, 19)], ['Tomorrow at 9', at(1, 9)], ['Tomorrow at 6 PM', at(1, 18)]].filter(Boolean); }
const chosen = () => S.accounts.filter(a => D.on.has(a.id)), said = a => D.own[a.id] ?? D.text;
let asked = 0, timer;
function paint() {
  if (view !== 'write' || !$('#looks')) return;
  const list = chosen(), low = list.map(a => { const n = net(a.network); return [n.name, (D.files.length && n.limitWithFiles || n.limit) - count(n, said(a))]; }).sort((a, b) => a[1] - b[1])[0];
  $('#count').replaceChildren(low ? (low[1] < 0 ? h('span.over', `${-low[1]} too many for ${low[0]}`) : `${low[1]} left for ${low[0]}`) : '');
  $('#plan').disabled = !list.length || !D.at; $('#now').disabled = !list.length;
  const pics = $('#pics'); pics.hidden = !D.files.length;
  if (pics.dataset.ids !== D.files.map(f => f.id).join()) { pics.dataset.ids = D.files.map(f => f.id).join(); pics.replaceChildren(...D.files.map(f => h('figure', h('div.box', h('img', { src: '/api/files/' + f.id, alt: f.alt || f.name }), h('button.oa-btn.icon.x.quiet', { ariaLabel: 'Take out ' + f.name, onclick: () => { D.files = D.files.filter(x => x !== f); paint(); } }, icon('x'))), h('input.oa-field', { ariaLabel: 'Describe ' + f.name, placeholder: 'Describe it', value: f.alt, oninput: e => { f.alt = e.target.value; } })))); }
  const looks = $('#looks'), keys = list.map(a => a.id).join();
  if (looks.dataset.keys !== keys) { looks.dataset.keys = keys; looks.replaceChildren(h('h2', list.length ? 'How it will look' : ''), ...list.map(look)); if (!list.length) looks.replaceChildren(h('div.oa-card.empty', h('p.oa-muted', 'Pick an account to see how your post will look there.'))); }
  for (const a of list) refresh(a);
  clearTimeout(timer); const mine = ++asked; timer = setTimeout(async () => { try { const r = await api('check', { text: D.text, texts: D.own, files: D.files.map(f => ({ id: f.id })) }); if (mine !== asked) return; for (const a of chosen()) { const w = $(`#w-${a.id}`); if (w) w.replaceChildren(...(D.text || D.files.length || D.own[a.id] ? r[a.id] || [] : []).map(t => h('div.warn', icon('warn'), h('span', t)))); } } catch { /* shown when they press */ } }, 250);
}
function look(a) {
  const n = net(a.network);
  return h('section.oa-card', { id: 'look-' + a.id }, h('div.oa-row', badge(a.network, true), h('div.oa-grow', h('b', a.name), h('br'), h('small.oa-muted', n.name + (n.kind === 'hand' ? ', you share this one' : ''))), h('button.oa-btn.quiet.small', { onclick: e => { if (a.id in D.own) delete D.own[a.id]; else D.own[a.id] = D.text; const b = $('.own', $('#look-' + a.id)); b.hidden = !(a.id in D.own); b.value = D.own[a.id] ?? ''; e.currentTarget.textContent = a.id in D.own ? 'Use the same text' : 'Change here'; paint(); if (!b.hidden) b.focus(); } }, a.id in D.own ? 'Use the same text' : 'Change here')),
    h('textarea.oa-field.own', { ariaLabel: 'Text only for ' + n.name, hidden: !(a.id in D.own), value: D.own[a.id] ?? '', style: 'margin-top:12px;min-height:110px', oninput: e => { D.own[a.id] = e.target.value; paint(); } }), h('div.view', { style: 'margin-top:12px' }), h('div.shot'), h('div', { id: 'w-' + a.id, role: 'status' }));
}
function refresh(a) {
  const box = $('#look-' + a.id); if (!box) return; const t = said(a), v = $('.view', box); v.hidden = a.id in D.own;
  v.replaceChildren(...t.split(/(https?:\/\/\S+|(?<=^|\s)[#@][\p{L}\p{N}_.@-]+)/gu).filter(Boolean).map(x => /^(https?:|[#@])/.test(x) && x.length > 1 ? h('span', { style: 'color:var(--oa-text);font-weight:600' }, x) : x)); if (!t) v.replaceChildren(h('span.oa-muted', 'Your words show here.'));
  const s = $('.shot', box), ids = D.files.slice(0, 4).map(f => f.id).join(); if (s.dataset.ids !== ids) { s.dataset.ids = ids; s.replaceChildren(...D.files.slice(0, 4).map(f => h('img', { src: '/api/files/' + f.id, alt: '' }))); }
}
/** Makes a photo small enough for every network. It also leaves out where the photo was taken. */
async function small(f) {
  if (f.type === 'image/gif' || (f.type === 'image/png' && f.size < 9e5)) return f;
  const b = await createImageBitmap(f), c = document.createElement('canvas'); let side = 2048;
  for (let i = 0; i < 6; i++) { const k = Math.min(1, side / Math.max(b.width, b.height)); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); const o = await new Promise(r => c.toBlob(r, 'image/jpeg', .9 - i * .08)); if (o.size < 95e4 || i === 5) return o; side *= .85; }
}
async function addFiles(files) {
  for (const f of files) { if (D.files.length >= 10) { UI.toast('10 pictures at most.'); break; } try { const r = await fetch('/api/files?name=' + encodeURIComponent(f.name || 'picture'), { method: 'POST', body: await small(f) }), b = await r.json(); if (!r.ok) throw new Error(b.error); D.files.push(b); } catch (e) { UI.toast(/decode|source image/i.test(e.message) ? 'That picture can\'t be opened.' : e.message); } }
  paint();
}
const body = state => ({ id: D.id || undefined, text: D.text, at: D.at, state, targets: chosen().map(a => ({ account: a.id, text: D.own[a.id] ?? null })), files: D.files.map(f => ({ id: f.id, alt: f.alt })) });
async function keep(state) { await api('posts', body(state)); const t = D.at; D = blank(); await load(); UI.toast(state === 'draft' ? 'Kept as a draft.' : `On the calendar for ${day(t)}, ${clock(t)}.`); if (state === 'draft') tab = 'draft'; else { month = new Date(t); picked = new Date(t).toDateString(); } go(state === 'draft' ? 'posts' : 'calendar'); }
async function now() { const l = chosen(), auto = l.filter(a => net(a.network).kind === 'auto'); if (!await UI.ask(auto.length ? `Share it now to ${auto.map(a => net(a.network).name).join(', ')}?` : 'Get it ready to share now?', auto.length ? 'Share now' : 'Get it ready')) return; await api('posts/now', body('scheduled')); D = blank(); tab = 'all'; await load(); go('posts'); }
function change(p) { D = { id: p.state === 'done' || p.state === 'partly' || p.state === 'failed' ? null : p.id, text: p.text, at: p.at > Date.now() ? p.at : null, on: new Set(p.targets.map(t => t.account)), own: Object.fromEntries(p.targets.filter(t => t.text !== null).map(t => [t.account, t.text])), files: p.files.map(f => ({ ...f })) }; go('write'); }

/* ---- Posts ---- */
function card(p) {
  return h('article.oa-card.post', h('div.meta', h('span.oa-pill', STATE[p.state]), p.at ? h('span', `${day(p.at)}, ${clock(p.at)}`) : null, p.by === 'assistant' ? h('span', 'written by the assistant') : null),
    p.text ? h('p.view', p.text.length > 280 ? p.text.slice(0, 280) + '…' : p.text) : null, p.files.length ? h('div.thumbs', p.files.map(f => h('img', { src: '/api/files/' + f.id, alt: f.alt || f.name }))) : null,
    p.state === 'missed' ? h('div.oa-note', icon('warn'), h('span', 'The app wasn\'t running at that time, so nothing was sent. Pick a new time.')) : null,
    h('ul.to', p.targets.map(t => h('li', badge(t.network), h('span.oa-grow', h('b', net(t.network).name), ' ', p.state === 'draft' || p.state === 'scheduled' || p.state === 'missed' ? t.handle || t.name : GO[t.state], t.note ? h('small.oa-muted', { style: 'display:block' }, t.note) : null),
      t.link ? h('a.oa-btn.quiet.small', { href: t.link, target: '_blank', rel: 'noopener' }, 'See it') : null, t.state === 'hand' ? [h('button.oa-btn.small', { onclick: act(() => share(p, t)) }, 'Share'), h('button.oa-btn.quiet.small', { onclick: act(async () => { await api('posts/shared', { id: p.id, account: t.account }); }) }, 'I shared it')] : null,
      ['failed', 'unsure'].includes(t.state) ? h('button.oa-btn.quiet.small', { onclick: act(async () => { if (t.state === 'unsure' && !await UI.ask('It may have arrived already. Did you look at the account first?', 'Yes, send again')) return; await api('posts/retry', { id: p.id, account: t.account }); }) }, 'Send again') : null))),
    p.state === 'sending' ? null : h('div.oa-row', h('button.oa-btn.quiet.small', { onclick: () => change(p) }, ['draft', 'scheduled', 'missed'].includes(p.state) ? 'Change' : 'Use again'), h('button.oa-btn.quiet.small', { onclick: act(async () => { if (!await UI.ask(['done', 'partly'].includes(p.state) ? 'Take it off this list? The post stays on the networks.' : 'Delete this post?', ['done', 'partly'].includes(p.state) ? 'Take it off' : 'Delete')) return; await api('posts/remove', { id: p.id }); }) }, ['done', 'partly'].includes(p.state) ? 'Take off the list' : 'Delete')));
}
async function share(p, t) {
  const n = net(t.network), text = t.text ?? p.text, files = navigator.canShare ? await Promise.all(p.files.map(async f => new File([await (await fetch('/api/files/' + f.id)).blob()], f.name, { type: f.type }))) : [];
  const what = files.length ? { files, text } : { text };
  // Most apps drop the words when a picture comes along, so the words are copied too.
  try { await navigator.clipboard.writeText(text); } catch { /* no clipboard here */ }
  if (files.length && navigator.canShare?.(what)) { UI.toast(`The words are copied. Pick ${n.name}, then paste them.`); try { await navigator.share(what); } catch (e) { if (e.name !== 'AbortError') throw e; } return; }
  if (files.length) for (const f of p.files) h('a', { href: '/api/files/' + f.id, download: f.name }).click();
  open(n.open.replace('{text}', encodeURIComponent(text)), '_blank', 'noopener'); UI.toast(files.length ? 'The words are copied and the pictures are in your downloads.' : 'The words are copied.');
}
function postList() {
  const T = [['all', 'All'], ['draft', 'Drafts'], ['needs', 'Need you'], ['done', 'Shared']], l = posts.filter(p => tab === 'all' || (tab === 'needs' ? ['partly', 'failed', 'missed'].includes(p.state) : p.state === tab)).map(p => [['partly', 'failed', 'missed'].includes(p.state) ? 0 : p.state === 'sending' ? 1 : p.state === 'scheduled' ? 2 : p.state === 'draft' ? 3 : 4, p]).sort(([a, p], [b, q]) => a - b || (a === 2 ? p.at - q.at : q.changed - p.changed)).map(x => x[1]);
  return [h('h1', 'Posts'), h('div.oa-tabs', { role: 'group', ariaLabel: 'Which posts' }, T.map(([k, n]) => h('button', { ariaPressed: String(tab === k), onclick: () => { tab = k; draw(); } }, n))), h('div.stack', { style: 'margin-top:16px;max-width:760px' }, l.length ? l.map(card) : h('div.oa-card.empty', h('p.oa-muted', 'Nothing here yet.'), h('button.oa-btn', { onclick: () => go('write') }, 'Write a post')))];
}

/* ---- Calendar ---- */
function calendar() {
  const y = month.getFullYear(), m = month.getMonth(), first = new Date(y, m, 1), lead = (first.getDay() + 6) % 7, cells = Math.ceil((lead + new Date(y, m + 1, 0).getDate()) / 7) * 7, by = {};
  for (const p of posts) if (p.at) (by[new Date(p.at).toDateString()] ||= []).push(p); for (const k in by) by[k].sort((a, b) => a.at - b.at);
  const move = d => () => { month = new Date(y, m + d, 1); draw(); }, today = new Date().toDateString(), sel = picked && by[picked];
  return [h('h1', 'Calendar'), h('div.oa-row', h('button.oa-btn.quiet.icon', { ariaLabel: 'Month before', onclick: move(-1) }, icon('left')), h('h2.oa-grow', { style: 'margin:0;text-align:center' }, first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })), h('button.oa-btn.quiet.icon', { ariaLabel: 'Next month', onclick: move(1) }, icon('right'))),
    h('div.days', { style: 'margin-top:14px' }, [...Array(7)].map((_, i) => h('b', new Date(2024, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'short' }))), [...Array(cells)].map((_, i) => { const d = new Date(y, m, 1 - lead + i), k = d.toDateString(), l = by[k] || []; return h('button.day' + (d.getMonth() !== m ? '.other' : '') + (k === today ? '.today' : ''), { ariaPressed: String(picked === k), ariaLabel: `${day(d)}, ${l.length} posts`, onclick: () => { picked = k; draw(); $('#thatday')?.scrollIntoView({ block: 'nearest' }); } }, h('span', String(d.getDate())), l.slice(0, 3).map(p => h('small', `${clock(p.at)} ${p.text}`))); })),
    picked ? h('section.stack', { id: 'thatday', style: 'margin-top:18px;max-width:760px' }, h('div.oa-row', h('h2.oa-grow', { style: 'margin:0' }, day(picked)), new Date(picked).getTime() + 864e5 > Date.now() ? h('button.oa-btn.small', { onclick: () => { const t = new Date(picked); t.setHours(9); D = blank(); D.at = t.getTime() > Date.now() ? t.getTime() : Math.ceil((Date.now() + 36e5) / 3e5) * 3e5; go('write'); } }, 'Write for this day') : null), sel ? sel.map(card) : h('p.oa-muted', 'Nothing on this day.')) : null];
}

/* ---- Accounts ---- */
function accounts() {
  const group = (k, t, w) => h('section.stack', h('h2', t), h('p.oa-muted', { style: 'margin:-8px 0 0' }, w), h('div.nets', S.networks.filter(n => n.kind === k).map(n => h('button.oa-glass', { onclick: () => connect(n), ariaLabel: 'Connect ' + n.name }, badge(n.id, true), h('span', h('b', n.name))))));
  return [h('h1', 'Accounts'), h('div.stack', { style: 'gap:26px' },
    S.accounts.length ? h('section.oa-card', h('ul.oa-list', S.accounts.map(a => h('li', badge(a.network, true), h('span.oa-grow', h('b', a.name), h('br'), h('small.oa-muted', `${net(a.network).name} ${a.handle}`), a.problem ? h('div.warn', icon('warn'), a.problem) : null), a.problem ? h('button.oa-btn.small', { onclick: () => connect(net(a.network)) }, 'Connect again') : null, h('button.oa-btn.quiet.small', { ariaLabel: 'Take out ' + a.name, onclick: act(async () => { if (await UI.ask(`Take out ${a.name}? Its key is deleted here.`, 'Take it out')) await api('accounts/remove', { id: a.id }); }) }, 'Take out'))))) : null,
    group('auto', 'Shared by the app', 'These send by themselves at the time you pick.'), group('hand', 'Shared by you, one tap', 'These networks want an approved or paid developer account before an app may post. So the app gets the post ready, and you tap Share.'),
    h('section.oa-card.stack', h('h2', 'More'), h('div.oa-row', h('button.oa-btn.quiet.small', { onclick: phone }, icon('phone'), S.password ? 'Change the password' : 'Use it from my phone'), h('button.oa-btn.quiet.small', { onclick: act(async () => { if (!await UI.ask('The key lets your assistant write, plan and send posts here. Show it?', 'Show the key')) return; const k = await api('key', {}); box('Connect my assistant', h('p', 'Give these two to your assistant or another AI agent that speaks MCP.'), h('label.oa-label', 'Address', h('input.oa-field', { readOnly: true, value: k.url })), h('label.oa-label', 'Key', h('input.oa-field', { readOnly: true, value: k.key, type: 'password', autocomplete: 'off' })), h('button.oa-btn', { onclick: act(async () => { await navigator.clipboard.writeText(k.key); UI.toast('The key is copied.'); }) }, 'Copy the key')); }) }, 'Connect my assistant'), S.password ? h('button.oa-btn.quiet.small', { onclick: act(async () => { await api('logout', {}); login(); }) }, 'Sign out') : null, h('button.oa-btn.quiet.small', { onclick: () => UI.about({ name: S.name.full, version: S.name.version, notices: `Our own code, made without code from other social posting apps.\n\nFonts: Inter and Space Grotesk, SIL Open Font License 1.1.\n\nThe networks' names belong to their owners. This app is not made or endorsed by them.` }) }, 'About and licenses'))))];
}
function box(title, ...kids) { const d = h('dialog.oa-dialog.oa', h('h2', title), h('div.stack', kids, h('button.oa-btn.quiet', { type: 'button', onclick: () => d.close() }, 'Close'))); document.body.append(d); d.onclose = () => d.remove(); d.showModal(); return d; }
function form(title, fields, yes, done, ...more) {
  const d = h('dialog.oa-dialog.oa', h('h2', title), h('form.stack', { onsubmit: e => { e.preventDefault(); const b = $('button.go', d); b.disabled = true; b.textContent = 'One moment'; $('.err', d).replaceChildren(); done(Object.fromEntries(fields.map(f => [f.key, d.querySelector(`[name="${f.key}"]`).value]))).then(() => d.close(), x => { $('.err', d).replaceChildren(h('div.warn', icon('warn'), x.message)); }).finally(() => { b.disabled = false; b.textContent = yes; }); } }, more,
    fields.map(f => h('label.oa-label', f.label, h('input.oa-field', { name: f.key, type: f.secret ? 'password' : 'text', autocomplete: f.auto || 'off', placeholder: f.hint || '', value: f.value || '', required: true, autocapitalize: 'none', spellcheck: false }))), h('div.err', { role: 'alert' }), h('div.oa-row', h('button.oa-btn.go', yes), h('button.oa-btn.quiet', { type: 'button', onclick: () => d.close() }, 'Cancel'))));
  document.body.append(d); d.onclose = () => d.remove(); d.showModal();
}
const connect = n => form('Connect ' + n.name, n.fields, 'Connect', async v => { await api('accounts', { network: n.id, values: v }); await load(); UI.toast(n.name + ' is connected.'); draw(); }, n.help ? h('p.oa-muted', { style: 'margin:0' }, n.help) : null, n.kind === 'auto' ? h('p.oa-muted', { style: 'margin:0' }, 'The key stays on this computer, encrypted.') : null);
const phone = () => form(S.password ? 'Change the password' : 'Use it from my phone', [...(S.password ? [{ key: 'old', label: 'Old password', secret: true, auto: 'current-password' }] : []), { key: 'password', label: 'New password, 10 characters or more', secret: true, auto: 'new-password' }], 'Save', async v => { await api('password', v); await load(); UI.toast('Saved.'); draw(); }, h('p.oa-muted', { style: 'margin:0' }, 'With a password set, the app can also run on your server behind https. The README has the steps.'));
function login() { $('#nav').hidden = true; const p = h('input.oa-field', { type: 'password', autocomplete: 'current-password', required: true }), err = h('div', { role: 'alert' }); $('#main').replaceChildren(h('form.oa-card.stack.login', { onsubmit: async e => { e.preventDefault(); try { await api('login', { password: p.value }); await boot(); } catch (x) { err.replaceChildren(h('div.warn', icon('warn'), x.message)); } } }, h('h1', { style: 'margin:0' }, 'Sign in'), h('label.oa-label', 'Password', p), err, h('button.oa-btn', 'Sign in'))); }

let live, soon;
async function boot() {
  await load(); const v = location.hash.slice(1); if (['write', 'calendar', 'posts', 'accounts'].includes(v)) view = v; draw();
  live?.close(); live = new EventSource('/api/events'); live.onmessage = () => { clearTimeout(soon); soon = setTimeout(async () => { await load().catch(() => { }); nav(); if (view !== 'write' && !document.querySelector('dialog[open]')) draw(); }, 200); };
}
// On this computer the Hub's own copy of the script lets the assistant see and use these screens. Without the Hub nothing happens.
if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) document.head.append(h('script', { src: 'http://127.0.0.1:8770/openair-app.js', onload: () => { OpenAir.connect('social', {}); if (view === 'write' && $('#ai')) draw(); OpenAir.onOpen?.(f => { go('write'); addFiles([f]); }); } }));
boot().catch(e => { if (!$('#main').children.length) $('#main').replaceChildren(h('div.oa-card.empty', h('p', e.message))); });
