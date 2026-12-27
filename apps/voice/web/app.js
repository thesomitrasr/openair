// The pages of TheOpenAir Voice. Own work of Timidlly.
import { record, toWav } from './sound.js';

const $ = id => document.getElementById(id), UI = window.OpenAirUI;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
const ICON = { play: 'M7 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', save: 'M12 4v11M7 11l5 5 5-5M5 20h14', send: 'M4 12l16-8-6 16-3-7z', bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', ok: 'M5 12l5 5 9-10', no: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8v5M12 16h.01', mic: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM6 11a6 6 0 0012 0M12 17v4' };
const small = (name, icon, onclick, props = {}) => el('button', { type: 'button', className: 'oa-btn quiet icon', ariaLabel: name, title: name, onclick, ...props }, UI.icon(ICON[icon]));
const when = t => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
/** Some steps are only for the person's own finger, never for an assistant that works in this page. */
const own = e => { if (e.isTrusted) return true; UI.toast('Only you can do this, not your assistant.'); return false; };

async function api(method, path, body) {
  const raw = body instanceof Blob, r = await fetch('/api/' + path, { method, headers: { 'X-OpenAir': 'voice', ...(body && { 'Content-Type': raw ? body.type || 'application/octet-stream' : 'application/json' }) }, body: raw ? body : body && JSON.stringify(body) })
    .catch(() => { throw new Error('The app has stopped. Start it again on the computer.'); });
  const j = await r.json(); if (!r.ok) throw new Error(j.error); return j;
}
const tell = e => UI.toast(e.message);

/* ---- what is shown ---- */
let S = null, drawn = '';
function go(tab) {
  for (const t of ['speak', 'voices', 'check']) { $(t).hidden = t !== tab; $('t-' + t).setAttribute('aria-selected', t === tab); }
  if (tab !== 'voices') closeNew();
  scrollTo(0, 0);
}
async function refresh() {
  S = await api('GET', 'state');
  const g = $('engine'), test = S.engine.kind === 'test';
  g.hidden = S.engine.ready && !test;
  if (!g.hidden) {
    const face = JSON.stringify([S.engine.kind, S.engine.installing, S.engine.failed, S.engine.note]);
    if (g.dataset.face !== face) {
      g.dataset.face = face;
      const text = S.engine.installing ? `Getting the voice engine. ${S.engine.installing}. You can go on using the app.` : S.engine.failed ? 'The voice engine did not install: ' + S.engine.failed : test ? 'You hear a humming test sound until you get the voice engine. It is free, downloads up to 5 GB, and then works without internet.' : S.engine.note || 'The voice engine is starting.';
      g.replaceChildren(UI.icon(ICON.no), el('div', { className: 'get' }, el('span', { textContent: text }), test && !S.engine.installing ? el('button', { type: 'button', className: 'oa-btn small', textContent: S.engine.failed ? 'Try again' : 'Get the voice engine', onclick: e => own(e) && api('POST', 'engine').then(refresh, tell) }) : null));
    }
  }
  const lists = JSON.stringify([S.voices, S.clips, S.engine.languages]);
  if (lists !== drawn) { drawn = lists; draw(); }
  const j = S.job; $('job').hidden = !j;
  if (j) { $('job-text').textContent = j.note || (j.by === 'assistant' ? 'Your assistant is making: ' : 'Making: ') + j.text; j.progress ? $('job-bar').value = j.progress : $('job-bar').removeAttribute('value'); }
}
function draw() {
  const any = S.voices.length > 0; $('none').hidden = any; $('say').hidden = !any;
  const v = $('voice'), was = v.value; v.replaceChildren(...S.voices.map(x => el('option', { value: x.id, textContent: x.name }))); if (S.voices.some(x => x.id === was)) v.value = was;
  const l = $('language'), old = l.value || localStorage.language || 'en', names = Object.entries(S.engine.languages).sort((a, b) => (b[0] === 'en') - (a[0] === 'en') || (b[0] === 'hi') - (a[0] === 'hi') || a[1].localeCompare(b[1]));
  l.replaceChildren(...names.map(([k, n]) => el('option', { value: k, textContent: n }))); if (names.some(([k]) => k === old)) l.value = old;
  kind(); $('voicelist').replaceChildren(...S.voices.map(voiceCard));
  $('clipbox').hidden = !S.clips.length; $('clips').replaceChildren(...S.clips.map(clipCard));
}
/** A voice trained with Piper has one language and no feelings. */
function kind() { const t = S.voices.find(x => x.id === $('voice').value)?.trained; $('langbox').hidden = $('feelbox').hidden = !!t; }

/* ---- clips ---- */
const player = new Audio(); let playing = null;
function play(url, button) {
  if (playing === button && !player.paused) return player.pause();
  if (playing !== button) { if (playing) face(playing, false); playing = button; player.src = url; }
  return player.play();
}
const face = (b, on) => b.replaceChildren(UI.icon(on ? ICON.pause : ICON.play));
player.onplay = () => face(playing, true); player.onpause = player.onended = () => playing && face(playing, false);
player.ontimeupdate = () => playing?.wave?.(player.currentTime / player.duration);
const shapes = new Map();
/** The shape of the sound. It fills with green as it plays. */
function wave(c) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), bars = 56; s.setAttribute('class', 'wave'); s.setAttribute('viewBox', `0 0 ${bars * 6} 54`); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('aria-hidden', 'true');
  const put = h => { s.replaceChildren(...h.map((v, i) => { const r = document.createElementNS(NS, 'rect'); r.setAttribute('x', i * 6 + 1); r.setAttribute('width', 3.6); r.setAttribute('rx', 1.8); r.setAttribute('height', 4 + v * 48); r.setAttribute('y', 25 - v * 24); r.setAttribute('fill', 'currentColor'); r.setAttribute('opacity', .35); return r; })); };
  s.to = p => [...s.children].forEach((r, i) => r.setAttribute('opacity', p > 0 && i / bars <= p ? 1 : .35));
  if (shapes.has(c.id)) put(shapes.get(c.id));
  else fetch(`/api/clips/${c.id}/sound`).then(r => r.arrayBuffer()).then(b => {
    const d = new Int16Array(b.slice(44, 44 + new DataView(b).getUint32(40, true))), n = Math.floor(d.length / bars), h = Array.from({ length: bars }, (_, i) => { let m = 0; for (let j = i * n; j < (i + 1) * n; j += 8) m = Math.max(m, Math.abs(d[j])); return m; }), top = Math.max(...h, 1);
    shapes.set(c.id, h.map(v => v / top)); put(shapes.get(c.id));
  }).catch(() => {});
  return s;
}
function clipCard(c) {
  const url = `/api/clips/${c.id}/sound`, w = wave(c), p = small(`Play: ${c.text.slice(0, 40)}`, 'play', () => play(url, p).catch?.(tell)); p.className = 'oa-btn icon'; p.wave = w.to; p.dataset.clip = c.id;
  return el('li', { className: 'oa-card item' }, el('div', { className: 'playrow' }, p, w), el('div', { className: 'words', textContent: c.text.length > 160 ? c.text.slice(0, 160) + '…' : c.text }),
    el('div', { className: 'oa-row' }, el('small', { className: 'oa-muted oa-grow', textContent: `${c.name}, ${Math.max(1, Math.round(c.seconds))} s, ${when(c.at)}${c.by === 'assistant' ? ', by your assistant' : ''}${c.test ? ', test sound' : ''}` }),
      small('Save on this device', 'save', () => { el('a', { href: url + '?save', download: '' }).click(); }), small('Send to another app', 'send', async () => UI.sendTo(`ai-voice-${c.name.toLowerCase().replace(/\s+/g, '-')}.wav`, await (await fetch(url)).blob(), 'voice')),
      small('Delete this clip', 'bin', async () => { if (await UI.ask('Delete this clip?', 'Delete')) api('DELETE', 'clips/' + c.id).then(refresh, tell); })));
}
$('text').oninput = () => { const n = $('text').value.length; $('count').textContent = n > (S?.longest || 2000) * .8 ? `${n} of ${S.longest} letters` : ''; };
$('voice').onchange = kind; $('language').onchange = () => { localStorage.language = $('language').value; };
$('feeling').onclick = e => { if (e.target.value) for (const b of $('feeling').children) b.setAttribute('aria-pressed', b === e.target); };
$('say').onsubmit = async e => {
  e.preventDefault(); const v = S.voices.find(x => x.id === $('voice').value);
  if (touch !== 'own' && !v.assistant) return UI.toast('Your assistant may not use this voice. You can allow it under Voices.');
  $('make').disabled = true; setTimeout(refresh, 150);
  try { const c = await api('POST', 'speak', { voice: v.id, text: $('text').value, language: $('language').value, feeling: $('feeling').querySelector('[aria-pressed=true]').value }); await refresh(); document.querySelector(`[data-clip="${c.id}"]`)?.click(); } catch (x) { tell(x); } finally { $('make').disabled = false; refresh().catch(() => {}); }
};
let touch = 'own'; // whose press sends the form
$('make').addEventListener('click', e => { touch = e.isTrusted ? 'own' : 'assistant'; }, true); $('text').addEventListener('keydown', () => { touch = 'own'; });
$('stop').onclick = () => api('POST', 'stop').then(refresh, tell);

