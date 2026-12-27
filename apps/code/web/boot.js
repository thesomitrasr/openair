// Starts TheOpenAir Code in the page. Own work of Timidlly.
import { create, commands, URI } from '/out/vs/workbench/workbench.web.main.internal.js';
const query = new URL(location.href).searchParams, folder = query.get('folder'), file = query.get('workspace');
const phone = globalThis.openairPhone; // set only inside our Android app
const workspace = folder ? { folderUri: URI.parse(folder) } : file ? { workspaceUri: URI.parse(file) } : query.has('ew') ? undefined : phone ? { folderUri: URI.from({ scheme: 'openair', path: '/Projects' }) } : { workspaceUri: URI.from({ scheme: 'tmp', path: '/default.code-workspace' }) }; // a passing workspace, so folders can be added without a reload
let payload = {}; try { payload = JSON.parse(query.get('payload') || '{}'); } catch { /* an old or broken link */ }
const address = (w, more) => { const q = new URLSearchParams(); if (w?.folderUri) q.set('folder', w.folderUri.toString()); else if (w?.workspaceUri) q.set('workspace', w.workspaceUri.toString()); else q.set('ew', 'true'); if (more) q.set('payload', JSON.stringify(more)); return location.origin + '/?' + q; };
globalThis.openairRun = commands.executeCommand;
create(document.getElementById('work') || document.body, {
  commands: [...globalThis.openairCommands, ...(phone?.commands || [])],
  ...(phone && { additionalBuiltinExtensions: [URI.parse(location.origin + '/openair-device')], enabledExtensionProposedApi: ['timidlly.openair-device'] }),
  enableWorkspaceTrust: true,
  productConfiguration: { embedderIdentifier: 'openair-code' },
  configurationDefaults: { 'chat.disableAIFeatures': true, 'telemetry.telemetryLevel': 'off', 'workbench.enableExperiments': false, 'workbench.startupEditor': 'none', ...(phone && { 'editor.fontSize': 15, 'editor.wordWrap': 'on', 'editor.lineNumbersMinChars': 3, 'editor.folding': false, 'editor.glyphMargin': false, 'breadcrumbs.enabled': false, 'window.commandCenter': false, 'workbench.layoutControl.enabled': false, 'explorer.compactFolders': false, 'workbench.activityBar.location': 'top' }) },
  defaultLayout: { views: [{ id: 'workbench.explorer.emptyView' }] },
  windowIndicator: phone ? { label: '$(device-mobile) This phone', tooltip: 'Open a folder on this phone', command: 'openair.device.phone' } : { label: '$(folder) On this computer', tooltip: 'TheOpenAir Code opens the folders you pick, straight from this computer' },
  workspaceProvider: { workspace, payload, trusted: true, async open(w, o) { const to = address(w, o?.payload); if (o?.reuse) { location.href = to; return true; } return !!window.open(to); } },
});
