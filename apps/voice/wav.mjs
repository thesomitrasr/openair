// Reads and writes plain WAV files (16 bit, one channel). Own work of Timidlly.

/** {rate, samples: Int16Array, seconds}, or an error that a person can understand. */
export function readWav(b) {
  if (b.length < 44 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') throw new Error('That is not a WAV recording.');
  let at = 12, rate = 0, data = null;
  while (at + 8 <= b.length) {
    const id = b.toString('latin1', at, at + 4), size = b.readUInt32LE(at + 4), from = at + 8;
    if (id === 'fmt ') { if (b.readUInt16LE(from) !== 1 || b.readUInt16LE(from + 2) !== 1 || b.readUInt16LE(from + 14) !== 16) throw new Error('The recording must be 16 bit with one channel.'); rate = b.readUInt32LE(from + 4); }
    if (id === 'data') { data = b.subarray(from, Math.min(from + size, b.length)); break; }
    at = from + size + (size & 1);
  }
  if (!data || rate < 8000 || rate > 96000) throw new Error('The recording is damaged.');
  const samples = new Int16Array(data.length >> 1);
  for (let i = 0; i < samples.length; i++) samples[i] = data.readInt16LE(i * 2);
  return { rate, samples, seconds: samples.length / rate };
}

/** A WAV file with a note inside that says what it is. */
export function writeWav(samples, rate, note = '') {
  const text = Buffer.from(note + '\0'), pad = text.length & 1, info = note ? 12 + 8 + text.length + pad : 0;
  const b = Buffer.alloc(44 + samples.length * 2 + info);
  b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(samples[i]))), 44 + i * 2);
  if (note) { let p = 44 + samples.length * 2; b.write('LIST', p); b.writeUInt32LE(info - 8, p + 4); b.write('INFOICMT', p + 8); b.writeUInt32LE(text.length, p + 16); text.copy(b, p + 20); }
  return b;
}

/** How much of it is somebody speaking, in seconds, and how much is too loud. */
export function speechIn({ rate, samples }) {
  const step = Math.round(rate * 0.03), loud = [];
  let clipped = 0;
  for (let i = 0; i + step <= samples.length; i += step) {
    let sum = 0;
    for (let j = i; j < i + step; j++) { const v = samples[j] / 32768; sum += v * v; if (v > 0.99 || v < -0.99) clipped++; }
    loud.push(Math.sqrt(sum / step));
  }
  const top = [...loud].sort((a, b) => b - a)[Math.floor(loud.length * 0.1)] || 0;
  const floor = Math.max(0.006, top * 0.12);
  return { seconds: loud.filter(v => v > floor).length * 0.03, level: top, clipped: clipped / samples.length };
}
