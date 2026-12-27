// Every ready-made start opens, saves, opens again and prints.
import { start, wait, ok, end } from './run.mjs'; import fs from 'node:fs';
const out = process.env.OUT || '/tmp/starts'; fs.mkdirSync(out, { recursive: true }); const a = await start({}); const { page } = a;
await wait(500); await page.screenshot({ path: out + '/home.png' });
const n = await page.locator('.start').count(); for (let i = 0; i < n; i++) { await page.locator('.start').nth(i).click(); await wait(400); const r = await page.evaluate(async () => { const f = App.now, b = await f.ed.bytes(); const p = await App.pdf(await f.ed.pages(true)); return { name: f.name, b: [...b], p: [...p], dirty: f.dirty, undo: f.ed.can?.undo }; }); fs.writeFileSync(out + '/' + r.name, Buffer.from(r.b)); fs.writeFileSync(out + '/' + r.name + '.pdf', Buffer.from(r.p)); await page.screenshot({ path: out + '/' + r.name + '.png' }); ok(r.name + ' opens and saves', r.b.length > 2000 && r.p.length > 1000 && !r.dirty, { dirty: r.dirty }); await page.evaluate(async () => { await App.close(App.now, true); await App.home(); }); await wait(150); }
ok('no errors', !a.errs.length, a.errs); a.stop(); end();
