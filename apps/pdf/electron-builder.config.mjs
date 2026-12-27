// Installers for Windows, Linux and Mac. One recipe for the whole family: the names come from openair.app.json, the icon from brand/.
import fs from 'node:fs'; const a = JSON.parse(fs.readFileSync(new URL('openair.app.json', import.meta.url))), file = a.name.replace(/ /g, '-');
const TYPE = { '.pdf': ['PDF document', 'application/pdf'], '.png': ['Picture', 'image/png'], '.jpg': ['Picture', 'image/jpeg'], '.jpeg': ['Picture', 'image/jpeg'], '.webp': ['Picture', 'image/webp'] };
const own = ['.pdf']; // double-click: only the kind of file this app is for
export default {
  appId: 'com.timidlly.openair.' + a.slug, productName: a.name, copyright: 'Timidlly', electronVersion: '45.8.2',
  directories: { app: 'build/app', output: 'release', buildResources: 'brand' }, files: ['**/*'], asar: true, npmRebuild: false, publish: null, electronLanguages: ['en-US', 'hi'],
  electronFuses: { runAsNode: false, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: false, onlyLoadAppFromAsar: true, enableCookieEncryption: false },
  fileAssociations: own.map((e) => ({ ext: e.slice(1), name: a.name + ' file', description: TYPE[e][0], mimeType: TYPE[e][1], role: 'Editor', rank: 'Alternate' })),
  win: { target: [{ target: 'dir', arch: ['x64'] }], icon: 'brand/icon.ico' }, // the folder only: openair/installer makes the setup file from it
  linux: { target: [{ target: 'AppImage', arch: ['x64'] }, { target: 'deb', arch: ['x64'] }], icon: 'brand/icon-512.png', category: 'Office', maintainer: 'Timidlly <sayhello@timidlly.com>', vendor: 'Timidlly', synopsis: a.about, syncDesktopName: true, executableName: 'theopenair-' + a.slug, artifactName: `${file}-\${version}-\${arch}.\${ext}` },
  mac: { target: [{ target: 'dmg', arch: ['arm64', 'x64'] }], icon: 'brand/icon-1024.png', category: 'public.app-category.productivity', identity: '-', hardenedRuntime: false, gatekeeperAssess: false, artifactName: `${file}-\${version}-\${arch}.dmg` }, // identity "-": signed for this Mac only. With an Apple Developer ID, remove these three
  dmg: { sign: false },
};
