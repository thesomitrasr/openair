package com.timidlly.openair.browser;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.math.BigInteger;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Opens web3 sites: ipfs:// and ipns:// addresses, and names ending in .eth. Every block of a file is checked against its
 * address, so the server that hands it over can't change it. The engine gets the checked files from inside the phone: each
 * site has its own address there (127.x.y.z), so that sites stay apart. The same rules as the desktop's web3.mjs.
 */
final class Web3 {
    /** What this needs from the app. */
    interface Outside {
        /** The person's yes to the two services. Waits for it. */
        boolean allowed();
        String files();
        String names();
        /** GET when body is null, else POST. */
        byte[] fetch(String url, String accept, String body) throws IOException;
        /** The TXT lines kept in the name system for a name. */
        List<String> txt(String name) throws IOException;
    }

    static final class Trouble extends IOException { final int status; Trouble(String m, int status) { super(m); this.status = status; } Trouble(String m) { this(m, 502); } }

    private static final String CLASH = "What came back is not what this address stands for, so it was not opened.";
    private static final int BLOCK = 4 << 20;
    private static final long MOST = 200L << 20;

    /* ---- addresses ---- */
    private static final String B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz", B32 = "abcdefghijklmnopqrstuvwxyz234567", B36 = "0123456789abcdefghijklmnopqrstuvwxyz";

    record Cid(int codec, int hash, byte[] digest, String text) { }

    private static byte[] unbase(String t, String a) throws Trouble {
        BigInteger n = BigInteger.ZERO, base = BigInteger.valueOf(a.length());
        int zeros = 0;
        while (zeros < t.length() && t.charAt(zeros) == a.charAt(0)) zeros++;
        for (char c : t.toCharArray()) { int i = a.indexOf(c); if (i < 0) throw new Trouble("This is not an IPFS address."); n = n.multiply(base).add(BigInteger.valueOf(i)); }
        byte[] b = n.signum() == 0 ? new byte[0] : n.toByteArray();
        int skip = b.length > 1 && b[0] == 0 ? 1 : 0;
        byte[] o = new byte[zeros + b.length - skip];
        System.arraycopy(b, skip, o, zeros, b.length - skip);
        return o;
    }

    private static byte[] un32(String t) throws Trouble {
        int b = 0, n = 0;
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        for (char c : t.toCharArray()) { int i = B32.indexOf(c); if (i < 0) throw new Trouble("This is not an IPFS address."); b = b << 5 | i; n += 5; if (n >= 8) { n -= 8; o.write(b >> n); b &= (1 << n) - 1; } }
        return o.toByteArray();
    }

    private static String to32(byte[] d) {
        int b = 0, n = 0;
        StringBuilder o = new StringBuilder();
        for (byte x : d) { b = b << 8 | x & 255; n += 8; while (n >= 5) { n -= 5; o.append(B32.charAt(b >> n & 31)); b &= (1 << n) - 1; } }
        if (n > 0) o.append(B32.charAt(b << 5 - n & 31));
        return o.toString();
    }

    /** Reads numbers and pieces from the front of some bytes. */
    private static final class In {
        final byte[] b;
        int i;
        In(byte[] b) { this.b = b; }
        boolean more() { return i < b.length; }
        long number() throws Trouble { long n = 0; for (int s = 0; ; s += 7) { if (i >= b.length || s > 56) throw new Trouble("Broken data"); int x = b[i++]; n |= (long) (x & 127) << s; if (x >= 0) return n; } }
        byte[] piece(long n) throws Trouble { if (n < 0 || n > b.length - i) throw new Trouble("Broken data"); byte[] o = Arrays.copyOfRange(b, i, i + (int) n); i += (int) n; return o; }
    }

    static Cid cid(String t) throws Trouble {
        if (t.matches("Qm[1-9A-HJ-NP-Za-km-z]{44}")) return cid(unbase(t, B58));
        if (t.matches("(12D3Koo|1)[1-9A-HJ-NP-Za-km-z]{40,}")) { byte[] m = unbase(t, B58), b = new byte[m.length + 2]; b[0] = 1; b[1] = 0x72; System.arraycopy(m, 0, b, 2, m.length); return cid(b); }
        if (t.length() > 200) throw new Trouble("This is not an IPFS address.");
        if (t.matches("(?i)b[a-z2-7]{5,}")) return cid(un32(t.substring(1).toLowerCase(Locale.ROOT)));
        if (t.matches("(?i)k[0-9a-z]{20,}")) return cid(unbase(t.substring(1).toLowerCase(Locale.ROOT), B36));
        if (t.matches("z[1-9A-HJ-NP-Za-km-z]{20,}")) return cid(unbase(t.substring(1), B58));
        throw new Trouble("This is not an IPFS address.");
    }

