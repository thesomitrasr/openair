package com.timidlly.openair.browser;

import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import org.mozilla.geckoview.AllowOrDeny;
import org.mozilla.geckoview.GeckoResult;
import org.mozilla.geckoview.GeckoSession;
import org.mozilla.geckoview.WebExtension;
import org.mozilla.geckoview.WebExtensionController;

/** Plugins: browser extensions signed by Mozilla, from its add-ons site for Android. Each asks before it comes in, and stays out of private tabs unless the person lets it in. */
final class Plugins implements WebExtensionController.PromptDelegate, WebExtension.ActionDelegate, WebExtension.TabDelegate, WebExtensionController.AddonManagerDelegate {
    static final String SHOP = "https://addons.mozilla.org/android/";
    private final App app;
    private final Map<String, WebExtension.Action> buttons = new HashMap<>();

    Plugins(App app) { this.app = app; }

    private WebExtensionController all() { return app.engine().getWebExtensionController(); }

    void start() {
        all().setPromptDelegate(this);
        all().setAddonManagerDelegate(this);
        all().list().accept(l -> {
            if (l == null) return;
            boolean fresh = !app.switches.on("quiet") && System.currentTimeMillis() - app.box.getLong("plugins:at", 0) > 3 * 864e5;
            for (WebExtension x : l) if (!x.isBuiltIn) { know(x); if (fresh && x.metaData.enabled) all().update(x).accept(y -> { if (y != null) know(y); }, e -> { }); }
            if (fresh) app.box.edit().putLong("plugins:at", System.currentTimeMillis()).apply();
        }, e -> { });
    }

    private void know(WebExtension x) { x.setActionDelegate(this); x.setTabDelegate(this); }

    private static String name(WebExtension x) { return x.metaData.name == null || x.metaData.name.isEmpty() ? x.id : x.metaData.name; }

    /* ---- what the engine asks ---- */
    private static final Map<String, String> RIGHTS = Map.ofEntries(Map.entry("tabs", "See the address and name of your tabs"), Map.entry("webNavigation", "See which pages you open"), Map.entry("history", "Read your history"), Map.entry("bookmarks", "Read and change bookmarks"), Map.entry("cookies", "Read and change cookies"), Map.entry("webRequest", "See what pages load"), Map.entry("webRequestBlocking", "Stop or change what pages load"), Map.entry("clipboardRead", "Read what you copied"), Map.entry("clipboardWrite", "Copy for you"), Map.entry("downloads", "Download files"), Map.entry("geolocation", "Know where you are"), Map.entry("notifications", "Show messages"), Map.entry("nativeMessaging", "Talk to other programs"), Map.entry("privacy", "Change privacy settings"), Map.entry("proxy", "Choose the way your traffic takes"), Map.entry("browsingData", "Delete browsing data"), Map.entry("management", "See your other plugins"), Map.entry("unlimitedStorage", "Keep a lot of data on this phone"), Map.entry("declarativeNetRequest", "Stop or change what pages load"), Map.entry("scripting", "Run its own code in pages"));

    private static List<String> rights(String[] rights, String[] sites, String[] sends) {
        TreeSet<String> l = new TreeSet<>(), s = new TreeSet<>();
        boolean every = false;
        for (String o : sites) if (o.matches("<all_urls>|(\\*|https?)://\\*/.*")) every = true; else s.add(o.replaceFirst("^[^/]*//", "").replaceFirst("/.*$", ""));
        for (String r : rights) if (RIGHTS.containsKey(r)) l.add(RIGHTS.get(r));
        List<String> o = new ArrayList<>();
        if (every) o.add("Read and change everything on every website, passwords too"); else if (!s.isEmpty()) o.add("Read and change what is on " + String.join(", ", s));
        o.addAll(l);
        for (String d : sends) if (!d.equals("none")) o.add("Send out: " + d.replaceAll("([A-Z])", " $1").toLowerCase(java.util.Locale.ROOT));
        return o;
    }

