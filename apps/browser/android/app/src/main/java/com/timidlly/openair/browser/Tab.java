package com.timidlly.openair.browser;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.mozilla.geckoview.GeckoSession;
import org.mozilla.geckoview.GeckoSession.PermissionDelegate.ContentPermission;

/** One open page. */
final class Tab {
    GeckoSession page;
    /** secret: nothing of it is kept. tor: opened in Tor mode. */
    final boolean secret, tor;
    String uri = "", title = "", state = "", group = "", language = "";
    boolean back, forward, secure, loading, translated, byModel;
    int progress;
    final Set<String> stopped = new HashSet<>();
    List<ContentPermission> rights = List.of();

    Tab(boolean secret, boolean tor) { this.secret = secret || tor; this.tor = tor; }

    boolean empty() { return uri.isEmpty() || uri.equals("about:blank"); }

    /** The person's own choice to allow tracking on this site. */
    ContentPermission tracking() {
        for (ContentPermission p : rights) if (p.permission == GeckoSession.PermissionDelegate.PERMISSION_TRACKING) return p;
        return null;
    }

    boolean free() { ContentPermission p = tracking(); return p != null && p.value == ContentPermission.VALUE_ALLOW; }

    String name() { return !title.isEmpty() ? title : empty() ? "New tab" : Links.shown(uri); }
}
