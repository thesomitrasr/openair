// Finishes the edition for Windows, Mac and ChromeOS. node pack-web.mjs <built vscode-web folder> <source folder>
import fs from 'node:fs'; import path from 'node:path'; const [out, src] = process.argv.slice(2).map(p => path.resolve(p)), here = import.meta.dirname;
for (const f of fs.readdirSync(path.join(here, 'web'))) fs.copyFileSync(path.join(here, 'web', f), path.join(out, f));
fs.copyFileSync(path.join(here, 'page/bridge.js'), path.join(out, 'bridge.js')); fs.copyFileSync(path.join(here, 'brand/glass.css'), path.join(out, 'glass.css')); fs.copyFileSync(path.join(here, 'brand/openair-icon.svg'), path.join(out, 'icon.svg')); 
const { mcp, run, ...app } = JSON.parse(fs.readFileSync(path.join(here, 'openair.app.json'), 'utf8')); fs.writeFileSync(path.join(out, 'openair.app.json'), JSON.stringify({ ...app, about: 'Write and change the files on this computer.' }, null, 2)); // no terminal and no tools of its own here
fs.copyFileSync(path.join(src, 'LICENSE.txt'), path.join(out, 'LICENSE-VSCODE.txt')); fs.copyFileSync(path.join(src, 'ThirdPartyNotices.txt'), path.join(out, 'ThirdPartyNotices.txt'));
// Not used by our page: the agent window, the page for the Linux server, and files that only help debugging.
for (const d of ['out/vs/sessions', 'out/vs/code']) fs.rmSync(path.join(out, d), { recursive: true, force: true });
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (f.endsWith('.map')) fs.unlinkSync(f); } })(out);
