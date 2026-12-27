package com.timidlly.openair.browser;

import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PersistableBundle;
import android.text.InputType;
import android.view.View;
import android.view.WindowManager;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.DateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.function.IntConsumer;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.mozilla.geckoview.GeckoSession.PermissionDelegate.ContentPermission;
import org.mozilla.geckoview.GeckoSessionSettings;
import org.mozilla.geckoview.StorageController;

/** The menu and everything that opens from it. */
final class Menus {
    private final MainActivity at;
    private final List<JSONObject> closed = new ArrayList<>(); // until the app closes

    Menus(MainActivity at) { this.at = at; }

    private Look look() { return at.look; }

    private App app() { return at.app(); }

    private View row(String s, Runnable go) { return look().row(s, v -> go.run()); }

    /** A row that closes the menu first. */
    private View act(String s, Runnable go) { return look().row(s, v -> { at.closeSheet(); go.run(); }); }

    private TextView head(String s) { TextView t = look().label(s, 13, look().ink2); t.setPadding(look().dp(16), look().dp(12), 0, 0); return t; }

    private TextView note(String s) { return look().label(s, 14, look().ink2); }

    private TextView main(String s, Runnable go) { TextView b = look().button(s, true, v -> go.run()); b.setLayoutParams(look().wide(14)); return b; }

    private void sheet(String title, List<View> v) { at.sheet(title, v.toArray(new View[0])); }

    /** Pictures of it stay out of screenshots. */
    private void secret(String title, List<View> v) { var w = at.sheet(title, v.toArray(new View[0])).getWindow(); if (w != null) w.addFlags(WindowManager.LayoutParams.FLAG_SECURE); }

    /* ---- the menu ---- */
    void show() {
        Tab t = at.now;
        boolean page = !t.empty(), tor = app().tor.on();
        List<View> v = new ArrayList<>();
        LinearLayout top = look().stack(false);
        top.addView(look().plain("\u2192", "Forward", x -> { at.closeSheet(); if (t.forward) t.page.goForward(); }), look().size(0, -2, 1, 0));
        if (page) {
            top.addView(look().plain(at.starred(t.uri) ? "\u2605" : "\u2606", at.starred(t.uri) ? "Remove bookmark" : "Add bookmark", x -> { at.star(t); at.closeSheet(); }), look().size(0, -2, 1, 0));
            top.addView(look().plain("Share", "Share page", x -> { at.closeSheet(); share(t.uri); }), look().size(0, -2, 1, 0));
            top.addView(look().plain(t.loading ? "\u2715" : "\u21BB", t.loading ? "Stop loading" : "Reload", x -> { at.closeSheet(); if (t.loading) t.page.stop(); else t.page.reload(); }), look().size(0, -2, 1, 0));
            v.add(top);
        }
        v.add(act("New tab", () -> at.open(false, "")));
        if (!tor) v.add(act("New private tab", () -> at.open(true, "")));
        v.add(tor ? act("Leave Tor mode", this::torLeave) : row("Tor mode, for .onion sites", () -> torAsk("")));
        v.add(row("Bookmarks", this::stars));
        if (!tor) v.add(row("History", this::history));
        v.add(act("Downloads", this::downloads));
        v.add(row("Tabs and tab groups", this::tabs));
        if (!tor) { v.add(row("Passwords and autofill", this::vault)); v.add(row("People: " + person(), this::people)); }
        v.add(row("Plugins", () -> app().plugins.show()));
        v.addAll(Edition.menu(at));
        if (page) {
            v.add(head("This page"));
            v.add(row("Find on page", at::findSheet));
            v.add(row(t.translated ? "Translated. Change or show original" : "Translate", at::translate));
            boolean wide = t.page.getSettings().getUserAgentMode() == GeckoSessionSettings.USER_AGENT_MODE_DESKTOP;
            v.add(look().toggle("Computer site", "", wide, on -> { at.closeSheet(); t.page.getSettings().setUserAgentMode(on ? GeckoSessionSettings.USER_AGENT_MODE_DESKTOP : GeckoSessionSettings.USER_AGENT_MODE_MOBILE); t.page.getSettings().setViewportMode(on ? GeckoSessionSettings.VIEWPORT_MODE_DESKTOP : GeckoSessionSettings.VIEWPORT_MODE_MOBILE); t.page.reload(); }));
            v.add(act("Print", () -> t.page.printPageContent()));
            v.add(act("Save as PDF", () -> pdf(t)));
        }
        v.add(head("Tools"));
        if (page && t.uri.matches("(https?|ipfs|ipns|web3)://.*")) { v.add(row("Developer tools", () -> at.own("Developer tools", "dev.html", "devOff", false))); if (t.uri.matches("https?://.*")) v.add(act("Page source", () -> at.open(t.secret, "view-source:" + t.uri))); }
        if (!tor) v.add(row("Test lab, for sites you may test", () -> at.own("Test lab", "lab.html", "labOff", true)));
        v.add(row("Tracking switches", this::switches));
        v.add(row("Delete browsing data", this::delete));
        v.add(row("Text size: " + size(), this::text));
        v.add(row("Settings", this::settings));
        v.add(row("Help and about", this::about));
        v.add(act("Exit", () -> { if (tor) at.away(); at.finishAndRemoveTask(); }));
        sheet("", v);
    }

