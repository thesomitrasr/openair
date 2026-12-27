// Turns a clean copy of the VS Code source ("Code - OSS", MIT) into OpenAir Code. Own work of Timidlly.
// Usage: node apply.mjs <folder with the VS Code source>. Safe to run twice.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const here = import.meta.dirname, root = path.resolve(process.argv[2] || 'vscode');
const N = JSON.parse(fs.readFileSync(path.join(here, 'brand/name.json'), 'utf8'));
const at = (...p) => path.join(root, ...p), read = f => fs.readFileSync(at(f), 'utf8'), write = (f, s) => fs.writeFileSync(at(f), s);
const swap = (f, a, b) => { const s = read(f); if (s.includes(b)) return; if (!s.includes(a)) throw new Error(`${f}: the text to change isn't there: ${a.slice(0, 70)}`); write(f, s.replace(a, () => b)); };

// 1. Names, stores and services
const p = JSON.parse(read('product.json'));
Object.assign(p, {
  nameShort: N.short, nameLong: N.name, applicationName: N.slug, dataFolderName: '.' + N.slug, sharedDataFolderName: `.${N.slug}-shared`,
  win32MutexName: N.slug.replace('-', ''), win32DirName: N.name, win32NameVersion: N.name, win32RegValueName: N.slug, win32AppUserModelId: 'Timidlly.OpenAirCode',
  win32ShellNameShort: N.short, darwinBundleIdentifier: N.appId, linuxDesktopName: N.appId, linuxIconName: N.slug, urlProtocol: N.slug,
  serverApplicationName: N.slug + '-server', serverDataFolderName: `.${N.slug}-server`, tunnelApplicationName: N.slug + '-tunnel',
  licenseUrl: 'https://github.com/microsoft/vscode/blob/main/LICENSE.txt', reportIssueUrl: '', quality: 'stable',
  // Microsoft's own store may only be used by Microsoft's products. Open VSX is open to every editor.
  extensionsGallery: { serviceUrl: 'https://open-vsx.org/vscode/gallery', itemUrl: 'https://open-vsx.org/vscode/item', latestUrlTemplate: 'https://open-vsx.org/vscode/gallery/{publisher}/{name}/latest', controlUrl: '' },
  linkProtectionTrustedDomains: ['https://open-vsx.org'],
  builtInExtensions: [], enableTelemetry: false, showTelemetryOptOut: false, trustedExtensionAuthAccess: {}, onboardingKeymaps: [],
  webviewContentExternalBaseUrlTemplate: '',
});
// No GitHub Copilot: the places that ask for a default chat agent get an empty one, and AI features are off in our defaults.
const a = p.defaultChatAgent; if (a) { for (const k of Object.keys(a)) if (typeof a[k] === 'string') a[k] = ''; a.extensionId = a.chatExtensionId = 'timidlly.none'; a.providerScopes = []; for (const k in a.provider) a.provider[k] = { id: 'none', name: 'none' }; }
for (const k of ['updateUrl', 'aiConfig', 'agentsTelemetryAppName']) delete p[k];
write('product.json', JSON.stringify(p, null, '\t') + '\n');

// 2. Leave out the parts that belong to Microsoft's or GitHub's services
for (const d of ['copilot', 'github', 'github-authentication', 'microsoft-authentication', 'tunnel-forwarding', 'vscode-api-tests', 'vscode-colorize-tests', 'vscode-colorize-perf-tests', 'vscode-test-resolver']) fs.rmSync(at('extensions', d), { recursive: true, force: true });

write('build/gulpfile.extensions.ts', read('build/gulpfile.extensions.ts').split('\n').filter(l => { const m = /^\t'(extensions\/[^/']+)\//.exec(l); return !m || fs.existsSync(at(m[1])); }).join('\n'));
write('build/gulpfile.reh.ts', read('build/gulpfile.reh.ts').replace(/\n\t+compileCopilotExtensionBuildTask,/g, ''));

// 3. Icons
for (const s of [192, 512]) fs.copyFileSync(path.join(here, `brand/openair-icon-${s}.png`), at(`resources/server/code-${s}.png`));
fs.copyFileSync(path.join(here, 'brand/openair.ico'), at('resources/server/favicon.ico'));
write('resources/server/manifest.json', JSON.stringify({ name: N.name, short_name: N.short, start_url: '/', lang: 'en-US', display: 'standalone', background_color: '#071814', theme_color: '#071814', icons: [192, 512].map(s => ({ src: `code-${s}.png`, type: 'image/png', sizes: `${s}x${s}` })) }, null, 2));
// The original OpenAir symbol, as it is, in the title bar and on the empty editor
const symbol = path.join(here, 'brand/openair-symbol-green.svg');
fs.copyFileSync(symbol, at('src/vs/workbench/browser/media/code-icon.svg'));
for (const f of fs.readdirSync(at('src/vs/workbench/browser/parts/editor/media')).filter(f => /^letterpress.*\.svg$/.test(f))) fs.copyFileSync(symbol, at('src/vs/workbench/browser/parts/editor/media/' + f));

// 4. The words people see
const words = s => s.replace(/Visual Studio Code|VS Code/g, N.name);
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (!/^(node_modules|test|tests|out|dist)$/.test(e.name)) walk(f); } else if (e.name.endsWith('.ts')) { const s = fs.readFileSync(f, 'utf8'); if (!/VS Code|Visual Studio Code/.test(s)) continue; const t = s.split('\n').map(l => /localize2?\(|altText|title:|label:/.test(l) ? words(l) : l).join('\n'); if (t !== s) fs.writeFileSync(f, t); } } })(at('src/vs'));
for (const d of fs.readdirSync(at('extensions'))) { const f = at('extensions', d, 'package.nls.json'); if (fs.existsSync(f)) fs.writeFileSync(f, words(fs.readFileSync(f, 'utf8'))); }

