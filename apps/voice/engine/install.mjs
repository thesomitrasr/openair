// Gets the voice engine on this computer: Python, PyTorch and Chatterbox, in the person's own folder. Own work of Timidlly.
// The app calls it when the person presses "Get the voice engine". By hand: node engine/install.mjs
// It uses uv (https://docs.astral.sh/uv, MIT or Apache-2.0). On Windows it gets that by itself, from PyPI.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), windows = process.platform === 'win32';
/** This file in the engine's folder says that everything is there. */
export const READY = 'ready';
// Perth is the hidden mark. This exact state of it was read on 26 December 2026.
const PERTH = 'resemble-perth @ https://github.com/resemble-ai/Perth/archive/ff1c8ac55a976971245cdd53c18d6131ca00d993.zip';

const UV = '0.14.0', UV_FROM = 'https://files.pythonhosted.org/packages/bf/58/06a44d31faa6c149eb8ff52b5f8788a1a7ab49a99600d648c49c96d0f53d/uv-0.14.0-py3-none-win_amd64.whl', UV_SHA256 = 'bf2aa77b0798ddc74520593c4a89f37deca603761eec08a792587a934f42ecb3';

export async function install({ home, step = () => {}, log = () => {}, uv = process.env.OPENAIR_UV || 'uv' }) {
  const folder = join(home, 'engine'), python = windows ? join(folder, 'Scripts/python.exe') : join(folder, 'bin/python');
  const run = (cmd, args) => new Promise((yes, no) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, env: { ...process.env, UV_NO_PROGRESS: '1', UV_PYTHON_INSTALL_DIR: join(home, 'python'), UV_LINK_MODE: 'copy', NO_COLOR: '1' } }); let said = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', d => { said = (said + d).slice(-4000); log(String(d)); const m = /Downloading (\S+) \(([^)]+)\)/.exec(d); if (m) step(`Downloading ${m[1]}, ${m[2]}`); });
    p.on('error', e => no(new Error(e.code === 'ENOENT' ? 'uv is not on this computer. Get it from docs.astral.sh/uv, then try again.' : e.message)));
    p.on('exit', code => code === 0 ? yes(said) : no(new Error(said.trim().split('\n').filter(l => /error|×|cause/i.test(l)).pop()?.trim() || `it stopped (${code}).`)));
  });
  mkdirSync(home, { recursive: true }); rmSync(folder, { recursive: true, force: true });
  if (windows && uv === 'uv') {
    uv = join(home, 'uv', `uv-${UV}.data`, 'scripts', 'uv.exe');
    if (!existsSync(uv)) {
      step('Getting the installer uv, 16 MB'); mkdirSync(join(home, 'uv'), { recursive: true });
      const r = await fetch(UV_FROM), b = Buffer.from(await r.arrayBuffer()); if (!r.ok || createHash('sha256').update(b).digest('hex') !== UV_SHA256) throw new Error('The download of uv was damaged. Try again.');
      const zip = join(home, 'uv', 'uv.zip'); writeFileSync(zip, b); await run(join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', zip, '-C', join(home, 'uv')]); rmSync(zip);
    }
  }
  step('Getting Python'); await run(uv, ['venv', '--quiet', '--python', '3.11', '--python-preference', 'only-managed', folder]);
  step('Downloading PyTorch and the other parts, 1 GB or more');
  const get = backend => run(uv, ['pip', 'install', '--python', python, '--torch-backend', backend, '-r', join(here, 'requirements.txt'), PERTH]);
  // With a graphics card speech is many times faster. When that version doesn't fit the card, the plain one does.
  await get('auto').catch(() => { step('Trying the version without a graphics card'); return get('cpu'); });
  step('Putting Chatterbox in'); await run(uv, ['pip', 'install', '--python', python, '--no-deps', join(here, 'chatterbox')]);
  step('Checking it'); await run(python, ['-c', 'import chatterbox, perth']);
  writeFileSync(join(folder, READY), new Date().toISOString());
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const home = process.env.OPENAIR_VOICE_HOME || join(homedir(), '.openair', 'voice');
  install({ home, step: t => console.log(t), log: t => process.stdout.write(t) }).then(() => console.log('The voice engine is ready. Start the app again.'), e => { console.error('It did not work: ' + e.message); process.exit(1); });
}
