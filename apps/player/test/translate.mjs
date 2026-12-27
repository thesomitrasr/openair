import { createRequire } from 'node:module'; import { ok, end } from './client.mjs'; const T = createRequire(import.meta.url)('../web/translate.js');
const cues = Array.from({ length: 70 }, (_, i) => ({ s: i, e: i + 0.9, text: i === 3 ? 'two\nlines' : 'line ' + i })), asked = [];
const model = async q => { asked.push(q); return { text: 'Sure!\n' + q.prompt.split('\n').map(l => l.replace(/: /, ': HI ')).filter(l => !/line 5$/.test(l)).join('\n') }; };
const parts = [], r = await T.translate(cues, 'Hindi', 40, model, (l, n, all) => parts.push([n, all, l[40].text, l[0].text]), () => false);
ok('starts where the person is watching', parts[0][2] === 'HI line 40' && parts[0][3] === 'line 0', parts[0]); ok('all parts', parts.length === 3 || parts.length === 4, parts.length);
ok('times stay', r.cues.length === 70 && r.cues.every((c, i) => c.s === i)); ok('line breaks stay', r.cues[3].text === 'HI two\nlines', r.cues[3].text); ok('a skipped line keeps its words', r.cues[5].text === 'line 5' && r.missed === 1, r.missed);
let n = 0; await T.translate(cues, 'Hindi', 0, model, () => n++, () => n >= 1); ok('stop works', n === 1, n);
ok('refuses an answer that is not subtitles', await T.translate(cues, 'x', 0, async () => ({ text: 'I cannot.' }), () => {}, () => false).then(() => false, e => /did not answer/.test(e.message))); end();
