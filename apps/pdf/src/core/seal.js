// A seal is a standard PDF digital signature (adbe.pkcs7.detached, RSA 2048, SHA-256). It shows whether a file changed after it was sealed.
// The certificate is made on the device from the name the person types, so it proves "not changed", not who they are.
import { PDFDocument, PDFName, PDFHexString, PDFString, PDFArray, PDFDict, PDFNumber } from '@cantoo/pdf-lib';
import * as d from './der.js';

const OID = { data: '1.2.840.113549.1.7.1', signed: '1.2.840.113549.1.7.2', type: '1.2.840.113549.1.9.3', digest: '1.2.840.113549.1.9.4', when: '1.2.840.113549.1.9.5', rsa: '1.2.840.113549.1.1.1', rsa256: '1.2.840.113549.1.1.11', cn: '2.5.4.3' };
const HASH = { '2.16.840.1.101.3.4.2.1': 'SHA-256', '2.16.840.1.101.3.4.2.2': 'SHA-384', '2.16.840.1.101.3.4.2.3': 'SHA-512', '1.3.14.3.2.26': 'SHA-1' };
const SHA256 = d.seq(d.oid('2.16.840.1.101.3.4.2.1'), d.NULL);
const ALG = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const sub = () => { const s = globalThis.crypto?.subtle; if (!s) throw new Error('This browser can\'t make seals on this page. Open the app over https.'); return s; };
export const sha256 = async (b) => new Uint8Array(await sub().digest('SHA-256', b));
export const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Makes the person's own key and certificate. The key can't be taken out of the browser's key store. */
export async function makeIdentity(name, now = new Date()) {
  const keys = await sub().generateKey({ ...ALG, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, false, ['sign', 'verify']);
  const spki = new Uint8Array(await sub().exportKey('spki', keys.publicKey));
  const serial = crypto.getRandomValues(new Uint8Array(16)); serial[0] = (serial[0] & 0x3f) | 0x40;
  const who = d.seq(d.set(d.seq(d.oid(OID.cn), d.utf8(name.slice(0, 64)))));
  const until = new Date(now); until.setUTCFullYear(until.getUTCFullYear() + 5);
  const alg = d.seq(d.oid(OID.rsa256), d.NULL);
  const ext = (id, critical, v) => d.seq(d.oid(id), ...(critical ? [d.bool(true)] : []), d.octets(v));
  const tbs = d.seq(d.tlv(0xa0, d.int(2)), d.int(serial), alg, who, d.seq(d.time(new Date(now - 6e4)), d.time(until)), who, spki,
    d.tlv(0xa3, d.seq(ext('2.5.29.19', true, d.seq()), ext('2.5.29.15', true, d.bits(new Uint8Array([0xc0]), 6)))));
  const cert = d.seq(tbs, alg, d.bits(new Uint8Array(await sub().sign(ALG, keys.privateKey, tbs))));
  return { name, key: keys.privateKey, cert, issuer: who, serial };
}

const ROOM = 4096; // bytes kept for the signature
/** Adds an empty signature to a pdf-lib document. Save it with useObjectStreams:false, then call seal(). */
export function reserveSeal(doc, { name, reason, when = new Date() }) {
  const c = doc.context, page = doc.getPage(0);
  const sig = c.obj({ Type: 'Sig', Filter: 'Adobe.PPKLite', SubFilter: 'adbe.pkcs7.detached' });
  sig.set(PDFName.of('ByteRange'), c.obj([0, PDFName.of('**********'), PDFName.of('**********'), PDFName.of('**********')]));
  sig.set(PDFName.of('Contents'), PDFHexString.of('0'.repeat(ROOM * 2)));
  sig.set(PDFName.of('Name'), PDFHexString.fromText(name));
  if (reason) sig.set(PDFName.of('Reason'), PDFHexString.fromText(reason));
  sig.set(PDFName.of('M'), PDFString.fromDate(when));
  const sigRef = c.register(sig);
  const w = c.obj({ Type: 'Annot', Subtype: 'Widget', FT: 'Sig', Rect: [0, 0, 0, 0], F: 132 });
  w.set(PDFName.of('V'), sigRef); w.set(PDFName.of('T'), PDFString.of('Seal ' + hex(crypto.getRandomValues(new Uint8Array(4))))); w.set(PDFName.of('P'), page.ref);
  const wr = c.register(w);
  page.node.addAnnot(wr);
  let form = doc.catalog.lookupMaybe(PDFName.of('AcroForm'), PDFDict);
  if (!form) { form = c.obj({ Fields: [] }); doc.catalog.set(PDFName.of('AcroForm'), c.register(form)); }
  let fields = form.lookupMaybe(PDFName.of('Fields'), PDFArray);
  if (!fields) { fields = c.obj([]); form.set(PDFName.of('Fields'), fields); }
  fields.push(wr);
  form.set(PDFName.of('SigFlags'), PDFNumber.of(3));
}

const enc = (s) => new TextEncoder().encode(s);
function find(hay, needle, from = 0) { outer: for (let i = hay.indexOf(needle[0], from); i !== -1 && i <= hay.length - needle.length; i = hay.indexOf(needle[0], i + 1)) { for (let j = 1; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer; return i; } return -1; }

/** Fills in the signature that reserveSeal left room for. */
export async function seal(bytes, id, when = new Date()) {
  const out = bytes.slice(), star = enc('/**********');
  const zero = enc('<' + '0'.repeat(ROOM * 2) + '>');
  const start = find(out, zero); if (start < 0) throw new Error('No room was kept for the seal.');
  const end = start + zero.length, s1 = find(out, star), s2 = find(out, star, s1 + 1), s3 = find(out, star, s2 + 1);
  if (s1 < 0 || s2 < 0 || s3 < 0) throw new Error('No room was kept for the seal.');
  [[s1, start], [s2, end], [s3, out.length - end]].forEach(([at, n]) => out.set(enc(String(n).padEnd(star.length, ' ')), at));
  const digest = await sha256(d.cat(out.subarray(0, start), out.subarray(end)));
  const attr = (o, v) => d.seq(d.oid(o), d.set(v));
  const attrs = d.set(attr(OID.type, d.oid(OID.data)), attr(OID.digest, d.octets(digest)), attr(OID.when, d.time(when)));
  const sig = new Uint8Array(await sub().sign(ALG, id.key, attrs));
  const implicit = attrs.slice(); implicit[0] = 0xa0;
  const signer = d.seq(d.int(1), d.seq(id.issuer, d.int(id.serial)), SHA256, implicit, d.seq(d.oid(OID.rsa), d.NULL), d.octets(sig));
  const cms = d.seq(d.oid(OID.signed), d.tlv(0xa0, d.seq(d.int(1), d.set(SHA256), d.seq(d.oid(OID.data)), d.tlv(0xa0, id.cert), d.set(signer))));
  if (cms.length > ROOM) throw new Error('The seal did not fit.');
  out.set(enc(hex(cms)), start + 1);
  return out;
}

const nameOf = (n) => { let cn = ''; for (const s of n.kids()) for (const a of s.kids()) { const [o, v] = a.kids(); if (d.readOid(o) === OID.cn) cn = v.tag === 0x1e ? new TextDecoder('utf-16be').decode(v.body) : new TextDecoder().decode(v.body); } return cn; };
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

async function checkOne(bytes, dict) {
  const r = { name: '', when: null, state: 'unknown', why: '' };
  try {
    const br = dict.lookup(PDFName.of('ByteRange'), PDFArray).asArray().map((n) => n.asNumber());
    const [a, b, c, e] = br;
    if (br.length !== 4 || a !== 0 || b < 0 || c < b || c + e > bytes.length) return { ...r, state: 'changed', why: 'The seal does not match this file.' };
    const gap = bytes.subarray(b, c);
    if (gap[0] !== 0x3c || gap[gap.length - 1] !== 0x3e || !gap.subarray(1, -1).every((x) => (x >= 48 && x <= 57) || (x >= 65 && x <= 70) || (x >= 97 && x <= 102))) return { ...r, state: 'changed', why: 'Something other than the seal was put in its place.' };
    const h = new TextDecoder().decode(gap.subarray(1, -1)), raw = new Uint8Array(h.length / 2); for (let i = 0; i < raw.length; i++) raw[i] = parseInt(h.substr(i * 2, 2), 16);
    const sd = d.read(raw).kids()[1].kids()[0].kids();
    const certs = sd.find((k) => k.tag === 0xa0)?.kids() || [], si = sd[sd.length - 1].kids()[0].kids();
    const sid = si[1].kids(), hash = HASH[d.readOid(si[2].kids()[0])], signed = si.find((k) => k.tag === 0xa0), at = si.indexOf(signed);
    const cert = certs.map((k) => k.kids()[0].kids()).map((t) => (t[0].tag === 0xa0 ? t.slice(1) : t)).find((t) => sid[1] && same(t[0].raw, sid[1].raw) && same(t[2].raw, sid[0].raw));
    if (!cert || !signed || !hash) return { ...r, why: 'This kind of signature can\'t be checked here.' };
    r.name = nameOf(cert[4]); r.selfMade = same(cert[2].raw, cert[4].raw);
    const attrs = signed.kids().map((k) => k.kids()), get = (o) => attrs.find((k) => d.readOid(k[0]) === o)?.[1].kids()[0];
    if (get(OID.when)) r.when = d.readTime(get(OID.when));
    const digest = new Uint8Array(await sub().digest(hash, d.cat(bytes.subarray(0, b), bytes.subarray(c, c + e))));
    if (!get(OID.digest) || !same(digest, get(OID.digest).body)) return { ...r, state: 'changed', why: 'The file was changed after it was sealed.' };
    const der = signed.raw.slice(); der[0] = 0x31;
    const spki = cert[5], algo = d.readOid(spki.kids()[0].kids()[0]), value = si[at + 2].body;
    let ok;
    if (algo === OID.rsa) {
      const sigAlg = d.readOid(si[at + 1].kids()[0]);
      if (sigAlg === '1.2.840.113549.1.1.10') return { ...r, why: 'This kind of signature can\'t be checked here.' };
      ok = await sub().verify('RSASSA-PKCS1-v1_5', await sub().importKey('spki', spki.raw, { name: 'RSASSA-PKCS1-v1_5', hash }, false, ['verify']), value, der);
    } else if (algo === '1.2.840.10045.2.1') {
      const curve = { '1.2.840.10045.3.1.7': ['P-256', 32], '1.3.132.0.34': ['P-384', 48] }[d.readOid(spki.kids()[0].kids()[1])];
      if (!curve) return { ...r, why: 'This kind of signature can\'t be checked here.' };
      const fit = (k) => { let v = k.body; while (v.length > curve[1]) v = v.subarray(1); const o = new Uint8Array(curve[1]); o.set(v, curve[1] - v.length); return o; };
      const [x, y] = d.read(value).kids();
      ok = await sub().verify({ name: 'ECDSA', hash }, await sub().importKey('spki', spki.raw, { name: 'ECDSA', namedCurve: curve[0] }, false, ['verify']), d.cat(fit(x), fit(y)), der);
    } else return { ...r, why: 'This kind of signature can\'t be checked here.' };
    if (!ok) return { ...r, state: 'changed', why: 'The seal is not genuine.' };
    if (c + e < bytes.length) return { ...r, state: 'added', why: 'Something was added to the file after this seal.' };
    return { ...r, state: 'ok', why: 'Not changed since it was sealed.' };
  } catch (e) { return { ...r, why: 'This signature could not be read.' }; }
}

/** Every signature in a PDF: [{name, when, state: ok|changed|added|unknown, why, selfMade}] */
export async function checkSeals(bytes) {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false });
  const found = [];
  for (const [, o] of doc.context.enumerateIndirectObjects()) if (o instanceof PDFDict && o.has(PDFName.of('ByteRange')) && o.has(PDFName.of('Contents'))) found.push(o);
  return Promise.all(found.map((o) => checkOne(bytes, o)));
}