/* ---- voices ---- */
function voiceCard(v) {
  const p = small(`Play the recording of ${v.name}`, 'play', () => play(`/api/voices/${v.id}/recording`, p)), s = el('input', { type: 'checkbox', className: 'oa-switch', checked: v.assistant, ariaLabel: `My assistant may use the voice of ${v.name}` });
  s.onclick = e => { if (!own(e)) return e.preventDefault(); api('PATCH', 'voices/' + v.id, { assistant: s.checked }).then(refresh, tell); };
  return el('li', { className: 'oa-card item' }, el('div', { className: 'oa-row' }, p, el('span', { className: 'oa-grow' }, el('b', { textContent: v.name }), el('br'), el('small', { className: 'oa-muted', textContent: `Agreed and recorded on ${when(v.at)}${v.trained ? ', own trained voice' : ''}` })),
    small(`Delete the voice of ${v.name}`, 'bin', async e => { if (own(e) && await UI.ask(`Delete the voice of ${v.name}, its recording${v.clips ? ` and ${v.clips} ${v.clips === 1 ? 'clip' : 'clips'} made with it` : ''}?`, 'Delete')) api('DELETE', 'voices/' + v.id).then(refresh, tell); })),
    el('label', { className: 'oa-row' }, el('span', { className: 'oa-grow', textContent: 'My assistant may use this voice' }), s));
}
let rec = null, heard = null;
function closeNew() { rec?.cancel(); rec = null; if (heard) URL.revokeObjectURL(heard); heard = null; $('new').hidden = true; $('new').replaceChildren(); $('add').hidden = false; }
function step1(name = '', language = 'en') {
  closeNew(); $('new').hidden = false; $('add').hidden = true;
  const n = el('input', { className: 'oa-field', value: name, maxLength: 60, autocomplete: 'name', placeholder: 'Asha' }), l = el('select', { className: 'oa-field' }, el('option', { value: 'en', textContent: 'English' }), el('option', { value: 'hi', textContent: 'Hindi' })); l.value = language;
  const t = el('select', { className: 'oa-field' }, el('option', { value: '', textContent: 'Copy it from the recording' }), ...S.trained.map(f => el('option', { value: f, textContent: f.replace(/\.onnx$/, '') })));
  const next = el('button', { type: 'button', className: 'oa-btn', textContent: 'Next' }); next.onclick = async () => { try { step2(await api('POST', 'consent', { name: n.value, language: l.value }), n.value.trim(), t.value); } catch (e) { tell(e); } };
  $('new').replaceChildren(el('h2', { textContent: 'Whose voice is it?' }), el('p', { className: 'oa-muted', textContent: 'The owner must be here now, to read a short text aloud.' }), el('label', { className: 'oa-label' }, 'Name of the owner', n), el('label', { className: 'oa-label' }, 'Language of the text', l),
    ...(S.trained.length ? [el('label', { className: 'oa-label' }, 'How the voice is made', t)] : []), el('div', { className: 'oa-row' }, next, el('button', { type: 'button', className: 'oa-btn quiet', textContent: 'Cancel', onclick: closeNew })));
  n.focus();
}
function step2(c, name, trained) {
  const text = el('p', { className: 'passage', lang: c.language }), parts = c.passage.split(new RegExp(`(${c.words.join('|')})(?=[ ,.।]|$)`)), from = parts.lastIndexOf(c.words[0]);
  text.append(...parts.map((p, i) => i >= from && c.words.includes(p) ? el('mark', { textContent: p }) : p));
  const bar = el('i'), meter = el('div', { className: 'meter' }, bar), time = el('span', { className: 'oa-muted', textContent: 'About 20 seconds. Find a quiet place.' }), b = el('button', { type: 'button', className: 'oa-btn' }, UI.icon(ICON.mic), 'Record');
  b.onclick = async e => {
    if (!own(e)) return;
    if (!rec) { try { rec = await record((v, s) => { bar.style.width = v * 100 + '%'; time.textContent = `Recording, ${Math.floor(s)} s`; }); b.replaceChildren('I have read it all'); } catch (x) { tell(x); } return; }
    const r = rec; rec = null; b.disabled = true; time.textContent = 'One moment'; try { step3(c, name, trained, await toWav(await r.stop())); } catch (x) { tell(x); step2(c, name, trained); }
  };
  $('new').replaceChildren(el('h2', { textContent: `${name}, read this aloud` }), text, meter, el('div', { className: 'oa-row' }, b, el('button', { type: 'button', className: 'oa-btn quiet', textContent: 'Cancel', onclick: closeNew }), time)); b.focus();
}
function step3(c, name, trained, wav) {
  heard = URL.createObjectURL(wav);
  const tick = el('input', { type: 'checkbox', className: 'oa-check' }), save = el('button', { type: 'button', className: 'oa-btn', textContent: 'Save this voice', disabled: true });
  tick.onclick = e => { if (!own(e)) return e.preventDefault(); save.disabled = !tick.checked; };
  save.onclick = async e => {
    if (!own(e)) return; save.disabled = true;
    try { const v = await api('POST', `voices?consent=${c.id}&mine=yes&trained=${encodeURIComponent(trained)}`, wav); closeNew(); await refresh(); $('voice').value = v.id; kind(); UI.toast(`The voice of ${v.name} is ready.`); } catch (x) { tell(x); if (/too old|just now/.test(x.message)) step1(name, c.language); else step2(c, name, trained); }
  };
  $('new').replaceChildren(el('h2', { textContent: 'Listen to it once' }), el('audio', { controls: true, src: heard }), el('p', { className: 'oa-muted', textContent: 'All the words should be clear, with no other people talking.' }),
    el('label', { className: 'tick' }, tick, el('span', { textContent: `I am ${name}. This is my own voice, I read the text myself, and I agree to what it says.` })), el('div', { className: 'oa-row' }, save, el('button', { type: 'button', className: 'oa-btn quiet', textContent: 'Read it again', onclick: () => step2(c, name, trained) })));
}
$('add').onclick = () => step1();