// 4b. Defaults that hold from the first moment: our themes, no built-in Copilot, nothing sent about how it is used
const th = 'src/vs/workbench/services/themes/common/';
swap(th + 'workbenchThemeService.ts', `COLOR_THEME_DARK = 'Dark 2026'`, `COLOR_THEME_DARK = 'OpenAir Dark'`); swap(th + 'workbenchThemeService.ts', `COLOR_THEME_LIGHT = 'Light 2026'`, `COLOR_THEME_LIGHT = 'OpenAir Light'`);
const off = (f, from, to, a = 'default: true', b = 'default: false') => { const s = read(f), i = s.indexOf(from); if (i < 0) throw new Error(f + ': no ' + from); const j = s.indexOf(a, i), k = s.indexOf(b, i); if (k >= 0 && (j < 0 || k < j)) return; if (j < 0 || j - i > (to || 900)) throw new Error(f + ': nothing to turn off after ' + from); write(f, s.slice(0, j) + b + s.slice(j + a.length)); };
off('src/vs/workbench/contrib/chat/browser/chat.shared.contribution.ts', '[ChatAIDisabledSettingId]: {', 400, 'default: false', 'default: true');
off('src/vs/workbench/contrib/chat/browser/chat.shared.contribution.ts', '[ChatConfiguration.CopilotCliCommandEnabled]: {', 600);
off('src/vs/platform/telemetry/common/telemetryService.ts', '[TELEMETRY_SETTING_ID]: {', 1500, `'default': TelemetryConfiguration.ON`, `'default': TelemetryConfiguration.OFF`);
off('src/vs/platform/telemetry/common/telemetryService.ts', '[TELEMETRY_OLD_SETTING_ID]: {', 1500, `'default': true`, `'default': false`);
off('src/vs/workbench/browser/workbench.contribution.ts', `'workbench.secondarySideBar.defaultVisibility': {`, 400, `'default': 'visibleInWorkspace'`, `'default': 'hidden'`);
off(th + 'themeConfiguration.ts', 'detectColorSchemeSettingSchema', 900, 'default: false', 'default: true');
swap('src/vs/workbench/contrib/welcomeGettingStarted/browser/gettingStarted.ts', '"Editing evolved"', `"by ${N.maker}"`);

// 5. Look: glass over a soft green glow
const html = 'src/vs/code/browser/workbench/workbench.html', css = fs.readFileSync(path.join(here, 'brand/glass.css'), 'utf8');
let page = read(html).replace('content="Code"', `content="${N.short}"`).replace(/\n\t\t<style id="openair">[\s\S]*?<\/style>/, '');
// Our page script comes before the editor: assistant control and the person's own AI models, through the Hub on this computer. Nothing happens when the Hub isn't running.
page = page.replace(/\n\t<script[^>]*id="openair-bridge">[\s\S]*?<\/script>/, '').replace('\n\t<script type="module" src="{{WORKBENCH_WEB_BASE_URL}}/out/vs/code/browser/workbench/workbench.js">', m => `\n\t<script nonce="{{WORKBENCH_SCRIPT_NONCE}}" id="openair-bridge">\n${fs.readFileSync(path.join(here, 'page/bridge.js'), 'utf8')}</script>` + m);
if (!page.includes('openair-bridge')) throw new Error('The editor page has changed: our script has no place');
write(html, page.replace('\n\t</head>', () => `\n\t\t<style id="openair">\n${css}</style>\n\t</head>`));

// AI chat stays hidden in the page-only edition too: without a chat service there, the original shows its button again.
swap('src/vs/workbench/services/chat/common/chatEntitlementService.ts', `hidden: new RawContextKey<boolean>('chatSetupHidden', false, true)`, `hidden: new RawContextKey<boolean>('chatSetupHidden', true, true)`);

const boot = 'src/vs/code/browser/workbench/workbench.ts';
swap(boot, `import { create } from '../../../workbench/workbench.web.main.internal.js';`, `import { create, commands } from '../../../workbench/workbench.web.main.internal.js';`);
swap(boot, `	create(mainWindow.document.body, {\n		...config,`, `	const ours = globalThis as { openairCommands?: IWorkbenchConstructionOptions['commands']; openairRun?: typeof commands.executeCommand };\n	ours.openairRun = commands.executeCommand;\n	create(mainWindow.document.body, {\n		...config,\n		commands: ours.openairCommands,`);