    static Cid cid(byte[] b) throws Trouble {
        if (b.length == 34 && b[0] == 0x12 && b[1] == 0x20) { byte[] c = new byte[36]; c[0] = 1; c[1] = 0x70; System.arraycopy(b, 0, c, 2, 34); b = c; }
        In in = new In(b);
        if (in.number() != 1) throw new Trouble("This kind of IPFS address isn't known.");
        int codec = (int) in.number(), hash = (int) in.number();
        byte[] d = in.piece(in.number());
        if (in.more()) throw new Trouble("This is not an IPFS address.");
        return new Cid(codec, hash, d, "b" + to32(b));
    }

    private static MessageDigest hash(String name) { try { return MessageDigest.getInstance(name); } catch (GeneralSecurityException e) { throw new IllegalStateException(e); } }

    static boolean right(Cid c, byte[] block) {
        return switch (c.hash) { case 0x12 -> Arrays.equals(hash("SHA-256").digest(block), c.digest); case 0x13 -> Arrays.equals(hash("SHA-512").digest(block), c.digest); case 0 -> Arrays.equals(c.digest, block); default -> false; };
    }

    /* ---- files made of blocks ---- */
    private record Link(byte[] cid, String name) { }

    private record Node(byte[] raw, List<Link> links, int type, byte[] data, int fanout) { }

    private static Node node(byte[] b) throws Trouble {
        List<Link> links = new ArrayList<>();
        byte[] inner = null, data = null;
        for (In in = new In(b); in.more(); ) {
            int k = (int) in.number();
            if ((k & 7) != 2) { in.number(); continue; }
            byte[] v = in.piece(in.number());
            if (k >> 3 == 1) inner = v;
            if (k >> 3 != 2) continue;
            byte[] to = null;
            String name = "";
            for (In l = new In(v); l.more(); ) { int x = (int) l.number(); if ((x & 7) == 0) { l.number(); continue; } if ((x & 7) != 2) throw new Trouble("Broken data"); byte[] p = l.piece(l.number()); if (x >> 3 == 1) to = p; if (x >> 3 == 2) name = new String(p, StandardCharsets.UTF_8); }
            if (to == null) throw new Trouble("Broken data");
            links.add(new Link(to, name));
        }
        int type = 0, fan = 256;
        if (inner != null) for (In in = new In(inner); in.more(); ) { int k = (int) in.number(); if ((k & 7) == 0) { long n = in.number(); if (k >> 3 == 1) type = (int) n; if (k >> 3 == 6) fan = (int) n; } else if ((k & 7) == 2) { byte[] v = in.piece(in.number()); if (k >> 3 == 2) data = v; } else throw new Trouble("Broken data"); }
        return new Node(null, links, type, data, fan);
    }

    private final Map<String, byte[]> kept = Collections.synchronizedMap(new LinkedHashMap<>(64, .75f, true) {
        long size;
        @Override public byte[] put(String k, byte[] v) { byte[] was = super.put(k, v); size += v.length - (was == null ? 0 : was.length); return was; }
        @Override protected boolean removeEldestEntry(Map.Entry<String, byte[]> e) { if (size < 48L << 20) return false; size -= e.getValue().length; return true; }
    });
    private final ExecutorService ahead = Executors.newFixedThreadPool(4), work = Executors.newCachedThreadPool();

    private byte[] block(Cid c) throws IOException {
        if (c.hash == 0) return c.digest;
        byte[] k = kept.get(c.text);
        if (k != null) return k;
        byte[] b = out.fetch(out.files() + "/ipfs/" + c.text + "?format=raw", "application/vnd.ipld.raw", null);
        if (b.length > BLOCK) throw new Trouble("This block is too large.");
        if (!right(c, b)) throw new Trouble(CLASH);
        kept.put(c.text, b);
        return b;
    }

    private Node open(Cid c) throws IOException {
        byte[] b = block(c);
        if (c.codec == 0x55) return new Node(b, List.of(), 0, null, 0);
        if (c.codec != 0x70) throw new Trouble("This kind of web3 data can't be shown yet.");
        return node(b);
    }

    private void write(Cid c, OutputStream to, long[] left, int deep) throws IOException {
        if (deep > 12) throw new Trouble("Broken data");
        Node n = open(c);
        if (n.raw == null && n.type != 0 && n.type != 2) throw new Trouble("This is not a file.");
        byte[] d = n.raw != null ? n.raw : n.data;
        if (d != null && d.length > 0) { if ((left[0] -= d.length) < 0) throw new Trouble("This file is larger than 200 MB."); to.write(d); }
        for (int i = 0; i < n.links.size(); i++) {
            for (Link l : n.links.subList(i + 1, Math.min(n.links.size(), i + 4))) { Cid x = cid(l.cid); if (x.hash != 0 && !kept.containsKey(x.text)) ahead.execute(() -> { try { block(x); } catch (IOException e) { /* asked for again when its turn comes */ } }); }
            write(cid(n.links.get(i).cid), to, left, deep + 1);
        }
    }

