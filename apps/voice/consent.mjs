// The one way to make a voice: its owner reads this aloud, now, in the app. The recording is both the sample that
// the voice is made from and the proof that the owner agreed. A file can't be used instead. Own work of Timidlly.
import { randomInt, randomUUID } from 'node:crypto';
import { readWav, speechIn } from './wav.mjs';

const WORDS = {
  en: ['river', 'mango', 'window', 'seven', 'copper', 'garden', 'thunder', 'pencil', 'orange', 'station', 'pillow', 'camel', 'silver', 'market', 'forest', 'button', 'lantern', 'cricket', 'monsoon', 'eleven', 'bridge', 'coconut', 'marble', 'whistle'],
  hi: ['नदी', 'आम', 'खिड़की', 'सात', 'ताँबा', 'बगीचा', 'बादल', 'पेंसिल', 'संतरा', 'स्टेशन', 'तकिया', 'ऊँट', 'चाँदी', 'बाज़ार', 'जंगल', 'बटन', 'लालटेन', 'क्रिकेट', 'बारिश', 'ग्यारह', 'पुल', 'नारियल', 'पत्थर', 'सीटी'],
};
const PASSAGE = {
  en: (app, name, day, w) => `My name is ${name}, and this is my own voice. I agree that ${app} makes new speech that sounds like me. I can delete my voice at any time. Today is ${day}. My words for today are ${w.slice(0, -1).join(', ')} and ${w.at(-1)}.`,
  hi: (app, name, day, w) => `मेरा नाम ${name} है, और यह मेरी अपनी आवाज़ है। मेरी सहमति है कि ${app} मेरी जैसी आवाज़ में नई बातें बोले। मेरी आवाज़ कभी भी हटाई जा सकती है। आज ${day} है। आज के मेरे शब्द हैं ${w.slice(0, -1).join(', ')} और ${w.at(-1)}।`,
};
export const MIN = 10, MAX = 90, VALID = 15 * 60_000;
const open = new Map();
const bad = m => Object.assign(new Error(m), { status: 400 });

/** A new text to read, with words that nobody could know before. */
export function ask({ app, name, language, now = Date.now() }) {
  name = String(name || '').replace(/\s+/g, ' ').trim();
  if (!name || name.length > 60) throw bad('Write the name of the person whose voice it is.');
  if (!PASSAGE[language]) throw bad('Pick English or Hindi.');
  const bag = [...WORDS[language]], words = Array.from({ length: 5 }, () => bag.splice(randomInt(bag.length), 1)[0]);
  const day = new Intl.DateTimeFormat(language === 'hi' ? 'hi-IN' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(now);
  const it = { id: randomUUID(), name, language, words, passage: PASSAGE[language](app, name, day, words), at: now };
  for (const [id, o] of open) if (now - o.at > VALID) open.delete(id);
  open.set(it.id, it);
  return it;
}

/** Checks the recording of that text. Gives back what to keep. Each text works once. */
export function accept(id, bytes, now = Date.now()) {
  const it = open.get(id);
  if (!it || now - it.at > VALID) throw bad('That text is too old. Start again to get a new one.');
  let wav; try { wav = readWav(bytes); } catch (e) { throw bad(e.message); }
  if (wav.seconds > MAX) throw bad('That recording is too long. Read only the text on the screen.');
  if (wav.seconds * 1000 > now - it.at + 1000) throw bad('That was not recorded just now. Record it here in the app.');
  const s = speechIn(wav);
  if (s.level < 0.012) throw bad('It is too quiet. Move closer to the microphone and read it again.');
  if (s.clipped > 0.01) throw bad('It is too loud. Move a little away from the microphone and read it again.');
  if (wav.seconds < MIN || s.seconds < MIN * 0.6) throw bad('It is too short. Read the whole text.');
  open.delete(id);
  return { name: it.name, language: it.language, passage: it.passage, words: it.words, seconds: Math.round(wav.seconds * 10) / 10 };
}
