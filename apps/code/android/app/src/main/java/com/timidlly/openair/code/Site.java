package com.timidlly.openair.code;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/**
 * Serves the editor to the app's own window, on this phone only. Another app on the phone can reach the port, so everything but the
 * editor's own program files asks for the key, which only our window gets. Plain Java, so it is tested on a computer.
 */
final class Site implements Closeable {
    interface Assets { InputStream open(String path) throws IOException; }
    interface Phone { JSONObject about() throws JSONException; void askAllFiles(); }
    private static final class Req { String method, path; Map<String, String> q = new HashMap<>(), h = new HashMap<>(); byte[] body = new byte[0]; }
    private final Assets assets; private final Folders folders; private final Ai ai; private final Phone phone; private final String key; private final ServerSocket socket;
    private final ExecutorService pool = Executors.newCachedThreadPool(r -> { Thread t = new Thread(r, "site"); t.setDaemon(true); return t; });
    Site(Assets assets, Folders folders, Ai ai, Phone phone, String key, int... ports) throws IOException {
        this.assets = assets; this.folders = folders; this.ai = ai; this.phone = phone; this.key = key; ServerSocket s = null;
        for (int p : ports) try { s = new ServerSocket(p, 64, InetAddress.getByName("127.0.0.1")); break; } catch (BindException e) { /* in use, try the next */ }
        if (s == null) throw new IOException("No free port on this phone"); socket = s;
        pool.execute(() -> { while (!socket.isClosed()) try { Socket c = socket.accept(); pool.execute(() -> serve(c)); } catch (IOException e) { if (socket.isClosed()) return; } });
    }
    String home() { return "http://127.0.0.1:" + socket.getLocalPort(); }
    String start() { return home() + "/?k=" + key; }
    @Override public void close() throws IOException { socket.close(); pool.shutdownNow(); }

