package com.timidlly.openair.browser;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;
import java.util.zip.InflaterInputStream;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;

/** Sends exactly the text the person wrote in the Test lab, over its own connection. The list of allowed sites is checked before this is called. */
final class Raw {
    record Answer(int status, String why, List<String[]> headers, byte[] body, long ms) { }

    private static final int MAX = 5 << 20;

    private Raw() { }

    static Answer send(String raw, String target, boolean fix, boolean trust) throws IOException {
        URI u = URI.create(target);
        boolean secure = "https".equals(u.getScheme());
        if (u.getHost() == null || !secure && !"http".equals(u.getScheme())) throw new IOException("This address can't be used.");
        String t = raw.replace("\r\n", "\n").replace("\n", "\r\n");
        if (!t.contains("\r\n\r\n")) t = t.replaceFirst("(\r\n)*$", "\r\n\r\n");
        int i = t.indexOf("\r\n\r\n");
        String head = t.substring(0, i);
        byte[] body = t.substring(i + 4).getBytes(StandardCharsets.UTF_8);
        if (fix) {
            boolean has = head.matches("(?is).*\r\ncontent-length:.*");
            if (!head.matches("(?is).*\r\ntransfer-encoding:.*") && (body.length > 0 || has)) head = set(head, "Content-Length", String.valueOf(body.length));
            head = set(head, "Connection", "close");
            if (head.matches("(?is).*\r\naccept-encoding:[^\r]*(br|zstd).*")) head = set(head, "Accept-Encoding", "gzip, deflate"); // what this phone can unpack
        }
        String host = u.getHost().replaceAll("^\\[|\\]$", "");
        int port = u.getPort() > 0 ? u.getPort() : secure ? 443 : 80;
        long at = System.nanoTime();
        try (Socket plain = new Socket()) {
            plain.connect(new InetSocketAddress(host, port), 15000);
            plain.setSoTimeout(20000);
            Socket s = plain;
            if (secure) {
                SSLSocket x = (SSLSocket) (trust ? any() : SSLContext.getDefault()).getSocketFactory().createSocket(plain, host, port, true);
                if (!trust) { SSLParameters p = x.getSSLParameters(); p.setEndpointIdentificationAlgorithm("HTTPS"); x.setSSLParameters(p); }
                x.startHandshake();
                s = x;
            }
            s.getOutputStream().write((head + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
            s.getOutputStream().write(body);
            s.getOutputStream().flush();
            ByteArrayOutputStream got = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            InputStream in = s.getInputStream();
            boolean none = head.regionMatches(true, 0, "HEAD ", 0, 5);
            for (int n; ; ) {
                try { n = in.read(b); } catch (java.net.SocketTimeoutException e) { if (got.size() == 0) throw e; n = -1; } catch (IOException e) { if (got.size() == 0) throw e; n = -1; }
                if (n > 0) got.write(b, 0, n);
                Answer a = read(got.toByteArray(), n < 0 || got.size() > MAX, none, (System.nanoTime() - at) / 1000000);
                if (a != null) { if (got.size() == 0) throw new IOException("The site closed the connection without an answer."); return a; }
            }
        } catch (javax.net.ssl.SSLException e) { throw new IOException("The site's certificate isn't trusted. For your own test server, switch on \"Accept any certificate\"."); }
        catch (java.net.UnknownHostException e) { throw new IOException("There is no site with this name."); }
        catch (java.net.ConnectException e) { throw new IOException("Nothing answers at this address."); }
        catch (java.net.SocketTimeoutException e) { throw new IOException("No answer in time."); }
        catch (GeneralSecurityException e) { throw new IOException("This phone can't make that connection."); }
    }

    private static String set(String head, String name, String value) {
        Matcher m = Pattern.compile("(?im)^" + name + ":[^\r\n]*").matcher(head);
        return m.find() ? m.replaceFirst(Matcher.quoteReplacement(name + ": " + value)) : head + "\r\n" + name + ": " + value;
    }

    /** Only for a server the person says is their own test server. */
    private static SSLContext any() throws GeneralSecurityException {
        SSLContext c = SSLContext.getInstance("TLS");
        c.init(null, new TrustManager[] { new X509TrustManager() {
            @Override public void checkClientTrusted(X509Certificate[] a, String b) { }
            @Override public void checkServerTrusted(X509Certificate[] a, String b) { }
            @Override public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
        } }, new SecureRandom());
        return c;
    }

    private static int find(byte[] b, int from, String what) { byte[] w = what.getBytes(StandardCharsets.ISO_8859_1); out: for (int i = from; i <= b.length - w.length; i++) { for (int j = 0; j < w.length; j++) if (b[i + j] != w[j]) continue out; return i; } return -1; }

    /** Nothing while the answer isn't complete. */
    static Answer read(byte[] b, boolean closed, boolean none, long ms) {
        int i = find(b, 0, "\r\n\r\n");
        if (i < 0) return closed ? new Answer(0, "", List.of(), b, ms) : null;
        String[] lines = new String(b, 0, i, StandardCharsets.ISO_8859_1).split("\r\n");
        Matcher m = Pattern.compile("^HTTP/[\\d.]+ (\\d{3}) ?(.*)$").matcher(lines[0]);
        int status = m.matches() ? Integer.parseInt(m.group(1)) : 0;
        if (status >= 100 && status < 200 && status != 101) return read(Arrays.copyOfRange(b, i + 4, b.length), closed, none, ms);
        List<String[]> h = new ArrayList<>();
        String length = null, coded = "", how = "";
        for (int k = 1; k < lines.length; k++) {
            int c = lines[k].indexOf(':');
            if (c < 0) continue;
            String n = lines[k].substring(0, c), v = lines[k].substring(c + 1).trim();
            h.add(new String[] { n, v });
            switch (n.toLowerCase(Locale.ROOT)) { case "content-length" -> length = v; case "transfer-encoding" -> coded = v; case "content-encoding" -> how = v; default -> { } }
        }
        byte[] body = Arrays.copyOfRange(b, i + 4, b.length);
        if (none || status == 204 || status == 304) body = new byte[0];
        else if (coded.toLowerCase(Locale.ROOT).contains("chunked")) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            boolean end = false;
            for (int p = 0; ; ) {
                int e = find(body, p, "\r\n");
                if (e < 0) break;
                int n;
                try { n = Integer.parseInt(new String(body, p, e - p, StandardCharsets.ISO_8859_1).replaceFirst(";.*", "").trim(), 16); } catch (NumberFormatException x) { end = true; break; }
                if (n <= 0) { end = true; break; }
                if (body.length - e - 4 < n) break;
                o.write(body, e + 2, n);
                p = e + 4 + n;
            }
            if (!end && !closed) return null;
            body = o.toByteArray();
        } else if (length != null) {
            long n;
            try { n = Long.parseLong(length); } catch (NumberFormatException x) { n = body.length; }
            if (body.length < n && !closed) return null;
            body = Arrays.copyOf(body, (int) Math.max(0, Math.min(n, body.length)));
        } else if (!closed) return null;
        return new Answer(status, m.matches() ? m.group(2) : lines[0], h, unpack(body, how.toLowerCase(Locale.ROOT)), ms);
    }

    private static byte[] unpack(byte[] b, String how) {
        if (!how.matches("(x-)?gzip|deflate")) return b;
        try (InputStream in = how.equals("deflate") ? new InflaterInputStream(new ByteArrayInputStream(b)) : new GZIPInputStream(new ByteArrayInputStream(b))) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] x = new byte[16384];
            for (int n; (n = in.read(x)) > 0 && o.size() < MAX * 4; ) o.write(x, 0, n);
            return o.toByteArray();
        } catch (IOException e) { return b; }
    }
}
