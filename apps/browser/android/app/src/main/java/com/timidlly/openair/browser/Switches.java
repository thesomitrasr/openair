package com.timidlly.openair.browser;

import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.mozilla.geckoview.ContentBlocking;
import org.mozilla.geckoview.GeckoPreferenceController;
import org.mozilla.geckoview.GeckoPreferenceController.SetGeckoPreference;
import org.mozilla.geckoview.GeckoRuntime;

/** Every way a site, or this browser itself, could follow the person, each with its own switch. The same list as the desktop's privacy.mjs. */
final class Switches {
    record Point(String id, boolean first, String name, String what) { }

    static final Point[] POINTS = {
        new Point("trackers", true, "Trackers and tracking ads", "Requests to known trackers, analytics and ad companies."),
        new Point("beacons", true, "Reports sent in the background", "Pings and beacons, which pages use to report what you do, also when you leave."),
        new Point("cookies", true, "Cookies from other companies", "Their cookies are kept apart on each site, so they can't join up what you do."),
        new Point("tags", true, "Tags on links", "Parts such as fbclid and utm that say who clicked what."),
        new Point("referrer", true, "The page you came from", "Other sites get only the site's name."),
        new Point("device", true, "Your phone's fingerprint", "Pictures, sound, fonts and other details that make a phone stand out are blurred."),
        new Point("address", true, "Your network address in calls", "Video calls can't read the addresses inside your network."),
        new Point("ask", true, "Tell sites not to track", "Sends the Global Privacy Control signal, which is binding in some places."),
        new Point("scripts", false, "All programs from other companies", "The strongest one. Many sites will look broken until you allow them."),
        new Point("forget", false, "Site data after the last tab closes", "Signs you out of a site when you close its last tab."),
        new Point("quiet", false, "This browser's own updates of lists", "What it fetches by itself, from Mozilla: lists of trackers, of bad certificates and of harmful plugins, and new versions of your plugins. Off means older, less safe lists."),
    };

    private final SharedPreferences box;
    private GeckoRuntime engine;
    private Bridge bridge;
    private int web3;

    Switches(SharedPreferences box) { this.box = box; }

    boolean on(String id) { for (Point p : POINTS) if (p.id.equals(id)) return box.getBoolean("point:" + id, p.first); return false; }

    boolean all() { for (Point p : POINTS) if (!on(p.id)) return false; return true; }

    void set(String id, boolean on) { box.edit().putBoolean("point:" + id, on).apply(); apply(); }

    void setAll(boolean on) { SharedPreferences.Editor e = box.edit(); for (Point p : POINTS) if (on) e.putBoolean("point:" + p.id, true); else e.remove("point:" + p.id); e.apply(); apply(); }

    /** Sites where the person allowed tracking. */
    Set<String> free() { return new HashSet<>(box.getStringSet("free", Set.of())); }

    void free(String host, boolean on) { Set<String> s = free(); if (on) s.add(host); else s.remove(host); box.edit().putStringSet("free", s).apply(); config(); }

    void web3(int port) { if (web3 != port) { web3 = port; config(); } }

    void start(GeckoRuntime engine, Bridge bridge) { this.engine = engine; this.bridge = bridge; apply(); }

    private void config() {
        try { bridge.config(new JSONObject().put("beacons", on("beacons")).put("scripts", on("scripts")).put("free", new JSONArray(free())).put("web3", web3)); } catch (JSONException e) { throw new IllegalStateException(e); }
    }

    void apply() {
        boolean t = on("trackers"), c = on("cookies"), g = on("tags"), d = on("device");
        ContentBlocking.Settings s = engine.getSettings().getContentBlocking();
        s.setAntiTracking(t ? ContentBlocking.AntiTracking.STRICT : ContentBlocking.AntiTracking.NONE);
        s.setEnhancedTrackingProtectionLevel(t ? ContentBlocking.EtpLevel.STRICT : ContentBlocking.EtpLevel.NONE);
        s.setStrictSocialTrackingProtection(t);
        s.setEmailTrackerBlockingPrivateBrowsing(t);
        s.setBounceTrackingProtectionMode(t ? ContentBlocking.BounceTrackingProtectionMode.BOUNCE_TRACKING_PROTECTION_MODE_ENABLED : ContentBlocking.BounceTrackingProtectionMode.BOUNCE_TRACKING_PROTECTION_MODE_DISABLED);
        s.setCookieBehavior(c ? ContentBlocking.CookieBehavior.ACCEPT_FIRST_PARTY_AND_ISOLATE_OTHERS : ContentBlocking.CookieBehavior.ACCEPT_ALL);
        s.setCookieBehaviorPrivateMode(ContentBlocking.CookieBehavior.ACCEPT_FIRST_PARTY_AND_ISOLATE_OTHERS);
        s.setCookiePurging(c);
        s.setQueryParameterStrippingEnabled(g);
        s.setQueryParameterStrippingPrivateBrowsingEnabled(g);
        engine.getSettings().setFingerprintingProtection(d).setFingerprintingProtectionPrivateBrowsing(true).setGlobalPrivacyControl(on("ask"));
        prefs(List.of());
        config();
    }

    static SetGeckoPreference<?> is(String name, Object v) {
        int b = GeckoPreferenceController.PREF_BRANCH_DEFAULT; // never saved: every start begins from the engine's own values
        return v instanceof Boolean x ? SetGeckoPreference.setBoolPref(name, x, b) : v instanceof Integer x ? SetGeckoPreference.setIntPref(name, x, b) : SetGeckoPreference.setStringPref(name, (String) v, b);
    }

    /** What the engine would otherwise send or look up by itself, off for everyone, and the switches that are engine settings. */
    void prefs(List<SetGeckoPreference<?>> more) {
        boolean quiet = on("quiet"), near = on("address");
        List<SetGeckoPreference<?>> l = new ArrayList<>(List.of(
            is("network.captive-portal-service.enabled", false), is("network.connectivity-service.enabled", false),
            is("extensions.systemAddon.update.enabled", false), is("extensions.update.enabled", false), is("extensions.getAddons.cache.enabled", false),
            is("browser.region.update.enabled", false), is("browser.region.network.url", ""), is("geo.provider.network.url", ""), is("media.gmp-manager.url", ""),
            is("datareporting.healthreport.uploadEnabled", false), is("dom.push.enabled", false), is("dom.push.connection.enabled", false),
            is("network.dns.disablePrefetch", true), is("network.prefetch-next", false), is("network.http.speculative-parallel-limit", 0), // no connections before the person taps
            is("browser.send_pings", false), is("dom.security.https_only_mode.upgrade_onion", false),
            is("beacon.enabled", !on("beacons")),
            is("network.http.referer.XOriginTrimmingPolicy", on("referrer") ? 2 : 0),
            is("media.peerconnection.ice.default_address_only", near), is("media.peerconnection.ice.no_host", near),
            is("services.settings.poll_interval", quiet ? Integer.MAX_VALUE : 86400), is("browser.safebrowsing.provider.mozilla.updateURL", quiet ? "" : "moz-sbrs:://antitracking")));
        l.addAll(more);
        GeckoPreferenceController.setGeckoPrefs(l);
    }
}
