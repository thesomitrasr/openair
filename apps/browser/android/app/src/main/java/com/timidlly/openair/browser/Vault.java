package com.timidlly.openair.browser;

import java.io.IOException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.mozilla.geckoview.Autocomplete;
import org.mozilla.geckoview.GeckoResult;

/** The person's passwords and address details, encrypted with a key that never leaves the phone's own key store. A page gets one only when the person picks it. */
final class Vault implements Autocomplete.StorageDelegate {
    private final App app;

    Vault(App app) { this.app = app; }

    private String name(String what) { return app.key(what); }

    private List<JSONObject> read(String what) {
        List<JSONObject> l = new ArrayList<>();
        try { String t = new Keys(app.box).get(name(what)); if (!t.isEmpty()) { JSONArray a = new JSONArray(t); for (int i = 0; i < a.length(); i++) l.add(a.getJSONObject(i)); } } catch (Exception e) { return null; } // the phone's key store lost the key
        return l;
    }

    private boolean write(String what, List<JSONObject> l) { try { new Keys(app.box).put(name(what), l.isEmpty() ? "" : new JSONArray(l).toString()); return true; } catch (Exception e) { return false; } }

    /** Nothing when they can't be read any more. */
    List<JSONObject> logins() { return read("logins"); }

    static JSONObject login(String site, String user, String pass) { try { return new JSONObject().put("id", UUID.randomUUID().toString()).put("site", site).put("user", user).put("pass", pass).put("at", System.currentTimeMillis()); } catch (JSONException e) { throw new IllegalStateException(e); } }

    /** The same site and name is one password, changed. */
    boolean put(JSONObject x) {
        List<JSONObject> l = logins();
        if (l == null) return false;
        l.removeIf(o -> o.optString("id").equals(x.optString("id")) || o.optString("site").equals(x.optString("site")) && o.optString("user").equals(x.optString("user")));
        l.add(x);
        l.sort((a, b) -> Links.host(a.optString("site")).compareToIgnoreCase(Links.host(b.optString("site"))));
        return write("logins", l);
    }

    boolean drop(String id) { List<JSONObject> l = logins(); if (l == null) return false; l.removeIf(o -> o.optString("id").equals(id)); return write("logins", l); }

    void clear() { try { new Keys(app.box).put(name("logins"), ""); new Keys(app.box).put(name("details"), ""); } catch (Exception e) { /* gone */ } }

    JSONObject details() { List<JSONObject> l = read("details"); return l == null || l.isEmpty() ? new JSONObject() : l.get(0); }

    boolean details(JSONObject d) { return write("details", List.of(d)); }

    /* ---- what the engine asks ---- */
    private static Autocomplete.LoginEntry entry(JSONObject o) { return new Autocomplete.LoginEntry.Builder().guid(o.optString("id")).origin(o.optString("site")).formActionOrigin(o.optString("site")).username(o.optString("user")).password(o.optString("pass")).build(); }

    @Override public GeckoResult<Autocomplete.LoginEntry[]> onLoginFetch(String domain) {
        List<Autocomplete.LoginEntry> o = new ArrayList<>();
        List<JSONObject> l = app.tor.on() ? null : logins();
        if (l != null) for (JSONObject x : l) { String h = Links.host(x.optString("site")); if (h.equals(domain) || h.endsWith("." + domain)) o.add(entry(x)); }
        return GeckoResult.fromValue(o.toArray(new Autocomplete.LoginEntry[0]));
    }

    @Override public GeckoResult<Autocomplete.LoginEntry[]> onLoginFetch() {
        List<Autocomplete.LoginEntry> o = new ArrayList<>();
        List<JSONObject> l = app.tor.on() ? null : logins();
        if (l != null) for (JSONObject x : l) o.add(entry(x));
        return GeckoResult.fromValue(o.toArray(new Autocomplete.LoginEntry[0]));
    }

    @Override public void onLoginSave(Autocomplete.LoginEntry e) {
        JSONObject x = login(e.origin, e.username, e.password);
        try { if (e.guid != null && !e.guid.isEmpty()) x.put("id", e.guid); } catch (JSONException y) { throw new IllegalStateException(y); }
        if (app.screen != null) app.screen.say(put(x) ? "Password saved" : "The password could not be saved"); else put(x);
    }

