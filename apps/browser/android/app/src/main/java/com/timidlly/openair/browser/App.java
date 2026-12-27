package com.timidlly.openair.browser;

import android.app.Application;
import android.content.SharedPreferences;
import android.net.DnsResolver;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;
import org.mozilla.geckoview.ContentBlocking;
import org.mozilla.geckoview.GeckoRuntime;
import org.mozilla.geckoview.GeckoRuntimeSettings;

/** Holds the one engine of the app, set so that nobody follows the person until they allow it, and the parts that outlive the screen. */
public final class App extends Application {
    private GeckoRuntime engine;
    private volatile Web3 web3;
    SharedPreferences box;
    Bridge bridge;
    Switches switches;
    Tor tor;
    Vault vault;
    Plugins plugins;
    /** The screen, while there is one. */
    volatile MainActivity screen;

    @Override public void onCreate() {
        super.onCreate();
        box = getSharedPreferences("browser", MODE_PRIVATE);
        bridge = new Bridge(this);
        switches = new Switches(box);
        tor = new Tor(this);
        vault = new Vault(this);
        plugins = new Plugins(this);
    }

    /** Which of the people using this browser: nothing for the first. Each has their own tabs, sign-ins, history and passwords. */
    String person() { return box.getString("person", ""); }

    String key(String name) { return person().isEmpty() ? name : name + ":" + person(); }

    GeckoRuntime engine() {
        if (engine == null) {
            ContentBlocking.Settings blocking = new ContentBlocking.Settings.Builder()
                .enhancedTrackingProtectionCategory(ContentBlocking.EtpCategory.CUSTOM) // each part has its own switch
                .queryParameterStrippingStripList(Links.TAGS)
                .allowListBaselineTrackingProtection(true)
                .allowListConvenienceTrackingProtection(false)
                .safeBrowsing(ContentBlocking.SafeBrowsing.NONE) // it needs a Google key and asks Google; the app says it has no such warning
                .build();
            engine = GeckoRuntime.create(this, new GeckoRuntimeSettings.Builder()
                .contentBlocking(blocking)
                .allowInsecureConnections(GeckoRuntimeSettings.HTTPS_ONLY)
                .preferredColorScheme(GeckoRuntimeSettings.COLOR_SCHEME_SYSTEM)
                .loginAutofillEnabled(false) // a password goes in only when the person picks it
                .extensionsWebAPIEnabled(true) // the Add button on Mozilla's add-ons site
                .aboutConfigEnabled(false)
                .remoteDebuggingEnabled(false)
                .consoleOutput(false)
                .build());
            switches.start(engine, bridge);
            text();
            engine.setAutocompleteStorageDelegate(vault);
            bridge.start(engine);
            plugins.start();
            Edition.start(this);
        }
        return engine;
    }

    void text() {
        int p = box.getInt("text", 0); // 0: as the phone is set
        if (p == 0) engine.getSettings().setAutomaticFontSizeAdjustment(true); else engine.getSettings().setAutomaticFontSizeAdjustment(false).setFontSizeFactor(p / 100f).setFontInflationEnabled(false);
    }

    /* ---- web3 ---- */
    static final String FILES = "https://trustless-gateway.link", NAMES = "https://ethereum-rpc.publicnode.com";
    private volatile long yesUntil, noUntil;
    private final Object asking = new Object();

    /** Gives the engine's own address for a web3 one. */
    void web3(String address, Consumer<String> then, Consumer<String> no) {
        Handler main = new Handler(Looper.getMainLooper());
        new Thread(() -> {
            String inner = null, bad = null;
            try { inner = web3().inner(address); } catch (IOException | RuntimeException e) { bad = e instanceof Web3.Trouble ? e.getMessage() : "Web3 sites can't be opened right now."; }
            String ok = inner, wrong = bad;
            main.post(() -> { if (ok != null) { switches.web3(web3.port); then.accept(ok); } else no.accept(wrong); });
        }, "web3").start();
    }

    /** The address people know, when the engine's is one of ours. */
    String shown(String uri) { Web3 w = web3; return uri == null ? "" : w == null ? uri : w.shown(uri); }

    void web3Changed() { yesUntil = noUntil = 0; if (web3 != null) web3.forget(); }