    private void share(String uri) { at.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, uri), null)); }

    private void downloads() { try { at.startActivity(new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS)); } catch (ActivityNotFoundException e) { at.say("Your files are in the phone's Downloads folder."); } }

    private void pdf(Tab t) {
        String name = t.name().replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " ").trim();
        t.page.saveAsPdf().accept(in -> { if (in == null) at.say("This page can't be saved as a PDF."); else new Thread(() -> Downloads.save(at.getApplicationContext(), in, (name.length() > 80 ? name.substring(0, 80) : name.isEmpty() ? "page" : name) + ".pdf", "application/pdf"), "pdf").start(); }, e -> at.say("This page can't be saved as a PDF."));
    }

    /* ---- tabs and groups ---- */
    void tabs() {
        List<View> v = new ArrayList<>();
        boolean tor = app().tor.on();
        LinearLayout b = at.pair("Private tab", () -> { at.closeSheet(); at.open(true, ""); }, "New tab", () -> { at.closeSheet(); at.open(false, ""); });
        if (tor) b.removeViewAt(0);
        b.setLayoutParams(look().wide(4));
        v.add(b); // above the list, so that many tabs never push it off the screen
        List<String> groups = new ArrayList<>();
        for (Tab t : at.tabs) if (!t.group.isEmpty() && !groups.contains(t.group)) groups.add(t.group);
        for (String g : groups) { v.add(head(g)); for (Tab t : at.tabs) if (t.group.equals(g)) v.add(tab(t)); }
        if (!groups.isEmpty()) v.add(head("Other tabs"));
        for (Tab t : at.tabs) if (t.group.isEmpty()) v.add(tab(t));
        if (!closed.isEmpty() && !tor) v.add(act("Open again: " + closed.get(0).optString("title"), () -> at.open(false, closed.remove(0).optString("uri"))));
        sheet("Tabs", v);
    }

    void closed(Tab t) {
        closed.add(0, MainActivity.item(t));
        if (closed.size() > 25) closed.remove(25);
        String h = Links.host(t.uri);
        if (!app().switches.on("forget") || h.isEmpty()) return;
        String site = site(h);
        for (Tab x : at.tabs) if (!x.secret && site(Links.host(x.uri)).equals(site)) return;
        app().engine().getStorageController().clearDataFromBaseDomain(site, StorageController.ClearFlags.ALL);
        app().engine().getStorageController().clearDataFromHost(h, StorageController.ClearFlags.ALL);
    }

    /** The part of a name that one owner has: example.co.in for shop.example.co.in. */
    static String site(String host) { String[] p = host.split("\\."); int n = p.length; return n < 3 || host.matches("[\\d.]+|.*:.*") ? host : p[n - 1].length() == 2 && p[n - 2].length() <= 3 ? p[n - 3] + "." + p[n - 2] + "." + p[n - 1] : p[n - 2] + "." + p[n - 1]; }

    private View tab(Tab t) {
        LinearLayout r = look().stack(false);
        if (t == at.now) r.setBackground(look().round(look().soft, 18));
        TextView n = look().row((t.tor ? "" : t.secret ? "Private \u00b7 " : "") + t.name(), x -> { at.closeSheet(); at.show(t); });
        n.setMaxLines(2);
        n.setOnLongClickListener(x -> { group(t); return true; });
        r.addView(n, look().size(0, -2, 1, 0));
        if (!t.secret) r.addView(look().plain("Group", "Put " + t.name() + " in a group", x -> group(t)));
        r.addView(look().plain("\u2715", "Close " + t.name(), x -> { at.close(t); tabs(); }));
        return r;
    }

    private void group(Tab t) {
        if (t.secret) return;
        List<View> v = new ArrayList<>();
        List<String> all = new ArrayList<>();
        for (Tab x : at.tabs) if (!x.group.isEmpty() && !x.group.equals(t.group) && !all.contains(x.group)) all.add(x.group);
        for (String g : all) v.add(row(g, () -> put(t, g)));
        if (!t.group.isEmpty()) v.add(row("Take out of " + t.group, () -> put(t, "")));
        EditText e = look().field("New group's name", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        v.add(e);
        v.add(main("Make a group", () -> { String g = e.getText().toString().trim(); if (g.isEmpty()) e.setError("Write a name"); else put(t, g); }));
        sheet("Put this tab in", v);
    }

    private void put(Tab t, String g) { t.group = g; at.save(); tabs(); }

    /* ---- bookmarks and history ---- */
    private void stars() {
        List<View> v = new ArrayList<>();
        for (JSONObject b : at.stars()) v.add(entry(b, () -> { List<JSONObject> l = at.stars(); l.removeIf(x -> x.optString("uri").equals(b.optString("uri"))); at.put("stars", l); at.homeAgain(); stars(); }));
        if (v.isEmpty()) v.add(note("Tap \u2606 in the menu to keep a page here and on your start page."));
        sheet("Bookmarks", v);
    }

    private View entry(JSONObject o, Runnable drop) {
        LinearLayout r = look().stack(false);
        TextView n = look().row(o.optString("title") + "\n" + Links.shown(o.optString("uri")), x -> at.go(o.optString("uri")));
        n.setMaxLines(3);
        r.addView(n, look().size(0, -2, 1, 0));
        r.addView(look().plain("\u2715", "Remove " + o.optString("title"), x -> drop.run()));
        return r;
    }

    void history() {
        List<View> v = new ArrayList<>();
        EditText e = look().field("Search history", 0);
        LinearLayout list = look().stack(true);
        Runnable fill = () -> {
            list.removeAllViews();
            String q = e.getText().toString().toLowerCase(Locale.ROOT), day = "";
            int n = 0;
            for (JSONObject h : at.all("history")) {
                if (!(h.optString("title") + h.optString("uri")).toLowerCase(Locale.ROOT).contains(q)) continue;
                if (n++ >= 100) break;
                String d = h.optLong("at") == 0 ? "Earlier" : DateFormat.getDateInstance(DateFormat.LONG).format(new Date(h.optLong("at")));
                if (!d.equals(day)) list.addView(head(day = d));
                list.addView(entry(h, () -> { List<JSONObject> l = at.all("history"); l.removeIf(x -> x.optString("uri").equals(h.optString("uri"))); at.put("history", l); history(); }), look().wide(0));
            }
            if (n == 0) list.addView(note(q.isEmpty() ? "Pages you open show here. Private tabs never do." : "Nothing found."));
        };
        e.addTextChangedListener(new android.text.TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) { fill.run(); }
            @Override public void afterTextChanged(android.text.Editable s) { }
        });
        fill.run();
        v.add(e);
        v.add(list);
        sheet("History", v);
    }

    private void delete() {
        List<View> v = new ArrayList<>();
        boolean[] on = { true, true, true, false, false };
        boolean many = !at.box.getString("people", "[]").equals("[]");
        v.add(look().toggle("History", "Pages you opened", on[0], x -> on[0] = x));
        v.add(look().toggle("Cookies and saved site data", "You will be signed out of websites", on[1], x -> on[1] = x));
        v.add(look().toggle("Saved pictures and files of pages", "", on[2], x -> on[2] = x));
        v.add(look().toggle("What you allowed on sites", "Such as camera or place", on[3], x -> on[3] = x));
        v.add(look().toggle("Passwords and details", "They can't be brought back", on[4], x -> on[4] = x));
        if (many) v.add(note("Site data, saved files and permissions are deleted for all people in this browser. History and passwords only for " + person() + "."));
        v.add(main("Delete", () -> {
            long f = (on[1] ? StorageController.ClearFlags.COOKIES | StorageController.ClearFlags.DOM_STORAGES | StorageController.ClearFlags.AUTH_SESSIONS : 0) | (on[2] ? StorageController.ClearFlags.ALL_CACHES : 0) | (on[3] ? StorageController.ClearFlags.PERMISSIONS | StorageController.ClearFlags.SITE_SETTINGS : 0);
            at.closeSheet();
            if (on[0]) { at.put("history", List.of()); closed.clear(); }
            if (on[4]) app().vault.clear();
            if (f == 0) at.say("Deleted"); else app().engine().getStorageController().clearData(f).accept(z -> at.say("Deleted"), z -> at.say("Some data could not be deleted."));
        }));
        sheet("Delete browsing data", v);
    }

    /* ---- who was stopped, and the switches ---- */
    void shield() {
        Tab t = at.now;
        String site = Links.shown(t.uri);
        List<View> v = new ArrayList<>();
        v.add(look().label(t.free() ? "You allowed tracking on " + site + "." : t.stopped.isEmpty() ? "Nobody has tried to follow you here yet." : t.stopped.size() + " stopped on " + site + ":", 16, look().ink));
        if (!t.free() && !t.stopped.isEmpty()) { List<String> l = new ArrayList<>(t.stopped); Collections.sort(l); v.add(note(String.join("\n", l.subList(0, Math.min(30, l.size()))))); }
        ContentPermission p = t.tracking();
        boolean free = t.free();
        if (p != null) {
            TextView b = look().button(free ? "Stop tracking here again" : "Allow tracking on this site", free, x -> {
                int to = free ? ContentPermission.VALUE_DENY : ContentPermission.VALUE_ALLOW;
                if (t.secret) app().engine().getStorageController().setPrivateBrowsingPermanentPermission(p, to); else app().engine().getStorageController().setPermission(p, to);
                app().switches.free(Links.host(t.uri), !free);
                at.closeSheet();
                t.page.reload();
            });
            b.setLayoutParams(look().wide(14));
            v.add(b);
            if (!free) v.add(note("Only do this if the site doesn't work."));
        }
        v.add(row("All tracking switches", this::switches));
        sheet(free ? "Tracking is allowed" : "You are protected", v);
    }

    private void switches() {
        List<View> v = new ArrayList<>();
        v.add(look().toggle("Everything, the strongest", "Turns on every switch below. Off brings back the normal set.", app().switches.all(), on -> { app().switches.setAll(on); switches(); }));
        for (Switches.Point p : Switches.POINTS) v.add(look().toggle(p.name(), p.what(), app().switches.on(p.id()), on -> app().switches.set(p.id(), on)));
        v.add(note("Reload a page to see the change there."));
        sheet("Tracking switches", v);
    }

    /* ---- Tor mode ---- */
    void torAsk(String uri) {
        if (app().tor.on()) { at.open(false, uri); return; }
        at.confirm((uri.isEmpty() ? "" : Links.shown(uri) + " only opens through Tor. ") + "Tor mode sends everything this browser does through Tor, with the Orbot app. Your normal tabs close until you leave it, and private tabs close for good. Nothing from it is kept.\n\nSites see less of you than in a normal tab, but more than in Tor Browser: if your safety depends on it, use Tor Browser.", "Turn on Tor mode", () -> {
            var d = at.sheet("Turning on Tor mode", note("Looking for Orbot"));
            d.setCancelable(false);
            app().tor.enter(at::away, () -> { at.closeSheet(); at.open(true, uri); at.say("Tor mode is on"); }, why -> { at.closeSheet(); if (at.now == null) at.again(); sheet("Tor mode is off", new ArrayList<>(List.of(look().label(why, 16, look().ink), main("OK", at::closeSheet)))); });
        }, () -> { });
    }

    private void torLeave() {
        at.away();
        var d = at.sheet("Leaving Tor mode", note("Your normal tabs are coming back"));
        d.setCancelable(false);
        app().tor.leave(() -> { at.closeSheet(); at.again(); });
    }

    /* ---- web3 ---- */
    /** 0 no, 1 for now, 2 always. */
    void web3Ask(IntConsumer said) {
        int[] n = { 0 };
        List<View> v = new ArrayList<>(List.of(look().label("Web3 sites come through two services: " + Links.host(at.box.getString("web3:files", App.FILES)) + " for files and " + Links.host(at.box.getString("web3:names", App.NAMES)) + " for .eth names. They see your internet address and what you open. They can't change what you get: every part is checked on your phone.", 16, look().ink),
            at.pair("No", at::closeSheet, "Open", () -> { n[0] = 1; at.closeSheet(); }), row("Always open, don't ask again", () -> { n[0] = 2; at.closeSheet(); })));
        at.sheet("Open this web3 site?", v.toArray(new View[0])).setOnDismissListener(d -> { at.gone(d); said.accept(n[0]); });
    }

    private void web3() {
        EditText f = look().field(App.FILES, InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI), n = look().field(App.NAMES, InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        f.setText(at.box.getString("web3:files", ""));
        n.setText(at.box.getString("web3:names", ""));
        List<View> v = new ArrayList<>();
        v.add(note("For ipfs:// and ipns:// addresses and .eth names. Leave these empty for the usual services, or use your own."));
        v.add(head("Files come from"));
        v.add(f);
        v.add(head("Names are looked up at"));
        v.add(n);
        v.add(look().toggle("Open web3 sites without asking", "", at.box.getBoolean("web3:ok", false), on -> { at.box.edit().putBoolean("web3:ok", on).apply(); app().web3Changed(); }));
        v.add(main("Save", () -> {
            for (EditText e : List.of(f, n)) { String a = e.getText().toString().trim().replaceFirst("/+$", ""); if (!a.isEmpty() && !(a.startsWith("https://") || a.startsWith("http://") && Links.home(a))) { e.setError("It has to start with https"); return; } if (a.isEmpty()) at.box.edit().remove(e == f ? "web3:files" : "web3:names").apply(); else at.box.edit().putString(e == f ? "web3:files" : "web3:names", a).apply(); }
            app().web3Changed();
            at.closeSheet();
            at.say("Saved");
        }));
        sheet("Web3 services", v);
    }

    /* ---- people ---- */
    private List<JSONObject> crowd() { List<JSONObject> l = new ArrayList<>(); try { JSONArray a = new JSONArray(at.box.getString("people", "[]")); for (int i = 0; i < a.length(); i++) l.add(a.getJSONObject(i)); } catch (JSONException e) { /* only the first */ } return l; }

    private String person() { for (JSONObject p : crowd()) if (p.optString("id").equals(app().person())) return p.optString("name"); return "Me"; }

    private void people() {
        List<View> v = new ArrayList<>();
        v.add(row((app().person().isEmpty() ? "\u2713 " : "") + "Me", () -> change("")));
        for (JSONObject p : crowd()) {
            LinearLayout r = look().stack(false);
            r.addView(look().row((app().person().equals(p.optString("id")) ? "\u2713 " : "") + p.optString("name"), x -> change(p.optString("id"))), look().size(0, -2, 1, 0));
            r.addView(look().plain("\u2715", "Remove " + p.optString("name"), x -> at.confirm("Remove " + p.optString("name") + " with their tabs, history, bookmarks and passwords?", "Remove", () -> remove(p.optString("id")), () -> { })));
            v.add(r);
        }
        EditText e = look().field("Name", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        v.add(e);
        v.add(main("Add a person", () -> {
            String n = e.getText().toString().trim();
            if (n.isEmpty()) { e.setError("Write a name"); return; }
            String id = UUID.randomUUID().toString().substring(0, 8);
            List<JSONObject> l = crowd();
            try { l.add(new JSONObject().put("id", id).put("name", n)); } catch (JSONException x) { throw new IllegalStateException(x); }
            at.box.edit().putString("people", new JSONArray(l).toString()).apply();
            change(id);
        }));
        v.add(note("Each person has their own tabs, sign-ins, history, bookmarks and passwords. This keeps things tidy. It isn't a lock: anyone with this phone can change to another person."));
        sheet("People", v);
    }

    private void change(String id) {
        if (id.equals(app().person())) { at.closeSheet(); return; }
        at.closeSheet();
        at.away();
        at.box.edit().putString("person", id).apply();
        closed.clear();
        at.again();
        at.say("Now " + person());
    }

    private void remove(String id) {
        if (id.equals(app().person())) change("");
        List<JSONObject> l = crowd();
        l.removeIf(p -> p.optString("id").equals(id));
        var e = at.box.edit().putString("people", new JSONArray(l).toString());
        for (String k : at.box.getAll().keySet()) if (k.endsWith(":" + id)) e.remove(k);
        e.apply();
        app().engine().getStorageController().clearDataForSessionContext("p" + id);
        people();
    }

    /* ---- passwords ---- */
    private void vault() { at.closeSheet(); at.unlock(this::keys); }

    private void keys() {
        List<View> v = new ArrayList<>();
        List<JSONObject> l = app().vault.logins();
        if (l == null) { v.add(note("Your saved passwords can't be read any more on this phone. This can happen after its screen lock was changed or removed.")); v.add(main("Start again", () -> { app().vault.clear(); keys(); })); sheet("Passwords", v); return; }
        for (JSONObject o : l) v.add(row(Links.shown(o.optString("site")) + "\n" + (o.optString("user").isEmpty() ? "Without a name" : o.optString("user")), () -> key(o)));
        if (v.isEmpty()) v.add(note("When you sign in on a website, the browser asks whether to save the password. They are encrypted on this phone and are sent nowhere."));
        v.add(main("Add a password", () -> key(null)));
        v.add(row("My name, address and phone for forms", this::details));
        v.add(row("Bring in from another browser", this::bring));
        if (!l.isEmpty()) v.add(row("Save them all to a file", () -> at.confirm("Anyone who opens this file can read every password in it. Delete it when you are done.", "Save the file", this::out, () -> { })));
        secret("Passwords", v);
    }

    private void key(JSONObject o) {
        EditText s = look().field("Website, such as example.com", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI), u = look().field("User name or email", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD), p = look().field("Password", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        if (o != null) { s.setText(o.optString("site")); u.setText(o.optString("user")); p.setText(o.optString("pass")); }
        List<View> v = new ArrayList<>(List.of(s, u, p));
        v.add(row("Show the password", () -> p.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD)));
        if (o == null) v.add(row("Make a strong one", () -> { p.setText(Vault.fresh()); p.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD); }));
        v.add(row("Copy the password", () -> copy(p.getText().toString())));
        v.add(main("Save", () -> {
            String site = Vault.origin(s.getText().toString());
            if (site.isEmpty()) { s.setError("Write the website"); return; }
            if (p.getText().length() == 0) { p.setError("Write the password"); return; }
            JSONObject n = Vault.login(site, u.getText().toString(), p.getText().toString());
            if (o != null) try { n.put("id", o.optString("id")); } catch (JSONException e) { throw new IllegalStateException(e); }
            if (app().vault.put(n)) keys(); else at.say("The password could not be saved");
        }));
        if (o != null) v.add(row("Delete", () -> at.confirm("Delete this password? It can't be brought back.", "Delete", () -> { app().vault.drop(o.optString("id")); keys(); }, () -> { })));
        secret(o == null ? "New password" : Links.shown(o.optString("site")), v);
    }

    private void copy(String t) {
        ClipData c = ClipData.newPlainText("", t);
        if (Build.VERSION.SDK_INT >= 24) { PersistableBundle b = new PersistableBundle(); b.putBoolean("android.content.extra.IS_SENSITIVE", true); c.getDescription().setExtras(b); } // keyboards don't show it
        at.getSystemService(ClipboardManager.class).setPrimaryClip(c);
        at.say("Copied");
    }

    private void details() {
        String[][] f = { { "name", "Full name" }, { "email", "Email" }, { "phone", "Phone" }, { "street", "Street and house number" }, { "city", "City" }, { "state", "State" }, { "code", "PIN or postal code" }, { "country", "Country, two letters such as IN" }, { "company", "Company" } };
        JSONObject d = app().vault.details();
        List<View> v = new ArrayList<>();
        List<EditText> e = new ArrayList<>();
        v.add(note("A website gets these only when you tap a field and pick them. Card numbers are not saved."));
        for (String[] x : f) { EditText t = look().field(x[1], x[0].equals("phone") ? InputType.TYPE_CLASS_PHONE : x[0].equals("email") ? InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS : InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS); t.setText(d.optString(x[0])); e.add(t); v.add(t); }
        v.add(main("Save", () -> {
            JSONObject n = new JSONObject();
            try { for (int i = 0; i < f.length; i++) { String t = e.get(i).getText().toString().trim(); if (!t.isEmpty()) n.put(f[i][0], f[i][0].equals("country") ? t.toUpperCase(Locale.ROOT) : t); } } catch (JSONException x) { throw new IllegalStateException(x); }
            at.say(app().vault.details(n) ? "Saved" : "They could not be saved");
            at.closeSheet();
        }));
        secret("My details", v);
    }

    private void bring() {
        at.closeSheet();
        at.say("Pick the CSV file from your other browser");
        at.pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), u -> {
            if (u == null) return;
            new Thread(() -> {
                String said;
                try (InputStream in = at.getContentResolver().openInputStream(u[0])) {
                    ByteArrayOutputStream o = new ByteArrayOutputStream();
                    byte[] b = new byte[16384];
                    for (int n; in != null && (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > 5 << 20) throw new IOException("This file is too large for passwords."); }
                    int n = app().vault.add(new String(o.toByteArray(), StandardCharsets.UTF_8));
                    said = n + (n == 1 ? " password" : " passwords") + " added. Delete the file now, because anyone can read it.";
                } catch (IOException | RuntimeException e) { said = e.getMessage() == null ? "This file can't be read." : e.getMessage(); }
                at.say(said);
            }, "passwords").start();
        });
    }

    private void out() {
        at.pick(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/csv").putExtra(Intent.EXTRA_TITLE, "passwords.csv"), u -> {
            if (u == null) return;
            try (OutputStream o = at.getContentResolver().openOutputStream(u[0])) { o.write(app().vault.file().getBytes(StandardCharsets.UTF_8)); at.say("Saved. Anyone who opens the file can read your passwords."); } catch (IOException | RuntimeException e) { at.say("The file could not be saved."); }
        });
    }

    /* ---- settings ---- */
    private String size() { int p = at.box.getInt("text", 0); return p == 0 ? "as on the phone" : p + "%"; }

    private void text() {
        List<View> v = new ArrayList<>();
        for (int p : new int[] { 0, 80, 90, 100, 115, 130, 150, 175, 200 }) v.add(row((at.box.getInt("text", 0) == p ? "\u2713 " : "") + (p == 0 ? "As on the phone" : p + "%"), () -> { at.box.edit().putInt("text", p).apply(); app().text(); at.closeSheet(); if (!at.now.empty()) at.now.page.reload(); }));
        sheet("Text size", v);
    }

    private void settings() {
        List<View> v = new ArrayList<>();
        v.add(row("Search with: " + Links.SEARCH[at.box.getInt("search", 0)][0], this::search));
        v.add(row("AI model", at.ask::settings));
        v.add(row("Make this my browser", at::role));
        v.add(row("Tracking switches", this::switches));
        v.add(row("Web3 services", this::web3));
        v.add(row("Text size: " + size(), this::text));
        v.add(look().toggle("Developer tools from a computer", "Lets Firefox on a computer look into the pages here, over a USB cable, until this app closes. Needs USB debugging on the phone.", app().engine().getSettings().getRemoteDebuggingEnabled(), on -> app().engine().getSettings().setRemoteDebuggingEnabled(on)));
        sheet("Settings", v);
    }

    private void search() {
        List<View> v = new ArrayList<>();
        for (int i = 0; i < Links.SEARCH.length; i++) { int n = i; v.add(row((at.box.getInt("search", 0) == i ? "\u2713 " : "") + Links.SEARCH[i][0], () -> { at.box.edit().putInt("search", n).apply(); at.closeSheet(); })); }
        sheet("Search with", v);
    }

    void about() {
        Look l = look();
        sheet("What we can and can't stop", new ArrayList<>(List.of(
            l.label("Stopped, on every page: known trackers, their cookies, link tags that follow you, background reports, many fingerprinting scripts and coin miners. Other companies' cookies are kept apart for each site, so they can't join up what you do. Sites are told not to sell or share your data. Pages open encrypted.", 15, l.ink),
            l.label("Not stopped: your internet address, what you do on a site where you are signed in, some fingerprinting, and ads that don't track. There is no warning about dangerous sites. Your internet provider can see which sites you visit, except in Tor mode.", 15, l.ink),
            l.label("What this app sends: nothing to Timidlly. The engine gets its lists of trackers, bad certificates and harmful plugins from Mozilla, and your plugins look for new versions there; one switch turns that off. An online AI gets a page only after you say yes. Web3 sites come through the two services in Settings.", 15, l.ink),
            l.label("Tor mode needs the Orbot app. Plugins are Firefox add-ons for Android; those from the Chrome Web Store don't work. The developer tools here have no step-by-step debugger: for that, connect Firefox on a computer (Settings).", 15, l.ink),
            l.label("TheOpenAir Browser " + at.version() + " (" + Edition.NAME + ") by Timidlly. It is built on GeckoView by Mozilla (MPL 2.0), unchanged. Its source: https://github.com/mozilla-firefox/firefox. Not made or endorsed by Mozilla. Fonts: Inter and Space Grotesk (SIL Open Font License).", 13, l.ink2))));
    }
}
