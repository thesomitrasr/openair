// Joins the editor's page to TheOpenAir Hub (assistant control, the person's own AI models) and to our desktop and Android windows. Own work of Timidlly.
(function () {
  var HERE = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), HUB = 'http://127.0.0.1:8770', running = new Map(), loading = null, desk = globalThis.openairWindow;
  // Without the Hub nothing happens. It is looked for again when the person asks for AI, because it may have started later.
  function hub() {
    if (globalThis.OpenAir || !HERE) return Promise.resolve();
    return loading = loading || new Promise(function (done) {
      var s = document.createElement('script'); s.src = HUB + '/openair-app.js'; s.onload = function () { globalThis.OpenAir.connect('code', {}); done(); }; s.onerror = function () { s.remove(); loading = null; done(); }; document.head.append(s);
    });
  }
  function info() { return hub().then(function () { return globalThis.OpenAir ? globalThis.OpenAir.aiInfo() : { ready: false, says: 'TheOpenAir Hub is not running. Start it to use your own AI model here.' }; }); }
  function ask(q) {
    var c = new AbortController(), text = '', last = 0; running.set(q.id, c);
    return globalThis.OpenAir.ai({ system: q.system, messages: q.messages, signal: c.signal }, function (t) { text += t; if (Date.now() - last > 120) { last = Date.now(); globalThis.openairRun('openair.ai.piece', q.id, text); } })
      .then(function (r) { return { text: r.text || text }; }, function (e) { return { text: text, error: c.signal.aborted ? 'Stopped.' : e.message }; }).finally(function () { running.delete(q.id); });
  }
  var list = globalThis.openairCommands = [{ id: 'openair.ai.info', handler: info }, { id: 'openair.ai.ask', handler: ask }, { id: 'openair.ai.stop', handler: function (id) { var c = running.get(id); if (c) c.abort(); } }];
  // In our own window the computer's folder picker opens, in place of a list inside the editor.
  if (desk && desk.pickFolder) ['workbench.action.files.openFolder', 'workbench.action.files.openFileFolder'].forEach(function (id) { list.push({ id: id, handler: function () { return desk.pickFolder(); } }); });
  hub();
})();