/* ---- was this made here? ---- */
async function look(f) {
  const out = $('found'), show = (icon, t) => { out.hidden = false; out.replaceChildren(UI.icon(ICON[icon]), el('span', { textContent: t })); };
  show('no', 'Checking ' + f.name);
  try {
    let r = await api('POST', 'check/file', f);
    if (!r.made && r.marks) r = await api('POST', 'check', await toWav(f));
    if (r.made) show('ok', `Yes. This clip was made here with AI on ${when(r.at)}.`);
    else if (r.mark) show('ok', 'It has the hidden mark of Chatterbox, so it was made with AI. It may come from here, or from another app that uses Chatterbox.');
    else show('no', r.marks ? 'Not found. It is not one of your clips, and it has no Chatterbox mark. It can still be made by another AI.' : 'It is not one of your clips. The hidden mark can only be checked when the voice engine is installed.');
  } catch (e) { show('no', e.message); }
}
$('pick').onchange = e => { if (e.target.files[0]) look(e.target.files[0]); e.target.value = ''; };
$('drop').ondragover = e => { e.preventDefault(); $('drop').classList.add('over'); }; $('drop').ondragleave = () => $('drop').classList.remove('over');
$('drop').ondrop = e => { e.preventDefault(); $('drop').classList.remove('over'); if (e.dataTransfer.files[0]) look(e.dataTransfer.files[0]); };

for (const t of ['speak', 'voices', 'check']) $('t-' + t).onclick = () => go(t);
document.querySelector('[data-go]').onclick = () => { go('voices'); step1(); };
$('about').onclick = async () => UI.about({ ...S.app, notices: await (await fetch('/licenses.txt')).text() });

OpenAir.connect('voice', { play_clip: async ({ clip }) => { await refresh(); const b = document.querySelector(`[data-clip="${CSS.escape(clip)}"]`); if (!b) throw new Error('There is no clip with that id.'); go('speak'); await play(`/api/clips/${clip}/sound`, b); return 'Playing it now.'; } });
OpenAir.onOpen(f => { go('check'); return look(f); }).catch(tell);
refresh().catch(tell);
(async function again() { await new Promise(r => setTimeout(r, S?.job ? 500 : document.hidden ? 8000 : 2000)); await refresh().catch(() => {}); again(); })();
