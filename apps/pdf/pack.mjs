// Puts the finished web app and the computer window together in build/app, ready for electron-builder.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
execFileSync(process.execPath, ['build.mjs'], { stdio: 'inherit' }); const a = JSON.parse(fs.readFileSync('openair.app.json')), out = 'build/app';
fs.rmSync('build/app', { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
for (const f of ['desktop/main.mjs', 'desktop/preload.cjs', 'desktop/hub-ai.mjs', 'openair/connect/mcp-server.mjs', 'openair.app.json']) fs.copyFileSync(f, `${out}/${f.split('/').pop()}`);
if (fs.existsSync('desktop/media.mjs')) fs.copyFileSync('desktop/media.mjs', out + '/media.mjs');
fs.cpSync('dist', out + '/dist', { recursive: true }); fs.rmSync(out + '/dist/sw.js'); 
fs.writeFileSync(out + '/package.json', JSON.stringify({ name: 'theopenair-' + a.slug, productName: a.name, desktopName: 'theopenair-' + a.slug + '.desktop', version: a.version, description: a.about, author: { name: 'Timidlly', email: 'sayhello@timidlly.com' }, homepage: 'https://timidlly.com', license: 'UNLICENSED', main: 'main.mjs', type: 'module', private: true }, null, 1));
// The same files again for start-windows.bat, so the app can be tried from a ZIP of the code.
fs.rmSync('windows-app', { recursive: true, force: true }); fs.cpSync(out, 'windows-app', { recursive: true });
