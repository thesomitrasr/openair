// Where posts, accounts and files live: one SQLite file in the data folder. Account keys are encrypted with a key kept beside it.
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createCipheriv, createDecipheriv, scryptSync, timingSafeEqual, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync, chmodSync, unlinkSync } from 'node:fs';
import path from 'node:path';

export const STATES = ['draft', 'scheduled', 'sending', 'done', 'partly', 'failed', 'missed'];

export function openStore(dir) {
  mkdirSync(path.join(dir, 'files'), { recursive: true, mode: 0o700 });
  const secretFile = path.join(dir, 'secret.key');
  if (!existsSync(secretFile)) writeFileSync(secretFile, randomBytes(32), { mode: 0o600, flag: 'wx' });
  const secret = readFileSync(secretFile); if (secret.length !== 32) throw new Error('secret.key is damaged. The accounts can\'t be read without it.');
  const file = path.join(dir, 'social.db'), db = new DatabaseSync(file); try { chmodSync(file, 0o600); } catch { /* Windows */ }
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;
    CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, network TEXT NOT NULL, name TEXT NOT NULL, handle TEXT NOT NULL DEFAULT '', secret BLOB NOT NULL, added INTEGER NOT NULL, problem TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS posts(id TEXT PRIMARY KEY, text TEXT NOT NULL, state TEXT NOT NULL, at INTEGER, made INTEGER NOT NULL, changed INTEGER NOT NULL, by TEXT NOT NULL DEFAULT 'you');
    CREATE TABLE IF NOT EXISTS targets(post TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, text TEXT, state TEXT NOT NULL DEFAULT 'waiting', tries INTEGER NOT NULL DEFAULT 0, next INTEGER NOT NULL DEFAULT 0, link TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', sent INTEGER, PRIMARY KEY(post, account));
    CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL, size INTEGER NOT NULL, w INTEGER NOT NULL DEFAULT 0, h INTEGER NOT NULL DEFAULT 0, made INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS post_files(post TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, file TEXT NOT NULL REFERENCES files(id), place INTEGER NOT NULL, alt TEXT NOT NULL DEFAULT '', PRIMARY KEY(post, file));
    CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, until INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS due ON posts(state, at);`);
  // A send that was under way when the app stopped may or may not have arrived. Never send it twice by guessing.
  db.exec(`UPDATE targets SET state='unsure', note='The app stopped while sending. Look at the account before you send it again.' WHERE state='sending'`);

  const q = {}, sql = s => q[s] ||= db.prepare(s), all = (s, ...a) => sql(s).all(...a), one = (s, ...a) => sql(s).get(...a), run = (s, ...a) => sql(s).run(...a);
  const tx = f => { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const lock = (o, about) => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', secret, iv); c.setAAD(Buffer.from(about)); const b = Buffer.concat([c.update(JSON.stringify(o)), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]); };
  const unlock = (b, about) => { b = Buffer.from(b); const d = createDecipheriv('aes-256-gcm', secret, b.subarray(0, 12)); d.setAAD(Buffer.from(about)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()])); };
  const fail = (m, status = 400) => { throw Object.assign(new Error(m), { status }); };

  const shape = p => p && { ...p, targets: all(`SELECT t.account, t.text, t.state, t.tries, t.next, t.link, t.note, t.sent, a.network, a.name, a.handle FROM targets t JOIN accounts a ON a.id=t.account WHERE t.post=? ORDER BY a.added`, p.id), files: all(`SELECT f.id, f.name, f.type, f.size, f.w, f.h, pf.alt FROM post_files pf JOIN files f ON f.id=pf.file WHERE pf.post=? ORDER BY pf.place`, p.id) };
  const store = {
    dir, db, tx, all, one, run,
    setting: (k, or = '') => one('SELECT v FROM settings WHERE k=?', k)?.v ?? or,
    set: (k, v) => run('INSERT INTO settings VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, String(v)),

    accounts: () => all('SELECT id, network, name, handle, added, problem FROM accounts ORDER BY added'),
    account(id) { const a = one('SELECT * FROM accounts WHERE id=?', id); if (!a) fail('That account isn\'t here any more.', 404); return { ...a, secret: unlock(a.secret, a.id) }; },
    addAccount({ network, name, handle = '', secret: s }) {
      const same = handle && one('SELECT id FROM accounts WHERE network=? AND handle=?', network, handle), id = same?.id || randomUUID();
      if (same) run(`UPDATE accounts SET name=?, secret=?, problem='' WHERE id=?`, name, lock(s, id), id); else run('INSERT INTO accounts(id,network,name,handle,secret,added) VALUES(?,?,?,?,?,?)', id, network, name, handle, lock(s, id), Date.now());
      return store.accounts().find(a => a.id === id);
    },
    keepSecret: (id, s) => run('UPDATE accounts SET secret=? WHERE id=?', lock(s, id), id),
    problem: (id, t) => run('UPDATE accounts SET problem=? WHERE id=?', t, id),
    removeAccount: id => tx(() => { if (!run('DELETE FROM accounts WHERE id=?', id).changes) fail('That account isn\'t here any more.', 404); run(`UPDATE posts SET state='draft' WHERE state IN ('scheduled','missed') AND NOT EXISTS(SELECT 1 FROM targets WHERE post=posts.id)`); }),

    posts: ({ state, from, to, limit = 200 } = {}) => all(`SELECT * FROM posts WHERE (?1 IS NULL OR instr(','||?1||',', ','||state||',')) AND (?2 IS NULL OR COALESCE(at,changed)>=?2) AND (?3 IS NULL OR COALESCE(at,changed)<?3) ORDER BY COALESCE(at,changed) DESC LIMIT ?4`, state ?? null, from ?? null, to ?? null, limit).map(shape),
    post(id) { return shape(one('SELECT * FROM posts WHERE id=?', id)) || fail('That post isn\'t here any more.', 404); },
    savePost({ id, text = '', at = null, state = 'draft', targets = [], files = [], by = 'you' }) {
      return tx(() => {
        const now = Date.now(), old = id && one('SELECT * FROM posts WHERE id=?', id);
        if (id && !old) fail('That post isn\'t here any more.', 404);
        if (old && !['draft', 'scheduled', 'missed'].includes(old.state)) fail('This post has already gone out, so it can\'t be changed here.', 409);
        id ||= randomUUID();
        if (old) run('UPDATE posts SET text=?, at=?, state=?, changed=? WHERE id=?', text, at, state, now, id); else run('INSERT INTO posts VALUES(?,?,?,?,?,?,?)', id, text, state, at, now, now, by);
        run('DELETE FROM targets WHERE post=?', id); run('DELETE FROM post_files WHERE post=?', id);
        for (const t of targets) { if (!one('SELECT 1 FROM accounts WHERE id=?', t.account)) fail('One of the accounts isn\'t here any more.'); run('INSERT INTO targets(post,account,text) VALUES(?,?,?)', id, t.account, t.text ?? null); }
        files.forEach((f, i) => { if (!one('SELECT 1 FROM files WHERE id=?', f.id)) fail('One of the pictures isn\'t here any more.'); run('INSERT INTO post_files VALUES(?,?,?,?)', id, f.id, i, f.alt || ''); });
        return id;
      });
    },
    removePost: id => tx(() => { const p = one('SELECT state FROM posts WHERE id=?', id); if (!p) fail('That post isn\'t here any more.', 404); if (p.state === 'sending') fail('It\'s being sent right now.', 409); run('DELETE FROM posts WHERE id=?', id); store.tidy(); }),

    addFile(name, type, data, w, h) { const id = randomUUID(); writeFileSync(path.join(dir, 'files', id), data, { mode: 0o600 }); run('INSERT INTO files VALUES(?,?,?,?,?,?,?)', id, name, type, data.length, w, h, Date.now()); return { id, name, type, size: data.length, w, h, alt: '' }; },
    file(id) { const f = one('SELECT * FROM files WHERE id=?', id); if (!f) fail('That picture isn\'t here any more.', 404); return { ...f, data: () => readFileSync(path.join(dir, 'files', f.id)) }; },
    /** Pictures that no post uses and that are older than a day. */
    tidy() { for (const f of all('SELECT id FROM files WHERE made<? AND id NOT IN (SELECT file FROM post_files)', Date.now() - 864e5)) { run('DELETE FROM files WHERE id=?', f.id); try { unlinkSync(path.join(dir, 'files', f.id)); } catch { /* gone already */ } } },

    hasPassword: () => !!store.setting('password'),
    setPassword(p) { if (String(p).length < 10) fail('Use at least 10 characters.'); const s = randomBytes(16); store.set('password', s.toString('hex') + ':' + scryptSync(String(p), s, 32).toString('hex')); run('DELETE FROM sessions'); },
    checkPassword(p) { const [s, h] = store.setting('password').split(':'); return !!h && timingSafeEqual(scryptSync(String(p), Buffer.from(s, 'hex'), 32), Buffer.from(h, 'hex')); },
    newSession() { const id = randomBytes(32).toString('base64url'); run('DELETE FROM sessions WHERE until<?', Date.now()); run('INSERT INTO sessions VALUES(?,?)', id, Date.now() + 30 * 864e5); return id; },
    session: id => !!id && !!one('SELECT 1 FROM sessions WHERE id=? AND until>?', id, Date.now()),
    endSession: id => run('DELETE FROM sessions WHERE id=?', id || ''),
    close: () => db.close(),
  };
  return store;
}
