package com.timidlly.openair.browser;

import android.net.Uri;
import java.net.IDN;
import java.util.Locale;
import java.util.regex.Pattern;

/** What the person typed, turned into an address, and links without the parts that only follow people. */
final class Links {
    static final String[] TAGS = { "fbclid", "gclid", "dclid", "gbraid", "wbraid", "msclkid", "yclid", "twclid", "ttclid", "igshid", "igsh", "mc_eid", "mc_cid", "_hsenc", "_hsmi", "vero_id", "oly_anon_id", "oly_enc_id",
        "wickedid", "s_cid", "mkt_tok", "ml_subscriber", "ml_subscriber_hash", "rb_clickid", "_openstat", "srsltid", "li_fat_id", "epik", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id", "utm_name", "utm_reader", "utm_social" };
    static final String[][] SEARCH = { { "DuckDuckGo", "https://duckduckgo.com/?q=" }, { "Brave Search", "https://search.brave.com/search?q=" }, { "Startpage", "https://www.startpage.com/do/search?q=" }, { "Ecosia", "https://www.ecosia.org/search?q=" }, { "Google", "https://www.google.com/search?q=" }, { "Bing", "https://www.bing.com/search?q=" } };
    private static final Pattern HOST = Pattern.compile("^(localhost|\\[[0-9a-f:]+\\]|(\\d{1,3}\\.){3}\\d{1,3}|([\\p{L}\\p{N}_-]+\\.)+\\p{L}{2,})(:\\d+)?([/?#].*)?$", Pattern.CASE_INSENSITIVE);

    private Links() { }

    static String address(String typed, int search) {
        String t = typed.trim(), web3 = Web3.address(t);
        if (!web3.isEmpty()) return web3;
        if (t.matches("(?i)([a-z0-9-]+\\.)+onion(:\\d+)?([/?#]\\S*)?")) return "http://" + t; // Tor itself encrypts these
        if (t.matches("(?i)^(https?|about|view-source):.*")) return t.toLowerCase(Locale.ROOT).startsWith("about:") && !t.equalsIgnoreCase("about:blank") ? "about:blank" : t;
        if (!t.contains(" ") && HOST.matcher(t).matches()) return (home(t) ? "http://" : "https://") + t;
        return SEARCH[Math.max(0, Math.min(search, SEARCH.length - 1))][1] + Uri.encode(t);
    }

    /** Things on the person's own device or home network often have no encryption. */
    static boolean home(String hostAndMore) {
        String h = hostAndMore.replaceFirst("(?i)^https?://", "").replaceFirst("[/?#].*$", "").replaceFirst(":\\d+$", "").toLowerCase(Locale.ROOT);
        return h.equals("localhost") || h.endsWith(".local") || h.startsWith("[") || h.matches("(127|10)\\..*|192\\.168\\..*|172\\.(1[6-9]|2\\d|3[01])\\..*") && h.matches("[\\d.]+");
    }

    /** Checked by its own address or by Tor, so a missing lock means nothing here. */
    static boolean sealed(String uri) { return uri.matches("(ipfs|ipns|web3)://.*") || Tor.onion(uri); }

    static String host(String uri) {
        try { String h = Uri.parse(uri).getHost(); return h == null ? "" : h.replaceFirst("^www\\.", ""); } catch (RuntimeException e) { return ""; }
    }

    /** The name shown for a site. Names that mix alphabets, a trick to look like another site, stay in their plain form. */
    static String shown(String uri) {
        String h = host(uri);
        if (uri.matches("ip[fn]s://.*")) return h.contains(".") ? h : uri.substring(0, 4) + " " + h.substring(0, Math.min(8, h.length())) + "\u2026" + h.substring(Math.max(0, h.length() - 6));
        if (h.endsWith(".onion") && h.length() > 40) return h.substring(0, 12) + "\u2026" + h.substring(h.length() - 12);
        if (!h.contains("xn--")) return h;
        String u = IDN.toUnicode(h, IDN.ALLOW_UNASSIGNED);
        Character.UnicodeScript one = null;
        for (int i = 0; i < u.length(); i = u.offsetByCodePoints(i, 1)) {
            Character.UnicodeScript s = Character.UnicodeScript.of(u.codePointAt(i));
            if (s == Character.UnicodeScript.COMMON || s == Character.UnicodeScript.INHERITED) continue;
            if (one != null && one != s || s == Character.UnicodeScript.CYRILLIC || s == Character.UnicodeScript.GREEK) return h;
            one = s;
        }
        return u;
    }
}