    private synchronized Web3 web3() {
        if (web3 != null) return web3;
        SecureRandom r = new SecureRandom();
        byte[] salt = Base64.decode(box.getString("web3:salt", ""), Base64.NO_WRAP);
        int port = box.getInt("web3:port", 0);
        if (salt.length != 32 || port == 0) { salt = new byte[32]; r.nextBytes(salt); port = 20000 + r.nextInt(12000); box.edit().putString("web3:salt", Base64.encodeToString(salt, Base64.NO_WRAP)).putInt("web3:port", port).apply(); }
        try (java.net.ServerSocket s = new java.net.ServerSocket()) { s.setReuseAddress(true); s.bind(new java.net.InetSocketAddress("127.0.0.1", port)); } catch (IOException e) { port = 20000 + r.nextInt(12000); box.edit().putInt("web3:port", port).apply(); } // another app has it
        web3 = new Web3(new Web3.Outside() {
            @Override public boolean allowed() { return App.this.allowed(); }
            @Override public String files() { return box.getString("web3:files", FILES); }
            @Override public String names() { return box.getString("web3:names", NAMES); }
            @Override public byte[] fetch(String url, String accept, String body) throws IOException { return App.this.fetch(url, accept, body); }
            @Override public List<String> txt(String name) throws IOException { return App.this.txt(name); }
        }, salt, port);
        return web3;
    }

    private boolean allowed() {
        if (tor.on()) return false;
        synchronized (asking) {
            long now = System.currentTimeMillis();
            if (box.getBoolean("web3:ok", false) || now < yesUntil) return true;
            MainActivity at = screen;
            if (at == null || now < noUntil) return false;
            CountDownLatch wait = new CountDownLatch(1);
            int[] said = { 0 };
            at.runOnUiThread(() -> at.menus.web3Ask(n -> { said[0] = n; wait.countDown(); }));
            try { wait.await(2, TimeUnit.MINUTES); } catch (InterruptedException e) { return false; }
            if (said[0] == 2) box.edit().putBoolean("web3:ok", true).apply();
            if (said[0] == 1) yesUntil = System.currentTimeMillis() + 3600000;
            if (said[0] == 0) noUntil = System.currentTimeMillis() + 4000; // the rest of the same page isn't asked about again
            return said[0] > 0;
        }
    }

    private byte[] fetch(String url, String accept, String body) throws IOException {
        if (tor.on()) throw new IOException("Off in Tor mode");
        URI u = URI.create(url);
        if (!"https".equals(u.getScheme()) && !Links.home(url)) throw new Web3.Trouble("This address has to start with https.");
        HttpURLConnection c = (HttpURLConnection) u.toURL().openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setRequestProperty("Accept", accept);
        c.setRequestProperty("User-Agent", "Mozilla/5.0"); // not the phone's model
        try {
            if (body != null) { c.setDoOutput(true); c.setRequestProperty("Content-Type", "application/json"); try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); } }
            int code = c.getResponseCode();
            if (code != 200) throw new Web3.Trouble("The web3 service answered with an error (" + code + ").");
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                byte[] b = new byte[16384];
                for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > 5 << 20) throw new Web3.Trouble("This block is too large."); }
                return o.toByteArray();
            }
        } finally { c.disconnect(); }
    }

    private List<String> txt(String name) throws IOException {
        if (Build.VERSION.SDK_INT < 29) throw new Web3.Trouble("Names like this one need Android 10 or newer.");
        CountDownLatch wait = new CountDownLatch(1);
        byte[][] got = { null };
        DnsResolver.getInstance().rawQuery(null, name, DnsResolver.CLASS_IN, 16, DnsResolver.FLAG_EMPTY, Runnable::run, null, new DnsResolver.Callback<byte[]>() {
            @Override public void onAnswer(byte[] a, int code) { got[0] = a; wait.countDown(); }
            @Override public void onError(DnsResolver.DnsException e) { wait.countDown(); }
        });
        try { wait.await(15, TimeUnit.SECONDS); } catch (InterruptedException e) { return List.of(); }
        return got[0] == null ? List.of() : Web3.readTxt(got[0]);
    }
}
