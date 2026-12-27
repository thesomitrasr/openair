import { start, wait, ok, end } from './client.mjs'; import fs from 'node:fs';
const M = process.env.MEDIA, shots = process.env.SHOTS, folder = fs.mkdtempSync('/tmp/oa-folder-'); for (const f of ['Holiday clip.mp4', 'Photo.png']) fs.copyFileSync(M + '/' + f, folder + '/' + f);
const a = await start(process.env.APP, { folder, size: process.env.SIZE, env: { GPU: '--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader' + (process.env.DARK ? ' --force-dark-mode' : '') } }), t = process.env.TAG;
try {
  await wait(1000); await a.shot(`${shots}/${t}-1.png`); let p = await a.call('new_project', { name: 'Reel', shape: 'tall' }); p = await a.call('add_media', { files: ['Holiday clip.mp4', 'Photo.png'] }); ok('the shape the person picked stays', p.height === 1920, p);
  await a.call('add_text', { text: 'Hello', length: 3, start: 0 }); await a.call('seek', { to: 1 }); await wait(6500); await a.shot(`${shots}/${t}-2.png`);
  let l = await a.call('look'); const num = r => +(new RegExp('\\[(\\d+)\\] [a-z ]+ "' + r).exec(l) || [])[1];
  if (num('Add"')) { await a.call('tap', { element: num('Add"') }); await wait(6500); await a.shot(`${shots}/${t}-3.png`); l = await a.call('look'); await a.call('tap', { element: num('Change"') }); await wait(6500); await a.shot(`${shots}/${t}-4.png`); }
  // look also lists the wrappers of switched-off buttons, without a name: four of them. More means a real button lost its name.
  { const u = l.split('\n').filter(x => /^\[\d+\] (button|link) ""/.test(x)); ok('buttons have names', u.length <= 4, u.join(' | ')); }
} catch (x) { ok('ran', false, x.message + a.log().slice(-900)); } finally { a.stop(); } end();