    @Override public GeckoResult<Autocomplete.Address[]> onAddressFetch() {
        JSONObject d = app.tor.on() ? new JSONObject() : details();
        if (d.length() == 0) return GeckoResult.fromValue(new Autocomplete.Address[0]);
        String n = d.optString("name");
        int i = n.lastIndexOf(' ');
        return GeckoResult.fromValue(new Autocomplete.Address[] { new Autocomplete.Address.Builder().guid("details").name(n).givenName(i < 0 ? n : n.substring(0, i)).familyName(i < 0 ? "" : n.substring(i + 1)).organization(d.optString("company")).streetAddress(d.optString("street")).addressLevel2(d.optString("city")).addressLevel1(d.optString("state")).postalCode(d.optString("code")).country(d.optString("country")).tel(d.optString("phone")).email(d.optString("email")).build() });
    }

    /* ---- in and out as a file, the way other browsers write it ---- */
    static List<List<String>> csv(String t) {
        List<List<String>> rows = new ArrayList<>();
        List<String> row = new ArrayList<>();
        StringBuilder x = new StringBuilder();
        boolean q = false;
        for (int i = 0; i < t.length(); i++) {
            char c = t.charAt(i);
            if (q) { if (c != '"') x.append(c); else if (i + 1 < t.length() && t.charAt(i + 1) == '"') { x.append('"'); i++; } else q = false; }
            else if (c == '"') q = true;
            else if (c == ',') { row.add(x.toString()); x.setLength(0); }
            else if (c == '\n') { row.add(x.toString()); x.setLength(0); rows.add(row); row = new ArrayList<>(); }
            else if (c != '\r') x.append(c);
        }
        if (x.length() > 0 || !row.isEmpty()) { row.add(x.toString()); rows.add(row); }
        return rows;
    }

    /** How many were added. */
    int add(String file) throws IOException {
        List<List<String>> rows = csv(file.replaceFirst("^\uFEFF", ""));
        if (rows.isEmpty()) throw new IOException("This file is empty.");
        List<String> head = new ArrayList<>();
        for (String h : rows.get(0)) head.add(h.trim().toLowerCase(Locale.ROOT));
        int u = first(head, "url", "website", "login_uri", "origin"), n = first(head, "username", "login_username", "user"), p = first(head, "password", "login_password");
        if (u < 0 || p < 0) throw new IOException("This isn't a password file. Save one from your other browser as CSV.");
        List<JSONObject> l = logins();
        if (l == null) throw new IOException("Your saved passwords can't be read any more on this phone.");
        int added = 0;
        for (List<String> r : rows.subList(1, rows.size())) {
            if (r.size() <= Math.max(u, p) || r.get(p).isEmpty()) continue;
            String site = origin(r.get(u)), user = n >= 0 && n < r.size() ? r.get(n) : "";
            if (site.isEmpty()) continue;
            l.removeIf(o -> o.optString("site").equals(site) && o.optString("user").equals(user));
            l.add(login(site, user, r.get(p)));
            added++;
        }
        l.sort((a, b) -> Links.host(a.optString("site")).compareToIgnoreCase(Links.host(b.optString("site"))));
        if (!write("logins", l)) throw new IOException("The passwords could not be saved.");
        return added;
    }

    private static int first(List<String> head, String... names) { for (String n : names) if (head.contains(n)) return head.indexOf(n); return -1; }

    static String origin(String url) { java.util.regex.Matcher m = java.util.regex.Pattern.compile("^(?:(https?)://)?([^/?#\\s@]+)([/?#].*)?$", java.util.regex.Pattern.CASE_INSENSITIVE).matcher(url.trim()); return m.matches() && m.group(2).matches("([\\p{L}\\p{N}._-]+|\\[[0-9a-fA-F:]+\\])(:\\d+)?") ? (m.group(1) == null ? "https" : m.group(1).toLowerCase(Locale.ROOT)) + "://" + m.group(2).toLowerCase(Locale.ROOT) : ""; }

    String file() {
        StringBuilder s = new StringBuilder("url,username,password\n");
        List<JSONObject> l = logins();
        if (l != null) for (JSONObject o : l) s.append(quoted(o.optString("site"))).append(',').append(quoted(o.optString("user"))).append(',').append(quoted(o.optString("pass"))).append('\n');
        return s.toString();
    }

    private static String quoted(String t) { return '"' + t.replace("\"", "\"\"") + '"'; }

    static String fresh() {
        String a = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789-_!@#%+=";
        SecureRandom r = new SecureRandom();
        for (;;) { StringBuilder s = new StringBuilder(); for (int i = 0; i < 20; i++) s.append(a.charAt(r.nextInt(a.length()))); String t = s.toString(); if (t.matches(".*[a-z].*") && t.matches(".*[A-Z].*") && t.matches(".*\\d.*") && t.matches(".*[^\\w].*")) return t; }
    }
}
