import { start, wait, ok, end } from './client.mjs'; import fs from 'node:fs';
const M = process.env.MEDIA, shots = process.env.SHOTS, folder = fs.mkdtempSync('/tmp/oa-folder-'); for (const f of ['Holiday clip.mp4', 'Holiday clip.srt', 'Song.mp3']) fs.copyFileSync(M + '/' + f, folder + '/' + f);
const a = await start(process.env.APP, { size: '360x780', folder, env: { OPENAIR_TEST: '1' } });
try {
  await a.shot(shots + '/p1-home.png'); await a.call('open_video', { file: 'Holiday clip.mp4' }); await a.call('load_subtitles', { file: 'Holiday clip.srt' }); await a.call('seek', { to: 9 }); await a.call('pause'); await wait(6500); await a.shot(shots + '/p2-play.png');
  let l = await a.call('look'); const num = r => +(new RegExp('\\[(\\d+)\\] [a-z ]+ "' + r).exec(l) || [])[1];
  ok('every button has a name', !/ ""/.test(l), l.slice(0, 900)); ok('the main buttons are on a small screen', ['Play', 'Back 10', 'Forward 10', 'Next', 'Previous', 'Sound', 'More'].every(r => num(r)), l);
  await a.call('tap', { element: num('Sound') }); await a.shot(shots + '/p3-sound.png'); l = await a.call('look'); await a.call('tap', { element: num('Close"') });
  l = await a.call('look'); await a.call('tap', { element: num('More') }); await wait(300); await a.shot(shots + '/p4-more.png');
  l = await a.call('look'); l = await a.call('tap', { element: num('Picture') }); ok('picture panel', /Brightness/.test(l)); await a.shot(shots + '/p5-picture.png');
} catch (x) { ok('ran to the end', false, x.message + a.log().slice(-600)); } finally { a.stop(); } end();
