// The graphics card and the plain code must give the same colors (grain is random, so there only the average counts):  ELECTRON=... APP=... MEDIA=... node test/same.mjs
import { start, wait, ok, end } from './client.mjs'; import fs from 'node:fs';
const folder = fs.mkdtempSync('/tmp/oa-folder-'); fs.copyFileSync(process.env.MEDIA + '/Hills.jpg', folder + '/Hills.jpg');
const a = await start(process.env.APP, { folder, env: { GPU: '--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --remote-debugging-port=9338' } });
try {
  await a.call('open_picture', { file: 'Hills.jpg' }); const page = (await (await fetch('http://127.0.0.1:9338/json')).json()).find(p => p.type === 'page'), ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  const js = e => new Promise(r => { ws.onmessage = m => { const d = JSON.parse(m.data); r(d.result.exceptionDetails ? d.result.exceptionDetails.exception.description : d.result.result.value); }; ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: e, returnByValue: true } })); });
  ok('WebGL is on', await js('PhotoApp.engine.hasGpu()') === true);
  for (const f of ['bright', 'vivid', 'golden', 'soft', 'film', 'deep', 'noir', 'old', 'leaf']) { const d = await js(`(()=>{const s=JSON.parse(JSON.stringify(PhotoApp.state()));s.filter='${f}';s.adj={highlights:-30,tint:10};const px=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data,A=px(PhotoApp.pic.base(s,.25)),B=px(PhotoApp.pic.base(s,.25,true));let m=0,n=0;for(let i=0;i<A.length;i++){m+=Math.abs(A[i]-B[i]);n+=A[i]-B[i]}return PhotoApp.engine.effective(s).grain?Math.abs(n/A.length)*2:m/A.length})()`); ok(f + ' looks the same', d < 1.6, String(d)); }
} catch (x) { ok('ran to the end', false, x.stack); } finally { a.stop(); } end();
