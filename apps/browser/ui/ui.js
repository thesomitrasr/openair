// The window: tabs, address bar, questions, find, start page. The side panels are in panels.js.
let S = { tabs: [], asks: [] }, info = { features: [] }, panel = '';
const cur = () => S.tabs.find(t => t.id === S.active) || {}, has = f => info.features.includes(f), ctrl = () => info.mac ? '⌘' : 'Ctrl+';
for (const [i, n] of [['back', 'back'], ['fwd', 'fwd'], ['again', 'again'], ['star', 'star'], ['menu', 'menu'], ['keys', 'key'], ['fprev', 'up'], ['fnext', 'down'], ['fend', 'stop']]) $(i).append(icon(n));

function measure() { const r = $('page').getBoundingClientRect(), cover = panel && innerWidth <= 760; call('box', { x: r.x, y: r.y, width: r.width, height: cover ? 0 : r.height }); }
new ResizeObserver(measure).observe($('page'));

const tabName = t => t.onion && !t.url ? 'Tor tab' : t.private && !t.url ? 'Private tab' : t.title || t.site;
function tabOf(t) {
  const e = el('div', { className: 'tab' + (t.loading ? ' busy' : '') + (t.private ? ' private' : '') + (t.onion ? ' onion' : ''), draggable: true, title: t.title, onclick: () => call('tab', 'show', t.id), onauxclick: e => e.button === 1 && call('tab', 'close', t.id), oncontextmenu: e => { e.preventDefault(); call('tab', 'show', t.id); show('tab'); } }, t.icon ? el('img', { src: t.icon, alt: '' }) : el('span', { className: 'dot' }), el('b', { textContent: tabName(t) }), t.sound || t.muted ? el('button', { className: t.muted ? 'off' : '', ariaLabel: (t.muted ? 'Turn sound on in ' : 'Mute ') + t.title, onclick: x => { x.stopPropagation(); call('tab', 'mute', t.id); } }, icon('sound')) : null, el('button', { ariaLabel: 'Close ' + t.title, onclick: x => { x.stopPropagation(); call('tab', 'close', t.id); } }, icon('stop')));
  e.setAttribute('role', 'tab'); e.setAttribute('aria-selected', t.id === S.active); if (t.group) e.style.setProperty('--g', t.group.colour); e.classList.toggle('in-group', !!t.group);
  e.ondragstart = x => x.dataTransfer.setData('text/oa-tab', t.id); e.ondragover = x => x.dataTransfer.types.includes('text/oa-tab') && x.preventDefault(); e.ondrop = x => { x.preventDefault(); call('move', +x.dataTransfer.getData('text/oa-tab'), t.id); }; return e;
}
function draw() {
  const c = cur(), strip = []; let g = null;
  for (const t of S.tabs) { if (t.group && t.group.name !== g) { const n = t.group.name, k = S.tabs.filter(x => x.group?.name === n).length, b = el('button', { className: 'group', textContent: t.group.shut ? `${n} ${k}` : n, ariaLabel: `${t.group.shut ? 'Open' : 'Fold'} the group ${n}`, onclick: () => call('fold', n), oncontextmenu: e => { e.preventDefault(); show('groups'); } }); b.style.setProperty('--g', t.group.colour); strip.push(b); } g = t.group?.name; if (!t.group?.shut) strip.push(tabOf(t)); }
  $('tabs').replaceChildren(...strip, el('button', { className: 't', ariaLabel: 'New tab', onclick: () => call('tab', 'new') }, icon('plus'))); document.body.classList.toggle('secret', !!S.priv);
  if (document.activeElement !== $('address')) $('address').value = c.url ? c.url.replace(/^https:\/\//, '').replace(/\/$/, '') : '';
  const web3 = /^(ipfs|ipns|web3):/.test(c.url || ''); $('lock').replaceChildren(icon(!c.url ? 'find' : c.onion ? 'mask' : c.secure ? 'lock' : web3 ? 'globe' : 'open')); $('lock').title = !c.url ? '' : c.onion ? 'This tab uses Tor' : c.secure ? 'The connection is encrypted' : web3 ? 'A web3 page. Its files were checked against its address' : 'Not encrypted: others on the network can read this page';
  $('back').disabled = !c.back; $('fwd').disabled = !c.forward; $('again').replaceChildren(icon(c.loading ? 'stop' : 'again')); $('again').ariaLabel = c.loading ? 'Stop loading' : 'Reload';
  $('shield').replaceChildren(icon('shield'), String(c.allowed ? 'Off' : c.blocked || 0)); $('star').disabled = !c.url; $('star').ariaPressed = !!c.marked; $('keys').hidden = !(c.keys || c.form?.pass || c.form?.details); $('keys').classList.toggle('has', !!c.keys);
  $('who').hidden = !(S.priv || S.people > 1); $('who').textContent = S.priv ? 'Private' : S.person; $('start').hidden = !!c.url; $('oops').hidden = !c.error; if (c.error) oops(c);
  $('start').querySelector('h1').replaceChildren(...(c.onion ? ['Tor ', el('span', { textContent: 'tab' })] : c.private ? ['Private ', el('span', { textContent: 'window' })] : ['TheOpenAir ', el('span', { textContent: 'Browser' })]));
  $('count').textContent = c.onion ? 'Everything in this tab goes through Tor. For real anonymity use Tor Browser: there, everyone looks the same.' : c.private ? 'Pages, cookies and sign-ins are forgotten when you close it. Sites, your internet provider and your workplace can still see your visit.' : S.total ? `${S.total.toLocaleString()} trackers and ads blocked so far` : 'Trackers and ads are blocked until you allow them';
  $('asks').replaceChildren(...S.asks.filter(a => !a.tab || a.tab === S.active).map(a => el('div', { className: 'ask' }, el('span', {}, a.title ? el('b', { textContent: a.title }) : null, a.text), btn(a.yes, () => call('answer', a.id, 'yes'), ''), a.always ? btn(a.always, () => call('answer', a.id, 'always')) : null, btn(a.no, () => call('answer', a.id, 'no')))));
  $('working').hidden = !S.working; if (S.working) { $('working').querySelector('span').textContent = S.working.paused ? 'You have control' : S.working.text; $('take').textContent = S.working.paused ? 'Hand back' : 'Take control'; }
  if (['shield', 'downloads', 'zoom', 'tab', 'groups'].includes(panel) && !$('panel').contains(document.activeElement?.closest('input,select'))) show(panel);
}
function oops(c) {
  const e = c.error, o = $('oops'), k = []; let h = 'This page didn\'t open', p = 'The site didn\'t answer.';
  if (c.onion) p = [-130, -120, -121, -106].includes(e.code) ? 'Tor isn\'t running any more. Open Tor Browser, leave it open, and try again.' : 'The .onion site or Tor didn\'t answer. These sites are often slow or closed. Try again in a minute.'; else if (e.code === -105 || e.code === -137) p = `There is no site at ${c.site}, or your internet is off. Check the spelling.`; else if (e.code === -106) p = 'You\'re offline. Check your internet.'; else if (e.code <= -200 && e.code > -300) { h = 'This connection isn\'t safe'; p = `${c.site} couldn't prove who it is. Someone could be reading what you send. It's best not to go on.`; } else if (e.why === 'crashed') { h = 'This page stopped working'; p = 'Reload it to try again.'; }
  k.push(el('button', { className: 'oa-btn', textContent: 'Try again', onclick: () => call('nav', 'reload') }));
  if (e.http) { p += ' It may only work without encryption. Then others on your network can read and change what you see there.'; k.push(el('button', { className: 'oa-btn quiet', textContent: 'Open without encryption', onclick: () => call('openHttp') })); }
  o.querySelector('h1').textContent = h; o.querySelector('p').textContent = p; o.querySelector('.oa-row').replaceChildren(...k);
}

/* find on the page */
function finder(on) { $('finder').hidden = !on; if (on) { $('findtext').select(); $('findtext').focus(); if ($('findtext').value) call('find', $('findtext').value); } else { $('found').textContent = ''; call('find', ''); } }
$('findtext').oninput = () => { if (!$('findtext').value) $('found').textContent = ''; call('find', $('findtext').value); }; $('finder').onsubmit = e => { e.preventDefault(); call('find', $('findtext').value, false, true); }; $('fprev').onclick = () => call('find', $('findtext').value, true, true); $('fend').onclick = () => finder(false);
$('findtext').onkeydown = e => { if (e.key === 'Escape') finder(false); if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); call('find', $('findtext').value, true, true); } };