    private void serve(Socket c) {
        try (Socket s = c) {
            s.setSoTimeout(30000); s.setTcpNoDelay(true); InputStream in = new BufferedInputStream(s.getInputStream(), 32768); OutputStream out = new BufferedOutputStream(s.getOutputStream(), 65536);
            for (Req r; (r = read(in)) != null; ) { boolean stay; try { stay = answer(r, out); } catch (Folders.No e) { stay = say(out, e.status, "text/plain; charset=utf-8", e.getMessage().getBytes(StandardCharsets.UTF_8)); } catch (JSONException | IllegalArgumentException e) { stay = say(out, 400, "text/plain", "Not understood".getBytes()); } out.flush(); if (!stay) return; }
        } catch (IOException e) { /* the window went away */ }
    }
    private static Req read(InputStream in) throws IOException {
        String l = line(in); if (l == null || l.isEmpty()) return null; String[] a = l.split(" "); if (a.length != 3) return null; Req r = new Req(); r.method = a[0]; int i = a[1].indexOf('?');
        try { r.path = URLDecoder.decode((i < 0 ? a[1] : a[1].substring(0, i)).replace("+", "%2B"), "UTF-8"); if (i >= 0) for (String kv : a[1].substring(i + 1).split("&")) { int e = kv.indexOf('='); if (e > 0) r.q.put(URLDecoder.decode(kv.substring(0, e), "UTF-8"), URLDecoder.decode(kv.substring(e + 1), "UTF-8")); } } catch (IllegalArgumentException e) { return null; }
        for (int n = 0; (l = line(in)) != null && !l.isEmpty(); n++) { if (n > 100) return null; int e = l.indexOf(':'); if (e > 0) r.h.put(l.substring(0, e).toLowerCase(Locale.ROOT), l.substring(e + 1).trim()); }
        String len = r.h.get("content-length"); if (len != null) { long n; try { n = Long.parseLong(len); } catch (NumberFormatException e) { return null; } if (n < 0 || n > 80L << 20) return null; r.body = new byte[(int) n]; for (int at = 0, k; at < n; at += k) if ((k = in.read(r.body, at, (int) n - at)) < 0) return null; }
        return r;
    }
    private static String line(InputStream in) throws IOException { StringBuilder b = new StringBuilder(); for (int c; (c = in.read()) != '\n'; ) { if (c < 0) return b.length() == 0 ? null : b.toString(); if (b.length() > 16384) throw new IOException("too long"); if (c != '\r') b.append((char) c); } return b.toString(); }
    static byte[] all(InputStream in, int max) throws IOException { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > max) throw new IOException("too large"); } return o.toByteArray(); }

    private boolean say(OutputStream o, int status, String type, byte[] body, String... more) throws IOException {
        StringBuilder h = new StringBuilder("HTTP/1.1 " + status + " " + (status == 200 ? "OK" : "No") + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length + "\r\nX-Content-Type-Options: nosniff\r\n"); for (String m : more) h.append(m).append("\r\n"); if (!h.toString().contains("Cache-Control")) h.append("Cache-Control: no-store\r\n");
        o.write(h.append("\r\n").toString().getBytes(StandardCharsets.ISO_8859_1)); o.write(body); return true;
    }
    private static boolean same(String a, String b) { return a != null && java.security.MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8)); }
    private boolean answer(Req r, OutputStream o) throws IOException, JSONException {
        String host = String.valueOf(r.h.get("host")), port = ":" + socket.getLocalPort(); boolean main = host.equals("127.0.0.1" + port), frame = host.endsWith(".localhost" + port);
        if (!main && !frame) return say(o, 403, "text/plain", "Not here".getBytes());
        String cookie = ""; for (String c : String.valueOf(r.h.get("cookie")).split("; *")) if (c.startsWith("openair-key=")) cookie = c.substring(12);
        if (r.path.equals("/") && main && same(r.q.get("k"), key)) return say(o, 302, "text/plain", new byte[0], "Location: /", "Set-Cookie: openair-key=" + key + "; Path=/; HttpOnly; SameSite=Strict");
        if (r.method.equals("GET") && r.path.matches("/(out|extensions)/.+")) return asset(r, o); // the editor's own program files, which previews in their own frames load too; nothing of the person's is in them
        if (!main || !same(cookie, key)) return say(o, 403, "text/plain", "Not here".getBytes());
        // A page elsewhere can't use the phone's files even if the cookie were sent: anything that isn't a plain page load must come from our own page.
        if (r.path.matches("/(fs|ai|phone)(/.*)?")) { String from = r.h.get("origin"); if (!"1".equals(r.h.get("x-openair")) || from != null && !from.equals(home())) return say(o, 403, "text/plain", "Not here".getBytes()); return work(r, o); }
        if (r.method.equals("HEAD")) { ByteArrayOutputStream b = new ByteArrayOutputStream(); asset(r, b); String t = b.toString("ISO-8859-1"); o.write(b.toByteArray(), 0, t.indexOf("\r\n\r\n") + 4); return true; }
        return r.method.equals("GET") ? asset(r, o) : say(o, 405, "text/plain", new byte[0]);
    }
    private static final Map<String, String> TYPES = new HashMap<>(); static { String[] t = { "html", "text/html; charset=utf-8", "js", "text/javascript", "mjs", "text/javascript", "css", "text/css", "json", "application/json", "svg", "image/svg+xml", "png", "image/png", "ico", "image/x-icon", "ttf", "font/ttf", "woff", "font/woff", "woff2", "font/woff2", "wasm", "application/wasm" }; for (int i = 0; i < t.length; i += 2) TYPES.put(t[i], t[i + 1]); }
    private boolean asset(Req r, OutputStream o) throws IOException {
        String p = r.path.equals("/") ? "/index.html" : r.path; if (p.contains("..") || p.contains("\\")) return say(o, 404, "text/plain", new byte[0]);
        byte[] b; try (InputStream in = assets.open(p.substring(1))) { b = all(in, 80 << 20); } catch (IOException e) { return say(o, 404, "text/plain", "Not found".getBytes()); }
        String type = TYPES.get(p.substring(p.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT)); List<String> more = new ArrayList<>(); more.add(p.startsWith("/out/") ? "Cache-Control: private, max-age=3600" : "Cache-Control: no-cache"); if (p.startsWith("/out/") || p.startsWith("/extensions/")) more.add("Access-Control-Allow-Origin: *"); if (p.endsWith("/service-worker.js")) more.add("Service-Worker-Allowed: /"); if (p.equals("/index.html")) more.add("Content-Security-Policy: frame-ancestors 'self'");
        return say(o, 200, type == null ? "application/octet-stream" : type, b, more.toArray(new String[0]));
    }
    private boolean json(OutputStream o, Object v) throws IOException { return say(o, 200, "application/json", v.toString().getBytes(StandardCharsets.UTF_8)); }
    private static JSONObject stat(File f) throws JSONException { return new JSONObject().put("name", f.getName()).put("dir", f.isDirectory()).put("size", f.length()).put("time", f.lastModified()); }

    private boolean work(Req r, OutputStream o) throws IOException, JSONException {
        String at = r.q.get("path"); boolean post = r.method.equals("POST");
        switch (r.path) {
            case "/phone": return json(o, phone.about().put("folders", new JSONArray(folders.names())));
            case "/phone/all-files": if (post) phone.askAllFiles(); return json(o, new JSONObject());
            case "/fs/stat": { if ("/".equals(at)) return json(o, new JSONObject().put("name", "").put("dir", true).put("size", 0).put("time", 0)); File f = folders.at(at); if (!f.exists()) throw new Folders.No(404, "Not there"); return json(o, stat(f)); }
            case "/fs/list": { JSONArray a = new JSONArray(); if ("/".equals(at)) { for (String n : folders.names()) a.put(new JSONObject().put("name", n).put("dir", true)); return json(o, a); } File f = folders.at(at); File[] in = f.listFiles(); if (in == null) throw new Folders.No(f.exists() ? 409 : 404, "Not a folder"); for (File x : in) if (!x.getName().endsWith(".openair-new")) a.put(stat(x)); return json(o, a); }
            case "/fs/read": return say(o, 200, "application/octet-stream", Folders.read(folders.at(at)));
            case "/fs/write": if (!post) break; Folders.write(folders.at(at), r.body, "1".equals(r.q.get("create")), "1".equals(r.q.get("over"))); return json(o, new JSONObject());
            case "/fs/mkdir": { if (!post) break; File f = folders.at(at); if (f.exists()) throw new Folders.No(412, "Already there"); if (!f.mkdirs()) throw new IOException("Could not make the folder"); return json(o, new JSONObject()); }
            case "/fs/remove": { if (!post) break; if (folders.isTop(at)) throw new Folders.No(403, "That whole folder can't be deleted here."); File f = folders.at(at); File[] in = f.listFiles(); if (in != null && in.length > 0 && !Folders.link(f) && !"1".equals(r.q.get("all"))) throw new Folders.No(409, "The folder isn't empty."); Folders.remove(f); return json(o, new JSONObject()); }
            case "/fs/move": { if (!post) break; String to = r.q.get("to"); if (folders.isTop(at) || folders.isTop(to)) throw new Folders.No(403, "That folder can't be moved."); File a = folders.at(at), b = folders.at(to); if (!a.exists()) throw new Folders.No(404, "Not there"); boolean sameFile = a.getCanonicalPath().equalsIgnoreCase(b.getCanonicalPath()); if (b.exists() && !sameFile) { if (!"1".equals(r.q.get("over"))) throw new Folders.No(412, "Already there"); Folders.remove(b); } if (!a.renameTo(b)) throw new Folders.No(409, "It can't be moved between these folders. Copy it, then delete the old one."); return json(o, new JSONObject()); }
            case "/fs/find": return find(at, new JSONObject(new String(r.body, StandardCharsets.UTF_8)), o);
            case "/ai": return post ? think(new JSONObject(new String(r.body, StandardCharsets.UTF_8)), o) : json(o, ai.info());
            case "/ai/set": if (post) ai.set(new JSONObject(new String(r.body, StandardCharsets.UTF_8))); return json(o, ai.info());
            default:
        }
        return say(o, 404, "text/plain", new byte[0]);
    }
    /** {names: "part"} lists files by name. {text, regex, exact, word} looks inside them. */
    private boolean find(String at, JSONObject q, OutputStream o) throws IOException, JSONException {
        JSONArray a = new JSONArray(); int max = Math.min(q.optInt("max", 2000), 5000); File top = folders.at(at); String base = at.endsWith("/") ? at.substring(0, at.length() - 1) : at;
        if (q.has("names")) { String want = q.getString("names").toLowerCase(Locale.ROOT); Folders.walk(base, top, 0, (p, f) -> { String n = p.substring(base.length()).toLowerCase(Locale.ROOT); int i = 0; for (int k = 0; k < n.length() && i < want.length(); k++) if (n.charAt(k) == want.charAt(i)) i++; if (i == want.length()) a.put(p); return a.length() < max; }); return json(o, a); }
        String w = q.getString("text"); java.util.regex.Pattern re; try { String x = q.optBoolean("regex") ? w : java.util.regex.Pattern.quote(w); if (q.optBoolean("word")) x = "\\b(?:" + x + ")\\b"; re = java.util.regex.Pattern.compile(x, q.optBoolean("exact") ? 0 : java.util.regex.Pattern.CASE_INSENSITIVE | java.util.regex.Pattern.UNICODE_CASE); } catch (java.util.regex.PatternSyntaxException e) { throw new Folders.No(400, "That search pattern isn't complete."); }
        final long end = System.currentTimeMillis() + 20000;
        Folders.walk(base, top, 0, (p, f) -> {
            if (f.length() > 2 << 20) return true; byte[] b = Folders.read(f); for (int i = 0; i < Math.min(b.length, 8000); i++) if (b[i] == 0) return true; // not text
            String[] ls = new String(b, StandardCharsets.UTF_8).split("\n", -1); for (int i = 0; i < ls.length; i++) { String l = ls[i].length() > 2000 ? ls[i].substring(0, 2000) : ls[i]; java.util.regex.Matcher m = re.matcher(l); while (m.find()) { if (m.end() == m.start()) break; try { a.put(new JSONObject().put("path", p).put("line", i).put("from", m.start()).put("to", m.end()).put("text", l)); } catch (JSONException e) { return false; } if (a.length() >= max) return false; } }
            return System.currentTimeMillis() < end;
        });
        return json(o, a);
    }
    /** The answer comes in lines, as from TheOpenAir Hub: {"text"} for each piece, then {"done"} or {"error"}. The connection closes at the end. */
    private boolean think(JSONObject q, OutputStream o) throws IOException, JSONException {
        o.write("HTTP/1.1 200 OK\r\nContent-Type: application/x-ndjson\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n".getBytes(StandardCharsets.ISO_8859_1)); o.flush(); StringBuilder all = new StringBuilder(); JSONObject end = new JSONObject();
        try { ai.run(q, t -> { all.append(t); try { o.write((new JSONObject().put("text", t) + "\n").getBytes(StandardCharsets.UTF_8)); } catch (JSONException e) { throw new IOException(e); } o.flush(); }); end.put("done", all.toString()); } catch (Ai.No e) { end.put("error", e.getMessage()); }
        o.write((end + "\n").getBytes(StandardCharsets.UTF_8)); return false;
    }
}
