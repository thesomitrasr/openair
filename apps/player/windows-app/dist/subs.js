// Subtitles: reads .srt, .vtt and .ass/.ssa into a list of {s, e, text}. Times are in seconds.
(function (g) {
  var time = function (t) {
    var p = String(t).trim().replace(',', '.').split(':').map(Number);
    return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
  };
  var clean = function (t) {
    return t.replace(/\{\\[^}]*\}/g, '').replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
  };
  function ass(text) {
    var out = [], order = null, inEvents = false;
    text.split('\n').forEach(function (l) {
      if (/^\[/.test(l)) inEvents = /^\[events\]/i.test(l);
      else if (inEvents && /^format:/i.test(l)) order = l.slice(7).split(',').map(function (x) { return x.trim().toLowerCase(); });
      else if (inEvents && order && /^dialogue:/i.test(l)) {
        var f = l.slice(9).split(','), n = order.length;
        f = f.slice(0, n - 1).concat(f.slice(n - 1).join(','));
        var t = clean(f[order.indexOf('text')].replace(/\\N/gi, '\n').replace(/\\h/g, ' '));
        if (t) out.push({ s: time(f[order.indexOf('start')]), e: time(f[order.indexOf('end')]), text: t });
      }
    });
    return out;
  }
  function parse(text) {
    text = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    var out;
    if (/^\s*\[script info\]/i.test(text) || /^dialogue:/im.test(text)) out = ass(text);
    else {
      out = [];
      var stamp = /((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})\s*-->\s*((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})/;
      text.split(/\n[ \t]*\n+/).forEach(function (block) {
        var lines = block.split('\n'), at = lines.findIndex(function (l) { return stamp.test(l); });
        if (at < 0) return;
        var m = stamp.exec(lines[at]), t = clean(lines.slice(at + 1).join('\n'));
        if (t) out.push({ s: time(m[1]), e: time(m[2]), text: t });
      });
    }
    out = out.filter(function (c) { return isFinite(c.s) && isFinite(c.e) && c.e > c.s; });
    return out.sort(function (a, b) { return a.s - b.s; });
  }
  /** Files from older players are often not UTF-8. */
  function decode(buffer) {
    var b = new Uint8Array(buffer);
    if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b);
    if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); }
  }
  g.Subs = { parse: parse, decode: decode, at: function (cues, t) { return cues.filter(function (c) { return t >= c.s && t < c.e; }).map(function (c) { return c.text; }).join('\n'); } };
  if (typeof module !== 'undefined') module.exports = g.Subs;
})(typeof window !== 'undefined' ? window : globalThis);
