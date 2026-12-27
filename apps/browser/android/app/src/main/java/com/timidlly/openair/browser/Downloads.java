package com.timidlly.openair.browser;

import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.MimeTypeMap;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Map;
import org.mozilla.geckoview.WebResponse;

/** Saves a file from a website to the phone's Downloads folder, after the person says yes. */
final class Downloads {
    private Downloads() { }

    private static void say(android.content.Context at, String s) { new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> android.widget.Toast.makeText(at, s, android.widget.Toast.LENGTH_LONG).show()); }

    private static String header(WebResponse r, String name) { for (Map.Entry<String, String> h : r.headers.entrySet()) if (h.getKey().equalsIgnoreCase(name)) return h.getValue(); return ""; }

    static void offer(MainActivity at, WebResponse r) {
        if (r.body == null) return;
        String type = header(r, "content-type").replaceFirst(";.*", "").trim(), name = android.webkit.URLUtil.guessFileName(r.uri, header(r, "content-disposition"), type.isEmpty() ? null : type).replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_");
        long size = -1;
        try { size = Long.parseLong(header(r, "content-length").trim()); } catch (NumberFormatException e) { /* not said */ }
        String much = size < 0 ? "" : " (" + android.text.format.Formatter.formatShortFileSize(at, size) + ")";
        String care = name.toLowerCase(java.util.Locale.ROOT).endsWith(".apk") ? "\n\nThis is an app. Only keep it if you trust " + Links.shown(r.uri) + "." : "";
        at.confirm("Download " + name + much + " from " + Links.shown(r.uri) + "?" + care, "Download", () -> new Thread(() -> save(at, r.body, name, type), "download").start(), () -> { try { r.body.close(); } catch (IOException e) { /* gone */ } });
    }

    /** Not on the main thread. */
    static void save(android.content.Context at, InputStream from, String name, String type) {
        say(at, "Downloading " + name);
        Uri u = null;
        File f = null;
        try (InputStream in = from) {
            OutputStream out;
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                String known = MimeTypeMap.getSingleton().getMimeTypeFromExtension(MimeTypeMap.getFileExtensionFromUrl(Uri.encode(name)));
                v.put(MediaStore.Downloads.DISPLAY_NAME, name);
                v.put(MediaStore.Downloads.MIME_TYPE, known != null ? known : type.isEmpty() ? "application/octet-stream" : type);
                v.put(MediaStore.Downloads.IS_PENDING, 1);
                u = at.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (u == null) throw new IOException("No place for it");
                out = at.getContentResolver().openOutputStream(u);
            } else {
                File d = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                f = new File(d, name);
                for (int i = 2; f.exists(); i++) f = new File(d, i + " " + name);
                out = new FileOutputStream(f);
            }
            try (OutputStream o = out) { byte[] b = new byte[65536]; for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n); }
            if (u != null) { ContentValues v = new ContentValues(); v.put(MediaStore.Downloads.IS_PENDING, 0); at.getContentResolver().update(u, v, null, null); }
            say(at, name + " is in your Downloads folder");
        } catch (IOException | RuntimeException e) {
            if (u != null) at.getContentResolver().delete(u, null, null);
            if (f != null) f.delete();
            say(at, name + " could not be downloaded");
        }
    }
}