    private void ask(String title, WebExtension x, List<String> rights, String yes, boolean secret, java.util.function.BiConsumer<Boolean, Boolean> then) {
        MainActivity at = app.screen;
        if (at == null) { then.accept(false, false); return; }
        Look l = at.look;
        List<View> v = new ArrayList<>();
        v.add(l.label(rights.isEmpty() ? "It asks for nothing special." : "It can:\n\u2022 " + String.join("\n\u2022 ", rights), 16, l.ink));
        boolean[] in = { false }, done = { false };
        if (secret) v.add(l.toggle("Also in private tabs", "", false, on -> in[0] = on));
        v.add(l.label("Only say yes if you trust its maker" + (x.metaData.creatorName == null ? "." : ", " + x.metaData.creatorName + "."), 14, l.ink2));
        v.add(at.pair("No", at::closeSheet, yes, () -> { done[0] = true; at.closeSheet(); then.accept(true, in[0]); }));
        at.sheet(title, v.toArray(new View[0])).setOnDismissListener(d -> { at.gone(d); if (!done[0]) then.accept(false, false); });
    }

    @Override public GeckoResult<WebExtension.PermissionPromptResponse> onInstallPromptRequest(WebExtension x, String[] rights, String[] sites, String[] sends) {
        GeckoResult<WebExtension.PermissionPromptResponse> r = new GeckoResult<>();
        ask("Add " + name(x) + "?", x, rights(rights, sites, sends), "Add", true, (yes, secret) -> r.complete(new WebExtension.PermissionPromptResponse(yes, secret, false)));
        return r;
    }

    @Override public GeckoResult<AllowOrDeny> onOptionalPrompt(WebExtension x, String[] rights, String[] sites, String[] sends) { return more(name(x) + " wants more", x, rights, sites, sends); }

    @Override public GeckoResult<AllowOrDeny> onUpdatePrompt(WebExtension x, String[] rights, String[] sites, String[] sends) { return more("The new " + name(x) + " wants more", x, rights, sites, sends); }

    private GeckoResult<AllowOrDeny> more(String title, WebExtension x, String[] rights, String[] sites, String[] sends) {
        GeckoResult<AllowOrDeny> r = new GeckoResult<>();
        ask(title, x, rights(rights, sites, sends), "Allow", false, (yes, secret) -> r.complete(yes ? AllowOrDeny.ALLOW : AllowOrDeny.DENY));
        return r;
    }

    @Override public void onInstalled(WebExtension x) { if (x.isBuiltIn) return; know(x); if (app.screen != null) app.screen.say(name(x) + " is added. It's under Menu, Plugins."); }

    @Override public void onEnabled(WebExtension x) { if (!x.isBuiltIn) know(x); }

    @Override public void onInstallationFailed(WebExtension x, WebExtension.InstallException e) {
        String why = switch (e.code) {
            case WebExtension.InstallException.ErrorCodes.ERROR_USER_CANCELED -> null;
            case WebExtension.InstallException.ErrorCodes.ERROR_SIGNEDSTATE_REQUIRED -> "This plugin isn't signed by Mozilla, so it can't be added.";
            case WebExtension.InstallException.ErrorCodes.ERROR_BLOCKLISTED, WebExtension.InstallException.ErrorCodes.ERROR_SOFT_BLOCKED -> "Mozilla lists this plugin as harmful, so it was not added.";
            case WebExtension.InstallException.ErrorCodes.ERROR_INCOMPATIBLE -> "This plugin doesn't work with this version of the browser.";
            case WebExtension.InstallException.ErrorCodes.ERROR_NETWORK_FAILURE -> "The plugin could not be downloaded. Check your internet connection.";
            default -> "The plugin could not be added.";
        };
        if (why != null && app.screen != null) app.screen.say(why);
    }

    @Override public void onBrowserAction(WebExtension x, GeckoSession s, WebExtension.Action a) { if (s == null) buttons.put(x.id, a); }

    @Override public void onPageAction(WebExtension x, GeckoSession s, WebExtension.Action a) { if (s == null) buttons.putIfAbsent(x.id, a); }

    @Override public GeckoResult<GeckoSession> onTogglePopup(WebExtension x, WebExtension.Action a) { return onOpenPopup(x, a); }

    @Override public GeckoResult<GeckoSession> onOpenPopup(WebExtension x, WebExtension.Action a) { return app.screen == null ? null : GeckoResult.fromValue(app.screen.dock(name(x), null, false)); }

