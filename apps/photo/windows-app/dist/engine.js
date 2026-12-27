/* TheOpenAir Photo, the picture part. Own work of Timidlly.
   A picture is the original file plus a small list of what was done to it (the "state"), so every step can be undone and nothing is lost.
   state -> base (turned, cropped, retouched) -> light and colors (WebGL, or plain code without it) -> layers on top. */
(function (g) {
  'use strict';
  var clamp = function (n, a, b) { return Math.min(b, Math.max(a, n)); };
  var canvas = function (w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  // ---------- light and colors: each from -100 to 100 (or 0 to 100), 0 is the picture as it was
  var ADJ = [
    ['exposure', 'Light', -100], ['contrast', 'Contrast', -100], ['highlights', 'Bright parts', -100], ['shadows', 'Dark parts', -100],
    ['warmth', 'Warmth', -100], ['tint', 'Green to pink', -100], ['saturation', 'Color', -100], ['fade', 'Fade', 0],
    ['sharpness', 'Sharpness', 0], ['softness', 'Softness', 0], ['vignette', 'Dark edges', 0], ['grain', 'Grain', 0]
  ].map(function (a) { return { key: a[0], name: a[1], min: a[2], max: 100 }; });
  var FILTERS = {
    none: ['Original', {}], bright: ['Bright', { exposure: 22, shadows: 24, saturation: 12, contrast: 6 }], vivid: ['Vivid', { contrast: 22, saturation: 42, shadows: 8 }],
    warm: ['Warm', { warmth: 38, exposure: 6, saturation: 10, tint: 6 }], cool: ['Cool', { warmth: -34, contrast: 8, saturation: -4 }], golden: ['Golden', { warmth: 58, highlights: -18, shadows: 16, saturation: 16, fade: 8 }],
    soft: ['Soft', { contrast: -20, fade: 24, softness: 10, exposure: 8, saturation: -10 }], film: ['Film', { fade: 34, contrast: 12, saturation: -14, warmth: 12, grain: 30, vignette: 18 }],
    deep: ['Deep', { exposure: -12, contrast: 34, saturation: 10, vignette: 36 }], mono: ['Black and white', { mono: 100, contrast: 12 }], noir: ['Noir', { mono: 100, contrast: 46, vignette: 42, grain: 16 }],
    old: ['Old photo', { mono: 100, sepia: 100, fade: 26, vignette: 30, grain: 22 }], leaf: ['Leaf', { mono: 100, green: 100, contrast: 16 }]
  };
  var KEYS = ADJ.map(function (a) { return a.key; }).concat('mono', 'sepia', 'green');

  function fresh(src, w, h) {
    return { v: 1, src: src, sw: w, sh: h, turn: 0, flip: false, angle: 0, crop: null, size: null, adj: {}, filter: 'none', strength: 100, retouch: [], cut: null, items: [] };
  }
  function effective(s) {
    var f = (FILTERS[s.filter] || FILTERS.none)[1], k = s.strength / 100, o = {}, any = false;
    KEYS.forEach(function (n) { var v = (s.adj[n] || 0) + (f[n] || 0) * k; o[n] = clamp(v, -100, 100) / 100; if (o[n]) any = true; });
    o.any = any; return o;
  }

  // ---------- shape: how the original lies in the finished picture
  function box(s) { return s.turn % 2 ? { w: s.sh, h: s.sw } : { w: s.sw, h: s.sh }; }
  function natural(s) { var b = box(s), c = s.crop || { x: 0, y: 0, w: 1, h: 1 }; return { w: Math.max(1, Math.round(b.w * c.w)), h: Math.max(1, Math.round(b.h * c.h)) }; }
  function outSize(s) { return s.size ? { w: s.size.w, h: s.size.h } : natural(s); }
  function matrix(s) { // original pixels -> finished pixels
    var b = box(s), c = s.crop || { x: 0, y: 0, w: 1, h: 1 }, o = outSize(s), a = Math.abs(s.angle) * Math.PI / 180;
    var k = Math.max((b.w * Math.cos(a) + b.h * Math.sin(a)) / b.w, (b.w * Math.sin(a) + b.h * Math.cos(a)) / b.h);
    return new DOMMatrix().scale(o.w / (b.w * c.w), o.h / (b.h * c.h)).translate(-c.x * b.w, -c.y * b.h).translate(b.w / 2, b.h / 2).rotate(s.angle).scale(k).rotate(90 * s.turn).scale(s.flip ? -1 : 1, 1).translate(-s.sw / 2, -s.sh / 2);
  }
  /** Changes the shape of the picture and moves the layers with it. */
  function reshape(s, change) {
    var before = matrix(s), k0 = s.size ? s.size.w / natural(s).w : 0, was = JSON.stringify(s.size); change(s);
    if (k0 && JSON.stringify(s.size) === was) { var nn = natural(s); s.size = { w: Math.max(1, Math.round(nn.w * k0)), h: Math.max(1, Math.round(nn.h * k0)) }; }
    var m = matrix(s).multiply(before.inverse()), k = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)), flipped = m.a * m.d - m.b * m.c < 0;
    s.items.forEach(function (it) {
      var p = m.transformPoint(new DOMPoint(it.x, it.y)); it.x = p.x; it.y = p.y;
      var turn = Math.atan2(m.b, m.a) * 180 / Math.PI; it.rot = flipped ? 180 - turn - it.rot + (Math.abs(turn) > 90 ? 0 : 180) : it.rot + turn;
      it.rot = ((it.rot % 360) + 540) % 360 - 180; if (Math.abs(k - 1) > 1e-6) scaleItem(it, k);
    });
    return s;
  }

  // ---------- retouching, on a copy of the original
  function path(ctx, st) {
    ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = st.size; ctx.beginPath();
    st.pts.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); if (st.pts.length === 1) ctx.lineTo(st.pts[0][0] + .01, st.pts[0][1]); ctx.stroke();
  }
  function area(st, w, h, pad) {
    var xs = st.pts.map(function (p) { return p[0]; }), ys = st.pts.map(function (p) { return p[1]; }), r = (st.w ? 0 : st.size / 2) + (pad || 2), a = Math.floor(clamp(Math.min.apply(0, xs) - r, 0, w)), b = Math.floor(clamp(Math.min.apply(0, ys) - r, 0, h));
    return { x: a, y: b, w: Math.max(1, Math.ceil(clamp(Math.max.apply(0, xs) + r, 0, w)) - a), h: Math.max(1, Math.ceil(clamp(Math.max.apply(0, ys) + r, 0, h)) - b) };
  }
  function hideArea(c, ctx, st, blocks) { // squares or blur: small copy, then big again
    var r = st.rect ? { x: st.rect[0], y: st.rect[1], w: st.rect[2], h: st.rect[3] } : area(st, c.width, c.height), cell = Math.max(6, (st.rect ? Math.min(r.w, r.h) / 6 : st.size / (blocks ? 3 : 4)));
    var small = canvas(Math.max(1, r.w / cell), Math.max(1, r.h / cell)), sc = small.getContext('2d'); sc.imageSmoothingQuality = 'high'; sc.drawImage(c, r.x, r.y, r.w, r.h, 0, 0, small.width, small.height);
    var t = canvas(r.w, r.h), tc = t.getContext('2d'); if (st.rect) tc.fillRect(0, 0, r.w, r.h); else { tc.translate(-r.x, -r.y); path(tc, st); tc.setTransform(1, 0, 0, 1, 0, 0); }
    tc.globalCompositeOperation = 'source-in'; tc.imageSmoothingEnabled = !blocks; tc.imageSmoothingQuality = 'high'; tc.drawImage(small, 0, 0, r.w, r.h); ctx.drawImage(t, r.x, r.y);
  }
  // Removes a spot: finds a nearby part whose surroundings look the same, and lays it over with soft edges and matching light.
  function heal(c, ctx, st) {
    var r = Math.max(2, st.size / 2), pts = [], last = null;
    st.pts.forEach(function (p) { if (!last) { pts.push(p); last = p; return; } var d = Math.hypot(p[0] - last[0], p[1] - last[1]), n = Math.floor(d / (r * .7)); for (var i = 1; i <= n; i++) pts.push([last[0] + (p[0] - last[0]) * i * r * .7 / d, last[1] + (p[1] - last[1]) * i * r * .7 / d]); if (n) last = pts[pts.length - 1]; });
    var todo = pts.map(function () { return true; }), W = c.width, H = c.height;
    pts.forEach(function (p, n) {
      var R = Math.ceil(r * 1.35), D = R * 2 + 1, px = Math.round(p[0]), py = Math.round(p[1]), reach = Math.ceil(r * 5) + R, x0 = clamp(px - reach, 0, W), y0 = clamp(py - reach, 0, H), x1 = clamp(px + reach + 1, 0, W), y1 = clamp(py + reach + 1, 0, H);
      if (x1 - x0 < 3 || y1 - y0 < 3) return;
      var im = ctx.getImageData(x0, y0, x1 - x0, y1 - y0), d = im.data, w = im.width, h = im.height, cx = px - x0, cy = py - y0, step = Math.max(1, Math.round(r / 9));
      var ring = []; for (var y = -R; y <= R; y += step) for (var x = -R; x <= R; x += step) { var q = Math.hypot(x, y); if (q >= r * .98 && q <= R) ring.push([x, y]); }
      var inTodo = function (x, y, room) { for (var i = 0; i < pts.length; i++) if (todo[i] && Math.hypot(pts[i][0] - x0 - x, pts[i][1] - y0 - y) < r + room) return true; return false; };
      var at = function (x, y) { return (y * w + x) * 4; }, best = null, use = ring.filter(function (o) { var x = cx + o[0], y = cy + o[1]; return x >= 0 && y >= 0 && x < w && y < h && !pts.some(function (t, i) { return i !== n && todo[i] && Math.hypot(t[0] - x0 - x, t[1] - y0 - y) < r; }); });
      if (use.length < 4) use = ring.filter(function (o) { var x = cx + o[0], y = cy + o[1]; return x >= 0 && y >= 0 && x < w && y < h; });
      [2.1, 2.6, 3.2, 4].forEach(function (f) {
        for (var a = 0; a < 20; a++) {
          var ox = Math.round(Math.cos(a * Math.PI / 10) * r * f), oy = Math.round(Math.sin(a * Math.PI / 10) * r * f), sx = cx + ox, sy = cy + oy;
          if (sx - R < 0 || sy - R < 0 || sx + R >= w || sy + R >= h || inTodo(sx, sy, r * .9)) continue;
          var e = 0, m = [0, 0, 0]; use.forEach(function (o) { var i = at(cx + o[0], cy + o[1]), j = at(sx + o[0], sy + o[1]); for (var k = 0; k < 3; k++) { var v = d[i + k] - d[j + k]; m[k] += v; e += v * v; } });
          e = e / use.length * (1 + f * .03); if (!best || e < best.e) best = { e: e, ox: ox, oy: oy, m: m.map(function (v) { return v / use.length; }) };
        }
      });
      todo[n] = false; if (!best) return;
      var out = ctx.createImageData(D, D), od = out.data, ax = cx - R, ay = cy - R;
      for (y = 0; y < D; y++) for (x = 0; x < D; x++) {
        var X = ax + x, Y = ay + y, o = (y * D + x) * 4; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        var i = at(X, Y), z = Math.hypot(x - R, y - R), k = clamp((r * 1.25 - z) / (r * .35), 0, 1), j = at(clamp(X + best.ox, 0, w - 1), clamp(Y + best.oy, 0, h - 1));
        for (var q2 = 0; q2 < 3; q2++) od[o + q2] = d[i + q2] * (1 - k) + (d[j + q2] + best.m[q2]) * k; od[o + 3] = d[i + 3];
      }
      ctx.putImageData(out, px - R, py - R, clamp(-(px - R), 0, D), clamp(-(py - R), 0, D), D, D);
    });
  }
  function retouch(c, st) {
    var ctx = c.getContext('2d', { willReadFrequently: false }); ctx.save();
    if (st.kind === 'erase') { ctx.globalCompositeOperation = 'destination-out'; path(ctx, st); }
    else if (st.kind === 'spot') heal(c, ctx, st);
    else hideArea(c, ctx, st, st.kind === 'hide');
    ctx.restore();
  }
  /** Clears a plain background: everything that touches the edge and has nearly the color of the edge. */
  function cutOut(c, amount) {
    var k = Math.min(1, 1400 / Math.max(c.width, c.height)), sm = canvas(c.width * k, c.height * k), x = sm.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, sm.width, sm.height);
    var w = sm.width, h = sm.height, im = x.getImageData(0, 0, w, h), d = im.data, seen = new Uint8Array(w * h), q = new Int32Array(w * h), n = 0, i;
    // the colors of the edge, in a few groups; the big groups are the background
    var groups = []; var put = function (p) { var o = p * 4, r = d[o], gg = d[o + 1], b = d[o + 2]; for (var j = 0; j < groups.length; j++) { var t = groups[j]; if (Math.abs(t.r - r) + Math.abs(t.g - gg) + Math.abs(t.b - b) < 60) { t.r += (r - t.r) / ++t.n; t.g += (gg - t.g) / t.n; t.b += (b - t.b) / t.n; return; } } groups.push({ r: r, g: gg, b: b, n: 1 }); };
    for (i = 0; i < w; i++) { put(i); put((h - 1) * w + i); } for (i = 0; i < h; i++) { put(i * w); put(i * w + w - 1); }
    var all = 2 * (w + h); groups = groups.filter(function (t) { return t.n > all * .06; }); var lim = 14 + amount * 1.5;
    var far = function (p) { var o = p * 4, m = 1e9; if (d[o + 3] < 8) return 0; for (var j = 0; j < groups.length; j++) { var t = groups[j], a = d[o] - t.r, b = d[o + 1] - t.g, e = d[o + 2] - t.b; m = Math.min(m, Math.sqrt(a * a * .9 + b * b * 1.4 + e * e * .7)); } return m; };
    var add = function (p) { if (!seen[p] && far(p) < lim) { seen[p] = 1; q[n++] = p; } };
    for (i = 0; i < w; i++) { add(i); add((h - 1) * w + i); } for (i = 0; i < h; i++) { add(i * w); add(i * w + w - 1); }
    for (var a = 0; a < n; a++) { var p = q[a], X = p % w; if (X) add(p - 1); if (X < w - 1) add(p + 1); if (p >= w) add(p - w); if (p < w * (h - 1)) add(p + w); }
    var mask = x.createImageData(w, h); for (i = 0; i < w * h; i++) mask.data[i * 4 + 3] = seen[i] ? 0 : 255; x.putImageData(mask, 0, 0);
    var soft = canvas(w, h), sx = soft.getContext('2d'); sx.globalAlpha = 1 / 5; [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (o) { sx.globalCompositeOperation = 'lighter'; sx.drawImage(sm, o[0], o[1]); });
    var ctx = c.getContext('2d'); ctx.save(); ctx.globalCompositeOperation = 'destination-in'; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(soft, 0, 0, c.width, c.height); ctx.restore(); return n / (w * h);
  }

  // ---------- light and colors
  var FRAG = 'precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 px,off,full;uniform float exposure,contrast,highlights,shadows,warmth,tint,saturation,fade,sharpness,vignette,grain,mono,sepia,green;' +
    'float L(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}float R(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}' +
    'void main(){vec4 s=texture2D(t,v);vec3 c=s.rgb;' +
    'if(sharpness>0.){vec3 b=(texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb+texture2D(t,v+px*.7).rgb+texture2D(t,v-px*.7).rgb+texture2D(t,v+vec2(px.x,-px.y)*.7).rgb+texture2D(t,v+vec2(-px.x,px.y)*.7).rgb)/8.;c=clamp(c+(c-b)*sharpness*2.2,0.,1.);}' +
    'c=pow(pow(c,vec3(2.2))*exp2(exposure*1.6),vec3(1./2.2));c=c/(1.+max(vec3(0.),c-1.));' +
    'float l=clamp(L(c),0.,1.);c+=shadows*.55*l*pow(1.-l,2.5)*2.4+shadows*.05*pow(1.-l,6.);c+=highlights*.5*pow(l,2.5)*(1.-l*.45)*.8;' +
    'c=(c-.5)*(contrast>0.?1.+contrast*1.1:1.+contrast*.7)+.5;' +
    'c*=vec3(1.+warmth*.2,1.+warmth*.03,1.-warmth*.22);c*=vec3(1.+tint*.08,1.-tint*.12,1.+tint*.08);' +
    'c=clamp(c,0.,1.);l=L(c);c=mix(vec3(l),c,saturation>0.?1.+saturation*1.1:1.+saturation);' +
    'c=mix(c,vec3(l),mono);c=mix(c,vec3(l*1.08+.05,l*.93+.02,l*.72),sepia);c=mix(c,l<.5?mix(vec3(.02,.12,.09),vec3(.004,.6,.38),l*2.):mix(vec3(.004,.6,.38),vec3(.94,1.,.97),l*2.-1.),green);' +
    'c=c*(1.-fade*.32)+fade*.2;' +
    'vec2 q=(gl_FragCoord.xy+off)/full-.5;c*=1.-vignette*smoothstep(.32,.86,length(q)*1.18)*.95;' +
    'if(grain>0.){vec2 g=floor((gl_FragCoord.xy+off)/full*vec2(1100.*full.x/max(full.x,full.y),1100.*full.y/max(full.x,full.y)));c+=(R(g)-.5)*grain*.26;}' +
    'c=clamp(c,0.,1.);gl_FragColor=vec4(c*s.a,s.a);}';
  var gl, prog, loc, glc;
  function start() {
    if (gl !== undefined) return gl; glc = document.createElement('canvas'); gl = null;
    try { var x = glc.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }); if (!x) return null;
      var mk = function (t, s) { var o = x.createShader(t); x.shaderSource(o, s); x.compileShader(o); if (!x.getShaderParameter(o, x.COMPILE_STATUS)) throw new Error(x.getShaderInfoLog(o)); return o; };
      prog = x.createProgram(); x.attachShader(prog, mk(x.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}')); x.attachShader(prog, mk(x.FRAGMENT_SHADER, FRAG)); x.linkProgram(prog); if (!x.getProgramParameter(prog, x.LINK_STATUS)) throw new Error('link'); x.useProgram(prog);
      x.bindBuffer(x.ARRAY_BUFFER, x.createBuffer()); x.bufferData(x.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), x.STATIC_DRAW); x.enableVertexAttribArray(0); x.bindAttribLocation(prog, 0, 'p'); var a = x.getAttribLocation(prog, 'p'); x.enableVertexAttribArray(a); x.vertexAttribPointer(a, 2, x.FLOAT, false, 0, 0);
      x.bindTexture(x.TEXTURE_2D, x.createTexture()); [[x.TEXTURE_WRAP_S, x.CLAMP_TO_EDGE], [x.TEXTURE_WRAP_T, x.CLAMP_TO_EDGE], [x.TEXTURE_MIN_FILTER, x.LINEAR], [x.TEXTURE_MAG_FILTER, x.LINEAR]].forEach(function (o) { x.texParameteri(x.TEXTURE_2D, o[0], o[1]); });
      loc = {}; KEYS.concat('px', 'off', 'full').forEach(function (n) { loc[n] = x.getUniformLocation(prog, n); }); glc.addEventListener('webglcontextlost', function () { gl = undefined; }); gl = x;
    } catch (e) { console.warn('No WebGL, using plain code:', e.message); gl = null; }
    return gl;
  }
  var TILE = 2048, PAD = 8;
  function colors(c, e, plain) { // changes canvas c
    var W = c.width, H = c.height, ctx = c.getContext('2d');
    if (e.softness > 0) { var k = 1 + e.softness * Math.max(W, H) / 90, n = canvas(W / k, H / k), nc = n.getContext('2d'); nc.imageSmoothingQuality = 'high'; nc.drawImage(c, 0, 0, n.width, n.height); ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = Math.min(1, .35 + e.softness * .75); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(n, 0, 0, W, H); ctx.restore(); }
    if (!KEYS.some(function (k) { return k !== 'softness' && e[k]; })) return c;
    var x = plain ? null : start(), near = Math.max(1, Math.max(W, H) / 1600); if (!x) return colorsPlain(c, e, near);
    var tile = Math.min(TILE, x.getParameter(x.MAX_TEXTURE_SIZE)), step = tile - PAD * 2, one = W <= tile && H <= tile, src = one ? c : canvas(W, H); if (!one) src.getContext('2d').drawImage(c, 0, 0); if (!one) ctx.clearRect(0, 0, W, H);
    for (var y = 0; y < H; y += one ? H : step) for (var X = 0; X < W; X += one ? W : step) {
      var ax = one ? 0 : Math.max(0, X - PAD), ay = one ? 0 : Math.max(0, y - PAD), w = Math.min(W - ax, one ? W : X - ax + step + PAD), h = Math.min(H - ay, one ? H : y - ay + step + PAD), t = c;
      if (!one) { t = canvas(w, h); t.getContext('2d').drawImage(src, ax, ay, w, h, 0, 0, w, h); }
      if (glc.width !== w || glc.height !== h) { glc.width = w; glc.height = h; } x.viewport(0, 0, w, h);
      x.texImage2D(x.TEXTURE_2D, 0, x.RGBA, x.RGBA, x.UNSIGNED_BYTE, t); KEYS.forEach(function (n) { if (loc[n]) x.uniform1f(loc[n], e[n]); });
      x.uniform2f(loc.px, near / w, near / h); x.uniform2f(loc.off, ax, H - ay - h); x.uniform2f(loc.full, W, H); x.drawArrays(x.TRIANGLE_STRIP, 0, 4);
      if (x.isContextLost()) { gl = undefined; ctx.clearRect(0, 0, W, H); ctx.drawImage(src, 0, 0); return colorsPlain(c, e, near); }
      if (one) { ctx.clearRect(0, 0, W, H); ctx.drawImage(glc, 0, 0); } else { var cw = Math.min(step, W - X), ch = Math.min(step, H - y); ctx.drawImage(glc, X - ax, y - ay, cw, ch, X, y, cw, ch); }
    }
    return c;
  }
  function colorsPlain(c, e, near) { // the same sums as FRAG, for a device without WebGL
    var W = c.width, H = c.height, ctx = c.getContext('2d'), im = ctx.getImageData(0, 0, W, H), d = im.data, src = e.sharpness > 0 ? new Uint8ClampedArray(d) : null, r = Math.max(1, Math.round(near)), M = Math.max(W, H), ex = Math.pow(2, e.exposure * 1.6);
    var expo = new Float32Array(1024); for (var q = 0; q < 1024; q++) { var v = Math.pow(Math.pow(q / 1023, 2.2) * ex, 1 / 2.2); expo[q] = v / (1 + Math.max(0, v - 1)); }
    var con = e.contrast > 0 ? 1 + e.contrast * 1.1 : 1 + e.contrast * .7, sat = e.saturation > 0 ? 1 + e.saturation * 1.1 : 1 + e.saturation, mul = [(1 + e.warmth * .2) * (1 + e.tint * .08), (1 + e.warmth * .03) * (1 - e.tint * .12), (1 - e.warmth * .22) * (1 + e.tint * .08)];
    var A = [[.02, .12, .09], [.004, .6, .38], [.94, 1, .97]], P = [0, 0, 0], lum = function () { return .2126 * P[0] + .7152 * P[1] + .0722 * P[2]; };
    for (var y = 0, i = 0; y < H; y++) for (var x = 0; x < W; x++, i += 4) {
      if (!d[i + 3]) continue; var k;
      for (k = 0; k < 3; k++) { var c0 = d[i + k] / 255; if (src) { var a = Math.max(0, x - r), b = Math.min(W - 1, x + r), s = Math.max(0, y - r), t = Math.min(H - 1, y + r), n = (src[(y * W + a) * 4 + k] + src[(y * W + b) * 4 + k] + src[(s * W + x) * 4 + k] + src[(t * W + x) * 4 + k]) / 1020; c0 = clamp(c0 + (c0 - n) * e.sharpness * 2.2, 0, 1); } P[k] = expo[Math.round(c0 * 1023)]; }
      var l = clamp(lum(), 0, 1), up = e.shadows * .55 * l * Math.pow(1 - l, 2.5) * 2.4 + e.shadows * .05 * Math.pow(1 - l, 6) + e.highlights * .5 * Math.pow(l, 2.5) * (1 - l * .45) * .8;
      for (k = 0; k < 3; k++) P[k] = clamp(((P[k] + up - .5) * con + .5) * mul[k], 0, 1); l = lum();
      var S = [l * 1.08 + .05, l * .93 + .02, l * .72], G = l < .5 ? 0 : 1, f = l < .5 ? l * 2 : l * 2 - 1, X = (x + .5) / W - .5, Y = (y + .5) / H - .5, z = clamp((Math.sqrt(X * X + Y * Y) * 1.18 - .32) / .54, 0, 1), vig = 1 - e.vignette * z * z * (3 - 2 * z) * .95, no = 0;
      if (e.grain > 0) { var gx = Math.floor((x + .5) / M * 1100), gy = Math.floor((H - y - .5) / M * 1100), R = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453; no = (R - Math.floor(R) - .5) * e.grain * .26; }
      for (k = 0; k < 3; k++) { var o = l + (P[k] - l) * sat; o += (l - o) * e.mono; o += (S[k] - o) * e.sepia; o += (A[G][k] + (A[G + 1][k] - A[G][k]) * f - o) * e.green; d[i + k] = ((o * (1 - e.fade * .32) + e.fade * .2) * vig + no) * 255; }
    }
    ctx.putImageData(im, 0, 0); return c;
  }

  // ---------- layers
  var FONTS = { Inter: ['Inter', 400, 700], 'Space Grotesk': ['Space Grotesk', 400, 700], 'Playfair Display': ['OA Playfair', 700, 700], Caveat: ['OA Caveat', 700, 700], Pacifico: ['OA Pacifico', 400, 400], 'Bebas Neue': ['OA Bebas', 400, 400], Lora: ['OA Lora', 400, 400], Hind: ['OA Hind', 400, 700] };
  function fontOf(it) { var f = FONTS[it.font] || FONTS.Inter; return f[it.bold ? 2 : 1] + ' ' + it.size + 'px "' + f[0] + '","OA Hind",system-ui,sans-serif'; }
  var pen = canvas(1, 1).getContext('2d');
  function measure(it) {
    if (it.type !== 'text') return it; pen.font = fontOf(it); var lines = String(it.text || ' ').split('\n'), w = 0; lines.forEach(function (l) { w = Math.max(w, pen.measureText(l || ' ').width); });
    var lh = it.size * 1.25, pad = it.back ? it.size * .35 : it.size * .08; it.w = w + pad * 2; it.h = lh * lines.length + pad * (it.back ? 1.2 : 2); return it;
  }
  function scaleItem(it, k) { ['size', 'thick', 'w', 'h'].forEach(function (n) { if (typeof it[n] === 'number') it[n] *= k; }); if (it.pts) it.pts = it.pts.map(function (l) { return l.map(function (p) { return [p[0] * k, p[1] * k]; }); }); return it; }
  function round(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function light(hex) { var n = parseInt(hex.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) > 150; }
  function drawItem(ctx, it, images) {
    if (it.hidden) return; measure(it); ctx.save(); ctx.globalAlpha = (it.opacity === undefined ? 100 : it.opacity) / 100; ctx.translate(it.x, it.y); ctx.rotate(it.rot * Math.PI / 180); var w = it.w, h = it.h;
    if (it.type === 'text') {
      var lines = it.text.split('\n'), lh = it.size * 1.25, pad = it.back ? it.size * .35 : it.size * .08; if (it.back) { ctx.fillStyle = it.back; round(ctx, -w / 2, -h / 2, w, h, it.size * .32); ctx.fill(); }
      ctx.font = fontOf(it); ctx.textBaseline = 'middle'; ctx.textAlign = it.align || 'center'; var x = it.align === 'left' ? -w / 2 + pad : it.align === 'right' ? w / 2 - pad : 0;
      lines.forEach(function (l, i) { var y = (i - (lines.length - 1) / 2) * lh + it.size * .04; if (it.edge) { ctx.strokeStyle = light(it.color) ? '#0A2922' : '#ffffff'; ctx.lineWidth = it.size * .14; ctx.lineJoin = 'round'; ctx.strokeText(l, x, y); } else if (it.shadow) { ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = it.size * .22 * scaleOf(ctx); ctx.shadowOffsetY = it.size * .04 * scaleOf(ctx); } ctx.fillStyle = it.color; ctx.fillText(l, x, y); });
    } else if (it.type === 'shape') {
      ctx.fillStyle = ctx.strokeStyle = it.color; ctx.lineWidth = it.thick; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); var t = it.fill ? 0 : it.thick / 2, a, i;
      if (it.shape === 'line' || it.shape === 'arrow') { ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 0); if (it.shape === 'arrow') { a = Math.min(w * .4, it.thick * 3.6); ctx.moveTo(w / 2 - a, -a * .8); ctx.lineTo(w / 2, 0); ctx.lineTo(w / 2 - a, a * .8); } ctx.stroke(); }
      else { if (it.shape === 'circle') ctx.ellipse(0, 0, Math.max(1, w / 2 - t), Math.max(1, h / 2 - t), 0, 0, 7); else if (it.shape === 'star') { for (i = 0; i < 10; i++) { a = i * Math.PI / 5 - Math.PI / 2; var q = i % 2 ? .4 : 1; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * (w / 2 - t) * q, Math.sin(a) * (h / 2 - t) * q); } ctx.closePath(); }
        else if (it.shape === 'heart') { var W = w - t * 2, H = h - t * 2; ctx.moveTo(0, H / 2); ctx.bezierCurveTo(-W * .72, -H * .02, -W * .46, -H * .72, 0, -H * .26); ctx.bezierCurveTo(W * .46, -H * .72, W * .72, -H * .02, 0, H / 2); ctx.closePath(); } else round(ctx, -w / 2 + t, -h / 2 + t, w - t * 2, h - t * 2, it.shape === 'round' ? Math.min(w, h) * .18 : Math.min(w, h) * .015); it.fill ? ctx.fill() : ctx.stroke(); }
    } else if (it.type === 'picture') { var im = images[it.img]; if (im) { ctx.imageSmoothingQuality = 'high'; if (it.round) { round(ctx, -w / 2, -h / 2, w, h, it.round === 'circle' ? 1e6 : Math.min(w, h) * .12); ctx.clip(); } ctx.drawImage(im, -w / 2, -h / 2, w, h); } }
    else if (it.type === 'drawing') { ctx.strokeStyle = it.color; ctx.lineWidth = it.size; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); it.pts.forEach(function (l) { ctx.moveTo(l[0][0], l[0][1]); if (l.length === 1) ctx.lineTo(l[0][0] + .01, l[0][1]); for (var i = 1; i < l.length; i++) { var p = l[i], n = l[i + 1]; if (n) ctx.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2); else ctx.lineTo(p[0], p[1]); } }); ctx.stroke(); }
    ctx.restore();
  }
  function scaleOf(ctx) { var m = ctx.getTransform(); return Math.hypot(m.a, m.b); }

  // ---------- all together, with the parts that did not change kept
  function Picture() { this.images = {}; this.touched = null; this.cache = {}; }
  Picture.prototype.source = function (s) { // the original with its retouching
    var im = this.images[s.src], t = this.touched, list = s.retouch, cut = s.cut ? s.cut.amount : null; if (!list.length && cut === null) { this.touched = null; return im; }
    var same = t && t.src === s.src && t.cut === cut && t.list.length <= list.length && t.list.every(function (x, i) { return x === JSON.stringify(list[i]); }) && (cut === null || t.list.length === list.length);
    if (!same) { var c = canvas(s.sw, s.sh); c.getContext('2d').drawImage(im, 0, 0, s.sw, s.sh); t = this.touched = { src: s.src, cut: cut, list: [], c: c, n: (t ? t.n : 0) + 1 }; }
    for (var i = t.list.length; i < list.length; i++) { retouch(t.c, list[i]); t.list.push(JSON.stringify(list[i])); t.n++; }
    if (!same && cut !== null) { this.cleared = cutOut(t.c, cut); t.n++; }
    return t.c;
  };
  /** The picture without its layers, p times the finished size. */
  Picture.prototype.base = function (s, p, plain) {
    var src = this.source(s), o = outSize(s), e = effective(s), k1 = [s.src, this.touched ? this.touched.n : 0, s.turn, s.flip, s.angle, JSON.stringify(s.crop), o.w, o.h, p, s.paper].join('|'), k2 = k1 + '|' + JSON.stringify(e) + !!plain, c = this.cache;
    if (c.k2 === k2) return c.b2;
    if (c.k1 !== k1) { var b = canvas(o.w * p, o.h * p), x = b.getContext('2d'); if (s.paper) { x.fillStyle = s.paper; x.fillRect(0, 0, b.width, b.height); } x.imageSmoothingQuality = 'high'; x.setTransform(new DOMMatrix().scale(b.width / o.w, b.height / o.h).multiply(matrix(s))); x.drawImage(src, 0, 0, s.sw, s.sh); c.k1 = k1; c.b1 = b; }
    if (!e.any) { c.k2 = k2; return c.b2 = c.b1; }
    var d = canvas(c.b1.width, c.b1.height); d.getContext('2d').drawImage(c.b1, 0, 0); c.k2 = k2; return c.b2 = colors(d, e, plain);
  };
  Picture.prototype.finished = function (s, most) {
    var o = outSize(s), p = Math.min(1, (most || 1e9) / Math.max(o.w, o.h)), b = this.base(s, p), c = canvas(b.width, b.height), x = c.getContext('2d'), self = this; x.drawImage(b, 0, 0); x.scale(b.width / o.w, b.height / o.h); s.items.forEach(function (it) { drawItem(x, it, self.images); }); return c;
  };
  /** Light, contrast and color that suit this picture. */
  Picture.prototype.suggest = function (s) {
    var q = JSON.parse(JSON.stringify(s)); q.adj = {}; q.filter = 'none'; var o = outSize(q), b = this.base(q, Math.min(1, 300 / Math.max(o.w, o.h))), d = b.getContext('2d').getImageData(0, 0, b.width, b.height).data, h = new Uint32Array(256), n = 0, sum = 0, col = 0, i, avg = [0, 0, 0];
    for (i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; var l = Math.round(d[i] * .2126 + d[i + 1] * .7152 + d[i + 2] * .0722); h[l]++; n++; sum += l; col += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); avg[0] += d[i]; avg[1] += d[i + 1]; avg[2] += d[i + 2]; }
    if (!n) return {}; var at = function (f) { var c = 0; for (var i = 0; i < 256; i++) { c += h[i]; if (c >= n * f) return i; } return 255; }, lo = at(.01), hi = at(.99), mean = sum / n, range = Math.max(20, hi - lo), cast = (avg[0] - avg[2]) / n;
    var r = Math.round; return { exposure: r(clamp((118 - mean) * .42, -30, 42)), contrast: r(clamp((235 - range) * .2, 0, 32)), shadows: r(clamp((70 - at(.25)) * .5, 0, 30)), highlights: r(clamp((225 - at(.95)) * -.1 - (hi > 250 ? 12 : 0), -20, 0)), saturation: r(clamp((62 - col / n) * .35, 0, 18)), warmth: r(clamp(-cast * .22, -14, 14)), sharpness: 14 };
  };
  g.Engine = { ADJ: ADJ, FILTERS: FILTERS, FONTS: FONTS, KEYS: KEYS, fresh: fresh, effective: effective, box: box, natural: natural, outSize: outSize, matrix: matrix, reshape: reshape, measure: measure, scaleItem: scaleItem, drawItem: drawItem, canvas: canvas, clamp: clamp, Picture: Picture, hasGpu: function () { return !!start(); } };
})(window);
