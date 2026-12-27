package com.timidlly.openair.browser;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.os.Handler;
import android.os.Looper;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.mozilla.geckoview.GeckoRuntime;
import org.mozilla.geckoview.WebExtension;

/** The line between the app and its own part inside the engine (assets/openair), which works in pages: switches, developer tools, Test lab. */
final class Bridge implements WebExtension.MessageDelegate, WebExtension.PortDelegate {
    static final String ID = "inside@browser.openair.timidlly.com";
    private final App app;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Map<Integer, Consumer<Object>> yes = new HashMap<>();
    private final Map<Integer, Consumer<String>> no = new HashMap<>();
    private List<Runnable> first = new ArrayList<>();
    private WebExtension.Port port;
    private JSONObject config = new JSONObject();
    private int next = 1;
    WebExtension inside;

    Bridge(App app) { this.app = app; }

    void start(GeckoRuntime engine) {
        var c = engine.getWebExtensionController();
        main.postDelayed(this::go, 4000); // a page is never held back for longer
        c.ensureBuiltIn("resource://android/assets/openair/", ID).accept(x -> {
            if (x == null) { go(); return; }
            inside = x;
            x.setMessageDelegate(this, "app");
            if (!x.metaData.allowedInPrivateBrowsing) c.setAllowedInPrivateBrowsing(x, true).accept(y -> { if (y != null) { inside = y; y.setMessageDelegate(this, "app"); } }, y -> { });
        }, e -> go());
    }

    private void go() { List<Runnable> l = first; first = null; if (l != null) for (Runnable r : l) r.run(); }

    /** Runs now, or when the switches hold in pages. Until then no page is opened. */
    void when(Runnable r) { if (first == null) r.run(); else first.add(r); }

    void config(JSONObject c) { config = c; if (port != null) tell("config", c); }

    /** As one text, because the engine can't carry mixed lists. */
    private void post(JSONObject m) throws JSONException { port.postMessage(new JSONObject().put("j", m.toString())); }

    private void tell(String name, JSONObject data) { try { post(new JSONObject().put("name", name).put("data", data)); } catch (JSONException e) { throw new IllegalStateException(e); } }

    void ask(String name, JSONObject data, Consumer<Object> then, Consumer<String> bad) {
        if (port == null) { bad.accept("This part of the browser isn't ready. Try again."); return; }
        int id = next++;
        yes.put(id, then);
        no.put(id, bad);
        try { post(new JSONObject().put("id", id).put("name", name).put("data", data)); } catch (JSONException e) { throw new IllegalStateException(e); }
    }

    @Override public void onConnect(WebExtension.Port p) {
        if (p.sender.environmentType != WebExtension.MessageSender.ENV_TYPE_EXTENSION || !p.sender.webExtension.id.equals(ID)) { p.disconnect(); return; }
        port = p;
        p.setDelegate(this);
        tell("config", config);
        go();
    }

    @Override public void onDisconnect(WebExtension.Port p) {
        if (p != port) return;
        port = null;
        List<Consumer<String>> l = new ArrayList<>(no.values());
        yes.clear();
        no.clear();
        for (var n : l) n.accept("This part of the browser started again. Try once more.");
    }

    @Override public void onPortMessage(Object o, WebExtension.Port p) {
        if (!(o instanceof JSONObject box) || p != port) return;
        JSONObject m;
        try { m = new JSONObject(box.optString("j")); } catch (JSONException e) { return; }
        if (m.has("re")) {
            int id = m.optInt("re");
            var y = yes.remove(id);
            var n = no.remove(id);
            if (m.has("no")) { if (n != null) n.accept(m.optString("no")); } else if (y != null) y.accept(m.opt("ok"));
            return;
        }
        JSONObject d = m.optJSONObject("data");
        if (d == null) d = new JSONObject();
        if (!m.has("id")) { if ("stopped".equals(m.optString("name")) && app.screen != null) app.screen.stopped(d.optString("at"), d.optString("host")); return; }
        int id = m.optInt("id");
        JSONObject data = d;
        String name = m.optString("name");
        if (name.equals("copy")) { app.getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("", data.optString("text"))); answer(id, true, null); return; }
        new Thread(() -> {
            Object ok = null;
            String bad = null;
            try { ok = work(name, data); } catch (IOException | JSONException | GeneralSecurityException | RuntimeException e) { bad = e.getMessage() == null ? "That didn't work." : e.getMessage(); }
            Object done = ok;
            String wrong = bad;
            main.post(() -> answer(id, done, wrong));
        }, "inside").start();
    }

    private void answer(int id, Object ok, String bad) {
        if (port == null) return;
        try { post(bad == null ? new JSONObject().put("re", id).put("ok", ok) : new JSONObject().put("re", id).put("no", bad)); } catch (JSONException e) { throw new IllegalStateException(e); }
    }

    private Object work(String name, JSONObject d) throws IOException, JSONException, GeneralSecurityException {
        switch (name) {
            case "send" -> {
                if (app.tor.on()) throw new IOException("The Test lab is off in Tor mode.");
                Raw.Answer a = Raw.send(d.optString("raw"), d.optString("target"), d.optBoolean("fix", true), d.optBoolean("trust"));
                JSONArray h = new JSONArray();
                for (String[] x : a.headers()) h.put(new JSONArray().put(x[0]).put(x[1]));
                return new JSONObject().put("status", a.status()).put("why", a.why()).put("headers", h).put("ms", a.ms()).put("size", a.body().length).put("body", new String(a.body(), 0, Math.min(a.body().length, 2 << 20), StandardCharsets.UTF_8));
            }
            case "hash" -> {
                String k = d.optString("kind");
                if (!Set.of("MD5", "SHA-1", "SHA-256").contains(k)) throw new IOException("Not known");
                StringBuilder s = new StringBuilder();
                for (byte b : MessageDigest.getInstance(k).digest(d.optString("text").getBytes(StandardCharsets.UTF_8))) s.append(String.format("%02x", b));
                return s.toString();
            }
            case "save" -> {
                String file = d.optString("name").replaceAll("[^\\w. -]", "_");
                Downloads.save(app, new ByteArrayInputStream(d.optString("text").getBytes(StandardCharsets.UTF_8)), file.isEmpty() ? "file.txt" : file, "text/plain");
                return true;
            }
            default -> throw new IOException("Not known");
        }
    }
}