    @Override public GeckoResult<GeckoSession> onNewTab(WebExtension x, WebExtension.CreateTabDetails d) { return app.screen == null || app.tor.on() ? null : GeckoResult.fromValue(app.screen.fresh(d.url == null ? "" : d.url)); }

    @Override public void onOpenOptionsPage(WebExtension x) { options(x); }

    private void options(WebExtension x) { if (app.screen != null && x.metaData.optionsPageUrl != null) app.screen.dock(name(x), x.metaData.optionsPageUrl, true); }

    /* ---- the list ---- */
    void show() {
        MainActivity at = app.screen;
        all().list().accept(l -> at.runOnUiThread(() -> {
            Look k = at.look;
            List<View> v = new ArrayList<>();
            if (l != null) for (WebExtension x : l) {
                if (x.isBuiltIn) continue;
                know(x);
                LinearLayout r = k.stack(false);
                var a = buttons.get(x.id);
                String badge = a == null || a.badgeText == null || a.badgeText.isEmpty() ? "" : " \u00b7 " + a.badgeText;
                r.addView(k.row(name(x) + badge + (x.metaData.enabled ? "" : "\nOff"), z -> { if (a != null && x.metaData.enabled) { at.closeSheet(); a.click(); } else one(x); }), k.size(0, -2, 1, 0));
                r.addView(k.plain("\u2022\u2022\u2022", "More about " + name(x), z -> one(x)));
                v.add(r);
            }
            if (v.isEmpty()) v.add(k.label("Plugins add things to this browser, such as a dark look or better reading. They come from Mozilla's add-ons for Android.", 15, k.ink2));
            TextView get = k.button("Get plugins", true, z -> { at.closeSheet(); at.open(false, SHOP); });
            get.setLayoutParams(k.wide(12));
            v.add(get);
            v.add(k.label("A plugin can often read every page you open. Add few, and only from makers you trust. Extensions from the Chrome Web Store don't work here.", 13, k.ink2));
            at.sheet("Plugins", v.toArray(new View[0]));
        }), e -> at.say("The plugins can't be shown right now."));
    }

    private void one(WebExtension x) {
        MainActivity at = app.screen;
        Look k = at.look;
        List<View> v = new ArrayList<>();
        v.add(k.label((x.metaData.description == null ? "" : x.metaData.description + "\n") + "Version " + x.metaData.version + (x.metaData.creatorName == null ? "" : ", by " + x.metaData.creatorName), 14, k.ink2));
        List<String> can = rights(x.metaData.requiredPermissions, x.metaData.requiredOrigins, x.metaData.requiredDataCollectionPermissions);
        if (!can.isEmpty()) v.add(k.label("It can:\n\u2022 " + String.join("\n\u2022 ", can), 14, k.ink2));
        v.add(k.toggle("On", "", x.metaData.enabled, on -> (on ? all().enable(x, WebExtensionController.EnableSource.USER) : all().disable(x, WebExtensionController.EnableSource.USER)).accept(y -> at.runOnUiThread(() -> { if (y != null) { know(y); one(y); } }), e -> at.say("That didn't work."))));
        if (!"not_allowed".equals(x.metaData.incognito)) v.add(k.toggle("Also in private tabs", "", x.metaData.allowedInPrivateBrowsing, on -> all().setAllowedInPrivateBrowsing(x, on).accept(y -> at.runOnUiThread(() -> { if (y != null) { know(y); one(y); } }), e -> at.say("That didn't work."))));
        if (x.metaData.enabled && x.metaData.optionsPageUrl != null && !x.metaData.optionsPageUrl.isEmpty()) v.add(k.row("Its settings", z -> { at.closeSheet(); options(x); }));
        v.add(k.row("Look for a new version", z -> all().update(x).accept(y -> { if (y != null) know(y); at.say(y == null ? "It is up to date" : "Updated to " + y.metaData.version); }, e -> at.say("The update didn't work."))));
        v.add(k.row("Remove", z -> at.confirm("Remove " + name(x) + " and what it saved?", "Remove", () -> all().uninstall(x).accept(y -> { buttons.remove(x.id); at.runOnUiThread(this::show); }, e -> at.say("It could not be removed.")), () -> { })));
        at.sheet(name(x), v.toArray(new View[0]));
    }
}
