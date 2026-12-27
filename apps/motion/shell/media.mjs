// Plays what the window can't play by itself: the separate program FFmpeg (LGPL build) changes it on the fly.
import { spawn } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)).replace(/app\.asar$/, 'app.asar.unpacked'), exe = process.platform === 'win32' ? '.exe' : '';
const tool = n => { for (const d of [process.env.OPENAIR_FFMPEG, path.join(process.resourcesPath || here, 'ffmpeg'), path.join(here, 'ffmpeg')]) if (d && fs.existsSync(path.join(d, n + exe))) return path.join(d, n + exe); throw new Error('The part that opens this kind of file is missing.'); };
const run = (n, a) => new Promise((ok, no) => { const c = spawn(tool(n), a, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); let o = '', e = ''; c.stdout.on('data', d => { o += d; }); c.stderr.on('data', d => { e = (e + d).slice(-600); }); c.on('error', no); c.on('close', x => x ? no(new Error('This file could not be read.')) : ok(o)); });
const LANG = c => { try { return c && c !== 'und' ? new Intl.DisplayNames(['en'], { type: 'language' }).of(c) : ''; } catch { return ''; } };
const seen = new Map();
async function probe(p) {
  const st = fs.statSync(p), k = p + st.mtimeMs; if (seen.has(k)) return seen.get(k);
  const j = JSON.parse(await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', p])), of = t => j.streams.filter(s => s.codec_type === t);
  const label = (s, i, w) => [LANG(s.tags?.language), s.tags?.title].filter(Boolean).join(', ') || w + ' ' + (i + 1);
  const vid = of('video').find(s => !s.disposition?.attached_pic);
  const r = { duration: +j.format.duration || 0, video: vid ? { codec: vid.codec_name, width: vid.width, height: vid.height, pix: vid.pix_fmt } : null,
    audio: of('audio').map((s, i) => ({ label: label(s, i, 'Sound'), codec: s.codec_name })), subs: of('subtitle').map((s, i) => ({ n: i, label: label(s, i, 'Subtitles'), text: !/pgs|dvd|dvb|xsub/.test(s.codec_name) })).filter(s => s.text) };
  seen.set(k, r); return r;
}
export async function media(what, q, req, res, { json, sendFile }) {
  const p = q.get('p'); if (!p || !path.isAbsolute(p) || !fs.existsSync(p)) return json({ error: 'That file is not there any more.' }, 404);
  if (what === 'file') return sendFile(req, res, p);
  if (what === 'probe') return json(await probe(p));
  if (what === 'subs') { const t = await run('ffmpeg', ['-v', 'error', '-i', p, '-map', '0:s:' + (parseInt(q.get('n')) || 0), '-f', 'webvtt', '-']); res.writeHead(200, { 'Content-Type': 'text/vtt; charset=utf-8' }); return res.end(t); }
  if (what === 'stream') {
    const i = await probe(p), from = Math.max(0, +q.get('from') || 0), track = Math.max(1, parseInt(q.get('track')) || 1) - 1;
    // H.264 is passed through untouched when it starts at the beginning; anything else becomes VP8, which plays everywhere.
    const keep = i.video && i.video.codec === 'h264' && /yuvj?420p$/.test(i.video.pix) && from === 0, a = ['-v', 'error', '-ss', String(from), '-i', p, '-map', '0:v:0?', '-map', `0:a:${track}?`, '-sn', '-dn'];
    if (keep) a.push('-c:v', 'copy', '-c:a', 'aac', '-ac', '2', '-b:a', '192k', '-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-f', 'mp4');
    else { if (i.video) a.push('-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '8', '-threads', '4', '-b:v', '6M', '-vf', "scale='min(1280,iw)':-2,format=yuv420p"); a.push('-c:a', 'libopus', '-ac', '2', '-b:a', '160k', '-f', 'webm'); }
    a.push('pipe:1');
    const c = spawn(tool('ffmpeg'), a, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); let err = '';
    c.stderr.on('data', d => { err = (err + d).slice(-400); }); c.on('error', () => res.destroy());
    res.writeHead(200, { 'Content-Type': keep ? 'video/mp4' : i.video ? 'video/webm' : 'audio/webm', 'Cache-Control': 'no-store' }); c.stdout.pipe(res); res.on('close', () => c.kill()); return;
  }
  json({ error: 'Not here.' }, 404);
}
