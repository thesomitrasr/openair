import { start, wait, ok, end } from './client.mjs'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const M = process.env.MEDIA, shots = process.env.SHOTS, FF = process.env.OPENAIR_FFMPEG; fs.mkdirSync(shots, { recursive: true });
const folder = fs.mkdtempSync('/tmp/oa-folder-'); for (const f of ['Holiday clip.mp4', 'Holiday clip.srt', 'Song.mp3', 'Photo.png']) fs.copyFileSync(M + '/' + f, folder + '/' + f);
const a = await start(process.env.APP, { folder, size: process.env.SIZE || '1280x820', env: { GPU: '--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader' } });
const probe = f => JSON.parse(execFileSync(FF + '/ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', f]));
try {
  await wait(1500); await a.shot(shots + '/v1-home.png'); let l = await a.call('look'); ok('no OpenCut name on the first screen', !/opencut/i.test(l), l.slice(0, 700));
  let e = await a.call('get_project').catch(x => x.message); ok('explains when no video is open', /No video is open/.test(e), e);
  let p = await a.call('new_project', { name: 'Beach day', shape: 'wide' }); ok('new video', p.name === 'Beach day' && p.width === 1920 && p.clips.length === 0, p);
  p = await a.call('add_media', { files: ['Holiday clip.mp4', 'Photo.png', 'Song.mp3'] }); ok('adds video, photo and song', p.clips.length === 3 && Math.abs(p.clips[0].length - 40) < 0.2 && Math.abs(p.clips[1].start - 40) < 0.2, p);
  p = await a.call('split', { at: 6, clip: 1 }); ok('split', p.clips.length === 4 && Math.abs(p.clips[0].length - 6) < 0.05, p.clips);
  p = await a.call('delete_clip', { clip: 2, close_gap: true }); ok('delete and close the gap', p.clips.length === 3 && Math.abs(p.clips[1].start - 6) < 0.1, p.clips);
  await a.call('undo'); await a.call('undo'); p = await a.call('get_project'); ok('undo', p.clips.length === 4, p.clips); await a.call('redo'); await a.call('redo'); p = await a.call('get_project'); ok('redo', p.clips.length === 3 && Math.abs(p.clips[1].start - 6) < 0.1, p.clips);
  p = await a.call('trim_clip', { clip: 2, cut_end: 3 }); ok('trim', Math.abs(p.clips[1].length - 2) < 0.05, p.clips);
  p = await a.call('trim_clip', { clip: 3, cut_end: 12 }); p = await a.call('change_clip', { clip: 3, volume: 50 });
  p = await a.call('add_text', { text: 'My beach day', start: 0, length: 4, place: 'bottom', size: 20 }); ok('text', p.clips.some(c => c.text === 'My beach day' && c.length === 4), p.clips);
  const n = p.clips.find(c => c.type === 'text').clip; await a.call('change_clip', { clip: n, color: '#5FDDAA' });
  e = await a.call('change_clip', { clip: n, volume: 10 }).catch(x => x.message); ok('sound on text explains', /no sound/.test(e), e);
  e = await a.call('move_clip', { clip: 2, start: 3 }).catch(x => x.message); ok('no overlap', /already there/.test(e), e);
  await a.call('seek', { to: 2 }); await wait(1500); await a.shot(shots + '/v2-editor.png');
  if (!process.env.QUICK) {
    const t = Date.now(), r = await a.call('export_video', { save_as: 'My beach day', quality: 'low' }); console.log('     ', r, Math.round((Date.now() - t) / 1000) + ' s'); const f = folder + '/My beach day.mp4', q = probe(f), v = q.streams.find(s => s.codec_type === 'video');
    ok('exported a real MP4 with picture and sound', v.codec_name === 'h264' && v.width === 1280 && q.streams.some(s => s.codec_name === 'aac') && Math.abs(q.format.duration - 8) < 0.3, q.streams.map(s => s.codec_name + s.width));
    execFileSync(FF + '/ffmpeg', ['-v', 'error', '-y', '-ss', '2', '-i', f, '-frames:v', '1', shots + '/v3-exported.png']);
  }
  l = await a.call('look'); // look also lists the wrappers of switched-off buttons, without a name: four of them. More means a real button lost its name.
  { const u = l.split('\n').filter(x => /^\[\d+\] (button|link) ""/.test(x)); ok('buttons have names', u.length <= 4, u.join(' | ')); }
  l = await a.call('list_projects'); ok('saved', l.some(x => x.name === 'Beach day'), l);
} catch (x) { ok('ran to the end', false, x.message + '\n' + a.log().slice(-1500)); await a.shot(shots + '/v-fail.png').catch(() => {}); } finally { a.stop(); }
end();
