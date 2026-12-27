// Runs the program that makes the speech, and talks to it line by line. Own work of Timidlly.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { existsSync, unlinkSync } from 'node:fs';
import { READY, install } from './engine/install.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const inVenv = (dir, name) => process.platform === 'win32' ? join(dir, 'Scripts', name + '.exe') : join(dir, 'bin', name);

/** kind: "chatterbox" for real speech, "test" for the test sound. Nothing given: real if it is installed. */
export function startEngine({ home, kind = process.env.OPENAIR_VOICE_ENGINE, python = process.env.OPENAIR_VOICE_PYTHON }) {
  const fixed = !!kind; python ||= inVenv(join(home, 'engine'), 'python');
  const look = () => fixed ? kind : existsSync(join(home, 'engine', READY)) || process.env.OPENAIR_VOICE_PYTHON ? 'chatterbox' : 'test';
  kind = look();
  const piper = process.env.OPENAIR_PIPER_PYTHON || inVenv(join(home, 'piper'), 'python');
  const state = { kind, ready: false, device: '', languages: {}, note: '', piper: existsSync(piper) };
  const waiting = new Map(); let child = null, next = 1, closing = false, fails = 0;

  function start() {
    child = kind === 'test'
      ? spawn(process.execPath, [join(here, 'engine/test-sound.mjs')], { stdio: ['pipe', 'pipe', 'inherit'] })
      : spawn(python, ['-u', join(here, 'engine/engine.py')], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    const me = child;
    me.stdin.on('error', () => {});
    createInterface({ input: me.stdout }).on('line', line => {
      let m; try { m = JSON.parse(line); } catch { return; }
      if (m.hello) { fails = 0; return Object.assign(state, { ready: true, note: '' }, m.hello); }
      const w = waiting.get(m.id); if (!w) return;
      if (m.progress !== undefined) return w.progress(m.progress, m.note);
      waiting.delete(m.id);
      m.error ? w.no(Object.assign(new Error(m.error), { stopped: !!m.stopped })) : w.yes(m);
    });
    const gone = why => {
      if (me !== child) return; child = null; state.ready = false;
      for (const w of waiting.values()) w.no(new Error('The voice engine stopped. Try again.')); waiting.clear();
      if (closing) return;
      state.note = why; if (++fails < 4) setTimeout(start, 1000 * fails).unref();
    };
    me.on('error', e => gone(`The voice engine did not start: ${e.message}`));
    me.on('exit', code => gone(`The voice engine stopped (${code}). What it said is in the window where the app runs.`));
  }
  start();

  const call = (cmd, args = {}, progress = () => {}) => new Promise((yes, no) => {
    if (!child) return no(new Error(state.note || 'The voice engine is not running.'));
    const id = next++; waiting.set(id, { yes, no, progress });
    child.stdin.write(JSON.stringify({ id, cmd, ...args }) + '\n');
  });

  /** Gets the real engine, when the person asks for it, and starts it. */
  async function get() {
    if (state.installing || state.kind !== 'test') return;
    state.installing = 'Starting'; state.failed = '';
    try { await install({ home, step: t => { state.installing = t; } }); kind = state.kind = look(); state.ready = false; state.marks = false; const old = child; child = null; old?.kill(); start(); }
    catch (e) { state.failed = e.message; } finally { state.installing = ''; }
  }

  let piping = null;
  /** The person's own trained voice, through Piper. Piper is a program of its own: it is GPL, so it is never part of this app. */
  const pipe = ({ model, text, out }) => new Promise((yes, no) => {
    if (!state.piper) return no(new Error('Piper is not installed. See README.md, "Your own trained voice".'));
    let stopped = false, said = '';
    const p = spawn(piper, ['-m', 'piper_tts', '-m', model, '-f', out, '--sentence-silence', '0.25'], { stdio: ['pipe', 'ignore', 'pipe'] });
    piping = () => { stopped = true; p.kill(); };
    p.stderr.on('data', d => { said = (said + d).slice(-2000); });
    p.stdin.on('error', () => {}); p.stdin.end(text.replace(/\s+/g, ' ') + '\n');
    const end = e => { piping = null; if (!e) return yes({}); try { unlinkSync(out); } catch { /* nothing made */ } no(e); };
    p.on('error', end);
    p.on('exit', code => { if (code) console.error(said); end(stopped ? Object.assign(new Error('Stopped.'), { stopped }) : code || !existsSync(out) ? new Error('Piper could not read that text.') : null); });
  });
  return {
    state, pipe, get,
    speak: (job, progress) => call('speak', job, progress),
    check: file => call('check', { file }),
    mark: file => call('mark', { file }),
    stop: () => { piping?.(); child?.stdin.write('{"cmd":"stop"}\n'); },
    close: () => { closing = true; child?.kill(); },
  };
}
