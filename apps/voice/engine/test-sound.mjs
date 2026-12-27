// A stand-in for the voice engine, for trying and testing the app without the big download.
// It hums, about as high as the recorded voice, one hum for each syllable. It does not speak. Own work of Timidlly.
import { createInterface } from 'node:readline';
import { readFileSync, writeFileSync } from 'node:fs';
import { readWav, writeWav } from '../wav.mjs';

const LANGUAGES = { en: 'English', hi: 'Hindi', ar: 'Arabic', da: 'Danish', de: 'German', el: 'Greek', es: 'Spanish', fi: 'Finnish', fr: 'French', he: 'Hebrew', it: 'Italian', ja: 'Japanese', ko: 'Korean', ms: 'Malay', nl: 'Dutch', no: 'Norwegian', pl: 'Polish', pt: 'Portuguese', ru: 'Russian', sv: 'Swedish', sw: 'Swahili', tr: 'Turkish', zh: 'Chinese' };
const RATE = 24000, NOTE = 'Test sound of TheOpenAir Voice. Not a voice.';
const say = o => process.stdout.write(JSON.stringify(o) + '\n'), pause = ms => new Promise(r => setTimeout(r, ms));
let stop = false, queue = Promise.resolve();

/** How high the voice is, in hertz. */
function pitch({ rate, samples }) {
  const from = Math.floor(samples.length / 3), n = Math.floor(rate * 0.06), found = [];
  for (let at = from; at + 2 * n < samples.length && found.length < 40; at += n * 4) {
    let best = 0, lag = 0, power = 0;
    for (let i = 0; i < n; i++) power += samples[at + i] ** 2;
    if (power / n < 250_000) continue;
    for (let l = Math.floor(rate / 350); l < rate / 75; l++) { let s = 0; for (let i = 0; i < n; i += 2) s += samples[at + i] * samples[at + i + l]; if (s > best) { best = s; lag = l; } }
    if (lag) found.push(rate / lag);
  }
  return found.sort((a, b) => a - b)[found.length >> 1] || 150;
}
async function speak({ id, text, sample, out }) {
  const base = pitch(readWav(readFileSync(sample))), words = text.trim().split(/\s+/), sound = [];
  for (const [n, word] of words.entries()) {
    if (stop) return say({ id, error: 'Stopped.', stopped: true });
    const hums = Math.max(1, Math.min(6, Math.round(word.length / 3)));
    for (let h = 0; h < hums; h++) {
      const long = Math.round(RATE * 0.16), f = base * (1 + 0.12 * Math.sin((n + h) * 1.7));
      for (let i = 0; i < long; i++) { const t = i / RATE, soft = Math.sin(Math.PI * i / long) ** 0.6; sound.push(6500 * soft * (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(4 * Math.PI * f * t) + 0.25 * Math.sin(6 * Math.PI * f * t))); }
    }
    for (let i = 0; i < RATE * (/[.!?।,]$/.test(word) ? 0.3 : 0.06); i++) sound.push(0);
    if (n % 4 === 0) { say({ id, progress: n / words.length }); await pause(60); }
  }
  writeFileSync(out, writeWav(sound, RATE, NOTE));
  say({ id, seconds: sound.length / RATE });
}
say({ hello: { device: 'test', languages: LANGUAGES, marks: false } });
createInterface({ input: process.stdin }).on('line', line => {
  const m = JSON.parse(line);
  if (m.cmd === 'stop') { stop = true; return; }
  queue = queue.then(async () => {
    stop = false;
    try { if (m.cmd === 'speak') await speak(m); else say({ id: m.id, mark: null }); } catch (e) { say({ id: m.id, error: e.message }); }
  });
}).on('close', () => queue.then(() => process.exit(0)));
