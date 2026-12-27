// Recording, and turning any sound into the plain WAV that the voice engine wants. Own work of Timidlly.
const RATE = 24000;

/** One channel, 24,000 samples a second, 16 bit. */
export async function toWav(blob) {
  const from = new AudioContext(); let sound;
  try { sound = await from.decodeAudioData(await blob.arrayBuffer()); } catch { throw new Error('This browser can\'t read that sound file.'); } finally { from.close(); }
  const to = new OfflineAudioContext(1, Math.max(1, Math.ceil(sound.duration * RATE)), RATE), src = to.createBufferSource();
  src.buffer = sound; src.connect(to.destination); src.start();
  const s = (await to.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + s.length * 2));
  const word = (at, t) => [...t].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF'); v.setUint32(4, 36 + s.length * 2, true); word(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); word(36, 'data'); v.setUint32(40, s.length * 2, true);
  for (let i = 0; i < s.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s[i])) * 32767, true);
  return new Blob([v], { type: 'audio/wav' });
}

/** Starts the microphone. level(0 to 1, seconds) runs while it records. stop() gives the sound; cancel() throws it away. */
export async function record(level) {
  let mic;
  // The voice as it is: the browser's own clean-up would change it.
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }); } catch (e) {
    throw new Error(e.name === 'NotFoundError' ? 'No microphone found. Connect one and try again.' : 'The browser did not allow the microphone. Allow it in the address bar and try again.');
  }
  const c = new AudioContext(), look = c.createAnalyser(), data = new Float32Array(look.fftSize = 1024), parts = [], start = performance.now();
  c.createMediaStreamSource(mic).connect(look);
  const r = new MediaRecorder(mic); r.ondataavailable = e => e.data.size && parts.push(e.data); r.start(500);
  const beat = setInterval(() => { look.getFloatTimeDomainData(data); level(Math.min(1, Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length) * 5), (performance.now() - start) / 1000); }, 80);
  const end = () => { clearInterval(beat); mic.getTracks().forEach(t => t.stop()); c.close(); };
  return {
    stop: () => new Promise(done => { r.onstop = () => { end(); done(new Blob(parts, { type: r.mimeType })); }; r.stop(); }),
    cancel: () => { if (r.state !== 'inactive') r.stop(); end(); },
  };
}
