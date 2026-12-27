// Puts our icon and name into the Windows program:  node winicon.mjs <exe> <name> <version>   (needs: npm i --no-save resedit@3)
import fs from 'node:fs'; import * as R from 'resedit';
const [, , exe, name, ver] = process.argv, png = s => fs.readFileSync(`brand/openair-icon-${s}.png`);
const x = R.NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true }), res = R.NtExecutableResource.from(x);
const icons = [16, 32, 48, 64, 128, 256].map(s => R.Data.RawIconItem.from(png(s).buffer.slice(png(s).byteOffset, png(s).byteOffset + png(s).length), s, s, 32));
for (const g of R.Resource.IconGroupEntry.fromEntries(res.entries)) R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, icons);
const v = R.Resource.VersionInfo.fromEntries(res.entries)[0], lang = v.getAllLanguagesForStringValues()[0], [a, b, c] = ver.split('.').map(Number);
v.setFileVersion(a, b, c, 0, lang.lang); v.setProductVersion(a, b, c, 0, lang.lang);
v.setStringValues(lang, { ProductName: name, FileDescription: name, CompanyName: 'Timidlly', LegalCopyright: 'Timidlly. Built with Electron.', OriginalFilename: name + '.exe', InternalName: name });
v.outputToResourceEntries(res.entries); res.outputResource(x); fs.writeFileSync(exe, Buffer.from(x.generate())); console.log('icon and name set');
