if (new URLSearchParams(location.search).has('home')) document.documentElement.classList.add('home');
const $ = i => document.getElementById(i), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const post = (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) }).then(async r => { if (!r.ok) throw new Error(await r.text()); return r.json(); });
let state = { apps: [], files: [], log: [] }, tt;
const toast = t => { $('toast').textContent = t; if ($('toast').matches(':popover-open')) $('toast').hidePopover(); $('toast').showPopover(); $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 5000); };
const size = n => n < 1e6 ? Math.ceil(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
function open(a, file) {
  if (a.problem) return toast(a.name + ' can\'t open. ' + a.problem);
  if (a.kind === 'web') return void window.open(a.url + (file ? '?open=' + encodeURIComponent(file) : ''), 'openair-' + a.slug);
  post('/api/open', { app: a.slug, file }).then(r => toast(r.text), e => toast(e.message));
}
function info(a) {
  $('info').querySelector('h2').textContent = a.name; $('what').textContent = a.about || '';
  $('based').textContent = a.basedOn ? `Version ${a.version}. Based on ${a.basedOn.name} (${a.basedOn.license}). Not made or endorsed by that project.` : `Version ${a.version}. Made by Timidlly.`;
  $('go').onclick = () => { $('info').close(); open(a); }; $('info').showModal();
}
function draw() {
  const q = $('find').value.trim().toLowerCase(), hit = s => !q || s.toLowerCase().includes(q);
  const apps = state.apps.filter(a => hit(a.name + ' ' + a.about + ' ' + a.category)), files = state.files.filter(f => hit(f.name));
  $('apps').replaceChildren(...apps.map(a => el('div', { className: 'app', id: 'app-' + a.slug },
    el('button', { onclick: () => open(a) }, el('img', { src: a.icon, alt: '' }), el('span', { style: 'min-width:0' }, a.name.replace(/^(The)?OpenAir /, ''), a.open ? el('span', { className: 'on', textContent: 'Open now' }) : el('small', { textContent: a.about || '' }))),
    el('button', { className: 'more', textContent: 'About', ariaLabel: 'About ' + a.name, onclick: () => info(a) }))));
  $('none').hidden = apps.length > 0; $('none').textContent = q ? 'No app matches that.' : 'No apps yet. Put an app in the apps folder and open this page again.';
  $('folder').textContent = (state.files.length ? 'All your apps share this folder: ' : 'Your apps share one folder. Put a file in it and it shows here: ') + (state.folder || '');
  $('files').replaceChildren(...files.slice(0, 12).map(f => { const ext = '.' + f.name.split('.').pop().toLowerCase(), a = state.apps.find(a => a.opens.includes(ext));
    return el('li', {}, el('span', { textContent: f.name }), el('small', { textContent: size(f.size) }), ...(a ? [el('button', { className: 'oa-btn quiet small', textContent: 'Open', ariaLabel: `Open ${f.name} in ${a.name}`, onclick: () => open(a, f.name) })] : [])); }));
  $('work').hidden = !state.log.length;
  $('log').replaceChildren(...state.log.slice(0, 12).map(l => el('li', {}, el('span', { textContent: l.text }), el('small', { textContent: new Date(l.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }))));
}
const load = () => fetch('/api/state').then(r => r.json()).then(s => { state = s; draw(); });
$('find').oninput = draw;
$('find').onkeydown = e => { if (e.key === 'Enter') document.querySelector('#apps button')?.click(); };
$('stop').onclick = () => post('/api/stop').then(() => toast('Stopped'));
$('connect').onclick = () => post('/api/key').then(k => { $('url').value = k.url; $('secret').value = k.key; $('key').showModal(); });
$('copy').onclick = () => navigator.clipboard.writeText(`${$('url').value}\n${$('secret').value}`).then(() => toast('Copied'), () => toast('Select the text and copy it.'));
$('close').onclick = () => $('key').close(); $('key').onclose = () => { $('secret').value = ''; }; $('done').onclick = () => $('info').close();
/* ---- AI models ---- */
let A = null; const form = $('aiform'), F = form.elements, btn = (t, f, l) => el('button', { type: 'button', className: 'oa-btn quiet small', textContent: t, ariaLabel: l || t, onclick: f });
const doing = (b, f) => async () => { b.disabled = true; try { await f(); } catch (e) { toast(e.message); } finally { b.disabled = false; } };
async function drawAI() {
  A = await fetch('/api/ai').then(r => r.json()); const none = !A.list.length;
  $('aihow').textContent = none ? 'Add a model once and every TheOpenAir app can use it. The apps work without one too, only their AI parts wait.' : A.strong ? 'Your keys are encrypted on this computer, and the apps never see them.' : 'Your keys are encrypted on this computer, and the apps never see them. This computer has no password store, so the file that opens them is protected only by your own sign-in.';
  $('ailist').replaceChildren(...A.list.map(m => { const t = btn('Test', null, 'Test ' + m.name); t.onclick = doing(t, async () => { toast('Asking ' + m.name + '…'); toast(m.name + ' says: ' + (await post('/api/ai/try', { id: m.id })).text); });
    const d = btn(A.main === m.id ? 'Default' : 'Make default', () => post('/api/ai/choose', { id: m.id }).then(drawAI), `Make ${m.name} the default`); d.disabled = A.main === m.id;
    return el('li', {}, el('span', {}, m.name, el('small', { textContent: [m.model, m.online ? 'What an app sends it leaves this computer' : 'Stays on this computer'].filter(Boolean).join(' · ') })), d, t, btn('Remove', () => { if (confirm(`Remove ${m.name}?${m.hasKey ? ' Its key is deleted from this computer.' : ''}`)) post('/api/ai/remove', { id: m.id }).then(drawAI); }, 'Remove ' + m.name)); }));
  $('aiapps').hidden = none || !state.apps.length;
  $('aiapps').querySelector('ul').replaceChildren(...state.apps.map(a => { const s = el('select', { className: 'oa-field', ariaLabel: 'AI model for ' + a.name, onchange: () => post('/api/ai/choose', { app: a.slug, id: s.value }).then(drawAI) }, new Option('Default', ''), ...A.list.map(m => new Option(m.name + (m.model ? ' · ' + m.model : ''), m.id)), new Option('No AI', 'none')); s.value = A.apps[a.slug] || ''; return el('li', {}, el('span', { textContent: a.name }), s); }));
}
function kind() { const k = A.kinds[F.kind.value]; $('aihint').textContent = k.hint; form.querySelector('[data-f=base]').hidden = !(k.asksBase || F.kind.value === 'local'); F.base.value = k.asksBase ? '' : k.base || ''; form.querySelector('[data-f=key]').hidden = F.kind.value === 'local' || !!k.noModel; form.querySelector('[data-f=key] span').textContent = k.needsKey ? 'Key' : 'Key, if the server wants one'; form.querySelector('[data-f=model]').hidden = !!k.noModel; F.model.value = k.model || ''; F.key.value = ''; $('ainames').replaceChildren(); $('aierr').hidden = true; if (F.kind.value === 'local') names(); }
async function names() { const l = await post('/api/ai/names', { kind: F.kind.value, base: F.base.value, key: F.key.value.trim() }).catch(() => []); $('ainames').replaceChildren(...l.map(n => new Option(n, n))); if (l.length && !F.model.value) F.model.value = l.length === 1 || F.kind.value === 'local' ? l[0] : ''; if (l.length) F.model.placeholder = `Pick one of ${l.length}`; }
const adding = on => { form.hidden = !on; $('airow').hidden = on; if (on) { kind(); F.kind.focus(); } else form.reset(); };
$('aib').onclick = async () => { await drawAI(); F.kind.replaceChildren(...Object.entries(A.kinds).map(([k, v]) => new Option(v.name, k))); $('ai').showModal(); adding(!A.list.length); };
F.kind.onchange = kind; F.base.onchange = F.key.onchange = names; $('ainew').onclick = () => adding(true); $('aicancel').onclick = () => adding(false); $('aiclose').onclick = () => $('ai').close(); $('ai').onclose = () => form.reset();
form.onsubmit = async e => { e.preventDefault(); $('aierr').hidden = true; try { const m = await post('/api/ai/add', { kind: F.kind.value, base: F.base.value, key: F.key.value, model: F.model.value }); adding(false); await drawAI(); toast(m.name + ' is added.'); } catch (x) { $('aierr').textContent = x.message; $('aierr').hidden = false; } };
if (location.hash === '#ai') load().then(() => $('aib').click());
new EventSource('/api/events').onmessage = load; post('/api/reload').then(load);
addEventListener('focus', load);
