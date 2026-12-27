// This phone's folders in the editor, and the setting for the person's own AI model. The app on the phone does the work, see Site.java. Own work of Timidlly.
const vscode = require('vscode'), E = vscode.FileSystemError;
let home = '';
async function call(path, q = {}, body, raw) {
  const u = new URL(path, home); for (const [k, v] of Object.entries(q)) if (v !== undefined) u.searchParams.set(k, v === true ? '1' : v === false ? '0' : v);
  const r = await fetch(u, { method: body === undefined ? 'GET' : 'POST', headers: { 'X-OpenAir': '1' }, body: body === undefined ? undefined : body instanceof Uint8Array || typeof body === 'string' ? body : JSON.stringify(body) });
  if (!r.ok) { const e = new Error(await r.text() || 'It did not work'); e.status = r.status; throw e; } return raw ? new Uint8Array(await r.arrayBuffer()) : r.json();
}
const said = (e, uri) => ({ 404: () => E.FileNotFound(uri), 412: () => E.FileExists(uri), 403: () => E.NoPermissions(e.message) }[e.status] || (() => new E(e.message)))();
exports.activate = async context => {
  home = context.extensionUri.with({ path: '/', query: '', fragment: '' }).toString();
  const changed = new vscode.EventEmitter(), kind = d => (d ? vscode.FileType.Directory : vscode.FileType.File), up = u => u.with({ path: u.path.replace(/\/[^/]+\/?$/, '') || '/' }), T = vscode.FileChangeType;
  const tell = (type, uri) => changed.fire([{ type, uri }, { type: T.Changed, uri: up(uri) }]), doing = uri => e => { throw said(e, uri); };
  context.subscriptions.push(vscode.workspace.registerFileSystemProvider('openair', {
    onDidChangeFile: changed.event, watch: () => new vscode.Disposable(() => { }),
    stat: uri => call('/fs/stat', { path: uri.path }).then(s => ({ type: kind(s.dir), size: s.size, ctime: s.time, mtime: s.time }), doing(uri)),
    readDirectory: uri => call('/fs/list', { path: uri.path }).then(l => l.map(f => [f.name, kind(f.dir)]), doing(uri)),
    readFile: uri => call('/fs/read', { path: uri.path }, undefined, true).catch(doing(uri)),
    writeFile: (uri, data, o) => call('/fs/write', { path: uri.path, create: o.create, over: o.overwrite }, data).then(() => tell(T.Changed, uri), doing(uri)),
    createDirectory: uri => call('/fs/mkdir', { path: uri.path }, '').then(() => tell(T.Created, uri), doing(uri)),
    delete: (uri, o) => call('/fs/remove', { path: uri.path, all: o.recursive }, '').then(() => tell(T.Deleted, uri), doing(uri)),
    rename: (a, b, o) => call('/fs/move', { path: a.path, to: b.path, over: o.overwrite }, '').then(() => { tell(T.Deleted, a); tell(T.Created, b); }, doing(b)),
  }, { isCaseSensitive: true }));
  const uri = p => vscode.Uri.from({ scheme: 'openair', path: p });
  vscode.workspace.registerFileSearchProvider?.('openair', { provideFileSearchResults: (q, o) => call('/fs/find', { path: o.folder.path }, { names: q.pattern, max: o.maxResults }).then(l => l.map(uri)) });
  vscode.workspace.registerTextSearchProvider?.('openair', {
    provideTextSearchResults: async (q, o, progress) => {
      const l = await call('/fs/find', { path: o.folder.path }, { text: q.pattern, regex: !!q.isRegExp, exact: !!q.isCaseSensitive, word: !!q.isWordMatch, max: o.maxResults });
      for (const m of l) { const cut = Math.max(0, m.from - 60); progress.report({ uri: uri(m.path), ranges: new vscode.Range(m.line, m.from, m.line, m.to), preview: { text: m.text.slice(cut, m.to + 200), matches: new vscode.Range(0, m.from - cut, 0, m.to - cut) } }); }
      return { limitHit: l.length >= o.maxResults };
    },
  });
  const openPhone = async () => {
    const p = await call('/phone');
    if (!p.allFiles) { const yes = 'Open the setting'; if (await vscode.window.showInformationMessage('Android asks you once to let TheOpenAir Code use the files on this phone. Turn it on in the next screen, then come back.', { modal: true }, yes) === yes) await call('/phone/all-files', {}, ''); return; }
    let at = '/Phone';
    for (;;) {
      const l = (await call('/fs/list', { path: at })).filter(f => f.dir && !f.name.startsWith('.')).sort((a, b) => a.name.localeCompare(b.name)), here = '$(check) Open this folder', back = '$(arrow-left) Back';
      const pick = await vscode.window.showQuickPick([here, ...(at === '/Phone' ? [] : [back]), ...l.map(f => '$(folder) ' + f.name)], { title: at.slice(1), placeHolder: 'Pick a folder', ignoreFocusOut: true }); if (!pick) return;
      if (pick === here) return vscode.commands.executeCommand('vscode.openFolder', uri(at)); at = pick === back ? at.replace(/\/[^/]+$/, '') : at + '/' + pick.replace('$(folder) ', '');
    }
  };
  const setModel = async () => {
    const i = await call('/ai'), off = '$(trash) Take my AI model out', k = await vscode.window.showQuickPick([...i.kinds.map(x => ({ label: x.name, x })), ...(i.ready ? [{ label: off }] : [])], { title: 'Your AI model', placeHolder: i.says, ignoreFocusOut: true }); if (!k) return;
    try {
      if (k.label === off) await call('/ai/set', {}, { remove: true });
      else {
        const ask = o => vscode.window.showInputBox({ ignoreFocusOut: true, title: k.label, ...o }), base = k.x.id === 'other' ? await ask({ prompt: 'The address of your server, up to /v1', placeHolder: 'http://192.168.1.20:11434/v1' }) : ''; if (base === undefined) return;
        const model = await ask({ prompt: 'The name of the model, as ' + k.label + ' writes it', value: k.x.model }); if (!model) return;
        const key = await ask({ prompt: k.x.id === 'other' ? 'Your key, if the server asks for one' : 'Your key. It is kept locked on this phone and sent only to ' + k.label + '.', password: true }); if (key === undefined) return;
        await call('/ai/set', {}, { kind: k.x.id, base, model, key });
      }
      vscode.commands.executeCommand('openair.ai.look');
    } catch (e) { vscode.window.showErrorMessage(e.message); }
  };
  context.subscriptions.push(vscode.commands.registerCommand('openair.device.phone', openPhone), vscode.commands.registerCommand('openair.device.allowed', openPhone), vscode.commands.registerCommand('openair.device.model', setModel),
    vscode.window.onDidChangeActiveTextEditor(e => { if (e) vscode.commands.executeCommand('openair.phone.opened').then(undefined, () => { }); }));
};
