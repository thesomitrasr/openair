// Finds out what a picture really is from its bytes, not from its name, and how big it is.
export function picture(b) {
  const u16 = i => b.readUInt16BE(i), le = i => b.readUInt16LE(i);
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { type: 'image/png', ext: 'png', w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b.length > 10 && /^GIF8[79]a/.test(b.toString('latin1', 0, 6))) return { type: 'image/gif', ext: 'gif', w: le(6), h: le(8) };
  if (b.length > 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') { const k = b.toString('latin1', 12, 16); return { type: 'image/webp', ext: 'webp', ...(k === 'VP8X' ? { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) } : k === 'VP8 ' ? { w: le(26) & 0x3fff, h: le(28) & 0x3fff } : { w: 1 + (le(21) & 0x3fff), h: 1 + ((b.readUInt32LE(21) >> 14) & 0x3fff) }) }; }
  if (b.length > 4 && u16(0) === 0xffd8) { for (let i = 2; i + 9 < b.length;) { if (b[i] !== 0xff) break; const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { type: 'image/jpeg', ext: 'jpg', w: u16(i + 7), h: u16(i + 5) }; i += 2 + u16(i + 2); } return { type: 'image/jpeg', ext: 'jpg', w: 0, h: 0 }; }
  return null;
}