browser.on((n, d) => { if (n === 'tabs') { const was = cur(), had = S.active; S = d; if (cur().url && (had !== S.active || was.url !== cur().url) && document.activeElement === $('address')) $('address').blur(); draw(); } if (n === 'say') heard(d); if (n === 'focus' && d) (cur().url ? $('address') : $('search')).select(); if (n === 'panel') d === 'find' ? finder(true) : panel === d ? close() : show(d); if (n === 'found') $('found').textContent = d.all ? `${d.now} of ${d.all}` : 'Not found'; if (n === 'note') note(d); if (n === 'downloads') note('Downloading ' + d); if (n === 'marks') shelf(); });
$('bar').onsubmit = e => { e.preventDefault(); const v = $('address').value; if (v.trim()) { $('address').blur(); tried(call)('open', v); } }; $('go').onsubmit = e => { e.preventDefault(); if ($('search').value.trim()) { tried(call)('open', $('search').value); $('search').value = ''; } };
$('address').onfocus = () => { $('address').value = cur().url || ''; $('address').select(); }; $('address').onblur = () => setTimeout(draw, 50);
$('back').onclick = () => call('nav', 'back'); $('fwd').onclick = () => call('nav', 'forward'); $('again').onclick = () => call('nav', cur().loading ? 'stop' : 'reload'); $('star').onclick = () => call('mark');
for (const b of ['shield', 'ai', 'menu', 'keys', 'who']) $(b).onclick = () => { const p = b === 'who' ? 'people' : b === 'keys' ? 'fill' : b; panel === p ? close() : show(p); };
$('halt').onclick = () => call('stop'); $('take').onclick = () => call('control', !S.working?.paused); addEventListener('keydown', e => { if (e.key === 'Escape' && panel && !$('panel').hidden) close(); });
const shelf = () => call('lists').then(l => $('shelf').replaceChildren(...l.marks.slice(0, 8).map(m => el('button', { textContent: m.t || m.u, onclick: () => call('open', m.u) }))));
addEventListener('DOMContentLoaded', () => call('ready').then(i => { info = i; if (i.mac) document.body.classList.add('mac'); measure(); shelf(); $('search').focus(); draw(); }));