// 6. Previews (Markdown, notebooks, extensions' own pages) come from this server, not from Microsoft's.
//    On this computer each preview gets its own address, like 0abc.localhost, so it can't reach the editor. Elsewhere it shares the editor's address.
const env = 'src/vs/workbench/services/environment/browser/environmentService.ts', PRE = 'out/vs/workbench/contrib/webview/browser/pre/';
swap(env, `|| 'https://{{uuid}}.vscode-cdn.net/{{quality}}/{{commit}}/${PRE}';`, `|| this._previewAddress();`);
swap(env, `	@memoize\n	get webviewExternalEndpoint(): string {`, `	private _previewAddress(): string {\n		const at = new URL('${PRE.slice(4)}', (globalThis as { _VSCODE_FILE_ROOT?: string })._VSCODE_FILE_ROOT);\n		return /^(localhost|127\\.0\\.0\\.1)$/.test(at.hostname) ? \`\${at.protocol}//{{uuid}}.localhost:\${at.port}\${at.pathname}\` : at.toString();\n	}\n\n	@memoize\n	get webviewExternalEndpoint(): string {`);
const web = 'src/vs/server/node/webClientServer.ts';
swap(web, "`frame-src 'self' https://*.vscode-cdn.net data:;`", "`frame-src 'self' http://*.localhost:* data:;`");
swap(web, "script-src 'self' 'unsafe-eval' ", "script-src 'self' 'unsafe-eval' http://127.0.0.1:8770 ");
swap(web, "'connect-src \\'self\\' ws: wss: https:;'", "'connect-src \\'self\\' ws: wss: https: http://127.0.0.1:8770;'");
const pre = 'src/vs/workbench/contrib/webview/browser/pre/index.html';
swap(pre, `if (hostname === parentOriginHash || hostname.startsWith(parentOriginHash + '.')) {`, `if (hostname === parentOriginHash || hostname.startsWith(parentOriginHash + '.') || location.origin === parentOrigin) {`);
{ const s = read(pre), m = /<script async type="module">([\s\S]*?)<\/script>/.exec(s) || /<script[^>]*>([\s\S]*?)<\/script>/.exec(s); write(pre, s.replace(/script-src 'sha256-[^']+'/, `script-src 'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)); }
// The preview frame's own two files are public: they hold nothing private, and the key's cookie doesn't reach the preview's address.
swap('src/vs/server/node/remoteExtensionHostAgentServer.ts', `		if (!httpRequestHasValidConnectionToken(this._connectionToken, req, parsedUrl.searchParams)) {`, `		const isPreviewFrame = this._webClientServer && req.method === 'GET' && /^\\/static\\/out\\/vs\\/workbench\\/contrib\\/webview\\/browser\\/pre\\/(index|fake)\\.html$|^\\/static\\/out\\/vs\\/workbench\\/contrib\\/webview\\/browser\\/pre\\/service-worker\\.js$/.test(pathname);\n		if (!isPreviewFrame && !httpRequestHasValidConnectionToken(this._connectionToken, req, parsedUrl.searchParams)) {`);

// 7. Our own built-in extensions: one for the look and first settings, one for the assistant
for (const n of ['openair-look', 'openair-code', 'openair-ai']) {
  const x = at('extensions', n); fs.rmSync(x, { recursive: true, force: true }); fs.cpSync(path.join(here, 'extension', n), x, { recursive: true }); fs.copyFileSync(path.join(here, 'brand/openair-icon-192.png'), path.join(x, 'icon.png'));
  for (const f of ['package.json', 'main.js']) if (fs.existsSync(path.join(x, f))) fs.writeFileSync(path.join(x, f), fs.readFileSync(path.join(x, f), 'utf8').replace(/\{\{(family|name|version|maker)\}\}/g, (_, k) => N[k]));
}
const flat = f => { const o = JSON.parse(read('extensions/theme-defaults/themes/' + f).replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, s) => s || '').replace(/,(\s*[}\]])/g, '$1')); const b = o.include ? flat(path.basename(o.include)) : { colors: {}, tokenColors: [], semanticTokenColors: {} }; return { colors: { ...b.colors, ...o.colors }, tokenColors: [...b.tokenColors, ...(o.tokenColors || [])], semanticHighlighting: true, semanticTokenColors: { ...b.semanticTokenColors, ...o.semanticTokenColors } }; };
const T = JSON.parse(fs.readFileSync(path.join(here, 'brand/theme.json'), 'utf8')), themes = at('extensions/openair-look/themes'); fs.mkdirSync(themes, { recursive: true });
for (const [k, base] of [['light', '2026-light.json'], ['dark', '2026-dark.json']]) { const t = flat(base); fs.writeFileSync(path.join(themes, `${k}.json`), JSON.stringify({ name: N.family + ' ' + k, type: k, ...t, colors: { ...t.colors, ...T[k] } }, null, 1)); }
console.log('Ready:', root);
