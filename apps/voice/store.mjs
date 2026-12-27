// Voices and clips, kept in one folder on this computer. Own work of Timidlly.
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { join } from 'node:path';

export const hash = b => createHash('sha256').update(b).digest('hex');
export function openStore(home) {
  for (const d of ['', 'voices', 'clips', 'trained']) mkdirSync(join(home, d), { recursive: true, mode: 0o700 });
  try { chmodSync(home, 0o700); } catch { /* Windows */ }
  const file = join(home, 'list.json');
  const db = { voices: [], clips: [], made: [], ...(existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}) };
  const save = () => { writeFileSync(file + '.new', JSON.stringify(db, null, 1), { mode: 0o600 }); renameSync(file + '.new', file); };
  const sample = v => join(home, 'voices', v.id + '.wav'), sound = c => join(home, 'clips', c.id + '.wav');
  const drop = f => rmSync(f, { force: true });
  return {
    home, sample, sound, save,
    get voices() { return db.voices; }, get clips() { return db.clips; },
    /** Voices trained with Piper that the person put in the "trained" folder. */
    trained: () => readdirSync(join(home, 'trained')).filter(f => f.endsWith('.onnx') && existsSync(join(home, 'trained', f + '.json'))),
    model: v => join(home, 'trained', v.trained),
    voice: id => db.voices.find(v => v.id === id), clip: id => db.clips.find(c => c.id === id),
    addVoice(v, wav) { v = { id: randomUUID(), at: Date.now(), assistant: false, ...v, proof: hash(wav) }; writeFileSync(sample(v), wav, { mode: 0o600 }); db.voices.unshift(v); save(); return v; },
    /** Taking a voice back takes back what was made with it too. */
    deleteVoice(v) { for (const c of db.clips.filter(c => c.voice === v.id)) drop(sound(c)); db.clips = db.clips.filter(c => c.voice !== v.id); drop(sample(v)); db.voices = db.voices.filter(x => x !== v); save(); },
    newClip: () => ({ id: randomBytes(6).toString('hex'), at: Date.now() }),
    addClip(c) { db.clips.unshift(c); db.made.push({ hash: hash(readFileSync(sound(c))), at: c.at }); db.made = db.made.slice(-20_000); save(); return c; },
    deleteClip(c) { drop(sound(c)); db.clips = db.clips.filter(x => x !== c); save(); },
    /** Made here? Only fingerprints and dates are kept, also after a clip is deleted. */
    made: h => db.made.find(m => m.hash === h),
    key() { const f = join(home, 'key'); if (!existsSync(f)) writeFileSync(f, randomBytes(32).toString('hex') + '\n', { mode: 0o600 }); return readFileSync(f, 'utf8').trim(); },
  };
}
