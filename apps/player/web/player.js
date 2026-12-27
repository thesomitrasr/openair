/* TheOpenAir Player. Own work of Timidlly. One list of actions (actions.js) drives the buttons, the keyboard, touch and the assistant. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, B = window.BRAND, desk = window.openairDesktop || null;
  var v = $('v'), app = $('app'), stage = $('stage');
  document.title = B.name;
  document.querySelectorAll('[data-brand]').forEach(function (e) { e.textContent = B[e.dataset.brand]; });

  // ---------- small things
  var clamp = function (n, a, b) { return Math.min(b, Math.max(a, n)); };
  var fmt = function (t) { if (!isFinite(t)) return '--:--'; t = Math.max(0, Math.floor(t)); var h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
  var toSec = function (x) { if (typeof x === 'number') return x; var p = String(x).trim().split(':').map(Number); if (!p.length || p.some(isNaN)) throw new Error('I can\'t read that time: ' + x); return p.reduce(function (a, b) { return a * 60 + b; }, 0); };
  var store = { get: function (k, d) { try { var x = localStorage.getItem('oa-player-' + k); return x === null ? d : JSON.parse(x); } catch (e) { return d; } }, set: function (k, x) { try { localStorage.setItem('oa-player-' + k, JSON.stringify(x)); } catch (e) {} } };
  var use = function (btn, icon) { var u = btn.querySelector('use'); if (u) u.setAttribute('href', '#i-' + icon); };
  var el = function (tag, attrs, kids) { var e = document.createElement(tag); for (var k in attrs || {}) { if (k === 'on') for (var n in attrs.on) e.addEventListener(n, attrs.on[n]); else if (k === 'text') e.textContent = attrs.text; else if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k]); } (kids || []).forEach(function (c) { if (c) e.append(c); }); return e; };
  var hintT; function hint(t, long) { var h = $('hint'); h.textContent = t; h.classList.add('on'); clearTimeout(hintT); hintT = setTimeout(function () { h.classList.remove('on'); }, long ? 5000 : 1100); }
  var VIDEO = /\.(mp4|m4v|mkv|webm|mov|avi|flv|wmv|ts|m2ts|mts|mpg|mpeg|3gp|ogv|vob)$/i, AUDIO = /\.(mp3|m4a|aac|flac|ogg|oga|opus|wav|wma)$/i, SUB = /\.(srt|vtt|ass|ssa)$/i;
  var base = function (n) { return n.replace(/\.[^.]+$/, ''); };

  // ---------- state
  var S = { list: [], at: -1, order: null, repeat: 'off', shuffle: false, a: null, b: null, cues: [], subOn: true, subDelay: 0, subSize: store.get('subsize', 100), subName: '', left: false,
    vol: store.get('vol', 100), muted: false, speed: 1, pic: { brightness: 100, contrast: 100, color: 100, rotate: 0, fit: 'fit' }, offset: 0, total: 0, converted: false, track: 1, tracks: [], subTracks: [], sleep: 0, url: '' };
  var item = function () { return S.list[S.at]; };
  var now = function () { return S.offset + (v.currentTime || 0); };
  var total = function () { return S.converted ? S.total : (isFinite(v.duration) ? v.duration : 0); };
  var need = function () { if (!item()) throw new Error('No video is open.'); };

  // ---------- sound: past 100% needs the browser's audio engine, started only then
  var ac, gain, an;
  function engine() {
    if (ac || !(window.AudioContext || window.webkitAudioContext)) return;
    ac = new (window.AudioContext || window.webkitAudioContext)();
    gain = ac.createGain(); an = ac.createAnalyser(); an.fftSize = 128;
    ac.createMediaElementSource(v).connect(gain); gain.connect(an); an.connect(ac.destination);
  }
  function sound() {
    if (S.vol > 100) engine();
    if (ac && ac.state === 'suspended') ac.resume();
    v.muted = S.muted; v.volume = clamp(S.vol / 100, 0, 1); if (gain) gain.gain.value = Math.max(1, S.vol / 100);
    $('vol').value = S.muted ? 0 : S.vol; $('vol').style.setProperty('--p', (S.muted ? 0 : S.vol / 2) + '%');
    use($('muteBtn'), S.muted || !S.vol ? 'mute' : 'vol'); store.set('vol', S.vol);
  }

  // ---------- opening
  function show(view) { app.dataset.view = view; if (view === 'home') recent(); }
  async function openFiles(files, opt) {
    files = Array.from(files || []); opt = opt || {};
    var media = files.filter(function (f) { return VIDEO.test(f.name) || AUDIO.test(f.name) || /^(video|audio)\//.test(f.type || ''); });
    var subs = files.filter(function (f) { return SUB.test(f.name); });
    if (!media.length && subs.length && item()) return loadSubs(subs[0]);
    if (!media.length) throw new Error(files.length ? 'Those files are not videos or songs I can open.' : 'No file was chosen.');
    media.sort(function (a, b) { return (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, undefined, { numeric: true }); });
    subs.sort(function (a, b) { return a.name.length - b.name.length; });
    var add = media.map(function (f) { return { file: f, url: f.url || '', name: f.name, size: f.size, path: f.path || (desk && desk.pathOf && f instanceof File ? desk.pathOf(f) : ''), audio: AUDIO.test(f.name) || /^audio/.test(f.type || ''), subs: subs.filter(function (s) { return base(s.name).toLowerCase().indexOf(base(f.name).toLowerCase()) === 0; }) }; });
    if (add.length === 1 && subs.length && !add[0].subs.length) add[0].subs = subs.slice(0, 1);
    if (opt.add && S.list.length) { S.list = S.list.concat(add); mix(); hint('Added ' + add.length); sheetRefresh(); return; }
    S.list = add; S.at = -1; mix();
    await load(S.shuffle ? S.order[0] : 0, opt.start);
  }
  var key = function (it) { return it.name + '|' + it.size; };
  async function load(i, start, autoplay) {
    remember();
    var it = S.list[i]; if (!it) throw new Error('There is no item ' + (i + 1) + ' in the list.');
    S.at = i; S.a = S.b = null; if (job) job.stop(); S.original = null; S.originalName = ''; S.cues = []; S.subName = ''; S.subDelay = 0; S.converted = false; S.offset = 0; S.total = 0; S.track = 1; S.tracks = []; S.subTracks = [];
    if (S.url) URL.revokeObjectURL(S.url), S.url = '';
    show('play'); $('title').textContent = base(it.name); sub(); picture(); $('wave').hidden = !it.audio;
    var saved = store.get('places', {})[key(it)], from = start !== undefined ? toSec(start) : (saved && saved.t > 10 && saved.t < saved.d * 0.95 ? saved.t : 0);
    if (it.subs && it.subs[0]) loadSubs(it.subs[0], true).catch(function () {});
    var direct = it.url || (S.url = URL.createObjectURL(it.file));
    var ok = await source(direct, from);
    if (!ok && desk && it.path) ok = await convert(from);
    if (!ok) { stage.classList.remove('quiet'); $('spin').hidden = true; throw new Error(desk ? 'This file can\'t be opened. It may be broken or protected.' : 'This browser can\'t play this kind of file. ' + B.name + ' on a computer can.'); }
    if (desk && it.path) probe(it).catch(function () {});
    v.playbackRate = S.speed; sound();
    if (autoplay !== false) await v.play().catch(function () { hint('Tap play to start'); });
    if (from > 10 && start === undefined) hint('Continuing at ' + fmt(from), true);
    if (it.audio) { engine(); draw(); }
    session(); wake(); sheetRefresh();
    return 'Playing ' + it.name;
  }
  function source(url, from) {
    return new Promise(function (done) {
      var end = function (ok) { v.removeEventListener('loadedmetadata', good); v.removeEventListener('error', bad); clearTimeout(t); done(ok); };
      // A file with sound the browser knows and a picture it doesn't loads "fine" but shows nothing.
      var good = function () { if (item() && !item().audio && !v.videoWidth && !AUDIO.test(item().name)) return end(false); if (from && !S.converted) v.currentTime = from; end(true); };
      var bad = function () { end(false); }, t = setTimeout(function () { end(v.readyState > 0); }, 20000);
      v.addEventListener('loadedmetadata', good); v.addEventListener('error', bad);
      $('spin').hidden = false; v.src = url; v.load();
    });
  }
  // On a computer, files the browser engine can't play are changed on the fly.
  async function convert(from) {
    var it = item(), p = await desk.probe(it.path); if (!p || !p.duration) return false;
    S.converted = true; S.total = p.duration; S.offset = from || 0; S.tracks = p.audio || []; S.subTracks = p.subs || [];
    return source(desk.streamUrl(it.path, { from: S.offset, track: S.track }), 0);
  }
  async function probe(it) { var p = await desk.probe(it.path); if (it === item() && p) { S.tracks = p.audio || []; S.subTracks = p.subs || []; if (!S.cues.length && S.subTracks.length) await embedded(S.subTracks[0].n); } }
  async function embedded(n) { var t = await desk.subtitles(item().path, n); if (job) job.stop(); S.original = null; S.originalName = ''; S.cues = Subs.parse(t); S.subName = (S.subTracks.find(function (x) { return x.n === n; }) || {}).label || 'Subtitles ' + n; S.subOn = true; sheetRefresh(); }
  async function loadSubs(file, quietly) {
    var c = Subs.parse(Subs.decode(await (file.url ? (await fetch(file.url)) : file).arrayBuffer())); if (!c.length) throw new Error('I found no subtitles in ' + file.name + '.');
    if (job) job.stop(); S.original = null; S.originalName = ''; S.cues = c; S.subName = file.name; S.subOn = true; if (!quietly) hint('Subtitles on'); sheetRefresh(); return 'Showing subtitles from ' + file.name;
  }
  // Translating with the person's own AI model, set once in the Hub. Nothing is sent before they press a language.
  var AI = null, job = null;
  function askAi() { var o = window.OpenAir; return (o && o.aiInfo ? o.aiInfo() : Promise.resolve({ ready: false, says: '' })).then(function (i) { var was = JSON.stringify(AI); AI = i; if (JSON.stringify(i) !== was) sheetRefresh(); return i; }); }
  async function translateSubs(to) {
    need(); if (!S.cues.length) throw new Error('Open subtitles first.'); var info = await askAi(); if (!info.ready) throw new Error(info.says || 'No AI model is set.');
    if (job) job.off = true; var mine = job = { to: to, off: false, part: 0, all: 0 }, it = item(), from = S.original || S.cues, name = S.originalName || S.subName, stop = new AbortController(); mine.stop = function () { mine.off = true; stop.abort(); }; sheetRefresh();
    try {
      var done = await Translate.translate(from, to, now() - S.subDelay, function (q) { q.signal = stop.signal; return OpenAir.ai(q); }, function (list, n, all) { if (mine.off || it !== item()) return; S.original = from; S.originalName = name; S.cues = list; S.subName = name + ' in ' + to; S.subOn = true; mine.part = n; mine.all = all; sheetRefresh(); }, function () { return mine.off || it !== item(); });
      if (mine.off) return 'Stopped. The part that was done stays.'; hint('Subtitles in ' + to); return 'The subtitles are in ' + to + (done.missed ? '. ' + done.missed + ' lines stayed as they were.' : '.');
    } catch (e) { if (mine.off) return 'Stopped.'; throw e; } finally { if (job === mine) job = null; sheetRefresh(); }
  }
  function original() { if (job) job.stop(); if (S.original) { S.cues = S.original; S.subName = S.originalName; S.original = null; S.originalName = ''; sheetRefresh(); } }
  function sub() { var it = item(); $('sub').textContent = S.list.length > 1 ? (S.at + 1) + ' of ' + S.list.length : (it && it.audio ? 'Song' : B.name); }
  function mix() { if (!S.shuffle) { S.order = null; return; } var o = S.list.map(function (_, i) { return i; }).filter(function (i) { return i !== S.at; }); for (var i = o.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = o[i]; o[i] = o[j]; o[j] = t; } S.order = (S.at >= 0 ? [S.at] : []).concat(o); }
  function step(d) { var o = S.order || S.list.map(function (_, i) { return i; }), p = o.indexOf(S.at) + d; if (p >= o.length || p < 0) { if (S.repeat !== 'all') return -1; p = (p + o.length) % o.length; } return o[p]; }

  // ---------- remembering the place
  function remember() {
    var it = item(); if (!it || !total()) return; var p = store.get('places', {}), t = now();
    p[key(it)] = { n: it.name, t: Math.round(t), d: Math.round(total()), at: Date.now(), path: it.path || '' };
    var ks = Object.keys(p).sort(function (a, b) { return p[b].at - p[a].at; }); ks.slice(60).forEach(function (k) { delete p[k]; }); store.set('places', p);
  }
  function recent() {
    var p = store.get('places', {}), ks = Object.keys(p).sort(function (a, b) { return p[b].at - p[a].at; }).slice(0, 6), ul = $('recentList');
    $('recent').hidden = !ks.length;
    ul.replaceChildren.apply(ul, ks.map(function (k) { var x = p[k], done = x.t > x.d * 0.95; return el('li', {}, [el('button', { class: 'item', on: { click: function () { reopen(x); } } }, [el('span', { class: 'g' }, [el('b', { text: base(x.n) }), el('small', { text: done ? 'Watched' : fmt(x.d - x.t) + ' left' }), el('span', { class: 'prog' }, [el('i', { style: 'width:' + clamp(x.t / x.d * 100, 1, 100) + '%' })])])])]); }));
  }
  function reopen(x) { if (desk && x.path) return desk.fileFor(x.path).then(function (f) { return openFiles([f]); }).catch(fail); say('Open it again', 'Choose "' + x.n + '" and it goes on from ' + fmt(x.t) + '. A browser can\'t open a file again by itself.', 'pick'); }

  // ---------- the actions
  var run = {
    get_state: function () { var it = item(); return { open: !!it, name: it ? it.name : null, playing: !!it && !v.paused, at: Math.round(now() * 10) / 10, length: Math.round(total() * 10) / 10, item: S.at + 1, items: S.list.length, speed: S.speed, volume: S.vol, muted: S.muted, repeat: S.repeat, shuffle: S.shuffle, repeating_part: S.a !== null && S.b !== null ? [S.a, S.b] : null, subtitles: S.cues.length ? { file: S.subName, on: S.subOn, size: S.subSize, delay: S.subDelay, showing: Subs.at(S.cues, now() - S.subDelay) } : null, sound_tracks: S.tracks.map(function (t) { return t.label; }), sound_track: S.track, picture: S.pic, width: v.videoWidth, height: v.videoHeight, full_screen: desk ? desk.fullState() : !!document.fullscreenElement, sleep_minutes_left: S.sleep ? Math.ceil((S.sleep - Date.now()) / 60000) : 0 }; },
    list_playlist: function () { return S.list.map(function (x, i) { return { item: i + 1, name: x.name, playing: i === S.at }; }); },
    open_video: async function (a) { var f = desk && desk.sharedFile ? await desk.sharedFile(a.file) : await OpenAir.file(a.file); await openFiles([f], { start: a.start_at }); return 'Playing ' + a.file; },
    play: async function (a) { if (a.item) return load(a.item - 1); need(); await v.play(); return 'Playing'; },
    pause: function () { need(); v.pause(); return 'Paused at ' + fmt(now()); },
    stop: function () { need(); v.pause(); remember(); v.removeAttribute('src'); v.load(); S.at = -1; if (document.fullscreenElement) document.exitFullscreen(); closeSheet(); show('home'); return 'Closed'; },
    seek: async function (a) { need(); var t = clamp(toSec(a.to), 0, Math.max(0, (total() || 1e9) - 0.05)); await go(t); return 'At ' + fmt(t); },
    skip: async function (a) { need(); var t = clamp(now() + Number(a.seconds), 0, Math.max(0, (total() || 1e9) - 0.05)); await go(t); hint((a.seconds > 0 ? '+' : '-') + Math.abs(a.seconds) + ' seconds'); return 'At ' + fmt(t); },
    next: async function () { need(); var i = step(1); if (i < 0) throw new Error('This is the last one.'); return load(i); },
    previous: async function () { need(); if (now() > 5) { await go(0); return 'Back at the start'; } var i = step(-1); if (i < 0) { await go(0); return 'This is the first one'; } return load(i); },
    set_speed: function (a) { var s = Number(a.speed); if (!(s >= 0.25 && s <= 4)) throw new Error('Speed can be from 0.25 to 4.'); S.speed = s; v.playbackRate = s; v.preservesPitch = true; $('speedBtn').textContent = s + 'x'; hint('Speed ' + s + 'x'); return 'Speed ' + s; },
    set_volume: function (a) { S.vol = Math.round(clamp(Number(a.percent) || 0, 0, 200)); S.muted = false; sound(); hint('Sound ' + S.vol + '%'); return 'Sound ' + S.vol + '%'; },
    mute: function (a) { S.muted = !!a.on; sound(); hint(S.muted ? 'Sound off' : 'Sound on'); return S.muted ? 'Sound off' : 'Sound on'; },
    set_repeat: function (a) { if (['off', 'one', 'all'].indexOf(a.mode) < 0) throw new Error('Repeat can be off, one or all.'); S.repeat = a.mode; return 'Repeat: ' + a.mode; },
    repeat_part: function (a) { need(); if (a.from === undefined && a.to === undefined) { S.a = S.b = null; ab(); return 'No longer repeating a part'; } var x = toSec(a.from || 0), y = a.to === undefined ? total() : toSec(a.to); if (y - x < 0.3) throw new Error('The end has to be after the start.'); S.a = x; S.b = Math.min(y, total() || y); ab(); go(S.a); return 'Repeating ' + fmt(S.a) + ' to ' + fmt(S.b); },
    shuffle: function (a) { S.shuffle = !!a.on; mix(); return S.shuffle ? 'Mixed' : 'In order'; },
    load_subtitles: async function (a) { need(); return loadSubs(desk && desk.sharedFile ? await desk.sharedFile(a.file) : await OpenAir.file(a.file)); },
    set_subtitles: function (a) { if (a.on !== undefined) S.subOn = !!a.on; if (a.size !== undefined) { S.subSize = clamp(Number(a.size) || 100, 50, 250); store.set('subsize', S.subSize); } if (a.delay !== undefined) S.subDelay = Number(a.delay) || 0; if (S.subOn && !S.cues.length && a.on) throw new Error('This video has no subtitles open yet.'); cues(); return 'Subtitles ' + (S.subOn ? 'on' : 'off') + ', size ' + S.subSize + '%, delay ' + S.subDelay + ' s'; },
    translate_subtitles: function (a) { var to = String(a.to || '').trim(); if (/^original$/i.test(to)) { original(); return 'The subtitles are as they were.'; } if (!/^[\p{L} ()-]{2,40}$/u.test(to)) throw new Error('Say a language, such as Hindi.'); return translateSubs(to); },
    set_audio_track: async function (a) { need(); if (!desk) throw new Error('Sound tracks can be changed in the desktop app only.'); if (!S.tracks[a.track - 1]) throw new Error('There is no sound track ' + a.track + '.'); var t = now(); S.track = a.track; S.muted = false; if (!(await convert(t))) throw new Error('That sound track did not open.'); v.playbackRate = S.speed; sound(); await v.play(); return 'Sound: ' + S.tracks[a.track - 1].label; },
    set_picture: function (a) { ['brightness', 'contrast', 'color'].forEach(function (k) { if (a[k] !== undefined) S.pic[k] = clamp(Number(a[k]), 0, 200); }); if (a.rotate !== undefined) S.pic.rotate = ((Math.round(a.rotate / 90) * 90) % 360 + 360) % 360; if (a.fit) S.pic.fit = a.fit; picture(); return S.pic; },
    save_picture: async function (a) {
      need(); if (!v.videoWidth) throw new Error('A song has no picture to save.');
      var c = el('canvas'), side = S.pic.rotate % 180, w = v.videoWidth, h = v.videoHeight; c.width = side ? h : w; c.height = side ? w : h; var x = c.getContext('2d'); x.filter = v.style.filter || 'none'; x.translate(c.width / 2, c.height / 2); x.rotate(S.pic.rotate * Math.PI / 180); x.drawImage(v, -w / 2, -h / 2);
      var b = await new Promise(function (r) { c.toBlob(r, 'image/png'); }), n = (a && a.save_as || base(item().name) + ' ' + fmt(now()).replace(/:/g, '.')).replace(/\.png$/i, '') + '.png';
      if (desk && desk.save) n = await desk.save(n, await b.arrayBuffer()); else if (OpenAir.connected) n = await OpenAir.save(n, b); else if (window.claude) throw new Error('A preview page can\'t save files. The app itself can.'); else { var u = URL.createObjectURL(b); el('a', { href: u, download: n }).click(); setTimeout(function () { URL.revokeObjectURL(u); }, 9000); }
      hint('Saved ' + n, true); return 'Saved ' + n;
    },
    set_full_screen: async function (a) { if (desk && desk.fullScreen) { await desk.fullScreen(!!a.on); return 'Full screen ' + (a.on ? 'on' : 'off'); } if (a.on && !document.fullscreenElement) { try { await stage.requestFullscreen(); if (screen.orientation && screen.orientation.lock && v.videoWidth > v.videoHeight) screen.orientation.lock('landscape').catch(function () {}); } catch (e) { if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); else throw new Error('The browser allows full screen only after a tap on the page.'); } } else if (!a.on && document.fullscreenElement) await document.exitFullscreen(); return 'Full screen ' + (a.on ? 'on' : 'off'); },
    set_sleep_timer: function (a) { var m = Math.max(0, Number(a.minutes) || 0); clearTimeout(S.sleepT); S.sleep = m ? Date.now() + m * 60000 : 0; if (m) S.sleepT = setTimeout(function () { v.pause(); S.sleep = 0; hint('Sleep timer: paused', true); }, m * 60000); return m ? 'Pausing in ' + m + ' minutes' : 'Sleep timer off'; }
  };
  /** The one door in: checks the name, runs it, redraws the open panel. */
  async function act(name, args) { if (!Object.prototype.hasOwnProperty.call(run, name)) throw new Error('The player can\'t do that: ' + name); var r = await run[name](args || {}); sheetRefresh(); return r; }
  var fail = function (e) { hint(e && e.message || String(e), true); };
  var ui = function (n, a) { return act(n, a).catch(function (e) { if (e && e.name === 'AbortError') return; fail(e); }); };
  window.OpenAirApp = { call: act, tools: window.ACTIONS };
  OpenAir.connect(B.slug, Object.fromEntries(window.ACTIONS.map(function (t) { return [t.name, function (a) { return act(t.name, a); }]; })));

  var going; async function go(t) {
    if (!S.converted) { v.currentTime = t; tick(); return; }
    var playing = !v.paused, mine = going = {}; S.offset = t; await new Promise(function (r) { setTimeout(r, 120); }); if (mine !== going) return;
    await source(desk.streamUrl(item().path, { from: t, track: S.track }), 0); v.playbackRate = S.speed; if (playing) await v.play().catch(function () {});
  }
  function picture() { var p = S.pic; v.style.filter = p.brightness === 100 && p.contrast === 100 && p.color === 100 ? '' : 'brightness(' + p.brightness / 100 + ') contrast(' + p.contrast / 100 + ') saturate(' + p.color / 100 + ')'; v.style.objectFit = { fit: 'contain', fill: 'cover', stretch: 'fill' }[p.fit]; var side = p.rotate % 180; v.style.width = side ? stage.clientHeight + 'px' : ''; v.style.height = side ? stage.clientWidth + 'px' : ''; v.style.transform = p.rotate ? 'rotate(' + p.rotate + 'deg)' : ''; }
  function ab() { var d = total(), e = $('ab'); e.hidden = S.a === null || S.b === null || !d; if (!e.hidden) { e.style.left = S.a / d * 100 + '%'; e.style.width = (S.b - S.a) / d * 100 + '%'; } }

  // ---------- drawing the bar
  var dragging = false;
  function cues() { var t = S.subOn ? Subs.at(S.cues, now() - S.subDelay) : ''; if ($('cues').textContent !== t) $('cues').textContent = t; $('cues').style.setProperty('--size', S.subSize / 100); }
  function tick() {
    var t = now(), d = total(); if (S.a !== null && S.b !== null && t >= S.b && !v.seeking) { go(S.a); return; }
    if (!dragging) { $('seek').value = d ? t / d * 1000 : 0; $('seek').style.setProperty('--p', (d ? t / d * 100 : 0) + '%'); $('now').textContent = fmt(t); }
    $('seek').setAttribute('aria-valuetext', fmt(t) + ' of ' + fmt(d)); $('dur').textContent = S.left ? '-' + fmt(d - t) : fmt(d);
    if (d && v.buffered.length) $('buf').style.width = clamp((S.offset + v.buffered.end(v.buffered.length - 1)) / d * 100, 0, 100) + '%'; cues();
  }
  (function frame() { if (app.dataset.view === 'play' && !v.paused) tick(); requestAnimationFrame(frame); })();
  ['timeupdate', 'loadedmetadata', 'durationchange', 'seeked'].forEach(function (e) { v.addEventListener(e, tick); }); v.addEventListener('loadedmetadata', ab);
  function playState() { var p = !v.paused; use($('playBtn'), p ? 'pause' : 'play'); $('playBtn').setAttribute('aria-label', p ? 'Pause' : 'Play'); wake(); if ('mediaSession' in navigator) navigator.mediaSession.playbackState = p ? 'playing' : 'paused'; if (!p) remember(); }
  v.addEventListener('play', playState); v.addEventListener('pause', playState);
  v.addEventListener('waiting', function () { $('spin').hidden = false; }); ['playing', 'canplay', 'seeked', 'error', 'emptied'].forEach(function (e) { v.addEventListener(e, function () { $('spin').hidden = true; }); });
  v.addEventListener('ended', function () { remember(); if (S.repeat === 'one') { go(0); v.play(); return; } var i = step(1); if (i >= 0) load(i).catch(fail); else wake(); });
  setInterval(function () { if (item() && !v.paused) remember(); }, 5000); addEventListener('pagehide', remember); addEventListener('resize', picture);

  var quietT; function wake() { stage.classList.remove('quiet'); clearTimeout(quietT); quietT = setTimeout(function () { if (!v.paused && $('sheet').hidden && !dragging && !(document.activeElement && document.activeElement.matches('#bar :focus-visible,#top :focus-visible'))) stage.classList.add('quiet'); }, 3000); }

  // ---------- song picture
  function draw() {
    var c = $('wave'); if (c.hidden || app.dataset.view !== 'play') return; requestAnimationFrame(draw); if (!an || document.hidden) return;
    var w = c.width = c.clientWidth * devicePixelRatio, h = c.height = c.clientHeight * devicePixelRatio, x = c.getContext('2d'), d = new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(d);
    var n = Math.min(40, Math.floor(w / devicePixelRatio / 14)), bw = Math.min(w * 0.8 / n, 22 * devicePixelRatio), x0 = (w - bw * n) / 2; x.fillStyle = '#5FDDAA';
    for (var i = 0; i < n; i++) { var hh = Math.max(bw * 0.5, d[Math.floor(Math.pow(i / n, 1.4) * d.length * 0.8)] / 255 * h * 0.36); x.beginPath(); if (x.roundRect) x.roundRect(x0 + i * bw + bw * 0.22, h * 0.44 - hh / 2, bw * 0.56, hh, bw); else x.rect(x0 + i * bw + bw * 0.22, h * 0.44 - hh / 2, bw * 0.56, hh); x.fill(); }
  }

  // ---------- panels
  var open = '';
  function closeSheet() { $('sheet').hidden = true; open = ''; wake(); }
  function sheet(name) { if (open === name) return closeSheet(); AI = null; open = name; $('sheet').hidden = false; sheetRefresh(); wake(); }
  function slider(label, min, max, val, unit, fn, stepBy) { var o = el('output', { text: val + unit }), i = el('input', { type: 'range', min: min, max: max, step: stepBy || 1, value: val, on: { input: function () { o.textContent = i.value + unit; fill(); fn(Number(i.value)); } } }); var fill = function () { i.style.setProperty('--p', (i.value - min) / (max - min) * 100 + '%'); }; fill(); return el('label', {}, [document.createTextNode(label), o, i]); }
  function opts(list, cur, fn) { return el('div', { class: 'opts' }, list.map(function (x) { return el('button', { 'aria-pressed': String(x[0] === cur), text: x[1], on: { click: function () { fn(x[0]); } } }); })); }
  var cap = function (t) { return el('p', { class: 'cap', text: t }); }, line = function (t, small, fn, cur) { return el('button', { class: 'line', 'aria-current': cur ? 'true' : null, on: { click: fn } }, [el('span', { text: t }), small ? el('small', { text: small }) : null]); };
  var quietly = function (n, a) { act2(n, a); }; function act2(n, a) { try { var r = run[n](a); if (r && r.catch) r.catch(fail); } catch (e) { fail(e); } $('hint').classList.remove('on'); }
  var panels = {
    speed: ['Speed', function () { return [opts([0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 3].map(function (s) { return [s, s + 'x']; }), S.speed, function (s) { ui('set_speed', { speed: s }); }), slider('Exact speed', 0.25, 4, S.speed, 'x', function (s) { quietly('set_speed', { speed: s }); }, 0.05)]; }],
    sound: ['Sound', function () { return [slider('Volume', 0, 200, S.vol, '%', function (p) { quietly('set_volume', { percent: p }); }), el('p', { class: 'note', text: 'Above 100% makes quiet videos louder.' }), opts([[true, 'Sound off'], [false, 'Sound on']], S.muted, function (m) { ui('mute', { on: m }); })].concat(tracks()); }],
    subs: ['Subtitles', function () {
      var a = [line('Open a subtitle file', '.srt .vtt .ass', function () { pick('.srt,.vtt,.ass,.ssa'); })];
      S.subTracks.forEach(function (t) { a.push(line(t.label, 'In the video', function () { embedded(t.n).catch(fail); }, S.subName === t.label)); });
      if (S.cues.length) a.push(el('p', { class: 'note', text: S.subName }), opts([[true, 'On'], [false, 'Off']], S.subOn, function (o) { ui('set_subtitles', { on: o }); }), slider('Size', 50, 250, S.subSize, '%', function (n) { quietly('set_subtitles', { size: n }); }, 10), slider('Delay', -10, 10, S.subDelay, ' s', function (n) { quietly('set_subtitles', { delay: n }); }, 0.1));
      if (S.cues.length) {
        a.push(cap('Translate with AI')); if (!AI) askAi();
        if (job) a.push(el('p', { class: 'note', role: 'status', text: 'Translating to ' + job.to + (job.all ? ': part ' + job.part + ' of ' + job.all : '...') }), line('Stop translating', '', function () { if (job) job.stop(); }));
        else { a.push(el('p', { class: 'note', text: AI ? AI.says : '' })); if (AI && AI.ready) a.push(opts([['Hindi', 'Hindi'], ['English', 'English'], ['Bengali', 'Bengali'], ['Tamil', 'Tamil'], ['Telugu', 'Telugu'], ['Marathi', 'Marathi'], ['Spanish', 'Spanish'], ['French', 'French']], '', function (x) { ui('translate_subtitles', { to: x }); })); }
        if (S.original) a.push(line('Back to the original', '', original));
      }
      return a; }],
    list: ['List', function () { return S.list.map(function (x, i) { return line(base(x.name), x.audio ? 'Song' : '', function () { load(i).catch(fail); }, i === S.at); }).concat([line('Add more files', '', function () { adding = true; pick(); }), cap('Repeat'), opts([['off', 'Off'], ['one', 'This one'], ['all', 'All']], S.repeat, function (m) { ui('set_repeat', { mode: m }); }), cap('Order'), opts([[false, 'In order'], [true, 'Mixed']], S.shuffle, function (m) { ui('shuffle', { on: m }); })]); }],
    picture: ['Picture', function () { var p = S.pic; return [slider('Brightness', 0, 200, p.brightness, '%', function (n) { quietly('set_picture', { brightness: n }); }), slider('Contrast', 0, 200, p.contrast, '%', function (n) { quietly('set_picture', { contrast: n }); }), slider('Color', 0, 200, p.color, '%', function (n) { quietly('set_picture', { color: n }); }), cap('Size'), opts([['fit', 'Whole picture'], ['fill', 'Fill the screen'], ['stretch', 'Stretch']], p.fit, function (f) { ui('set_picture', { fit: f }); }), cap('Turn'), opts([[0, '0°'], [90, '90°'], [180, '180°'], [270, '270°']], p.rotate, function (r) { ui('set_picture', { rotate: r }); }), line('Back to normal', '', function () { ui('set_picture', { brightness: 100, contrast: 100, color: 100, rotate: 0, fit: 'fit' }); })]; }],
    more: ['More', function () { var part = S.a !== null && S.b !== null; return [line('Speed', S.speed + 'x', function () { sheet('speed'); }), line('Subtitles', S.cues.length ? (S.subOn ? 'On' : 'Off') : 'None open', function () { sheet('subs'); }), line('Picture', '', function () { sheet('picture'); }),
      line(part ? 'Stop repeating this part' : S.a !== null ? 'Repeat a part: mark the end' : 'Repeat a part: mark the start', S.a !== null ? fmt(S.a) + (part ? ' to ' + fmt(S.b) : '') : '', function () { if (part) ui('repeat_part', {}); else if (S.a === null) { S.a = now(); sheetRefresh(); hint('Start at ' + fmt(S.a)); } else ui('repeat_part', { from: S.a, to: now() }).then(function () { if (S.b === null) S.a = null; }); }),
      line('Save this picture', 'PNG', function () { ui('save_picture'); }), document.pictureInPictureEnabled ? line('Small window over other apps', '', function () { v.requestPictureInPicture().catch(fail); closeSheet(); }) : null, line('Full screen', '', function () { full(); closeSheet(); }),
      cap('Sleep timer'), opts([[0, 'Off'], [15, '15 min'], [30, '30 min'], [60, '1 hour']], S.sleep ? -1 : 0, function (m) { ui('set_sleep_timer', { minutes: m }); }), S.sleep ? el('p', { class: 'note', text: 'Pauses in ' + Math.ceil((S.sleep - Date.now()) / 60000) + ' minutes.' }) : null, line('Keys and gestures', '', help)]; }]
  };
  function tracks() { return S.tracks.length > 1 ? [cap('Language or sound track')].concat(S.tracks.map(function (t, i) { return line(t.label, '', function () { ui('set_audio_track', { track: i + 1 }); }, S.track === i + 1); })) : []; }
  function sheetRefresh() { if (!open || document.activeElement && document.activeElement.type === 'range' && $('sheet').contains(document.activeElement)) return; var p = panels[open], b = $('sheetBody'), y = b.scrollTop; $('sheetTitle').textContent = p[0]; b.replaceChildren.apply(b, p[1]().filter(Boolean)); b.scrollTop = y; if (/list|more|picture/.test(open)) $('sheet').removeAttribute('data-fit'); else $('sheet').setAttribute('data-fit', ''); }

  // ---------- buttons, files, dropping
  var adding = false;
  function pick(accept) { var f = $('files'); if (!f.dataset.all) f.dataset.all = f.accept; f.accept = accept || f.dataset.all; f.click(); }
  function full() { return ui('set_full_screen', { on: !(desk ? desk.fullState() : document.fullscreenElement) }); }
  var toggle = function () { return ui(v.paused ? 'play' : 'pause'); };
  var buttons = { pick: function () { pick(); }, pickFolder: function () { $('dir').click(); }, home: function () { ui('stop'); }, list: function () { sheet('list'); }, closeSheet: closeSheet, toggle: toggle, previous: function () { ui('previous'); }, next: function () { ui('next'); }, back10: function () { ui('skip', { seconds: -10 }); }, fwd10: function () { ui('skip', { seconds: 10 }); }, toggleMute: function () { ui('mute', { on: !S.muted }); }, full: full, flipTime: function () { S.left = !S.left; tick(); }, help: help, about: about, apps: function () { OpenAirUI.menu(B.slug); }, closeDlg: function () { $('dlg').close(); } };
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-do]'); if (!b) return; var d = b.dataset.do; if (d.indexOf('sheet:') === 0) sheet(d.slice(6)); else buttons[d](); if (b.closest('dialog') && d !== 'closeDlg') $('dlg').close(); });
  ['files', 'dir'].forEach(function (id) { $(id).addEventListener('change', function () { var f = Array.from(this.files), a = adding; adding = false; this.value = ''; if (f.length) openFiles(f, { add: a }).catch(app.dataset.view === 'home' ? function (e) { say('That did not open', e.message); } : fail); }); });
  var deep = 0; addEventListener('dragenter', function (e) { e.preventDefault(); deep++; $('drop').hidden = false; }); addEventListener('dragleave', function () { if (--deep <= 0) { deep = 0; $('drop').hidden = true; } }); addEventListener('dragover', function (e) { e.preventDefault(); });
  addEventListener('drop', function (e) { e.preventDefault(); deep = 0; $('drop').hidden = true; openFiles(e.dataTransfer.files).catch(app.dataset.view === 'home' ? function (x) { say('That did not open', x.message); } : fail); });
  if (!('webkitdirectory' in $('dir')) || /android|iphone|ipad/i.test(navigator.userAgent)) $('folderBtn').hidden = true;

  // ---------- the seek bar
  var sk = $('seek');
  sk.addEventListener('input', function () { dragging = true; wake(); var t = sk.value / 1000 * total(); sk.style.setProperty('--p', sk.value / 10 + '%'); $('now').textContent = fmt(t); $('peek').hidden = false; $('peek').textContent = fmt(t); $('peek').style.left = sk.value / 10 + '%'; if (!S.converted) v.currentTime = t; });
  sk.addEventListener('change', function () { dragging = false; $('peek').hidden = true; go(sk.value / 1000 * total()); sk.blur(); wake(); });
  sk.addEventListener('pointermove', function (e) { if (dragging || e.pointerType !== 'mouse') return; var r = sk.getBoundingClientRect(), p = clamp((e.clientX - r.left) / r.width, 0, 1); $('peek').hidden = false; $('peek').textContent = fmt(p * total()); $('peek').style.left = p * 100 + '%'; }); sk.addEventListener('pointerleave', function () { if (!dragging) $('peek').hidden = true; });
  $('vol').addEventListener('input', function () { ui('set_volume', { percent: Number(this.value) }); }); $('vol').addEventListener('change', function () { this.blur(); });

  // ---------- touch: tap shows the buttons, double tap jumps, a long press plays fast, a slide changes sound (right) or light (left)
  var g = null, lastTap = 0, tapT;
  var bare = function (e) { return !e.target.closest('.glass,#sheet'); };
  stage.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { wake(); return; } if (!g) return; var dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.mode && !g.fast && Math.hypot(dx, dy) > 16) { clearTimeout(g.hold); g.mode = Math.abs(dx) > Math.abs(dy) ? 'seek' : g.right ? 'vol' : 'light'; } if (g.mode === 'vol') act2('set_volume', { percent: g.vol - dy / stage.clientHeight * 200 }), hint('Sound ' + S.vol + '%'); if (g.mode === 'light') act2('set_picture', { brightness: clamp(g.light - dy / stage.clientHeight * 150, 20, 200) }), hint('Light ' + Math.round(S.pic.brightness) + '%'); if (g.mode === 'seek') { g.to = clamp(g.t + dx / stage.clientWidth * 90, 0, total()); hint(fmt(g.to) + '  (' + (g.to >= g.t ? '+' : '-') + fmt(Math.abs(g.to - g.t)) + ')'); } });
  stage.addEventListener('pointerdown', function (e) { if (!bare(e) || e.pointerType === 'mouse') return; g = { x: e.clientX, y: e.clientY, right: e.clientX > stage.clientWidth / 2, vol: S.vol, light: S.pic.brightness, t: now() }; g.hold = setTimeout(function () { if (g && !v.paused) { g.fast = true; v.playbackRate = 2; hint('2x while you hold', true); } }, 500); });
  var up = function (e) { if (!g) return; var s = g; g = null; clearTimeout(s.hold); if (s.fast) { v.playbackRate = S.speed; $('hint').classList.remove('on'); return; } if (e.type === 'pointercancel') return; if (s.mode) { if (s.mode === 'seek') go(s.to); return; }
    if (open) return closeSheet(); var t = Date.now(), third = s.x / stage.clientWidth; if (t - lastTap < 320) { clearTimeout(tapT); lastTap = 0; if (third < 0.36) ui('skip', { seconds: -10 }); else if (third > 0.64) ui('skip', { seconds: 10 }); else toggle(); } else { lastTap = t; tapT = setTimeout(function () { if (stage.classList.contains('quiet')) wake(); else if (!v.paused) stage.classList.add('quiet'); }, 320); } };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('click', function (e) { if (e.pointerType === 'mouse' && bare(e)) { if (open) closeSheet(); else toggle(); } }); stage.addEventListener('dblclick', function (e) { if (bare(e) && matchMedia('(pointer:fine)').matches) full(); });
  stage.addEventListener('wheel', function (e) { if (bare(e)) ui('set_volume', { percent: S.vol + (e.deltaY < 0 ? 5 : -5) }); }, { passive: true });

  // ---------- keyboard, the same keys as other players
  var keys = { ' ': toggle, k: toggle, ArrowLeft: function () { ui('skip', { seconds: -5 }); }, ArrowRight: function () { ui('skip', { seconds: 5 }); }, j: function () { ui('skip', { seconds: -10 }); }, l: function () { ui('skip', { seconds: 10 }); }, ArrowUp: function () { ui('set_volume', { percent: S.vol + 5 }); }, ArrowDown: function () { ui('set_volume', { percent: S.vol - 5 }); }, m: function () { ui('mute', { on: !S.muted }); }, f: full, n: function () { ui('next'); }, p: function () { ui('previous'); }, s: function () { ui('save_picture'); }, c: function () { ui('set_subtitles', { on: !S.subOn }); }, '[': function () { ui('set_speed', { speed: clamp(Math.round((S.speed - 0.1) * 100) / 100, 0.25, 4) }); }, ']': function () { ui('set_speed', { speed: clamp(Math.round((S.speed + 0.1) * 100) / 100, 0.25, 4) }); }, '=': function () { ui('set_speed', { speed: 1 }); }, ',': function () { v.pause(); go(Math.max(0, now() - 1 / 25)); }, '.': function () { v.pause(); go(now() + 1 / 25); }, h: function () { ui('set_subtitles', { delay: Math.round((S.subDelay + 0.1) * 10) / 10 }); }, g: function () { ui('set_subtitles', { delay: Math.round((S.subDelay - 0.1) * 10) / 10 }); }, o: function () { pick(); }, Escape: function () { if (open) closeSheet(); else if (desk && desk.fullState()) full(); } };
  addEventListener('keydown', function (e) { if (e.ctrlKey || e.metaKey || e.altKey || $('dlg').open || /^(text|search)$/.test(e.target.type || '')) return; if (e.key === ' ' && e.target.closest('button')) return; if (app.dataset.view !== 'play') { if (e.key === 'o') pick(); return; } if (/^Arrow/.test(e.key) && e.target.type === 'range') return; var k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (/^[0-9]$/.test(k)) ui('seek', { to: total() * k / 10 }); else if (keys[k]) keys[k](); else return; e.preventDefault(); wake(); });

  // ---------- the phone's own media buttons
  function session() { if (!('mediaSession' in navigator)) return; var m = navigator.mediaSession; if (window.MediaMetadata) m.metadata = new MediaMetadata({ title: base(item().name), artist: B.name, artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] }); var h = { play: function () { ui('play'); }, pause: function () { ui('pause'); }, previoustrack: function () { ui('previous'); }, nexttrack: function () { ui('next'); }, seekbackward: function () { ui('skip', { seconds: -10 }); }, seekforward: function () { ui('skip', { seconds: 10 }); }, seekto: function (d) { ui('seek', { to: d.seekTime }); } }; for (var k in h) try { m.setActionHandler(k, h[k]); } catch (e) {} }

  // ---------- words
  function say(title, text, btn) { var d = $('dlg'); d.replaceChildren(el('h2', { text: title }), el('p', { class: 'oa-muted', text: text }), el('div', { class: 'row' }, [btn ? el('button', { class: 'oa-btn', 'data-do': btn, text: 'Choose the file' }) : null, el('button', { class: 'oa-btn' + (btn ? ' quiet' : ''), 'data-do': 'closeDlg', text: btn ? 'Not now' : 'OK' })])); d.showModal(); }
  function help() {
    var rows = function (r) { return el('dl', {}, r.flatMap(function (x) { return [el('dt', { text: x[0] }), el('dd', { text: x[1] })]; })); }, d = $('dlg');
    d.replaceChildren(el('h2', { text: 'Keys and gestures' }), el('h3', { text: 'On a phone' }), rows([['Tap', 'Show or hide the buttons'], ['Double tap', 'Left or right: 10 seconds. Middle: pause'], ['Hold', 'Twice as fast while you hold'], ['Slide up or down', 'Right side: sound. Left side: light'], ['Slide sideways', 'Move through the video']]),
      el('h3', { text: 'On a computer' }), rows([['Space', 'Play or pause'], ['← →', '5 seconds'], ['J L', '10 seconds'], ['↑ ↓', 'Sound'], ['[ ] =', 'Slower, faster, normal'], [', .', 'One picture back or forward'], ['0 to 9', 'Jump to that part'], ['C, G H', 'Subtitles on or off, earlier or later'], ['S', 'Save the picture'], ['F, M, N, P', 'Full screen, sound off, next, previous']]), el('button', { class: 'oa-btn', 'data-do': 'closeDlg', text: 'Close' })); d.showModal();
  }
  function about() { fetch('licenses.txt').then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; }).then(function (t) { var d = $('dlg'); d.replaceChildren(el('h2', { text: B.name + ' ' + B.version }), el('p', { class: 'oa-muted', text: B.by + '. Written for ' + B.family + ', not based on another player.' }), el('pre', { text: t }), el('button', { class: 'oa-btn', 'data-do': 'closeDlg', text: 'Close' })); d.showModal(); }); }

  sound(); recent();
  if (window.launchQueue) launchQueue.setConsumer(async function (p) { if (p.files && p.files.length) openFiles(await Promise.all(p.files.map(function (h) { return h.getFile(); }))).catch(fail); });
  if (OpenAir.onOpen) OpenAir.onOpen(function (f) { return openFiles([f]); }).catch(function (e) { say('That did not open', e.message); });
  if (desk && desk.onOpen) desk.onOpen(function (paths) { Promise.all(paths.map(desk.fileFor)).then(openFiles).catch(function (e) { say('That did not open', e.message); }); });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !desk) navigator.serviceWorker.register('sw.js').catch(function () {});
})();
