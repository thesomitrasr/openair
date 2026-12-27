package com.timidlly.openair.browser;

import android.Manifest;
import android.app.Activity;
import android.app.Dialog;
import android.app.KeyguardManager;
import android.app.role.RoleManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.mozilla.geckoview.AllowOrDeny;
import org.mozilla.geckoview.ContentBlocking;
import org.mozilla.geckoview.GeckoResult;
import org.mozilla.geckoview.GeckoRuntime;
import org.mozilla.geckoview.GeckoRuntimeSettings;
import org.mozilla.geckoview.GeckoSession;
import org.mozilla.geckoview.GeckoSession.PermissionDelegate.ContentPermission;
import org.mozilla.geckoview.GeckoSessionSettings;
import org.mozilla.geckoview.GeckoView;
import org.mozilla.geckoview.TranslationsController;
import org.mozilla.geckoview.WebRequestError;
import org.mozilla.geckoview.WebResponse;

/** The browser's one screen: the page, the bar under it, the tabs and the menu. */
public final class MainActivity extends Activity {
    Look look;
    SharedPreferences box;
    GeckoRuntime engine;
    final List<Tab> tabs = new ArrayList<>();
    private final List<Tab> kept = new ArrayList<>();
    Tab now;
    Menus menus;
    private Translate translate;
    private LinearLayout dock;
    private GeckoSession docked;
    private String dockOff = "";
    private Runnable afterUnlock;
    private GeckoView view;
    private FrameLayout root, stage;
    private LinearLayout bar, column;
    private ScrollView home;
    private TextView address, shield, count;
    private View line;
    private Dialog sheet;
    Ask ask;
    private boolean full;
    private String unlocked = ""; // the one site the person opened without encryption
    private GeckoSession.PermissionDelegate.Callback rights;
    private java.util.function.Consumer<Uri[]> picked;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        app().screen = this;
        engine = app().engine();
        box = app().box;
        ask = new Ask(this);
        menus = new Menus(this);
        translate = new Translate(this);
        if (!app().tor.on()) restore();
        build();
        if (saved == null) take(getIntent());
        if (now == null) open(false, "");
    }

    App app() { return (App) getApplication(); }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); take(i); }

    private void take(Intent i) {
        String t = null;
        if (Intent.ACTION_VIEW.equals(i.getAction())) t = i.getDataString();
        else if (Intent.ACTION_WEB_SEARCH.equals(i.getAction())) t = i.getStringExtra("query");
        else if (Intent.ACTION_SEND.equals(i.getAction())) { t = i.getStringExtra(Intent.EXTRA_TEXT); if (t != null) for (String w : t.split("\\s+")) if (w.matches("https?://.*")) { t = w; break; } }
        if (t != null && !t.isBlank()) open(false, Links.address(t, box.getInt("search", 0)));
    }

    /* ---- the screen ---- */
    private void build() {
        undock();
        look = new Look(this);
        root = new FrameLayout(this);
        root.setBackground(look.sky());
        column = look.stack(true);
        stage = new FrameLayout(this);
        if (view != null) view.releaseSession();
        view = new GeckoView(this);
        view.coverUntilFirstPaint(look.bg);
        view.setActivityContextDelegate(() -> this);
        stage.addView(view, new FrameLayout.LayoutParams(-1, -1));
        home = home();
        stage.addView(home, new FrameLayout.LayoutParams(-1, -1));
        column.addView(stage, look.size(-1, 0, 1, 0));
        line = new View(this);
        line.setBackgroundColor(look.brandText);
        line.setPivotX(0);
        column.addView(line, new LinearLayout.LayoutParams(-1, look.dp(2)));
        bar = look.stack(false);
        bar.setBackground(look.glass(30));
        bar.setPadding(look.dp(4), look.dp(4), look.dp(4), look.dp(4));
        shield = look.plain("", "Who was stopped here", v -> menus.shield());
        address = look.label("", 15, look.ink);
        address.setSingleLine(true);
        address.setEllipsize(android.text.TextUtils.TruncateAt.END);
        address.setGravity(Gravity.CENTER_VERTICAL);
        address.setMinHeight(look.dp(48));
        address.setOnClickListener(v -> addressSheet());
        address.setContentDescription("Address");
        count = look.plain("1", "Tabs", v -> menus.tabs());
        bar.addView(shield);
        bar.addView(address, look.size(0, -2, 1, 0));
        bar.addView(look.plain("Ask AI", "Ask AI about this page", v -> ask.show()));
        bar.addView(count);
        bar.addView(look.plain("\u2630", "Menu", v -> menus.show()));
        LinearLayout.LayoutParams p = look.wide(6);
        p.setMargins(look.dp(8), look.dp(6), look.dp(8), look.dp(8));
        column.addView(bar, p);
        root.addView(column, new FrameLayout.LayoutParams(-1, -1));
        root.setOnApplyWindowInsetsListener((v, in) -> {
            int l, t, r, b;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                l = i.left; t = i.top; r = i.right; b = i.bottom;
            } else { l = in.getSystemWindowInsetLeft(); t = in.getSystemWindowInsetTop(); r = in.getSystemWindowInsetRight(); b = in.getSystemWindowInsetBottom(); }
            if (full) column.setPadding(0, 0, 0, 0); else column.setPadding(l, t, r, b);
            return in;
        });
        setContentView(root);
        if (now != null) show(now);
    }

    private ScrollView home() {
        ScrollView s = new ScrollView(this);
        s.setFillViewport(true);
        LinearLayout c = look.stack(true);
        c.setGravity(Gravity.CENTER_HORIZONTAL);
        c.setPadding(look.dp(24), look.dp(72), look.dp(24), look.dp(24));
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.ic_openair_tile);
        c.addView(logo, new LinearLayout.LayoutParams(look.dp(84), look.dp(84)));
        TextView name = look.title("TheOpenAir Browser", 30);
        name.setGravity(Gravity.CENTER);
        c.addView(name, look.wide(18));
        TextView go = look.label("Search or type an address", 17, look.ink2);
        go.setGravity(Gravity.CENTER_VERTICAL);
        go.setMinHeight(look.dp(56));
        go.setPadding(look.dp(20), 0, look.dp(20), 0);
        go.setBackground(look.glass(28));
        go.setOnClickListener(v -> addressSheet());
        c.addView(go, look.wide(22));
        TextView n = look.label("Nobody follows you here until you allow it.", 14, look.ink2);
        n.setGravity(Gravity.CENTER);
        c.addView(n, look.wide(14));
        for (JSONObject b : stars()) c.addView(look.row(b.optString("title"), v -> go(b.optString("uri"))), look.wide(6));
        s.addView(c);
        return s;
    }

    void refresh() {
        if (now == null || bar == null) return;
        home.setVisibility(now.empty() ? View.VISIBLE : View.GONE);
        view.setVisibility(now.empty() ? View.INVISIBLE : View.VISIBLE);
        String lock = now.empty() ? "" : now.secure || Links.sealed(now.uri) || Links.home(now.uri) ? "" : "Not encrypted \u00b7 ";
        address.setText((now.tor ? "Tor \u00b7 " : "") + (now.empty() ? "Search or type an address" : lock + Links.shown(now.uri)));
        address.setTextColor(now.empty() ? look.ink2 : look.ink);
        shield.setVisibility(now.empty() ? View.GONE : View.VISIBLE);
        shield.setText(now.free() ? "Off" : "\u25C6 " + now.stopped.size());
        shield.setContentDescription(now.free() ? "Tracking is allowed here" : now.stopped.size() + " trackers stopped");
        address.setPadding(look.dp(now.empty() ? 16 : 4), 0, look.dp(4), 0);
        count.setText(now.secret ? "\u25D0 " + tabs.size() : String.valueOf(tabs.size()));
        count.setContentDescription((now.secret ? "Private tab. " : "") + tabs.size() + " tabs");
        line.setVisibility(now.loading ? View.VISIBLE : View.INVISIBLE);
        line.setScaleX(Math.max(.05f, now.progress / 100f));
        for (int i = 0; i < bar.getChildCount(); i++) bar.getChildAt(i).setEnabled(true);
    }

    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); if (new Look(this).dark != look.dark) build(); }

    /* ---- tabs ---- */
    void open(boolean secret, String uri) {
        Tab t = new Tab(secret, app().tor.on());
        tabs.add(t);
        show(t);
        if (!uri.isEmpty()) load(t, uri);
    }

    /** Every address the person opens goes through here, so that .onion and web3 ones never reach a normal look-up. */
    void load(Tab t, String uri) {
        String w = Web3.address(uri);
        if (!w.isEmpty()) {
            if (t.tor) { say("Web3 sites don't open in Tor mode, because they would go around Tor."); return; }
            t.uri = w;
            if (t == now) refresh();
            app().web3(w, inner -> { if (t.page != null) t.page.loadUri(inner); }, this::say);
            return;
        }
        if (Tor.onion(uri) && !t.tor) { menus.torAsk(uri); return; }
        t.uri = uri;
        if (t == now) refresh();
        app().bridge.when(() -> { if (t.page != null) t.page.loadUri(uri); });
    }

    /** A tab for a page that the engine opens itself: from a link, or a plugin. */
    GeckoSession fresh(String uri) {
        Tab n = new Tab(now != null && now.secret, app().tor.on());
        n.uri = app().shown(uri);
        start(n, false);
        int i = tabs.indexOf(now);
        tabs.add(i < 0 ? tabs.size() : i + 1, n);
        GeckoSession made = n.page;
        root.post(() -> { if (made.isOpen()) show(n); });
        return made;
    }

    void stopped(String page, String host) { if (now != null && !host.isEmpty() && Links.host(app().shown(page)).equals(Links.host(now.uri)) && now.stopped.add(host)) refresh(); }

    void show(Tab t) {
        if (now != null && now != t && now.page != null) { now.page.setActive(false); now.page.setFocused(false); engine.getWebExtensionController().setTabActive(now.page, false); }
        if (now != t) undock();
        now = t;
        if (t.page == null) start(t, true);
        view.setAutofillEnabled(!t.tor); // the person's own password manager
        view.setSession(t.page);
        t.page.setActive(true);
        engine.getWebExtensionController().setTabActive(t.page, true); // the page that plugins and our own tools mean
        // Pictures of a private page stay out of screenshots and the list of recent apps.
        if (t.secret) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        refresh();
        save();
    }

    void close(Tab t) {
        int i = tabs.indexOf(t);
        if (i < 0) return;
        tabs.remove(i);
        if (!t.secret && !t.empty()) menus.closed(t);
        if (t == now) undock();
        if (t == now) { view.releaseSession(); now = null; }
        if (t.page != null) t.page.close();
        if (tabs.isEmpty()) open(false, ""); else if (now == null) show(tabs.get(Math.min(i, tabs.size() - 1)));
        refresh();
        save();
    }

    private void start(Tab t, boolean open) {
        boolean back = kept.remove(t);
        GeckoSession s = new GeckoSession(new GeckoSessionSettings.Builder().usePrivateMode(t.secret).contextId(t.tor ? Tor.SPACE : app().person().isEmpty() ? null : "p" + app().person()).useTrackingProtection(true).suspendMediaWhenInactive(false).build());
        t.page = s;
        s.setContentBlockingDelegate(new ContentBlocking.Delegate() {
            @Override public void onContentBlocked(GeckoSession g, ContentBlocking.BlockEvent e) { String h = Links.host(e.uri); if (!h.isEmpty() && t.stopped.add(h) && t == now) refresh(); }
        });
        s.setProgressDelegate(new GeckoSession.ProgressDelegate() {
            @Override public void onPageStart(GeckoSession g, String uri) { t.loading = true; t.progress = 5; t.stopped.clear(); t.secure = false; t.translated = false; t.language = ""; if (t == now) refresh(); }
            @Override public void onPageStop(GeckoSession g, boolean ok) { t.loading = false; if (t == now) refresh(); remember(t); }
            @Override public void onProgressChange(GeckoSession g, int p) { t.progress = p; if (t == now) refresh(); }
            @Override public void onSecurityChange(GeckoSession g, SecurityInformation i) { t.secure = i.isSecure; if (t == now) refresh(); }
            @Override public void onSessionStateChange(GeckoSession g, GeckoSession.SessionState st) { t.state = st.toString(); save(); }
        });
        s.setNavigationDelegate(new GeckoSession.NavigationDelegate() {
            @Override public void onCanGoBack(GeckoSession g, boolean can) { t.back = can; }
            @Override public void onCanGoForward(GeckoSession g, boolean can) { t.forward = can; }
            @Override public void onLocationChange(GeckoSession g, String uri, List<ContentPermission> perms, Boolean gesture) {
                // A page that Back brings from memory has no page start, so the last page's list has to go here.
                String to = app().shown(uri);
                if (!t.loading && !Links.host(t.uri).equals(Links.host(to))) t.stopped.clear();
                t.uri = to;
                t.rights = perms;
                if (!unlocked.isEmpty() && t == now && !Links.host(t.uri).equals(unlocked)) lockAgain();
                if (t == now) refresh();
            }
            @Override public GeckoResult<AllowOrDeny> onLoadRequest(GeckoSession g, LoadRequest r) {
                if (Tor.onion(r.uri) && !t.tor) { root.post(() -> menus.torAsk(r.uri)); return GeckoResult.deny(); } // the name of an .onion site never goes to a normal look-up
                if (r.uri.matches("(?i)(ipfs|ipns|web3):.*|https?://([^/?#]+\\.)?[^/?#.]+\\.eth([:/?#].*)?")) { root.post(() -> { String w = Web3.address(r.uri); if (!w.isEmpty()) load(t, w); }); return GeckoResult.deny(); }
                if (r.uri.matches("(?i)^(https?|about|data|blob|view-source|resource|javascript|moz-extension):.*")) return GeckoResult.allow();
                if (r.hasUserGesture || r.isDirectNavigation) otherApp(r.uri);
                return GeckoResult.deny();
            }
            @Override public GeckoResult<GeckoSession> onNewSession(GeckoSession g, String uri) {
                return GeckoResult.fromValue(fresh(uri));
            }
            @Override public GeckoResult<String> onLoadError(GeckoSession g, String uri, WebRequestError e) {
                t.loading = false;
                if (e.code == WebRequestError.ERROR_HTTPS_ONLY && uri != null) root.post(() -> notEncrypted(t, uri));
                return GeckoResult.fromValue(sorry(app().shown(uri), e));
            }
        });
        s.setContentDelegate(new GeckoSession.ContentDelegate() {
            @Override public void onTitleChange(GeckoSession g, String title) { t.title = title == null ? "" : title; }
            @Override public void onFullScreen(GeckoSession g, boolean on) { fullScreen(on); }
            @Override public void onCloseRequest(GeckoSession g) { close(t); }
            @Override public void onCrash(GeckoSession g) { again(t); }
            @Override public void onKill(GeckoSession g) { again(t); }
            @Override public void onExternalResponse(GeckoSession g, WebResponse r) { Downloads.offer(MainActivity.this, r); }
            @Override public void onContextMenu(GeckoSession g, int x, int y, ContextElement e) { linkSheet(t, e); }
        });
        s.setPermissionDelegate(new GeckoSession.PermissionDelegate() {
            @Override public void onAndroidPermissionsRequest(GeckoSession g, String[] names, Callback c) {
                if (rights != null) { c.reject(); return; }
                rights = c;
                requestPermissions(names, 7);
            }
            @Override public GeckoResult<Integer> onContentPermissionRequest(GeckoSession g, ContentPermission p) {
                String site = Links.shown(p.uri);
                return switch (p.permission) {
                    case PERMISSION_GEOLOCATION -> yes(site + " wants to know where you are.", "Allow");
                    case PERMISSION_LOCAL_NETWORK_ACCESS, PERMISSION_LOCAL_DEVICE_ACCESS -> yes(site + " wants to reach other devices on your home network.", "Allow");
                    case PERMISSION_STORAGE_ACCESS -> yes(Links.shown(p.thirdPartyOrigin == null ? "" : p.thirdPartyOrigin) + " wants to recognize you while you are on " + site + ".", "Allow");
                    case PERMISSION_AUTOPLAY_INAUDIBLE -> GeckoResult.fromValue(ContentPermission.VALUE_ALLOW);
                    case PERMISSION_TRACKING -> GeckoResult.fromValue(ContentPermission.VALUE_DENY);
                    default -> GeckoResult.fromValue(ContentPermission.VALUE_DENY); // sound that starts by itself, notifications and the rest
                };
            }
            @Override public void onMediaPermissionRequest(GeckoSession g, String uri, MediaSource[] video, MediaSource[] audio, MediaCallback c) {
                boolean v = video != null && video.length > 0, a = audio != null && audio.length > 0;
                confirm(Links.shown(uri) + " wants to use your " + (v && a ? "camera and microphone." : v ? "camera." : "microphone."), "Allow", () -> c.grant(v ? video[0] : null, a ? audio[0] : null), c::reject);
            }
        });
        s.setPromptDelegate(new Prompts(this));
        s.setTranslationsSessionDelegate(new TranslationsController.SessionTranslation.Delegate() {
            @Override public void onTranslationStateChange(GeckoSession g, TranslationsController.SessionTranslation.TranslationState st) { t.language = st == null || st.detectedLanguages == null || st.detectedLanguages.docLangTag == null ? "" : st.detectedLanguages.docLangTag; }
        });
        if (open) {
            s.open(engine);
            boolean web3 = !Web3.address(t.uri).isEmpty(); // its inner address can be another one today
            if (!t.state.isEmpty() && !web3) { GeckoSession.SessionState st = GeckoSession.SessionState.fromString(t.state); if (st != null) app().bridge.when(() -> { if (t.page == s) s.restoreState(st); }); }
            else if ((back || web3) && !t.empty()) load(t, t.uri); // kept from last time, but closed before its state was saved
        }
    }

    private void again(Tab t) { // the page's process ended
        if (t == now) view.releaseSession();
        t.page = null;
        if (t == now) { now = null; show(t); if (t.state.isEmpty() && !t.empty()) load(t, t.uri); }
    }

    private void fullScreen(boolean on) {
        full = on;
        bar.setVisibility(on ? View.GONE : View.VISIBLE);
        line.setVisibility(View.INVISIBLE);
        if (Build.VERSION.SDK_INT >= 30) { var c = getWindow().getInsetsController(); if (c != null) { if (on) { c.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); } else c.show(WindowInsets.Type.systemBars()); } }
        else root.setSystemUiVisibility(on ? View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY : 0);
        root.requestApplyInsets();
    }

    void go(String typed) {
        String uri = Links.address(typed, box.getInt("search", 0));
        closeSheet();
        load(now, uri);
    }

    /* ---- the panel under the page: developer tools, Test lab, plugins ---- */
    /** Shows a screen of ours or of a plugin under the page. Without an address the caller fills it. */
    GeckoSession dock(String title, String url, boolean big) {
        undock();
        GeckoSession s = new GeckoSession(new GeckoSessionSettings.Builder().suspendMediaWhenInactive(true).build());
        s.setContentDelegate(new GeckoSession.ContentDelegate() {
            @Override public void onCloseRequest(GeckoSession g) { undock(); }
            @Override public void onCrash(GeckoSession g) { undock(); }
            @Override public void onKill(GeckoSession g) { undock(); }
            @Override public void onExternalResponse(GeckoSession g, WebResponse r) { Downloads.offer(MainActivity.this, r); }
        });
        s.setNavigationDelegate(new GeckoSession.NavigationDelegate() {
            @Override public GeckoResult<AllowOrDeny> onLoadRequest(GeckoSession g, LoadRequest r) {
                if (r.uri.matches("(?i)(moz-extension|about|blob|data):.*")) return GeckoResult.allow();
                if (r.uri.matches("(?i)https?:.*")) root.post(() -> { undock(); open(now != null && now.secret, r.uri); }); // websites open as a tab, with their address in view
                return GeckoResult.deny();
            }
            @Override public GeckoResult<GeckoSession> onNewSession(GeckoSession g, String uri) { return GeckoResult.fromValue(fresh(uri)); }
        });
        s.setPromptDelegate(new Prompts(this));
        s.open(engine);
        LinearLayout d = look.stack(true), head = look.stack(false);
        d.setBackground(look.round(look.surface, 24));
        TextView name = look.title(title, 17), size = look.plain(big ? "Smaller" : "Bigger", "Change the size of this panel", null);
        name.setPadding(look.dp(18), 0, 0, 0);
        name.setSingleLine(true);
        head.addView(name, look.size(0, -2, 1, 0));
        head.addView(size);
        head.addView(look.plain("\u2715", "Close " + title, v -> undock()));
        size.setOnClickListener(v -> { boolean full = stage.getVisibility() == View.VISIBLE; stage.setVisibility(full ? View.GONE : View.VISIBLE); size.setText(full ? "Smaller" : "Bigger"); });
        d.addView(head, look.wide(2));
        GeckoView w = new GeckoView(this);
        w.setViewBackend(GeckoView.BACKEND_TEXTURE_VIEW);
        w.coverUntilFirstPaint(look.surface);
        w.setActivityContextDelegate(() -> this);
        w.setSession(s);
        d.addView(w, look.size(-1, 0, 1, 0));
        column.addView(d, column.indexOfChild(stage) + 1, look.size(-1, 0, 1, 6));
        stage.setVisibility(big ? View.GONE : View.VISIBLE);
        dock = d;
        docked = s;
        s.setActive(true);
        if (url != null) s.loadUri(url);
        return s;
    }

    /** One of our own screens. off: what to tell the inner part when it closes. */
    void own(String title, String page, String off, boolean big) {
        closeSheet();
        if (app().bridge.inside == null) { say("This part of the browser isn't ready. Try again."); return; }
        dock(title, app().bridge.inside.metaData.baseUrl + page, big);
        dockOff = off;
    }

    void undock() {
        if (dock == null) return;
        column.removeView(dock);
        stage.setVisibility(View.VISIBLE);
        docked.close();
        dock = null;
        docked = null;
        if (!dockOff.isEmpty()) app().bridge.ask(dockOff, new JSONObject(), x -> { }, x -> { });
        dockOff = "";
    }

    void translate() { closeSheet(); if (app().tor.on()) say("Translate is off in Tor mode."); else translate.show(); }

    /* ---- Tor mode and people: other tabs, kept apart ---- */
    /** Closes every page. What isn't private comes back with again(). */
    void away() {
        undock();
        ask.stop();
        save();
        view.releaseSession();
        now = null;
        for (Tab t : tabs) if (t.page != null) { t.page.close(); t.page = null; }
        tabs.clear();
        kept.clear();
    }

    void again() { restore(); if (now == null) open(false, ""); else show(now); homeAgain(); }

    Tab tab() { return now; }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (full) { now.page.exitFullScreen(); return; }
        if (dock != null) { undock(); return; }
        if (now != null && now.back) { now.page.goBack(); return; }
        if (tabs.size() > 1) { close(now); return; }
        super.onBackPressed();
    }

    /* ---- encryption ---- */
    private void notEncrypted(Tab t, String uri) {
        confirm(Links.shown(uri) + " has no encryption. Others on the way, such as the owner of the Wi-Fi, can read and change what you see there. Don't type anything private.", "Open anyway", () -> {
            unlocked = Links.host(uri);
            engine.getSettings().setAllowInsecureConnections(GeckoRuntimeSettings.ALLOW_ALL);
            t.page.loadUri(uri);
        }, () -> { });
    }

    private void lockAgain() { unlocked = ""; engine.getSettings().setAllowInsecureConnections(GeckoRuntimeSettings.HTTPS_ONLY); }

    private String sorry(String uri, WebRequestError e) {
        String why = switch (e.code) {
            case WebRequestError.ERROR_HTTPS_ONLY -> "This site has no encryption.";
            case WebRequestError.ERROR_OFFLINE -> "You are offline. Check your internet connection.";
            case WebRequestError.ERROR_UNKNOWN_HOST -> "There is no site at this address. Check the spelling.";
            case WebRequestError.ERROR_NET_TIMEOUT -> "The site took too long to answer.";
            case WebRequestError.ERROR_SECURITY_BAD_CERT, WebRequestError.ERROR_SECURITY_SSL -> "This site could not prove who it is. Someone may be trying to trick you, so it was not opened.";
            default -> "The page could not be opened.";
        };
        String h = Links.shown(uri == null ? "" : uri).replaceAll("[<>&\"]", "");
        String page = "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><title>" + h + "</title><style>body{font:18px/1.5 sans-serif;margin:18vh 24px;color:#0A2922;background:#F4F6F5}p{color:#47605A}@media(prefers-color-scheme:dark){body{color:#F1F6F4;background:#071814}p{color:#AEC2BB}}</style><h2>" + why + "</h2><p>" + h + "</p>";
        return "data:text/html;charset=utf-8;base64," + android.util.Base64.encodeToString(page.getBytes(java.nio.charset.StandardCharsets.UTF_8), android.util.Base64.NO_WRAP);
    }

    /** Links such as tel: or an app's own. The person decides, and a page can never name the exact app part it wants. */
    private void otherApp(String uri) {
        Intent i;
        try { i = uri.startsWith("intent:") ? Intent.parseUri(uri, Intent.URI_INTENT_SCHEME) : new Intent(Intent.ACTION_VIEW, Uri.parse(uri)); } catch (java.net.URISyntaxException e) { return; }
        String back = i.getStringExtra("browser_fallback_url");
        i.addCategory(Intent.CATEGORY_BROWSABLE);
        i.setComponent(null);
        i.setSelector(null);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        confirm("This page wants to open another app." + (app().tor.on() ? " That app doesn't go through Tor." : ""), "Open it", () -> {
            try { startActivity(i); } catch (ActivityNotFoundException | SecurityException e) { if (back != null && back.startsWith("https://")) load(now, back); else say("No app on this phone opens that."); }
        }, () -> { });
    }

    /* ---- sheets ---- */
    void closeSheet() {
        if (sheet == null) return;
        // Without this the keyboard stays open over the page.
        Window w = sheet.getWindow();
        if (w != null) getSystemService(InputMethodManager.class).hideSoftInputFromWindow(w.getDecorView().getWindowToken(), 0);
        sheet.dismiss();
        sheet = null;
    }

    Dialog sheet(String title, View... inside) {
        closeSheet();
        LinearLayout c = look.stack(true);
        c.setPadding(look.dp(18), look.dp(20), look.dp(18), look.dp(18));
        c.setBackground(look.round(look.surface, 28));
        if (!title.isEmpty()) { TextView t = look.title(title, 21); t.setPadding(look.dp(6), 0, 0, look.dp(6)); c.addView(t); }
        for (View v : inside) { ViewGroup.LayoutParams p = v.getLayoutParams(); c.addView(v, p instanceof LinearLayout.LayoutParams lp ? lp : look.wide(4)); }
        ScrollView s = new ScrollView(this);
        s.addView(c);
        Dialog d = new Dialog(this);
        d.requestWindowFeature(Window.FEATURE_NO_TITLE);
        d.setContentView(s);
        Window w = d.getWindow();
        if (w != null) {
            w.setBackgroundDrawable(new ColorDrawable(0));
            w.setGravity(Gravity.BOTTOM);
            w.setLayout(Math.min(getResources().getDisplayMetrics().widthPixels - look.dp(16), look.dp(560)), -2);
            w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
            WindowManager.LayoutParams p = w.getAttributes();
            p.y = look.dp(8);
            w.setAttributes(p);
            if (now != null && now.secret) w.addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        }
        sheet = d;
        d.setOnDismissListener(this::gone);
        d.show();
        return d;
    }

    void gone(android.content.DialogInterface d) { if (sheet == d) sheet = null; }

    /** Two buttons side by side. The second is the main one. */
    LinearLayout pair(String a, Runnable one, String b, Runnable two) {
        LinearLayout r = look.stack(false);
        r.addView(look.button(a, false, x -> one.run()), look.size(0, -2, 1, 0));
        LinearLayout.LayoutParams p = look.size(0, -2, 1, 0);
        p.leftMargin = look.dp(8);
        r.addView(look.button(b, true, x -> two.run()), p);
        r.setLayoutParams(look.wide(16));
        return r;
    }

    private void addressSheet() {
        EditText e = look.field("Search or type an address", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        e.setImeOptions(EditorInfo.IME_ACTION_GO | EditorInfo.IME_FLAG_NO_EXTRACT_UI | EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        e.setSingleLine(true);
        if (!now.empty()) e.setText(now.uri);
        e.selectAll();
        LinearLayout list = look.stack(true);
        Runnable fill = () -> {
            list.removeAllViews();
            String q = e.getText().toString().toLowerCase(java.util.Locale.ROOT);
            int n = 0;
            for (JSONObject h : all("history")) if (!q.isEmpty() && (h.optString("title") + h.optString("uri")).toLowerCase(java.util.Locale.ROOT).contains(q) && !h.optString("uri").equals(now.uri) && n++ < 4) list.addView(look.row(h.optString("title") + "\n" + Links.shown(h.optString("uri")), v -> go(h.optString("uri"))));
        };
        e.addTextChangedListener(new android.text.TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) { fill.run(); }
            @Override public void afterTextChanged(android.text.Editable s) { }
        });
        e.setOnEditorActionListener((v, id, k) -> { if (k != null && k.getAction() != KeyEvent.ACTION_DOWN) return true; if (!e.getText().toString().isBlank()) go(e.getText().toString()); return true; });
        sheet("", e, list);
        e.requestFocus();
        e.postDelayed(() -> getSystemService(InputMethodManager.class).showSoftInput(e, 0), 120);
    }

    private void linkSheet(Tab t, GeckoSession.ContentDelegate.ContextElement e) {
        if (t != now || e.linkUri == null && e.srcUri == null) return;
        List<View> v = new ArrayList<>();
        String to = app().shown(e.linkUri != null ? e.linkUri : e.srcUri);
        if (to.matches("(https?|ipfs|ipns|web3)://.*")) {
            v.add(look.row("Open in a new tab", x -> { closeSheet(); open(t.secret, to); }));
            if (!t.secret) v.add(look.row("Open in a private tab", x -> { closeSheet(); open(true, to); }));
            v.add(look.row("Share", x -> { closeSheet(); startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, to), null)); }));
        }
        v.add(look.row("Copy the address", x -> { closeSheet(); getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Address", to)); }));
        if (e.type == GeckoSession.ContentDelegate.ContextElement.TYPE_IMAGE && e.srcUri != null && e.srcUri.matches("https?://.*")) v.add(look.row("Open the picture", x -> { closeSheet(); open(t.secret, app().shown(e.srcUri)); }));
        TextView at = look.label(to.length() > 200 ? to.substring(0, 200) + "\u2026" : to, 13, look.ink2);
        v.add(0, at);
        sheet("", v.toArray(new View[0]));
    }

    void findSheet() {
        EditText e = look.field("Find on page", 0);
        e.setSingleLine(true);
        TextView n = look.label("", 14, look.ink2);
        Runnable next = () -> now.page.getFinder().find(e.getText().toString(), 0).accept(r -> n.setText(r == null || !r.found ? "Not found" : r.current + " of " + r.total), x -> { });
        e.setOnEditorActionListener((a, b, c) -> { next.run(); return true; });
        Dialog d = sheet("", e, n, look.button("Next", true, x -> next.run()));
        Window w = d.getWindow();
        if (w != null) w.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
        d.setOnCancelListener(x -> now.page.getFinder().clear());
        e.requestFocus();
    }

    void role() {
        closeSheet();
        if (Build.VERSION.SDK_INT >= 29) { RoleManager r = getSystemService(RoleManager.class); if (r.isRoleHeld(RoleManager.ROLE_BROWSER)) say("It already is"); else startActivityForResult(r.createRequestRoleIntent(RoleManager.ROLE_BROWSER), 9); }
        else startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS));
    }

    String version() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException e) { return ""; } }

    void confirm(String words, String yes, Runnable go, Runnable no) {
        boolean[] done = { false };
        TextView w = look.label(words, 16, look.ink);
        LinearLayout b = pair("No", this::closeSheet, yes, () -> { done[0] = true; closeSheet(); go.run(); });
        Dialog d = sheet("", w, b);
        d.setOnDismissListener(x -> { gone(d); if (!done[0]) no.run(); });
    }

    private GeckoResult<Integer> yes(String words, String allow) {
        GeckoResult<Integer> r = new GeckoResult<>();
        confirm(words, allow, () -> r.complete(ContentPermission.VALUE_ALLOW), () -> r.complete(ContentPermission.VALUE_DENY));
        return r;
    }

    void say(String s) { runOnUiThread(() -> Toast.makeText(this, s, Toast.LENGTH_LONG).show()); }

    /* ---- what is kept ---- */
    List<JSONObject> all(String name) {
        List<JSONObject> l = new ArrayList<>();
        try { JSONArray a = new JSONArray(box.getString(app().key(name), "[]")); for (int i = 0; i < a.length(); i++) l.add(a.getJSONObject(i)); } catch (JSONException e) { /* start again */ }
        return l;
    }

    List<JSONObject> stars() { return all("stars"); }

    boolean starred(String uri) { for (JSONObject s : stars()) if (s.optString("uri").equals(uri)) return true; return false; }

    void put(String name, List<JSONObject> l) { box.edit().putString(app().key(name), new JSONArray(l).toString()).apply(); }

    static JSONObject item(Tab t) { try { return new JSONObject().put("uri", t.uri).put("title", t.name()).put("at", System.currentTimeMillis()); } catch (JSONException e) { throw new IllegalStateException(e); } }

    void star(Tab t) {
        List<JSONObject> l = stars();
        if (!l.removeIf(s -> s.optString("uri").equals(t.uri))) l.add(item(t));
        put("stars", l);
        homeAgain();
    }

    void homeAgain() {
        int i = stage.indexOfChild(home);
        stage.removeView(home);
        home = home();
        stage.addView(home, i, new FrameLayout.LayoutParams(-1, -1));
        refresh();
    }

    private void remember(Tab t) {
        if (t.secret || !t.uri.matches("(https?|ipfs|ipns|web3)://.*")) return;
        List<JSONObject> l = all("history");
        l.removeIf(h -> h.optString("uri").equals(t.uri));
        l.add(0, item(t));
        put("history", l.size() > 1000 ? l.subList(0, 1000) : l);
    }

    void save() {
        if (app().tor.on()) return; // the normal tabs wait there
        JSONArray a = new JSONArray();
        int at = 0;
        for (Tab t : tabs) if (!t.secret) { if (t == now) at = a.length(); try { a.put(item(t).put("state", t.state).put("group", t.group)); } catch (JSONException e) { /* never */ } }
        box.edit().putString(app().key("tabs"), a.toString()).putInt(app().key("tab"), at).apply();
    }

    private void restore() {
        for (JSONObject o : all("tabs")) { Tab t = new Tab(false, false); t.group = o.optString("group"); t.uri = o.optString("uri"); t.title = o.optString("title"); t.state = o.optString("state"); if (!t.empty()) { tabs.add(t); kept.add(t); } }
        if (!tabs.isEmpty()) now = tabs.get(Math.min(box.getInt(app().key("tab"), 0), tabs.size() - 1));
    }

    /* ---- answers from Android ---- */
    void pick(Intent i, java.util.function.Consumer<Uri[]> to) {
        if (picked != null) picked.accept(null);
        picked = to;
        try { startActivityForResult(i, 8); } catch (ActivityNotFoundException e) { picked = null; to.accept(null); }
    }

    /** Asks for the phone's own lock before something private is shown. */
    @SuppressWarnings("deprecation")
    void unlock(Runnable then) {
        Intent i = getSystemService(KeyguardManager.class).createConfirmDeviceCredentialIntent("TheOpenAir Browser", "To see your saved passwords");
        if (i == null) { then.run(); return; } // the phone has no lock
        afterUnlock = then;
        startActivityForResult(i, 10);
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == 10 && afterUnlock != null) { Runnable r = afterUnlock; afterUnlock = null; if (result == RESULT_OK) r.run(); return; }
        if (code != 8 || picked == null) return;
        var to = picked;
        picked = null;
        if (result != RESULT_OK || data == null) { to.accept(null); return; }
        List<Uri> l = new ArrayList<>();
        if (data.getClipData() != null) for (int i = 0; i < data.getClipData().getItemCount(); i++) l.add(data.getClipData().getItemAt(i).getUri());
        else if (data.getData() != null) l.add(data.getData());
        to.accept(l.isEmpty() ? null : l.toArray(new Uri[0]));
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] got) {
        super.onRequestPermissionsResult(code, names, got);
        if (code != 7 || rights == null) return;
        var c = rights;
        rights = null;
        boolean ok = got.length > 0;
        for (int i = 0; i < got.length; i++) if (got[i] != PackageManager.PERMISSION_GRANTED && !(names[i].equals(Manifest.permission.ACCESS_FINE_LOCATION) && checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED)) ok = false;
        if (ok) c.grant(); else c.reject();
    }

    @Override protected void onStop() { super.onStop(); if (now != null && now.page != null) now.page.flushSessionState(); }

    @Override protected void onDestroy() {
        closeSheet();
        ask.stop();
        undock();
        if (isFinishing()) { for (Tab t : tabs) if (t.page != null) t.page.close(); if (app().tor.on()) app().tor.leave(() -> { }); }
        if (app().screen == this) app().screen = null;
        super.onDestroy();
    }
}
