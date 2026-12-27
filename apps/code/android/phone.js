// The editor on a small screen: a row of keys that phone keyboards don't have, Back, and the phone's own AI model. Own work of Timidlly.
(function () {
  var run = function (id) { return globalThis.openairRun && globalThis.openairRun.apply(null, arguments); }, narrow = function () { return innerWidth < 700; };
  var side = function () { var s = document.querySelector('.part.sidebar'); return s && s.offsetWidth > 0 && s.offsetHeight > 0; };
  // On a phone an open side bar takes the whole width, but for a narrow edge that shows there is a page behind it.
  var wide = function () { setTimeout(async function () { if (!narrow() || !side()) return; var el = document.querySelector('.part.sidebar'); for (var i = 0; i < 12 && el.offsetWidth < innerWidth - 60; i++) { var w = el.offsetWidth; await run('workbench.action.focusSideBar'); await run('workbench.action.increaseViewSize'); if (el.offsetWidth <= w) break; } }, 150); };
  new MutationObserver(function (_, o) { if (document.querySelector('.part.sidebar .pane-body')) { o.disconnect(); setTimeout(wide, 600); } }).observe(document, { childList: true, subtree: true }); addEventListener('resize', wide);
  // The editor needs a fairly new Android System WebView. An old one can't read its code and would leave an empty page, so say what helps.
  addEventListener('error', function (e) {
    if (!/SyntaxError/.test(e.message) || String(e.filename).indexOf('/out/') < 0 || document.getElementById('old')) return;
    var v = /Chrome\/(\d+)/.exec(navigator.userAgent), d = document.createElement('div'); d.id = 'old'; d.setAttribute('role', 'alert');
    d.textContent = 'TheOpenAir Code needs a newer version of Android System WebView' + (v ? '. This phone has version ' + v[1] : '') + '. Update Android System WebView and Chrome in your app store, then open the app again. Your files are safe.';
    document.body.append(d);
  });
  // A phone keyboard keeps the last word open while it suggests others, and the editor leaves out keys during that. In a box of one line Enter is meant as Enter, or no file gets its name.
  addEventListener('keydown', function (e) {
    var t = e.target; if (!e.isTrusted || !e.isComposing || e.key !== 'Enter' || e.keyCode !== 13 || !(t.tagName === 'INPUT' || t.closest && t.closest('.monaco-inputbox'))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, shiftKey: e.shiftKey, bubbles: true, cancelable: true, composed: true }));
  }, true);
  // Answers like TheOpenAir Hub's openair-app.js, from the model set in this app.
  globalThis.OpenAir = {
    aiInfo: function () { return fetch('/ai', { headers: { 'X-OpenAir': '1' } }).then(function (r) { return r.json(); }); },
    ai: async function (o, say) {
      var r = await fetch('/ai', { method: 'POST', signal: o.signal, headers: { 'X-OpenAir': '1' }, body: JSON.stringify({ system: o.system, messages: o.messages }) }); if (!r.ok) throw new Error(await r.text());
      var d = new TextDecoder(), b = '', x = r.body.getReader();
      for (;;) { var p = await x.read(); b += d.decode(p.value || new Uint8Array(), { stream: !p.done }); var l = b.split('\n'); b = l.pop(); for (var i = 0; i < l.length; i++) { var m = JSON.parse(l[i]); if (m.error) throw new Error(m.error); if (m.done !== undefined) return { text: m.done }; say(m.text); } if (p.done) throw new Error('The answer was cut off.'); }
    },
  };
  globalThis.openairPhone = { commands: [{ id: 'openair.phone.opened', handler: function () { if (narrow() && side()) run('workbench.action.closeSidebar'); bar.querySelectorAll('button').forEach(function (x) { x.removeAttribute('aria-pressed'); }); } }] };
  globalThis.openairBack = function () {
    var q = document.querySelector('.quick-input-widget'), m = document.querySelector('.monaco-dialog-box'); if (m || q && q.style.display !== 'none' && q.offsetHeight) { run('workbench.action.closeQuickOpen'); return true; }
    // An open menu, which the editor may keep in a corner of its own that the page can't look into from outside, then the find box.
    var menus = Array.prototype.slice.call(document.querySelectorAll('.shadow-root-host')).map(function (h) { return h.shadowRoot; }).concat(document);
    for (var i = 0; i < menus.length; i++) { var u = menus[i] && menus[i].querySelector('.monaco-menu .monaco-action-bar'); if (u && u.offsetHeight) { u.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true, composed: true })); return true; } }
    if (document.querySelector('.editor-widget.find-widget.visible')) { run('closeFindWidget'); return true; }
    if (narrow() && side()) { run('workbench.action.closeSidebar'); return true; } return false;
  };
  var KEYS = [['Files', 'workbench.view.explorer', 1], ['Undo', 'undo'], ['Redo', 'redo'], ['Tab', 'tab'], ['Find', 'actions.find'], ['Save', 'workbench.action.files.save'], ['AI', 'openair.ai.open', 1], ['All commands', 'workbench.action.showCommands']];
  var bar = document.getElementById('keys');
  KEYS.forEach(function (k) { var b = document.createElement('button'); b.type = 'button'; b.textContent = k[0]; b.onpointerdown = function (e) { e.preventDefault(); }; b.onclick = function () { if (k[2] && narrow() && side() && b.getAttribute('aria-pressed') === 'true') { run('workbench.action.closeSidebar'); b.setAttribute('aria-pressed', 'false'); return; } bar.querySelectorAll('button').forEach(function (x) { x.removeAttribute('aria-pressed'); }); if (k[2]) b.setAttribute('aria-pressed', 'true'); run(k[1]); if (k[2]) wide(); }; bar.append(b); });
})();
