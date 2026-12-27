package com.timidlly.openair.browser;

import android.os.Handler;
import android.os.Looper;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import org.mozilla.geckoview.GeckoPreferenceController;
import org.mozilla.geckoview.GeckoPreferenceController.SetGeckoPreference;

/**
 * Tor mode. The whole engine goes through the Tor that the Orbot app runs on this phone, and nothing goes around it: if Orbot stops, pages stop.
 * Normal tabs are closed while it is on and come back after it. The engine forgets these settings by itself at every start.
 */
final class Tor {
    static final String SPACE = "tor";
    static final int[] PORTS = { 9050, 9150 };
    private static final String NEED = "Tor isn't running on this phone. Open the Orbot app, start it, then try again. Orbot is free, from torproject.org or your app store.";
    private final App app;
    private final Handler main = new Handler(Looper.getMainLooper());
    private volatile boolean on;

    Tor(App app) { this.app = app; }

    boolean on() { return on; }

    static boolean onion(String uri) { return Links.host(uri).toLowerCase(java.util.Locale.ROOT).endsWith(".onion"); }

    /** Tor answers a web request on its port by saying that it is Tor. */
    static boolean speaks(int port) {
        try (Socket s = new Socket()) {
            s.connect(new InetSocketAddress("127.0.0.1", port), 1500);
            s.setSoTimeout(2500);
            s.getOutputStream().write("GET / HTTP/1.0\r\n\r\n".getBytes(StandardCharsets.US_ASCII));
            StringBuilder t = new StringBuilder();
            byte[] b = new byte[1024];
            for (int n; t.length() < 4000 && (n = s.getInputStream().read(b)) > 0; ) { t.append(new String(b, 0, n, StandardCharsets.ISO_8859_1)); if (t.toString().matches("(?is).*\\bTor\\b.*")) return true; }
        } catch (IOException e) { /* nothing there */ }
        return false;
    }

    private static List<SetGeckoPreference<?>> prefs(boolean tor, int port) {
        List<SetGeckoPreference<?>> l = new ArrayList<>();
        for (var e : settings(tor, port).entrySet()) l.add(Switches.is(e.getKey(), e.getValue()));
        return l;
    }

    private static Map<String, Object> settings(boolean tor, int port) {
        return Map.ofEntries(
            Map.entry("network.proxy.type", tor ? 1 : 5), Map.entry("network.proxy.socks", tor ? "127.0.0.1" : ""), Map.entry("network.proxy.socks_port", tor ? port : 0), Map.entry("network.proxy.socks_version", 5),
            Map.entry("network.proxy.socks5_remote_dns", true), Map.entry("network.proxy.failover_direct", !tor), Map.entry("network.proxy.allow_bypass", false), Map.entry("network.proxy.no_proxies_on", ""), Map.entry("network.proxy.allow_hijacking_localhost", tor),
            Map.entry("network.http.http3.enable", !tor), Map.entry("network.http.altsvc.enabled", !tor), Map.entry("network.dns.native_https_query", !tor), Map.entry("network.trr.mode", tor ? 5 : 0),
            Map.entry("media.peerconnection.enabled", !tor), Map.entry("privacy.resistFingerprinting", tor), Map.entry("dom.securecontext.allowlist_onions", tor),
            Map.entry("media.eme.enabled", !tor), Map.entry("media.hls.enabled", !tor)); // protected and streamed video can ask Android for data, around Tor
    }

    /** Turns it on. ready runs only after the engine has shown that every setting holds; the caller has closed all pages before. */
    void enter(Runnable closed, Runnable ready, Consumer<String> no) {
        new Thread(() -> {
            int port = 0;
            for (int p : PORTS) if (port == 0 && speaks(p)) port = p;
            int found = port;
            main.post(() -> {
                if (found == 0) { no.accept(NEED); return; }
                closed.run(); // first, while the normal tabs can still be saved
                on = true;
                app.switches.prefs(prefs(true, found));
                check(settings(true, found), ok -> { if (ok) ready.run(); else leave(() -> no.accept("Tor mode could not be made safe here, so it was not switched on.")); });
            });
        }, "tor").start();
    }

    private void check(Map<String, Object> want, Consumer<Boolean> then) {
        GeckoPreferenceController.getGeckoPrefs(new ArrayList<>(want.keySet())).accept(l -> {
            int right = 0;
            if (l != null) for (var p : l) if (want.get(p.pref).equals(p.getValue())) right++;
            boolean ok = right == want.size();
            main.post(() -> then.accept(ok));
        }, e -> main.post(() -> then.accept(false)));
    }

    /** Turns it off, after the caller has closed the Tor tabs. */
    void leave(Runnable then) {
        app.engine().getStorageController().clearDataForSessionContext(SPACE);
        app.switches.prefs(prefs(false, 0));
        check(settings(false, 0), ok -> { on = false; then.run(); });
    }
}
