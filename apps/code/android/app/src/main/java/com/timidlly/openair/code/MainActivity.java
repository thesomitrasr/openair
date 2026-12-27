package com.timidlly.openair.code;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.File;
import java.io.IOException;
import java.security.SecureRandom;
import org.json.*;

/** TheOpenAir Code on Android: the editor in a window of its own, with this phone's folders. */
public class MainActivity extends Activity {
    private static final int PICK = 1; private static Site site; private static Folders folders; // one server for the app, also after the screen turns
    private WebView web; private ValueCallback<Uri[]> picking; private boolean asked;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state); FrameLayout box = new FrameLayout(this); web = new WebView(this); box.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)); web.setBackgroundColor(getColor(R.color.background)); setContentView(box);
        try { if (site == null) start(); } catch (IOException e) { new AlertDialog.Builder(this).setMessage("TheOpenAir Code could not start: " + e.getMessage()).setPositiveButton("Close", (d, w) -> finish()).show(); return; }
        WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setSupportMultipleWindows(true); s.setJavaScriptCanOpenWindowsAutomatically(true); s.setMediaPlaybackRequiresUserGesture(true); CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { if (!r.isForMainFrame() || r.getUrl().toString().startsWith(site.home() + "/")) return false; outside(r.getUrl()); return true; }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; } // Android took its memory: open it again, files are saved as you type
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onCreateWindow(WebView v, boolean dialog, boolean byPerson, Message m) { // a link that wants its own window: ours stays here, others open in the browser
                WebView t = new WebView(MainActivity.this); t.setWebViewClient(new WebViewClient() { @Override public boolean shouldOverrideUrlLoading(WebView x, WebResourceRequest r) { if (r.getUrl().toString().startsWith(site.home() + "/")) web.loadUrl(r.getUrl().toString()); else outside(r.getUrl()); x.destroy(); return true; } });
                ((WebView.WebViewTransport) m.obj).setWebView(t); m.sendToTarget(); return true; }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) { if (picking != null) picking.onReceiveValue(null); picking = done; Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE); try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException e) { picking = null; done.onReceiveValue(null); } return true; }
        });
        if (state == null || web.restoreState(state) == null) web.loadUrl(site.start());
    }
    private void start() throws IOException {
        File own = new File(getExternalFilesDir(null) != null ? getExternalFilesDir(null) : getFilesDir(), "Projects"); if (!own.isDirectory() && !own.mkdirs()) throw new IOException("no room for the Projects folder"); folders = new Folders(); folders.set("Projects", own, true); look();
        byte[] b = new byte[32]; new SecureRandom().nextBytes(b); StringBuilder k = new StringBuilder(); for (byte x : b) k.append(String.format("%02x", x)); Context app = getApplicationContext();
        site = new Site(p -> app.getAssets().open("site/" + p), folders, new Ai(new Vault(app)), new Site.Phone() {
            @Override public JSONObject about() throws JSONException { look(); return new JSONObject().put("allFiles", allowed()).put("canAsk", Build.VERSION.SDK_INT >= 30); }
            @Override public void askAllFiles() { MainActivity a = now; if (a != null) a.runOnUiThread(a::ask); }
        }, k.toString(), 8780, 8786, 8787, 8788, 0);
    }
    private static MainActivity now;
    /** All files access is asked for only when the person wants to open a folder outside the app's own. Before Android 11 the ordinary storage question does the same. */
    private static boolean allowed() { if (Build.VERSION.SDK_INT >= 30) try { return (Boolean) Environment.class.getMethod("isExternalStorageManager").invoke(null); } catch (ReflectiveOperationException e) { return false; } MainActivity a = now; return a != null && a.checkSelfPermission(android.Manifest.permission.WRITE_EXTERNAL_STORAGE) == android.content.pm.PackageManager.PERMISSION_GRANTED; }
    private static void look() { folders.set("Phone", Environment.getExternalStorageDirectory(), allowed()); }
    private void ask() { asked = true; if (Build.VERSION.SDK_INT < 30) { requestPermissions(new String[] { android.Manifest.permission.WRITE_EXTERNAL_STORAGE }, 2); return; } try { startActivity(new Intent("android.settings.MANAGE_APP_ALL_FILES_ACCESS_PERMISSION", Uri.parse("package:" + getPackageName()))); } catch (ActivityNotFoundException e) { startActivity(new Intent("android.settings.MANAGE_ALL_FILES_ACCESS_PERMISSION")); } }
    private void outside(Uri u) { String s = String.valueOf(u.getScheme()); if (s.equals("https") || s.equals("http") || s.equals("mailto")) try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { /* no browser */ } }
    @Override protected void onStart() { super.onStart(); now = this; }
    @Override protected void onResume() { super.onResume(); now = this; if (folders != null) look(); if (asked && allowed()) { asked = false; web.evaluateJavascript("globalThis.openairRun && openairRun('openair.device.allowed')", null); } }
    @Override protected void onStop() { super.onStop(); CookieManager.getInstance().flush(); }
    @Override protected void onDestroy() { if (now == this) now = null; if (web != null) web.destroy(); super.onDestroy(); }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
    /** Back closes what is open in the editor first: Escape, then the side bar, then the app goes to the background. Nothing is ever thrown away. */
    @Override public void onBackPressed() { web.evaluateJavascript("globalThis.openairBack ? openairBack() : false", v -> { if (!"true".equals(v)) moveTaskToBack(true); }); }
    @Override protected void onActivityResult(int q, int r, Intent d) {
        super.onActivityResult(q, r, d); if (q != PICK || picking == null) return; Uri[] u = null;
        if (r == RESULT_OK && d != null) { ClipData c = d.getClipData(); if (c != null) { u = new Uri[c.getItemCount()]; for (int i = 0; i < u.length; i++) u[i] = c.getItemAt(i).getUri(); } else if (d.getData() != null) u = new Uri[] { d.getData() }; }
        picking.onReceiveValue(u); picking = null;
    }
}