    private static int width(Node n) { return Math.max(1, Integer.toHexString(Math.max(1, n.fanout - 1)).length()); }

    private Link child(Node n, String name, int deep) throws IOException {
        if (deep > 12) throw new Trouble("Broken data");
        if (n.type == 1) { for (Link l : n.links) if (l.name.equals(name)) return l; return null; }
        if (n.type != 5) return null;
        int w = width(n);
        for (Link l : n.links) if (l.name.length() > w && l.name.substring(w).equals(name)) return l;
        for (Link l : n.links) if (l.name.length() == w) { Link x = child(open(cid(l.cid)), name, deep + 1); if (x != null) return x; }
        return null;
    }

    private void names(Node n, List<String> to, int deep) throws IOException {
        if (deep > 12 || to.size() > 5000) return;
        int w = n.type == 1 ? 0 : width(n);
        for (Link l : n.links) if (n.type == 1) to.add(l.name); else if (l.name.length() > w) to.add(l.name.substring(w)); else names(open(cid(l.cid)), to, deep + 1);
    }

    /** A file, or the names in a folder without a start page, or neither when the address needs a slash at its end. */
    private record Found(Cid file, String name, List<String> list) { }

    private Found find(Cid root, String path) throws IOException {
        Cid at = root;
        Node n = open(at);
        String name = "";
        for (String p : path.split("/")) {
            if (p.isEmpty()) continue;
            Link l = n.raw != null ? null : child(n, decode(p), 0);
            if (l == null) throw new Trouble("There is no " + decode(p) + " here.", 404);
            at = cid(l.cid);
            name = l.name;
            n = open(at);
        }
        if (n.raw != null || n.type != 1 && n.type != 5) return new Found(at, name, null);
        if (!path.endsWith("/")) return new Found(null, "", null);
        Link i = child(n, "index.html", 0);
        if (i != null) return new Found(cid(i.cid), "index.html", null);
        List<String> all = new ArrayList<>();
        names(n, all, 0);
        return new Found(null, "", all);
    }

    private static String decode(String p) { try { return URLDecoder.decode(p.replace("+", "%2B"), "UTF-8"); } catch (IllegalArgumentException | java.io.UnsupportedEncodingException e) { return p; } }

    /* ---- names ---- */
    private static final long[] RC = { 1L, 0x8082L, 0x800000000000808aL, 0x8000000080008000L, 0x808bL, 0x80000001L, 0x8000000080008081L, 0x8000000000008009L, 0x8aL, 0x88L, 0x80008009L, 0x8000000aL, 0x8000808bL, 0x800000000000008bL, 0x8000000000008089L, 0x8000000000008003L, 0x8000000000008002L, 0x8000000000000080L, 0x800aL, 0x800000008000000aL, 0x8000000080008081L, 0x8000000000008080L, 0x80000001L, 0x8000000080008008L };
    private static final int[] ROT = { 0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14 };

    static byte[] keccak256(byte[] d) {
        long[] s = new long[25], b = new long[25], c = new long[5];
        byte[] p = Arrays.copyOf(d, d.length + 136 - d.length % 136);
        p[d.length] ^= 1;
        p[p.length - 1] ^= (byte) 0x80;
        ByteBuffer in = ByteBuffer.wrap(p).order(ByteOrder.LITTLE_ENDIAN);
        for (int o = 0; o < p.length; o += 136) {
            for (int i = 0; i < 17; i++) s[i] ^= in.getLong(o + i * 8);
            for (long rc : RC) {
                for (int x = 0; x < 5; x++) c[x] = s[x] ^ s[x + 5] ^ s[x + 10] ^ s[x + 15] ^ s[x + 20];
                for (int x = 0; x < 5; x++) { long t = c[(x + 4) % 5] ^ Long.rotateLeft(c[(x + 1) % 5], 1); for (int y = 0; y < 25; y += 5) s[x + y] ^= t; }
                for (int x = 0; x < 5; x++) for (int y = 0; y < 5; y++) b[y + (2 * x + 3 * y) % 5 * 5] = Long.rotateLeft(s[x + 5 * y], ROT[x + 5 * y]);
                for (int i = 0; i < 25; i++) s[i] = b[i] ^ ~b[i - i % 5 + (i + 1) % 5] & b[i - i % 5 + (i + 2) % 5];
                s[0] ^= rc;
            }
        }
        ByteBuffer o = ByteBuffer.allocate(32).order(ByteOrder.LITTLE_ENDIAN);
        for (int i = 0; i < 4; i++) o.putLong(s[i]);
        return o.array();
    }

