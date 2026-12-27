/* Small parts the editors share: buttons, sliders, colors, windows, undo, files. Own work of Timidlly. */
(function (g) {
  'use strict';
  var UI = g.OpenAirUI, desk = g.openairDesktop || null, K = g.Kit = {};
  var clamp = K.clamp = function (n, a, b) { return Math.min(b, Math.max(a, n)); };
  K.$ = function (id) { return document.getElementById(id); }; K.clone = function (x) { return JSON.parse(JSON.stringify(x)); }; K.desk = desk;
  K.icon = function (n) { var s = K.$('icons').content.querySelector('[data-i="' + n + '"]'); return s ? s.cloneNode(true) : document.createElement('i'); };
  var el = K.el = function (tag, a) { var e = document.createElement(tag), k; for (k in a || {}) { var v = a[k]; if (v === null || v === undefined) continue; if (k === 'on') for (var n in v) e.addEventListener(n, v[n]); else if (k === 'text') e.textContent = v; else if (k === 'value' || k === 'checked' || k === 'disabled') e[k] = v; else e.setAttribute(k, v); } [].slice.call(arguments, 2).forEach(function (c) { if (c) e.append(c); }); return e; };
  K.say = function (e) { UI.toast(typeof e === 'string' ? e : e.message || String(e)); };
  var run = K.run = function (f) { return function () { var a = arguments, me = this; Promise.resolve().then(function () { return f.apply(me, a); }).catch(K.say); }; };
  var btn = K.btn = function (cls, name, ic, fn, a) { var hide = /\bib\b|\bsq\b/.test(cls); return el('button', Object.assign({ type: 'button', class: cls, 'aria-label': hide ? name : null, title: hide ? name : null, on: { click: run(fn) } }, a), ic && K.icon(ic), hide ? null : name); };
  K.color = function (c, none) { if (c === undefined) return undefined; c = String(c).trim(); if (none && /^(none|clear|transparent|null|)$/i.test(c)) return null; var t = document.createElement('canvas').getContext('2d'); t.fillStyle = '#010203'; t.fillStyle = c; var o = t.fillStyle; if (o === '#010203' && !/^#010203$/i.test(c)) throw new Error('I don\'t know the color ' + c.slice(0, 40) + '. Use one such as #019961.'); if (o[0] !== '#') { var m = o.match(/\d+/g); o = '#' + m.slice(0, 3).map(function (n) { return (+n).toString(16).padStart(2, '0'); }).join(''); } return o; };
  K.number = function (v, a, b, name) { if (v === undefined || v === null || v === '') return undefined; v = Number(v); if (!isFinite(v)) throw new Error('That is not a number: ' + name); return clamp(v, a, b); };
  K.oneOf = function (v, list, name) { if (list.indexOf(v) < 0) throw new Error('For ' + name + ', use one of: ' + list.join(', ') + '.'); return v; };

  // ---------- pieces of a panel. live(true) while a slider moves.
  K.live = false;
  K.slider = function (text, v, a, b, input, done, step, unit) {
    var out = el('output'), i = el('input', { type: 'range', min: a, max: b, step: step || 1, 'aria-label': text }); i.value = v; var mark = function () { var z = clamp((0 - a) / (b - a), 0, 1) * 100, p = (i.value - a) / (b - a) * 100; i.style.setProperty('--a', Math.min(z, p) + '%'); i.style.setProperty('--b', Math.max(z, p) + '%'); out.textContent = +i.value + (unit || ''); }; mark();
    i.addEventListener('input', function () { K.live = true; mark(); input(+i.value); }); i.addEventListener('change', function () { K.live = false; mark(); input(+i.value); if (done) done(); });
    return el('label', { class: 'sl' }, el('span', { text: text }), out, i);
  };
  K.chips = function (list, now, fn) { var d = el('div', { class: 'chips' }); list.forEach(function (c) { d.append(el('button', { type: 'button', class: 'chip', 'aria-pressed': c[0] === now, on: { click: run(function () { return fn(c[0]); }) } }, c[1])); }); return d; };
  K.row = function () { var d = el('div', { class: 'chips' }); [].slice.call(arguments).forEach(function (x) { if (x) d.append(x); }); return d; };
  K.COLORS = [['#ffffff', 'White'], ['#000000', 'Black'], ['#019961', 'Green'], ['#0A2922', 'Dark green'], ['#DDF1E8', 'Light green'], ['#E5484D', 'Red'], ['#F76B15', 'Orange'], ['#FFD43B', 'Yellow'], ['#2F80ED', 'Blue'], ['#D6409F', 'Pink']];
  K.colors = function (now, fn, none, list) {
    var d = el('div', { class: 'sw' }); if (none) d.append(el('button', { type: 'button', class: 'none', 'aria-label': none, title: none, 'aria-pressed': !now, on: { click: run(function () { return fn(null); }) } }, el('i')));
    (list || K.COLORS).forEach(function (c) { d.append(el('button', { type: 'button', 'aria-label': c[1], title: c[1], 'aria-pressed': !!now && now.toLowerCase() === c[0].toLowerCase(), on: { click: run(function () { return fn(c[0]); }) } }, el('i', { style: 'background:' + c[0] }))); });
    var i = el('input', { type: 'color', 'aria-label': 'Another color', value: now || '#019961', on: { change: run(function () { return fn(i.value); }) } }); d.append(el('label', { title: 'Another color' }, el('i'), i)); return d;
  };
  K.title = function (t) { var h = el('h2', {}, el('span', { text: t })); [].slice.call(arguments, 1).forEach(function (x) { if (x) h.append(x); }); return h; };
  K.h3 = function (t) { return el('h3', { text: t }); }; K.note = function (t) { return el('p', { class: 'note', text: t }); }; K.gap = function (n) { return el('div', { style: 'height:' + (n || 12) + 'px' }); };
  K.toggle = function (t, on, fn) { var i = el('input', { type: 'checkbox', class: 'oa-switch', role: 'switch', checked: !!on, 'aria-label': t, on: { change: run(function () { return fn(i.checked); }) } }); return el('label', { class: 'oa-row', style: 'min-height:48px;font-weight:600;font-size:14.5px' }, t, i); };
  K.field = function (label, value, a) { return el('input', Object.assign({ class: 'oa-field', 'aria-label': label, value: value }, a)); };
  K.box = function (t) { var d = el('dialog', { class: 'box', 'aria-label': t }, el('h2', { text: t })); document.body.append(d); d.addEventListener('close', function () { d.remove(); }); d.addEventListener('click', function (e) { if (e.target === d) d.close(); }); d.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); d.close(); } }); return d; };
  K.keysBox = function (list) { var d = K.box('Keys and gestures'), l = el('dl'); list.forEach(function (x) { l.append(el('dt', { text: x[0] }), el('dd', { text: x[1] })); }); d.append(l, btn('oa-btn quiet small', 'Close', null, function () { d.close(); })); d.showModal(); };
  /** Builds a panel again without losing the place, the scroll or the field in use. */
  K.rebuild = function (panel, make) { var y = panel.scrollTop, f = document.activeElement, was = panel.contains(f) ? f.getAttribute('aria-label') || f.textContent : ''; if (was && f.tagName === 'TEXTAREA' && f.dataset.keep === '1') return; panel.replaceChildren(); make(panel); panel.scrollTop = y; if (was) { var n = [].slice.call(panel.querySelectorAll('button,input,textarea')).filter(function (e) { return (e.getAttribute('aria-label') || e.textContent) === was; })[0]; if (n) n.focus({ preventScroll: true }); } };
  K.tools = function (nav, list, pick) { list.forEach(function (t) { nav.append(el('button', { type: 'button', 'data-t': t[0], 'aria-pressed': 'false', on: { click: run(function () { return pick(t[0]); }) } }, K.icon(t[2]), t[1])); }); return function (now) { nav.querySelectorAll('button').forEach(function (b) { var on = b.dataset.t === now; b.setAttribute('aria-pressed', on); if (on && innerWidth <= 860) b.scrollIntoView({ inline: 'center', block: 'nearest' }); }); }; };

  // ---------- files
  K.load = function (blob, most) { return new Promise(function (ok, no) { var u = URL.createObjectURL(blob), i = new Image(); i.onload = function () { var w = i.naturalWidth || 800, h = i.naturalHeight || 800, k = Math.min(1, (most || 4096) / Math.max(w, h)); if (k === 1 && i.naturalWidth) return ok({ im: i, w: w, h: h }); var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); ok({ im: c, w: c.width, h: c.height }); }; i.onerror = function () { URL.revokeObjectURL(u); no(new Error('That file is not a picture I can open.')); }; i.src = u; }); };
  K.dataUrl = function (blob) { return new Promise(function (ok) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.readAsDataURL(blob); }); };
  K.file = function (b, n) { return new File([b], n, { type: /^image/.test(b.type) ? b.type : { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif', svg: 'image/svg+xml' }[n.split('.').pop().toLowerCase()] || b.type }); };
  K.fromFolder = function (n) { return desk && desk.sharedFile ? desk.sharedFile(n).then(function (f) { return fetch(f.url).then(function (r) { if (!r.ok) throw new Error('That file did not open.'); return r.blob(); }).then(function (b) { return K.file(b, f.name); }); }) : g.OpenAir.file(n).then(function (f) { return K.file(f, f.name || n); }); };
  K.store = async function (n, b) {
    if (desk && desk.save) return { n: await desk.save(n, await b.arrayBuffer()), w: 'Saved in the TheOpenAir folder as ' }; if (g.OpenAir.connected) return { n: await g.OpenAir.save(n, b), w: 'Saved in the TheOpenAir folder as ' };
    var u = URL.createObjectURL(b); el('a', { href: u, download: n }).click(); setTimeout(function () { URL.revokeObjectURL(u); }, 30000); return { n: n, w: 'Saved in your downloads as ' };
  };
  // the last work stays on this device, so closing the app loses nothing
  K.last = function (name) {
    var go = function (mode, f) { return new Promise(function (ok, no) { var r = indexedDB.open(name, 1); r.onupgradeneeded = function () { r.result.createObjectStore('k'); }; r.onerror = function () { no(r.error); }; r.onsuccess = function () { var d = r.result, t = d.transaction('k', mode), q = f(t.objectStore('k')); t.oncomplete = function () { d.close(); ok(q && q.result); }; t.onerror = function () { d.close(); no(t.error); }; }; }); };
    return { put: function (v) { return go('readwrite', function (s) { return s.put(v, 'last'); }); }, get: function () { return go('readonly', function (s) { return s.get('last'); }); } };
  };
  K.History = function () { this.list = []; this.at = -1; };
  K.History.prototype = { add: function (s) { var j = JSON.stringify(s); if (j === this.list[this.at]) return false; this.list = this.list.slice(0, this.at + 1); this.list.push(j); if (this.list.length > 200) this.list.shift(); this.at = this.list.length - 1; return true; }, undo: function () { if (this.at <= 0) throw new Error('There is nothing to undo.'); return JSON.parse(this.list[--this.at]); }, redo: function () { if (this.at >= this.list.length - 1) throw new Error('There is nothing to redo.'); return JSON.parse(this.list[++this.at]); }, now: function () { return JSON.parse(this.list[this.at]); }, join: function (from) { if (this.at > from + 1) { this.list.splice(from + 1, this.at - from - 1); this.at = from + 1; } }, can: function () { return { undo: this.at > 0, redo: this.at < this.list.length - 1 }; } };

  // ---------- the person's own AI model, from the Hub: one box with a wish, used by every editor
  K.ai = function (o) { // {title, hint, go, system(), prompt(wish), use(text) -> words to show}
    var A = { info: null, text: '', out: '', busy: null };
    A.panel = function (p, again) {
      var t = el('textarea', { class: 'oa-field', rows: 3, placeholder: o.hint, 'aria-label': o.ask || 'What should it make?', value: A.text, on: { input: function () { A.text = t.value; } } }), b = btn('oa-btn small wide', A.busy ? 'Stop' : o.go, A.busy ? 'x' : 'sparkles', function () { return A.busy ? A.busy.abort() : A.wish(again); }); b.disabled = !A.info || !A.info.ready;
      p.append(K.title(o.title), t, b, el('p', { class: 'note', role: 'status', text: A.out, style: 'white-space:pre-wrap;color:var(--oa-ink)' }), K.note(A.info ? A.info.says : 'Looking for your AI model...')); if (o.note) p.append(K.note(o.note));
      if (!A.info) (g.OpenAir.aiInfo ? g.OpenAir.aiInfo() : Promise.reject()).catch(function () { return { ready: false, says: 'No AI model is set. Add one in TheOpenAir Hub, under AI models, and open the app from there.' }; }).then(function (i) { A.info = i; again(); if (!i.ready) A.info = null; });
    };
    A.wish = async function (again) { var w = A.text.trim(); if (!w) throw new Error('Write what you want first.'); A.busy = new AbortController(); A.out = 'Working on it...'; if (document.activeElement) document.activeElement.blur(); again(); try { var r = await g.OpenAir.ai({ system: o.system(), prompt: o.prompt(w), max_tokens: 12000, signal: A.busy.signal }); A.out = await o.use(r.text); } catch (e) { A.out = e.name === 'AbortError' ? 'Stopped.' : e.message; } A.busy = null; again(); };
    return A;
  };
  K.json = function (text) { var m = /\{[\s\S]*\}/.exec(String(text)); try { return JSON.parse(m[0]); } catch (e) { throw new Error('The model\'s answer was not finished. Try again, or ask for something simpler.'); } };
})(window);
