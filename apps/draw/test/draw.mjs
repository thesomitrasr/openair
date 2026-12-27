import { start, wait, ok, end } from './client.mjs'; import fs from 'node:fs';
const M = process.env.MEDIA, shots = process.env.SHOTS, folder = fs.mkdtempSync('/tmp/oa-folder-'); fs.mkdirSync(shots, { recursive: true }); fs.copyFileSync(M + '/Photo.png', folder + '/Photo.png');
const a = await start(process.env.APP, { folder, size: process.env.SIZE || '1280x800', env: { GPU: '--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist' } });
const by = (s, n) => s.layers.find(l => l.name === n);
try {
  await wait(2500); await a.shot(shots + '/1-home.png');
  ok('nothing open yet', /No drawing/.test(JSON.stringify(await a.call('get_state'))));
  let e = await a.call('add_text', { text: 'x', x: 0, y: 0 }).catch(x => x.message); ok('explains that nothing is open', /No drawing is open/.test(e), e);
  let s = await a.call('new_drawing', { name: 'Poster', width: 1080, height: 1080 }); ok('new drawing with a page', s.layers?.some(l => l.kind === 'page' && l.width === 1080), s);
  let r = await a.call('add_shape', { shape: 'rectangle', x: 90, y: 90, width: 900, height: 900, corners: 80, fill: '#0b2e22', name: 'Card' }); ok('rectangle where it was asked', r.x === 90 && r.y === 90 && r.width === 900, r);
  r = await a.call('add_shape', { shape: 'star', x: 390, y: 200, width: 300, height: 300, fill: '#019961', name: 'Star' }); ok('star', Math.abs(r.y - 200) < 1, r);
  r = await a.call('add_text', { text: 'Hello from Timidlly', x: 190, y: 560, size: 72, bold: true, color: '#ffffff', name: 'Title' }); ok('words', r.width > 400 && r.x > 180 && r.x < 200, r);
  r = await a.call('add_text', { text: 'नमस्ते दुनिया', x: 190, y: 700, size: 72, color: '#7fd8b3', name: 'Hindi' }); ok('Hindi words', r.width > 200, r);
  r = await a.call('add_picture', { file: 'Photo.png' }); ok('a photo', r.width > 10, r);
  s = await a.call('place', { layers: [r.layer], x: 780, y: 820, width: 150 }); let l = s.layers.find(x => x.id === r.layer); ok('move and resize', Math.abs(l.x - 780) < 1 && Math.abs(l.y - 820) < 1 && Math.abs(l.width - 150) < 1, l);
  r = await a.call('add_svg', { svg: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><defs><linearGradient id="g"><stop stop-color="#019961"/><stop offset="1" stop-color="#ffffff"/></linearGradient></defs><rect width="200" height="100" rx="20" fill="url(#g)"/><circle cx="50" cy="50" r="30" fill="#000"/></svg>', x: 200, y: 830, name: 'Badge' }); ok('a whole SVG', Math.abs(r.width - 200) < 1 && Math.abs(r.x - 200) < 1, r);
  s = await a.call('get_state'); const star = by(s, 'Star').id;
  s = await a.call('set_style', { layers: [star], fill: '#35b884', stroke: '#ffffff', stroke_width: 8, opacity: 90 }); ok('colors', by(s, 'Star'), s);
  s = await a.call('place', { layers: [star], rotate: 20 }); ok('turn', Math.abs(by(s, 'Star').height - 300) > 5 && by(s, 'Star').height > 270, by(s, 'Star'));
  s = await a.call('duplicate', { layers: [star] }); const n = s.layers.length; s = await a.call('undo'); ok('undo', s.layers.length < n && by(s, 'Star'), [n, s.layers.length]); s = await a.call('redo'); ok('redo', s.layers.length === n, s.layers.length); s = await a.call('undo');
  s = await a.call('rename_layer', { layer: star, name: 'Big star' }); ok('rename', by(s, 'Big star'));
  s = await a.call('delete_layers', { layers: [by(s, 'Badge').id] }); ok('delete', !by(s, 'Badge')); s = await a.call('undo'); ok('and back', by(s, 'Badge'), s);
  e = await a.call('set_style', { layers: ['123'], fill: '#fff000' }).catch(x => x.message); ok('unknown layer explained', /no layer with the id/.test(e), e);
  e = await a.call('set_style', { layers: [star], fill: 'blueish' }).catch(x => x.message); ok('bad color explained', /not a color/.test(e), e);
  await a.call('fit_view'); await wait(1500); await a.shot(shots + '/2-drawing.png');
  for (const f of ['png', 'svg', 'jpg', 'pdf']) { const x = await a.call('export', { name: 'My poster', format: f }).catch(x => ({ error: x.message })); const p = folder + '/' + x.saved; ok('export ' + f, x.saved && fs.statSync(p).size > 2000 && { png: /^.PNG/, svg: /<svg/, jpg: /^\xff\xd8/, pdf: /^%PDF/ }[f].test(fs.readFileSync(p, 'latin1')), x); if (x.saved) fs.copyFileSync(p, shots + '/export.' + f); }
  const k = await a.call('look'); const u = k.split('\n').filter(x => /^\[\d+\] (button|link) ""/.test(x)); ok('buttons have names', u.length <= 4, u.length + ' ' + u.slice(0, 8).join(' | ')); fs.writeFileSync(shots + '/look.txt', k);
} catch (x) { ok('ran to the end', false, x.stack + a.log().slice(-1500)); try { await a.shot(shots + '/fail.png'); } catch {} } finally { a.stop(); } end();
