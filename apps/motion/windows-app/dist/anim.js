/* TheOpenAir Motion, the moving part: where every layer is at a moment, and one finished picture of that moment. Own work of Timidlly. */
(function (g) {
  'use strict';
  var M = g.Model, clamp = g.Kit.clamp, PI = Math.PI;
  var EASE = {
    smooth: function (u) { return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }, linear: function (u) { return u; }, 'slow end': function (u) { return 1 - Math.pow(1 - u, 3); }, 'slow start': function (u) { return u * u * u; },
    back: function (u) { return 1 + 2.7 * Math.pow(u - 1, 3) + 1.7 * Math.pow(u - 1, 2); }, bounce: function (u) { var n = 7.5625, d = 2.75; return u < 1 / d ? n * u * u : u < 2 / d ? n * (u -= 1.5 / d) * u + .75 : u < 2.5 / d ? n * (u -= 2.25 / d) * u + .9375 : n * (u -= 2.625 / d) * u + .984375; },
    spring: function (u) { return u === 0 || u === 1 ? u : Math.pow(2, -10 * u) * Math.sin((u * 10 - .75) * 2 * PI / 3) + 1; }, jump: function (u) { return u < 1 ? 0 : 1; }
  };
  // ready moves. e: 0 is away, 1 is in place. They change a pose: dx, dy (pixels), s (size), r (degrees), o (0 to 1), show (0 to 1 of the words)
  var MOVES = {
    none: ['None', function () {}], fade: ['Fade', function (p, u) { p.o *= u; }],
    up: ['From below', function (p, u, L, D) { p.dy += (1 - EASE['slow end'](u)) * D.h * .12; p.o *= clamp(u * 1.6, 0, 1); }], down: ['From above', function (p, u, L, D) { p.dy -= (1 - EASE['slow end'](u)) * D.h * .12; p.o *= clamp(u * 1.6, 0, 1); }],
    right: ['From the left', function (p, u, L, D) { p.dx -= (1 - EASE['slow end'](u)) * (L.x + L.w + 20); }], left: ['From the right', function (p, u, L, D) { p.dx += (1 - EASE['slow end'](u)) * (D.w - L.x + 20); }],
    grow: ['Grow', function (p, u) { p.s *= .5 + .5 * EASE['slow end'](u); p.o *= clamp(u * 1.8, 0, 1); }], pop: ['Pop', function (p, u) { p.s *= Math.max(0, EASE.back(u)); }], spring: ['Spring', function (p, u) { p.s *= Math.max(0, EASE.spring(u)); }], drop: ['Drop', function (p, u, L, D) { p.dy -= (1 - EASE.bounce(u)) * (L.y + L.h + 20); }],
    spin: ['Spin in', function (p, u) { var e = EASE['slow end'](u); p.r -= (1 - e) * 200; p.s *= e; }], type: ['Type', function (p, u) { p.show = Math.min(p.show, u); }], words: ['Word by word', function (p, u) { p.words = Math.min(p.words === undefined ? 1 : p.words, u); }]
  };
  var LOOPS = { none: ['None'], float: ['Float', function (p, t, L, D) { p.dy += Math.sin(t * PI) * D.h * .012; }], pulse: ['Pulse', function (p, t) { p.s *= 1 + .06 * Math.sin(t * 2 * PI); }], turn: ['Turn', function (p, t) { p.r += t * 90; }], swing: ['Swing', function (p, t) { p.r += 7 * Math.sin(t * PI * 1.4); }], shake: ['Shake', function (p, t, L, D) { p.dx += Math.sin(t * 31) * D.w * .004; }], blink: ['Blink', function (p, t) { p.o *= t % 1 < .55 ? 1 : 0; }] };
  var KEYS = { x: 'Across', y: 'Down', scale: 'Size', turn: 'Turn', opacity: 'Clear to solid', color: 'Color' };
  function mix(a, b, u) { if (typeof a !== 'string') return a + (b - a) * u; var p = function (c) { var n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, A = p(a), B = p(b); return '#' + A.map(function (v, i) { return Math.round(clamp(v + (B[i] - v) * u, 0, 255)).toString(16).padStart(2, '0'); }).join(''); }
  function rest(L, k) { return k === 'x' ? L.x : k === 'y' ? L.y : k === 'scale' ? 100 : k === 'turn' ? L.rot || 0 : k === 'opacity' ? L.opacity : colorOf(L); }
  function colorOf(L) { return /box|oval/.test(L.type) ? L.fill || '#019961' : L.color || '#0A2922'; }
  /** The value of one property at time t (seconds of the whole animation). */
  function value(L, k, t) {
    var l = L.keys && L.keys[k]; if (!l || !l.length) return rest(L, k); if (t <= l[0].t) return l[0].v; for (var i = 1; i < l.length; i++) if (t < l[i].t) { var a = l[i - 1], b = l[i]; return mix(a.v, b.v, (EASE[b.ease] || EASE.smooth)((t - a.t) / (b.t - a.t))); } return l[l.length - 1].v;
  }
  function pose(D, L, t) { // the layer as it stands at t, or null when it is not there
    if (L.hidden || t < L.start || t >= L.end + (L.end >= D.length ? 1 : 0)) return null; var p = { dx: 0, dy: 0, s: 1, r: 0, o: 1, show: 1 }, i = L.enter, o = L.leave;
    if (i && MOVES[i.move] && i.move !== 'none') { var u = (t - L.start) / i.time; if (u < 1) MOVES[i.move][1](p, clamp(u, 0, 1), L, D); } if (o && MOVES[o.move] && o.move !== 'none') { var w = (L.end - t) / o.time; if (w < 1) MOVES[o.move][1](p, clamp(w, 0, 1), L, D); }
    if (L.loop && LOOPS[L.loop.move] && LOOPS[L.loop.move][1]) LOOPS[L.loop.move][1](p, (t - L.start) * (L.loop.speed || 1), L, D);
    var c = Object.assign({}, L), s = value(L, 'scale', t) / 100 * p.s; c.x = value(L, 'x', t) + p.dx; c.y = value(L, 'y', t) + p.dy; c.rot = value(L, 'turn', t) + p.r; c.opacity = clamp(value(L, 'opacity', t) * p.o, 0, 100); if (L.keys && L.keys.color) c[/box|oval/.test(L.type) ? 'fill' : 'color'] = value(L, 'color', t); c.scale = s;
    if (L.text) { var n = L.text.length; if (p.show < 1) c.show = Math.floor(n * p.show); if (p.words !== undefined && p.words < 1) { var list = L.text.match(/\S+\s*/g) || [], k = Math.ceil(list.length * p.words); c.show = Math.min(c.show === undefined ? 1e9 : c.show, list.slice(0, p.words <= 0 ? 0 : k).join('').length); } }
    return c;
  }
  function drawLayer(ctx, D, L, t, images) { var c = pose(D, L, t); if (!c || c.opacity <= 0 || c.scale <= 0) return; ctx.save(); if (c.scale !== 1) { var X = c.x + c.w / 2, Y = c.y + c.h / 2; ctx.translate(X, Y); ctx.scale(c.scale, c.scale); ctx.translate(-X, -Y); } M.draw(ctx, c, images); ctx.restore(); }
  function frame(ctx, D, t, images) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, D.w, D.h); if (D.fill) { ctx.fillStyle = D.fill; ctx.fill(); } ctx.clip(); D.layers.forEach(function (L) { drawLayer(ctx, D, L, t, images); }); ctx.restore(); }
  function setKey(L, k, t, v, ease) { L.keys = L.keys || {}; var l = L.keys[k] = (L.keys[k] || []).filter(function (q) { return Math.abs(q.t - t) > .02; }); l.push({ t: Math.round(t * 1000) / 1000, v: v, ease: ease || 'smooth' }); l.sort(function (a, b) { return a.t - b.t; }); }
  function times(L) { var o = {}; for (var k in L.keys || {}) L.keys[k].forEach(function (q) { o[q.t] = 1; }); return Object.keys(o).map(Number).sort(function (a, b) { return a - b; }); }

  // ---------- GIF, written here: 255 colors that suit the frames, and LZW packing
  function Gif(w, h, delay) { this.w = w; this.h = h; this.delay = delay; this.out = []; this.n = 0; var b = this.out; 'GIF89a'.split('').forEach(function (c) { b.push(c.charCodeAt(0)); }); b.push(w & 255, w >> 8, h & 255, h >> 8, 0x70, 0, 0); b.push(0x21, 0xff, 11); 'NETSCAPE2.0'.split('').forEach(function (c) { b.push(c.charCodeAt(0)); }); b.push(3, 1, 0, 0, 0); this.parts = [new Uint8Array(b)]; }
  Gif.prototype.add = function (d) { // d: RGBA of one frame
    var n = this.w * this.h, hist = new Map(), i, k, clear = false; for (i = 0; i < n; i++) { if (d[i * 4 + 3] < 128) { clear = true; continue; } k = (d[i * 4] >> 3) << 10 | (d[i * 4 + 1] >> 3) << 5 | d[i * 4 + 2] >> 3; hist.set(k, (hist.get(k) || 0) + 1); }
    var boxes = [Array.from(hist, function (e) { return [e[0] >> 10, e[0] >> 5 & 31, e[0] & 31, e[1]]; })], size = function (b) { var lo = [31, 31, 31], hi = [0, 0, 0], c = 0; b.forEach(function (p) { for (var j = 0; j < 3; j++) { if (p[j] < lo[j]) lo[j] = p[j]; if (p[j] > hi[j]) hi[j] = p[j]; } c += p[3]; }); var r = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], a = r[1] >= r[0] && r[1] >= r[2] ? 1 : r[0] >= r[2] ? 0 : 2; return { axis: a, score: r[a] ? r[a] * Math.pow(c, .4) : 0, c: c }; }, info = boxes.map(size);
    while (boxes.length < 255) { var best = -1, top = 0; info.forEach(function (s, j) { if (s.score > top) { top = s.score; best = j; } }); if (best < 0) break; var b = boxes[best], s = info[best]; b.sort(function (x, y) { return x[s.axis] - y[s.axis]; }); var half = 0, cut = 0; while (cut < b.length - 1 && half < s.c / 2) half += b[cut++][3]; cut = clamp(cut, 1, b.length - 1); var q = b.splice(cut); boxes.push(q); info[best] = size(b); info.push(size(q)); }
    var pal = new Uint8Array(768), map = new Uint8Array(32768); boxes.forEach(function (b, j) { var r = 0, gg = 0, bl = 0, c = 0; b.forEach(function (p) { r += p[0] * p[3]; gg += p[1] * p[3]; bl += p[2] * p[3]; c += p[3]; map[p[0] << 10 | p[1] << 5 | p[2]] = j; }); c = c || 1; pal[j * 3] = Math.round(r / c * 255 / 31); pal[j * 3 + 1] = Math.round(gg / c * 255 / 31); pal[j * 3 + 2] = Math.round(bl / c * 255 / 31); });
    var ix = new Uint8Array(n); for (i = 0; i < n; i++) ix[i] = d[i * 4 + 3] < 128 ? 255 : map[(d[i * 4] >> 3) << 10 | (d[i * 4 + 1] >> 3) << 5 | d[i * 4 + 2] >> 3];
    var head = [0x21, 0xf9, 4, (clear ? 1 : 0) | (clear ? 2 : 1) << 2, this.delay & 255, this.delay >> 8, 255, 0, 0x2c, 0, 0, 0, 0, this.w & 255, this.w >> 8, this.h & 255, this.h >> 8, 0x87], out = [], cur = 0, bits = 0, width = 9, next = 258, dict = new Map(), put = function (c) { cur |= c << bits; bits += width; while (bits >= 8) { out.push(cur & 255); cur >>>= 8; bits -= 8; } };
    put(256); var pre = ix[0]; for (i = 1; i < n; i++) { var key = pre << 8 | ix[i], hit = dict.get(key); if (hit !== undefined) { pre = hit; continue; } put(pre); if (next < 4096) { dict.set(key, next); if (next === 1 << width && width < 12) width++; next++; } else { put(256); dict.clear(); next = 258; width = 9; } pre = ix[i]; } put(pre); put(257); if (bits) out.push(cur & 255);
    var blocks = [8]; for (i = 0; i < out.length; i += 255) { var c2 = Math.min(255, out.length - i); blocks.push(c2); for (k = 0; k < c2; k++) blocks.push(out[i + k]); } blocks.push(0); this.parts.push(new Uint8Array(head), pal, new Uint8Array(blocks)); this.n++;
  };
  Gif.prototype.end = function () { return new Blob(this.parts.concat(new Uint8Array([0x3b])), { type: 'image/gif' }); };
  g.Anim = { EASE: EASE, MOVES: MOVES, LOOPS: LOOPS, KEYS: KEYS, value: value, pose: pose, frame: frame, setKey: setKey, times: times, colorOf: colorOf, Gif: Gif };
})(window);
