import { start, wait, ok, end } from './client.mjs'; import fs from 'node:fs';
const M = process.env.MEDIA, shots = process.env.SHOTS; fs.mkdirSync(shots, { recursive: true });
const folder = fs.mkdtempSync('/tmp/oa-folder-'); for (const f of fs.readdirSync(M)) fs.copyFileSync(M + '/' + f, folder + '/' + f);
const until = async (ready, ms = 15000) => { let s; for (const t = Date.now(); Date.now() - t < ms;) { s = await st(); if (ready(s)) break; await wait(300); } return s; }; // a busy computer needs longer to begin
const a = await start(process.env.APP, { folder }), st = () => a.call('get_state');
try {
  await a.shot(shots + '/1-home.png');
  ok('wrong key is refused', (await a.rpc('tools/list', {}, 'x'.repeat(40))).status === 401);
  const n = (await a.rpc('tools/list', {})).body.result.tools.map(t => t.name); ok('all tools listed', n.length === 31 && n.includes('look') && n.includes('open_video'), n.length);
  ok('nothing open yet', (await st()).open === false);
  let e = await a.call('pause').catch(x => x.message); ok('pause with nothing open explains', /No video is open/.test(e), e);
  e = await a.call('open_video', { file: 'nothing.mp4' }).catch(x => x.message); ok('missing file explains', /No file called nothing/.test(e), e);
  e = await a.call('open_video', { file: '../../etc/passwd' }).catch(x => x.message); ok('can\'t leave the folder', /No file called|not a file/.test(e), e);
  await a.call('open_video', { file: 'Holiday clip.mp4' }); await wait(1500); let s = await st(); ok('mp4 plays', s.playing && s.at > 0.5 && Math.abs(s.length - 40) < 0.5 && s.width === 1280, s);
  await a.call('load_subtitles', { file: 'Holiday clip.srt' }); await a.call('seek', { to: '0:10' }); await a.call('pause'); await wait(300); s = await st(); ok('seek, pause, Hindi subtitles', Math.abs(s.at - 10) < 0.6 && !s.playing && /नमस्ते/.test(s.subtitles.showing), s);
  await a.shot(shots + '/2-playing.png');
  await a.call('set_subtitles', { delay: 100 }); ok('subtitle delay', (await st()).subtitles.showing === ''); await a.call('set_subtitles', { delay: 0, size: 130 });
  await a.call('set_speed', { speed: 2 }); await a.call('play'); const t0 = (await st()).at; await wait(2000); const t1 = (await st()).at; ok('double speed', t1 - t0 > 3, [t0, t1]);
  e = await a.call('set_speed', { speed: 9 }).catch(x => x.message); ok('bad speed refused', /0.25 to 4/.test(e), e); await a.call('set_speed', { speed: 1 });
  await a.call('repeat_part', { from: 20, to: 22 }); await wait(5000); s = await st(); ok('repeats a part', s.at >= 19.9 && s.at <= 22.4, s.at); await a.call('repeat_part', {});
  await a.call('set_volume', { percent: 160 }); await a.call('mute', { on: true }); s = await st(); ok('volume and mute', s.volume === 160 && s.muted);
  await a.call('set_picture', { rotate: 90, color: 0 }); await a.call('save_picture', { save_as: 'still' }); ok('picture saved in the folder', fs.existsSync(folder + '/still.png') && fs.statSync(folder + '/still.png').size > 5000); await a.call('set_picture', { rotate: 0, color: 100 });
  let l = await a.call('look'); const num = r => +(new RegExp('\\[(\\d+)\\] [a-z ]+ "' + r).exec(l) || [])[1]; ok('look lists the buttons', num('More') && num('Pause'), l.slice(0, 900));
  l = await a.call('tap', { element: num('More') }); ok('tap opens the panel', /Sleep timer/.test(l), l.slice(0, 500)); await a.shot(shots + '/3-more.png'); await a.call('press_key', { key: 'Escape' });
  await a.call('open_video', { file: 'Family.avi' }); s = await until(s => s.at > 0.5); ok('AVI plays (changed on the fly)', s.playing && s.at > 0.5 && Math.abs(s.length - 40) < 1 && s.width === 1280, s);
  await a.call('seek', { to: 25 }); await wait(2500); s = await st(); ok('AVI seeks', s.at > 25 && s.at < 30, s.at);
  await a.call('open_video', { file: 'Old film.mkv' }); s = await until(s => /beach/.test(s.subtitles?.showing)); ok('old MKV plays with its subtitles and both sound tracks', s.playing && s.sound_tracks.length === 2 && /Hindi/.test(s.sound_tracks[1]) && s.subtitles && /beach/.test(s.subtitles.showing), s);
  await a.call('set_audio_track', { track: 2 }); await wait(1500); s = await st(); ok('second sound track', s.sound_track === 2 && s.playing, s);
  await a.call('open_video', { file: 'Song.mp3' }); await wait(1500); s = await st(); ok('song plays', s.playing && s.width === 0, s); await a.shot(shots + '/4-song.png');
  await a.call('stop'); l = await a.call('look'); ok('remembers what was watched', /Watched before/.test(l) && /Family/.test(l), l.slice(-600)); await a.shot(shots + '/5-recent.png');
  await a.call('open_video', { file: 'Holiday clip.mp4' }); await wait(600); s = await st(); ok('goes on from the same place', s.at > 15, s.at);
  const r = await fetch(a.url.replace('/mcp', '/__media/file?p=/etc/passwd')); ok('files are closed to other programs without the window\'s key', r.status === 403, r.status);
  const r2 = await fetch(a.url, { method: 'POST', headers: { Origin: 'https://evil.example', Authorization: 'Bearer ' + a.key } }); ok('web pages are refused', r2.status === 403);
} catch (x) { ok('ran to the end', false, x.message + '\n' + a.log().slice(-800)); } finally { a.stop(); }
end();
