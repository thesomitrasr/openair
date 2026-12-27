/* TheOpenAir UI: the parts every app shares. No dependencies. Load after openair-app.js. Own work of Timidlly.
   <openair-bar app="pdf" name="PDF"> your buttons </openair-bar>   the top bar: icon, name, your buttons, the app menu
   OpenAirUI.toast('Saved')      OpenAirUI.ask('Delete this page?', 'Delete')  -> true or false
   OpenAirUI.sendTo('photo.png', blob)   a list of the apps that open this kind of file
   OpenAirUI.about({name, version, basedOn, notices})   the "About and licenses" page every app needs */
(function () {
  function el(tag, props) { var e = Object.assign(document.createElement(tag), props || {}); [].slice.call(arguments, 2).forEach(function (k) { if (k) e.append(k); }); return e; }
  function icon(d) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('class', 'oa-icon'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; }
  var GRID = 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z';
  function dialog(title) { var d = el('dialog', { className: 'oa-dialog oa' }, el('h2', { textContent: title, style: 'margin:0 0 12px' })); document.body.append(d); d.onclose = function () { d.remove(); }; d.onclick = function (e) { if (e.target === d) d.close(); }; return d; }
  function appList(d, apps, go) {
    var ul = el('ul', { className: 'oa-list' });
    apps.forEach(function (a) { ul.append(el('li', {}, el('img', { src: a.icon, alt: '', width: 44, height: 44, style: 'border-radius:14px' }), el('span', { className: 'oa-grow' }, el('b', { textContent: a.name }), el('br'), el('small', { className: 'oa-muted', textContent: a.about || '' })), el('button', { className: 'oa-btn quiet small', textContent: 'Open', ariaLabel: 'Open ' + a.name, onclick: function () { d.close(); go(a); } }))); });
    d.append(ul, el('div', { className: 'oa-row', style: 'margin-top:14px' }, el('button', { className: 'oa-btn quiet small', textContent: 'Close', onclick: function () { d.close(); } })));
  }
  var FAMILY = 'TheOpenAir', BY = 'by Timidlly'; // the only place with the name in OpenAir UI
  var UI = window.OpenAirUI = {
    family: FAMILY, by: BY,
    icon: icon,
    toast: function (t) { var o = document.querySelector('.oa-toast'); if (o) o.remove(); o = el('div', { className: 'oa-toast', textContent: t }); o.setAttribute('role', 'status'); document.body.append(o); setTimeout(function () { o.remove(); }, 3500); },
    ask: function (question, yes, no) {
      return new Promise(function (r) { var d = dialog(question), ok = false; d.append(el('div', { className: 'oa-row' }, el('button', { className: 'oa-btn', textContent: yes || 'Yes', onclick: function () { ok = true; d.close(); } }), el('button', { className: 'oa-btn quiet', textContent: no || 'Cancel', onclick: function () { d.close(); } }))); d.addEventListener('close', function () { r(ok); }); d.showModal(); });
    },
    menu: function (own) {
      return OpenAir.apps().then(function (l) { var d = dialog(FAMILY + ' apps'); appList(d, l.filter(function (a) { return a.slug !== own; }), function (a) { OpenAir.openApp(a.slug); }); d.showModal(); },
        function () { UI.toast('Open this app from the TheOpenAir Hub to see your other apps.'); });
    },
    sendTo: function (name, blob, own) {
      var ext = '.' + name.split('.').pop().toLowerCase();
      return OpenAir.apps().then(function (l) { l = l.filter(function (a) { return a.slug !== own && a.opens.indexOf(ext) >= 0; }); if (!l.length) return UI.toast('No other TheOpenAir app opens ' + ext + ' files yet.'); var d = dialog('Send to'); appList(d, l, function (a) { OpenAir.sendTo(a.slug, name, blob); }); d.showModal(); },
        function () { UI.toast('Open this app from the TheOpenAir Hub to send files to other apps.'); });
    },
    about: function (a) {
      var d = dialog(a.name); d.append(el('p', { textContent: 'Version ' + a.version + '. ' + BY.replace('b', 'B') + '.' }));
      if (a.basedOn) d.append(el('p', { textContent: a.name + ' is based on ' + a.basedOn.name + ', under the ' + a.basedOn.license + ' license. It is not made or endorsed by the ' + a.basedOn.name + ' project.' }));
      if (a.notices) d.append(el('pre', { textContent: a.notices, style: 'white-space:pre-wrap;max-height:40vh;overflow:auto;background:var(--oa-sunken);padding:14px;border-radius:14px;font-size:13px' }));
      d.append(el('button', { className: 'oa-btn quiet small', textContent: 'Close', onclick: function () { d.close(); } })); d.showModal();
    }
  };
  customElements.define('openair-bar', class extends HTMLElement {
    connectedCallback() {
      if (this.ready) return; this.ready = true; var app = this.getAttribute('app'), mine = [].slice.call(this.childNodes), more = el('button', { className: 'oa-btn quiet icon', ariaLabel: 'Other TheOpenAir apps', title: 'Other TheOpenAir apps', onclick: function () { UI.menu(app); } }, icon(GRID));
      this.classList.add('oa-float', 'oa-top');
      this.replaceChildren(el('img', { src: this.getAttribute('icon') || 'icon.svg', alt: '' }), el('div', { className: 'oa-grow' }, el('b', { textContent: FAMILY + ' ' + this.getAttribute('name') }), el('small', { textContent: BY })));
      this.append.apply(this, mine.concat(more));
    }
  });
})();
