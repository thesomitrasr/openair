// The company files. One text file per company that only ever grows, written to the disk before the app counts a change as made.
import fs from 'node:fs'; import path from 'node:path';
export function books(dir) {
  const END = '.oabooks', at = f => { const n = path.basename(String(f)); if (n !== f || !n.endsWith(END) || n.startsWith('.')) throw new Error('That is not a company file.'); return path.join(dir, n); }, day = () => new Date().toLocaleDateString('sv');
  const nameIn = text => { let name = ''; for (const l of text.split('\n')) if (l.includes('"op":"company.')) try { const e = JSON.parse(l); name = (e.op === 'company.new' ? e.data.company : e.data).name || name; } catch { /* a line that was cut off */ } return name; };
  function keepCopy(f, text, why = '') { // one a day, the newest 30 of each company
    const b = path.join(dir, 'Backups'), base = path.basename(f, END), n = path.join(b, `${base} ${day()}${why}${END}`); fs.mkdirSync(b, { recursive: true }); if (why || !fs.existsSync(n)) fs.writeFileSync(n, text); const old = fs.readdirSync(b).filter(x => x.startsWith(base + ' ') && /^\d{4}-\d\d-\d\d\.oabooks$/.test(x.slice(base.length + 1))).sort(); for (const x of old.slice(0, -30)) fs.rmSync(path.join(b, x));
  }
  const write = (f, flag, text) => { const h = fs.openSync(f, flag); try { fs.writeFileSync(h, text); fs.fsyncSync(h); return fs.fstatSync(h).size; } finally { fs.closeSync(h); } };
  return {
    dir: () => dir,
    list: () => { if (!fs.existsSync(dir)) return []; return fs.readdirSync(dir).filter(n => n.endsWith(END) && !n.startsWith('.')).map(n => { const f = path.join(dir, n), s = fs.statSync(f); return { id: n, name: nameIn(fs.readFileSync(f, 'utf8')) || path.basename(n, END), changed: s.mtimeMs }; }).sort((a, b) => b.changed - a.changed); },
    read: id => { const f = at(id); let t = fs.readFileSync(f, 'utf8'); if (t && !t.endsWith('\n')) { keepCopy(f, t, ' cut off ' + Date.now()); const n = t.lastIndexOf('\n') + 1; if (n) { fs.truncateSync(f, Buffer.byteLength(t.slice(0, n))); } } else keepCopy(f, t); return { text: t, size: fs.statSync(f).size }; }, // the page reads the cut line too, so it can say so
    create: (name, text) => { fs.mkdirSync(dir, { recursive: true }); const base = String(name).replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 80) || 'Company'; for (let i = 1; ; i++) { const n = base + (i > 1 ? ' ' + i : '') + END; try { write(path.join(dir, n), 'wx', text); return n; } catch (e) { if (e.code !== 'EEXIST') throw e; } } },
    add: (id, line, size) => { const f = at(id); if (!line.endsWith('\n') || !/^\{/.test(line) || line.includes('\n\n')) throw new Error('Only whole changes can be added.'); if (fs.statSync(f).size !== size) return { changed: true }; return { size: write(f, 'a', line) }; }
  };
}
