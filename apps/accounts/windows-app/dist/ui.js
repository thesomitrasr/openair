// Small pieces the screens are made of. Everything typed by a person is put in as text, never as markup.
(function (g) {
  'use strict';
  const h = g.h = function (tag, o, ...kids) {
    const e = document.createElement(tag); if (o && (typeof o !== 'object' || o.nodeType || Array.isArray(o))) { kids.unshift(o); o = null; }
    for (const [k, v] of Object.entries(o || {})) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'value') e.value = v; else if (k in e && typeof v === 'boolean') e[k] = v; else e.setAttribute(k, v); }
    for (const k of kids.flat(3)) if (k !== null && k !== undefined && k !== false) e.append(k); return e;
  };
  g.icon = n => { const s = document.getElementById('icons').content.querySelector(`[data-i="${n}"]`); return s ? s.cloneNode(true) : ''; };
  g.btn = (text, on, o = {}) => h('button', { type: 'button', class: 'oa-btn small ' + (o.class ?? 'quiet'), onclick: on, title: o.title, 'data-id': o.id }, o.icon && g.icon(o.icon), text);
  g.field = (label, input, cls) => h('label', { class: 'f ' + (cls || '') }, h('span', label), input);
  g.pick = (options, value, on, o = {}) => { const s = h('select', { ...o, onchange: () => on && on(s.value) }, options.map(([v, t]) => h('option', { value: v }, t))); s.value = value ?? ''; return s; };
  g.toggle = (text, on, change) => { const i = h('input', { type: 'checkbox', class: 'oa-switch', checked: !!on, onchange: () => change(i.checked) }); return h('label', { class: 'sw' }, i, h('span', text)); };
  g.note = (text, more) => h('div', { class: 'note' }, g.icon('info'), h('div', { class: 'grow' }, h('p', text), more));
  g.toast = t => OpenAirUI.toast(t);
  g.dialog = function (title, body, o = {}) { const d = h('dialog', { class: 'oa-dialog oa big', 'aria-label': title }, h('h2', title), body); document.body.append(d); d.addEventListener('close', () => { d.remove(); o.closed && o.closed(); }); d.showModal(); return d; };

  /** A field that finds things as you type. options(): [{id, label, sub, more}]. add(text): makes a new one and gives it back. */
  g.combo = function ({ options, value, label, on, add, addText = 'Add', free, placeholder = '' }) {
    let id = value || '', list = null, at = 0, shown = []; const name = i => (options().find(o => o.id === i) || {}).label || '', input = h('input', { type: 'text', role: 'combobox', autocomplete: 'off', 'aria-expanded': 'false', 'aria-label': label, placeholder, value: id ? name(id) : free || '' });
    const close = () => { if (list) { list.remove(); list = null; input.setAttribute('aria-expanded', 'false'); } }, set = (o, quiet) => { id = o ? o.id : ''; if (o) input.value = o.label; close(); if (!quiet) on(o || null, input.value.trim()); };
    const find = q => { q = q.trim().toLowerCase(); const l = options(); if (!q) return l.slice(0, 60); const a = l.filter(o => o.label.toLowerCase().startsWith(q) || (o.code || '').toLowerCase() === q), b = l.filter(o => !a.includes(o) && (o.label + ' ' + (o.sub || '')).toLowerCase().includes(q)); return a.concat(b).slice(0, 60); };
    function draw(all) {
      close(); const q = input.value.trim(); shown = find(all ? '' : q); at = Math.max(0, shown.findIndex(o => o.id === id)); const exact = shown.some(o => o.label.toLowerCase() === q.toLowerCase());
      list = h('div', { class: 'pop', role: 'listbox' }, shown.map((o, i) => h('button', { type: 'button', role: 'option', tabindex: '-1', 'aria-selected': String(i === at), onpointerdown: e => e.preventDefault(), onclick: () => set(o) }, o.label, o.sub && h('small', o.sub))), add && !exact && h('button', { type: 'button', class: 'add', role: 'option', tabindex: '-1', onpointerdown: e => e.preventDefault(), onclick: () => { const t = all ? '' : input.value.trim(); close(); add(t, o => o && set(o)); } }, q && !all ? `${addText}: ${q}` : addText));
      if (!list.children.length) { list = null; return; } const r = input.getBoundingClientRect(), under = innerHeight - r.bottom > 200 || r.top < 200, w = Math.max(r.width, 230); Object.assign(list.style, { left: Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px', width: w + 'px' }, under ? { top: r.bottom + 5 + 'px', maxHeight: Math.min(290, innerHeight - r.bottom - 14) + 'px' } : { bottom: innerHeight - r.top + 5 + 'px', maxHeight: Math.min(290, r.top - 14) + 'px' });
      (input.closest('dialog') || document.body).append(list); input.setAttribute('aria-expanded', 'true');
    }
    const move = n => { const b = list ? [...list.children] : []; if (!b.length) return draw(); at = (at + n + b.length) % b.length; b.forEach((x, i) => x.setAttribute('aria-selected', String(i === at))); b[at].scrollIntoView({ block: 'nearest' }); };
    input.addEventListener('focus', () => { input.select(); }); input.addEventListener('click', () => { if (!list) draw(true); }); input.addEventListener('input', () => { id = ''; draw(); if (free !== undefined) on(null, input.value.trim()); });
    input.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!list) draw(true); else move(e.key === 'ArrowDown' ? 1 : -1); } else if (e.key === 'Enter' && list) { e.preventDefault(); e.stopPropagation(); const b = list.children[at]; if (b) { b.click(); if (!b.classList.contains('add')) g.nextField(input); } } else if (e.key === 'Escape' && list) { e.preventDefault(); e.stopPropagation(); close(); } });
    const settle = () => { if (id) return; const q = input.value.trim().toLowerCase(), o = q && options().find(o => o.label.toLowerCase() === q || (o.code || '').toLowerCase() === q); if (o) set(o); else if (!q) on(null, ''); else if (free === undefined) { const l = find(q); if (l.length === 1) set(l[0]); } };
    input.addEventListener('change', settle); input.addEventListener('blur', () => { close(); settle(); }); input.pickId = i => { const o = options().find(x => x.id === i); if (o) set(o); }; return input;
  };
  addEventListener('scroll', e => { if (!(e.target.closest && e.target.closest('.pop'))) document.querySelectorAll('.pop').forEach(p => { if (p.matches(':hover')) return; p.remove(); }); }, true);

  g.wide = () => matchMedia('(min-width:760px)').matches;
  /** Enter goes to the next field of a form, and from the last one to Save. */
  g.nextField = function (from, back) { const f = from.closest('form[data-save]'); if (!f) return false; const l = [...f.querySelectorAll('input:not([type=checkbox]):not([type=file]),select,textarea,.bar button')].filter(e => e.offsetWidth && !e.disabled && (!e.classList.contains('g-in') || !e.hidden)), d = back ? -1 : 1; for (let i = l.indexOf(from) + d; l[i]; i += d) { l[i].focus(); if (document.activeElement !== l[i]) continue; if (l[i].select && l[i].type !== 'date') l[i].select(); return true; } return false; }; // a field in a closed part can't be focused, so it is passed over

  /** A report as a sheet: arrows, copy to Excel, sums of what is selected, and Enter opens the line. */
  g.reportSheet = function (t, o = {}) {
    const raw = (k, v) => v === null || v === undefined || v === '' ? '' : k === 'money' || k === 'rate' ? BooksKit.plain(v, 2) : k === 'price' ? BooksKit.plain(v, 4) : k === 'qty' ? BooksKit.plain(v, 3).replace(/\.?0+$/, '') : String(v), first = t.cols[0].k === 'date' || t.cols[0].k === 'int' ? 1 : 0, some = t.rows.length > 400 ? t.rows.filter((_, i) => i % Math.ceil(t.rows.length / 400) === 0) : t.rows;
    const cols = t.cols.map((c, i) => ({ t: c.t, kind: c.k, link: i === first && t.rows.some(r => r.go), get: r => raw(c.k, r.c[i]), show: r => Reports.show(c.k, r.c[i]), cls: r => i === first && r.go ? 'lk' : '', tip: r => c.k === 'text' && String(r.c[i] ?? '').length > 24 ? String(r.c[i]) : '', w: Math.max(58, Math.min(330, Math.max(c.t.length * 6.4 + 22, ...some.map(r => Reports.show(c.k, r.c[i]).length * (c.k === 'text' ? 8.5 : 8.7) + 20)))) })); const long = cols.map((c, i) => [t.cols[i].k === 'text' ? c.w : 0, i]).sort((a, b) => b[0] - a[0])[0]; cols[long[1]].grow = true;
    return g.sheet({ label: t.title, ro: true, cols, rows: t.rows, state: r => [r.b === 2 ? 'b2' : r.b ? 'b' : '', r.h ? 'sec' : '', r.off ? 'off' : ''].join(' '), open: r => r.go && o.open(r.go), says: () => t.rows.some(r => r.go) ? 'Enter or a double click opens the line' : '', rowsShown: o.rowsShown, empty: o.empty });
  };

  /** One report table, with rows that lead somewhere. */
  g.table = function (t) {
    const text = k => k === 'text' || k === 'date';
    return h('div', { class: 'tw' }, h('table', { class: 'rep' }, h('thead', h('tr', t.cols.map(c => h('th', { class: text(c.k) ? '' : 'n' }, c.t)))), h('tbody', t.rows.length ? t.rows.map(r => h('tr', { class: [r.go && 'go', r.b === 2 ? 'b2' : r.b && 'b', r.h && 'h', r.off && 'off'].filter(Boolean).join(' '), onclick: r.go && (e => { if (!e.target.closest('a')) App.go(r.go); }) }, r.c.map((v, i) => h('td', { class: text(t.cols[i].k) ? (/^(Number|Bill|Which|Date|Due)$/.test(t.cols[i].t) ? 'nb' : '') : 'n' }, r.go && i === (t.cols[0].k === 'date' ? 1 : 0) ? h('a', { href: '#/' + r.go }, Reports.show(t.cols[i].k, v)) : Reports.show(t.cols[i].k, v))))) : h('tr', h('td', { colspan: String(t.cols.length), class: 'none' }, 'Nothing here for these dates.')))));
  };
})(window);