    static byte[] namehash(String n) {
        byte[] h = new byte[32];
        String[] l = n.split("\\.");
        for (int i = l.length - 1; i >= 0; i--) { byte[] j = Arrays.copyOf(h, 64); System.arraycopy(keccak256(l[i].getBytes(StandardCharsets.UTF_8)), 0, j, 32, 32); h = keccak256(j); }
        return h;
    }

    private static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(Character.forDigit(x >> 4 & 15, 16)).append(Character.forDigit(x & 15, 16)); return s.toString(); }

    private static byte[] unhex(String t) throws Trouble { if (t.length() % 2 != 0 || !t.matches("[0-9a-fA-F]*")) throw new Trouble("The name service gave a broken answer."); byte[] o = new byte[t.length() / 2]; for (int i = 0; i < o.length; i++) o[i] = (byte) Integer.parseInt(t.substring(2 * i, 2 * i + 2), 16); return o; }

    /** What an .eth name points to: the kind and the id. */
    static String[] content(byte[] b) throws Trouble {
        if (b.length > 2 && (b[0] & 255) == 0xe3 && b[1] == 1) return new String[] { "ipfs", cid(Arrays.copyOfRange(b, 2, b.length)).text };
        if (b.length > 2 && (b[0] & 255) == 0xe5 && b[1] == 1) { Cid c = cid(Arrays.copyOfRange(b, 2, b.length)); return new String[] { "ipns", c.codec != 0x72 && c.hash == 0 ? new String(c.digest, StandardCharsets.UTF_8) : c.text }; }
        throw new Trouble(b.length > 0 ? "This name points to a kind of site that can't be opened yet." : "This name has no website.", 404);
    }

    /** The signed note of an ipns name: the path it names. The signature is checked with the key inside the name. */
    static String record(Cid id, byte[] b, long now) throws Trouble {
        if (id.hash != 0 || id.digest.length != 36 || id.digest[0] != 8 || id.digest[1] != 1) throw new Trouble("This kind of ipns name can't be checked yet.");
        byte[] sign = null, data = null;
        for (In in = new In(b); in.more(); ) { int k = (int) in.number(); if ((k & 7) == 0) { in.number(); continue; } if ((k & 7) != 2) throw new Trouble("Broken record"); byte[] v = in.piece(in.number()); if (k >> 3 == 8) sign = v; if (k >> 3 == 9) data = v; }
        if (sign == null || data == null || !Curve.right(Arrays.copyOfRange(id.digest, 4, 36), join("ipns-signature:".getBytes(StandardCharsets.UTF_8), data), sign)) throw new Trouble(CLASH);
        if (!(cbor(new In(data), 0) instanceof Map<?, ?> m) || !(m.get("Value") instanceof byte[] value) || !(m.get("Validity") instanceof byte[] until)) throw new Trouble("Broken record");
        try { if (java.time.OffsetDateTime.parse(new String(until, StandardCharsets.UTF_8)).toInstant().toEpochMilli() < now) throw new Trouble("The address of this site is out of date. Its owner has to renew it."); } catch (java.time.DateTimeException e) { throw new Trouble("Broken record"); }
        return new String(value, StandardCharsets.UTF_8);
    }

    private static byte[] join(byte[]... all) { ByteArrayOutputStream o = new ByteArrayOutputStream(); for (byte[] b : all) o.write(b, 0, b.length); return o.toByteArray(); }

    private static Object cbor(In in, int deep) throws Trouble {
        if (deep > 4) throw new Trouble("Broken record");
        int h = in.piece(1)[0] & 255;
        long n = h & 31;
        if (n >= 24) { if (n > 27) throw new Trouble("Broken record"); n = new BigInteger(1, in.piece(1L << n - 24)).longValue(); }
        return switch (h >> 5) {
            case 0 -> n;
            case 2 -> in.piece(n);
            case 3 -> new String(in.piece(n), StandardCharsets.UTF_8);
            case 5 -> { Map<Object, Object> m = new LinkedHashMap<>(); if (n > 100) throw new Trouble("Broken record"); for (int i = 0; i < n; i++) { Object k = cbor(in, deep + 1); m.put(k, cbor(in, deep + 1)); } yield m; }
            default -> throw new Trouble("Broken record");
        };
    }

    /** The check of an Ed25519 signature. Android has its own only from version 13 on. */
    static final class Curve {
        private static final BigInteger P = BigInteger.ONE.shiftLeft(255).subtract(BigInteger.valueOf(19)), L = BigInteger.ONE.shiftLeft(252).add(new BigInteger("27742317777372353535851937790883648493")), TWO = BigInteger.valueOf(2),
            D = BigInteger.valueOf(-121665).multiply(BigInteger.valueOf(121666).modInverse(P)).mod(P), I = TWO.modPow(P.subtract(BigInteger.ONE).shiftRight(2), P);
        private static final BigInteger[] B = point(unhexed("5866666666666666666666666666666666666666666666666666666666666666"));

        private static byte[] unhexed(String t) { try { return unhex(t); } catch (Trouble e) { throw new IllegalStateException(e); } }

        private static BigInteger little(byte[] b) { byte[] r = new byte[b.length]; for (int i = 0; i < b.length; i++) r[i] = b[b.length - 1 - i]; return new BigInteger(1, r); }

        private static BigInteger[] point(byte[] b) {
            boolean odd = (b[31] & 128) != 0;
            byte[] c = b.clone();
            c[31] &= 127;
            BigInteger y = little(c), yy = y.multiply(y).mod(P), u = yy.subtract(BigInteger.ONE).mod(P), v = D.multiply(yy).add(BigInteger.ONE).mod(P), xx = u.multiply(v.modInverse(P)).mod(P);
            if (y.compareTo(P) >= 0) return null;
            BigInteger x = xx.modPow(P.add(BigInteger.valueOf(3)).shiftRight(3), P);
            if (!x.multiply(x).mod(P).equals(xx)) x = x.multiply(I).mod(P);
            if (!x.multiply(x).mod(P).equals(xx) || x.signum() == 0 && odd) return null;
            if (x.testBit(0) != odd) x = P.subtract(x);
            return new BigInteger[] { x, y, BigInteger.ONE, x.multiply(y).mod(P) };
        }

        private static BigInteger[] add(BigInteger[] p, BigInteger[] q) {
            BigInteger a = p[1].subtract(p[0]).multiply(q[1].subtract(q[0])).mod(P), b = p[1].add(p[0]).multiply(q[1].add(q[0])).mod(P), c = p[3].multiply(TWO).multiply(D).multiply(q[3]).mod(P), d = p[2].multiply(TWO).multiply(q[2]).mod(P), e = b.subtract(a), f = d.subtract(c), g = d.add(c), h = b.add(a);
            return new BigInteger[] { e.multiply(f).mod(P), g.multiply(h).mod(P), f.multiply(g).mod(P), e.multiply(h).mod(P) };
        }

        private static BigInteger[] times(BigInteger n, BigInteger[] p) { BigInteger[] r = { BigInteger.ZERO, BigInteger.ONE, BigInteger.ONE, BigInteger.ZERO }; for (int i = n.bitLength() - 1; i >= 0; i--) { r = add(r, r); if (n.testBit(i)) r = add(r, p); } return r; }

        static boolean right(byte[] key, byte[] text, byte[] sign) {
            if (sign.length != 64 || key.length != 32) return false;
            byte[] r = Arrays.copyOf(sign, 32);
            BigInteger s = little(Arrays.copyOfRange(sign, 32, 64));
            BigInteger[] a = point(key), rr = point(r);
            if (a == null || rr == null || s.compareTo(L) >= 0) return false;
            BigInteger h = little(hash("SHA-512").digest(join(r, key, text))).mod(L);
            BigInteger[] left = times(s, B), right = add(rr, times(h, a));
            return left[0].multiply(right[2]).subtract(right[0].multiply(left[2])).mod(P).signum() == 0 && left[1].multiply(right[2]).subtract(right[1].multiply(left[2])).mod(P).signum() == 0;
        }
    }

    private record Root(Cid cid, String path, long at) { }

    private final Map<String, Root> seen = new ConcurrentHashMap<>();

    void forget() { seen.clear(); }

    private byte[] call(String to, String data) throws IOException {
        String a = new String(out.fetch(out.names(), "application/json", "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"eth_call\",\"params\":[{\"to\":\"" + to + "\",\"data\":\"" + data + "\"},\"latest\"]}"), StandardCharsets.UTF_8);
        Matcher m = Pattern.compile("\"result\"\\s*:\\s*\"0x([0-9a-fA-F]*)\"").matcher(a);
        if (!m.find()) throw new Trouble("The name service answered with an error.");
        return unhex(m.group(1));
    }

    private static final Pattern PATH = Pattern.compile("^/(ipfs|ipns)/([^/]+)(/.*)?$");

    /** The ipfs address behind any name. */
    private Root root(String kind, String id, int deep) throws IOException {
        if (deep > 6) throw new Trouble("This name points in a circle.");
        if (kind.equals("ipfs")) return new Root(cid(id), "", 0);
        String k = kind + ":" + id;
        Root was = seen.get(k);
        long now = System.currentTimeMillis();
        if (was != null && now - was.at < 300000) return was;
        Root r;
        if (kind.equals("web3")) {
            String h = hex(namehash(id));
            byte[] a = call("0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e", "0x0178b8bf" + h);
            String who = a.length >= 32 ? hex(Arrays.copyOfRange(a, 12, 32)) : "";
            if (who.replace("0", "").isEmpty()) throw new Trouble("There is no site called " + id + ".", 404);
            byte[] x = call("0x" + who, "0xbc1c58d1" + h);
            if (x.length < 64) throw new Trouble("This name has no website.", 404);
            BigInteger n = new BigInteger(1, Arrays.copyOfRange(x, 32, 64));
            if (n.bitLength() > 16 || 64 + n.intValue() > x.length) throw new Trouble("The name service gave a broken answer.");
            String[] to = content(Arrays.copyOfRange(x, 64, 64 + n.intValue()));
            Root t = root(to[0], to[1], deep + 1);
            r = new Root(t.cid, t.path, now);
        } else {
            Cid c = null;
            try { c = cid(id); } catch (Trouble e) { /* the name of a normal site */ }
            String to = null;
            if (c != null) to = record(c, out.fetch(out.files() + "/ipns/" + c.text + "?format=ipns-record", "application/vnd.ipfs.ipns-record", null), now);
            else { for (String l : out.txt("_dnslink." + id)) if (l.startsWith("dnslink=")) { to = l.substring(8); break; } if (to == null) throw new Trouble("There is no web3 site called " + id + ".", 404); }
            Matcher m = PATH.matcher(to);
            if (!m.matches()) throw new Trouble("This name points to something else than a site.");
            Root t = root(m.group(1), m.group(2), deep + 1);
            r = new Root(t.cid, t.path + (m.group(3) == null ? "" : m.group(3).replaceFirst("/$", "")), now);
        }
        seen.put(k, r);
        return r;
    }

    /** Reads the answer of the name system for TXT lines. */
    static List<String> readTxt(byte[] b) throws Trouble {
        List<String> o = new ArrayList<>();
        In in = new In(b);
        ByteBuffer h = ByteBuffer.wrap(in.piece(12));
        int asks = h.getShort(4) & 0xffff, answers = h.getShort(6) & 0xffff;
        for (int i = 0; i < asks; i++) { name(in); in.piece(4); }
        for (int i = 0; i < answers; i++) {
            name(in);
            ByteBuffer r = ByteBuffer.wrap(in.piece(10));
            byte[] d = in.piece(r.getShort(8) & 0xffff);
            if (r.getShort(0) != 16) continue;
            ByteArrayOutputStream t = new ByteArrayOutputStream();
            for (In l = new In(d); l.more(); ) { byte[] p = l.piece(l.piece(1)[0] & 255); t.write(p, 0, p.length); }
            o.add(new String(t.toByteArray(), StandardCharsets.UTF_8));
        }
        return o;
    }

    private static void name(In in) throws Trouble { for (;;) { int n = in.piece(1)[0] & 255; if (n == 0) return; if (n >= 192) { in.piece(1); return; } in.piece(n); } }

    /* ---- what the person types, and what the engine opens ---- */
    private static final Pattern ETH = Pattern.compile("^(?:web3://|https?://)?((?:[\\p{L}\\p{N}_-]+\\.)+eth)(/\\S*)?$", Pattern.CASE_INSENSITIVE), ANY = Pattern.compile("^(?:(?:https?://[^/]+)?/)?(ipfs|ipns)(?:://|/)([^/?#\\s]+)([/?#]\\S*)?$", Pattern.CASE_INSENSITIVE);

    /** ipfs://…, ipns://… or web3://name.eth/…, or nothing when it is a normal address. */
    static String address(String t) {
        Matcher m = ETH.matcher(t);
        if (m.matches()) return "web3://" + m.group(1).toLowerCase(Locale.ROOT) + (m.group(2) == null ? "/" : m.group(2));
        m = ANY.matcher(t);
        if (!m.matches()) return "";
        String kind = m.group(1).toLowerCase(Locale.ROOT), id = m.group(2), rest = m.group(3) == null ? "/" : m.group(3).startsWith("/") ? m.group(3) : "/" + m.group(3);
        try { id = cid(id).text; } catch (Trouble e) { if (t.matches("(?i)https?:.*") || kind.equals("ipfs") || !id.contains(".")) return ""; id = id.toLowerCase(Locale.ROOT); }
        return kind + "://" + id + rest;
    }

    private record Site(String kind, String id, ServerSocket door) { }

    private final Outside out;
    private final byte[] salt;
    private final Map<String, Site> sites = new ConcurrentHashMap<>();
    final int port;

    /** salt: this phone's own secret, so that nobody can make a site that lands on another site's inner address. */
    Web3(Outside out, byte[] salt, int port) { this.out = out; this.salt = salt; this.port = port; }

    /** http://127.x.y.z:port/… for an address made by address(). */
    String inner(String shown) throws IOException {
        Matcher m = Pattern.compile("^(ipfs|ipns|web3)://([^/]+)(/.*)$").matcher(shown);
        if (!m.matches()) throw new Trouble("This is not a web3 address.");
        byte[] h = hash("SHA-256").digest(join(salt, (m.group(1) + ":" + m.group(2)).getBytes(StandardCharsets.UTF_8)));
        String ip = "127." + (1 + (h[0] & 255) % 254) + "." + (h[1] & 255) + "." + (1 + (h[2] & 255) % 254);
        synchronized (sites) {
            if (!sites.containsKey(ip)) {
                ServerSocket s = new ServerSocket();
                s.setReuseAddress(true);
                s.bind(new java.net.InetSocketAddress(InetAddress.getByName(ip), port), 50);
                Site site = new Site(m.group(1), m.group(2), s);
                sites.put(ip, site);
                work.execute(() -> { while (!s.isClosed()) try { Socket c = s.accept(); work.execute(() -> serve(c, ip, site)); } catch (IOException e) { return; } });
            }
        }
        return "http://" + ip + ":" + port + m.group(3);
    }

    /** The address people know, for one of the engine's. */
    String shown(String uri) {
        Matcher m = Pattern.compile("^http://(127\\.[\\d.]+):(\\d+)(/.*)?$").matcher(uri == null ? "" : uri);
        Site s = m.matches() && m.group(2).equals(String.valueOf(port)) ? sites.get(m.group(1)) : null;
        return s == null ? uri : s.kind + "://" + s.id + (m.group(3) == null ? "/" : m.group(3));
    }

    void close() { for (Site s : sites.values()) try { s.door.close(); } catch (IOException e) { /* closed */ } sites.clear(); }

    /* ---- the answer to the engine ---- */
    private static final Map<String, String> TYPES = Map.ofEntries(Map.entry("html", "text/html; charset=utf-8"), Map.entry("htm", "text/html; charset=utf-8"), Map.entry("css", "text/css; charset=utf-8"), Map.entry("js", "text/javascript; charset=utf-8"), Map.entry("mjs", "text/javascript; charset=utf-8"), Map.entry("json", "application/json"), Map.entry("svg", "image/svg+xml"), Map.entry("png", "image/png"), Map.entry("jpg", "image/jpeg"), Map.entry("jpeg", "image/jpeg"), Map.entry("gif", "image/gif"), Map.entry("webp", "image/webp"), Map.entry("avif", "image/avif"), Map.entry("ico", "image/x-icon"), Map.entry("woff2", "font/woff2"), Map.entry("woff", "font/woff"), Map.entry("ttf", "font/ttf"), Map.entry("wasm", "application/wasm"), Map.entry("mp4", "video/mp4"), Map.entry("webm", "video/webm"), Map.entry("mp3", "audio/mpeg"), Map.entry("pdf", "application/pdf"), Map.entry("txt", "text/plain; charset=utf-8"), Map.entry("md", "text/plain; charset=utf-8"), Map.entry("xml", "text/xml"));

    private static String type(String name, byte[] d) {
        String known = TYPES.get(name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT)), head = new String(d, 0, Math.min(d.length, 512), StandardCharsets.ISO_8859_1);
        if (known != null && name.contains(".")) return known;
        if (head.matches("(?is)\\s*(<!doctype html|<html).*")) return TYPES.get("html");
        return head.startsWith("\u0089P") ? "image/png" : head.startsWith("\u00ff\u00d8") ? "image/jpeg" : head.startsWith("%PDF") ? "application/pdf" : head.indexOf(0) >= 0 ? "application/octet-stream" : TYPES.get("txt");
    }

    private static String safe(String t) { StringBuilder s = new StringBuilder(); for (char c : t.toCharArray()) if ("&<>\"'".indexOf(c) >= 0) s.append("&#").append((int) c).append(';'); else s.append(c); return s.toString(); }

    private static String line(InputStream in, int[] left) throws IOException { StringBuilder s = new StringBuilder(); for (int c; (c = in.read()) != '\n'; ) { if (c < 0 || --left[0] < 0) throw new IOException("Broken request"); if (c != '\r') s.append((char) c); } return s.toString(); }

    private void serve(Socket c, String ip, Site site) {
        try (c) {
            c.setSoTimeout(20000);
            int[] left = { 65536 };
            InputStream in = new BufferedInputStream(c.getInputStream());
            String[] ask = line(in, left).split(" ");
            String host = "";
            for (String l; !(l = line(in, left)).isEmpty(); ) if (l.toLowerCase(Locale.ROOT).startsWith("host:")) host = l.substring(5).trim();
            OutputStream o = c.getOutputStream();
            if (ask.length != 3 || !ask[1].startsWith("/") || !host.equals(ip + ":" + port)) { plain(o, 400, "Not for you", ""); return; } // another name that leads here is a trick
            if (!ask[0].equals("GET") && !ask[0].equals("HEAD")) { plain(o, 405, "Not possible on a web3 site", ""); return; }
            answer(o, site, ask[1], ask[0].equals("HEAD"));
            c.shutdownOutput();
        } catch (IOException e) { /* the page went away */ }
    }

    private static void head(OutputStream o, int status, String... lines) throws IOException {
        o.write(("HTTP/1.1 " + status + " " + (status < 400 ? "OK" : "Error") + "\r\n" + String.join("\r\n", lines) + "\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.UTF_8));
    }

    private static void plain(OutputStream o, int status, String title, String body) throws IOException {
        byte[] b = ("<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><title>" + safe(title) + "</title><style>:root{color-scheme:light dark}body{font:18px/1.5 sans-serif;margin:14vh 24px}li{margin:10px 0}</style><h2>" + safe(title) + "</h2>" + body).getBytes(StandardCharsets.UTF_8);
        head(o, status, "Content-Type: text/html; charset=utf-8", "Content-Security-Policy: default-src 'none';style-src 'unsafe-inline'", "Cache-Control: no-store", "Content-Length: " + b.length);
        o.write(b);
    }

    private void answer(OutputStream o, Site site, String asked, boolean only) throws IOException {
        String path = asked.replaceFirst("[?#].*$", ""), more = asked.substring(path.length());
        boolean[] begun = { false };
        try {
            if (!out.allowed()) { plain(o, 403, "Not opened", "<p>You said no to the web3 services. Reload the page to be asked again.</p>"); return; }
            Root r = root(site.kind, site.id, 0);
            Found f = find(r.cid, r.path + path);
            if (f.list != null) {
                StringBuilder l = new StringBuilder("<ul>");
                for (String n : f.list) l.append("<li><a href=\"./").append(URLEncoder.encode(n, "UTF-8").replace("+", "%20")).append("\">").append(safe(n)).append("</a></li>");
                plain(o, 200, path.equals("/") ? site.id : decode(path), l + "</ul>");
                return;
            }
            if (f.file == null) { head(o, 302, "Location: " + path.replaceFirst("^/+", "/") + "/" + more, "Content-Length: 0"); return; }
            OutputStream body = new OutputStream() {
                @Override public void write(int b) throws IOException { write(new byte[] { (byte) b }, 0, 1); }
                @Override public void write(byte[] b, int at, int n) throws IOException {
                    if (n == 0) return;
                    if (!begun[0]) { begun[0] = true; head(o, 200, "Content-Type: " + type(f.name, Arrays.copyOfRange(b, at, at + Math.min(n, 512))), "X-Content-Type-Options: nosniff", site.kind.equals("ipfs") ? "Cache-Control: max-age=31536000, immutable" : "Cache-Control: max-age=300", "Transfer-Encoding: chunked"); }
                    if (only) return;
                    o.write((Integer.toHexString(n) + "\r\n").getBytes(StandardCharsets.US_ASCII));
                    o.write(b, at, n);
                    o.write("\r\n".getBytes(StandardCharsets.US_ASCII));
                }
            };
            write(f.file, body, new long[] { MOST }, 0);
            if (!begun[0]) head(o, 200, "Content-Type: " + type(f.name, new byte[0]), "Content-Length: 0"); else if (!only) o.write("0\r\n\r\n".getBytes(StandardCharsets.US_ASCII));
        } catch (Trouble e) { if (begun[0]) throw e; plain(o, e.status, "This web3 page didn't open", "<p>" + safe(e.getMessage()) + "</p>"); }
        catch (FileNotFoundException | java.net.UnknownHostException | java.net.SocketTimeoutException | java.net.ConnectException | javax.net.ssl.SSLException e) { if (begun[0]) throw e; plain(o, 502, "This web3 page didn't open", "<p>The web3 service can't be reached. Check your internet, or pick another service in Settings.</p>"); }
    }
}
