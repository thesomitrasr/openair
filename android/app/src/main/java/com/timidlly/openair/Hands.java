package com.timidlly.openair;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.app.KeyguardManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Path;
import android.graphics.Point;
import android.graphics.Rect;
import android.hardware.HardwareBuffer;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.Display;
import android.view.KeyEvent;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;

import com.timidlly.openair.core.Screen;
import com.timidlly.openair.core.ScreenDriver;
import com.timidlly.openair.core.Text;
import com.timidlly.openair.core.Tool;

import java.io.ByteArrayOutputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** OpenAir's eyes and hands: Android's accessibility service. It also carries the leaf that floats over every app. */
public final class Hands extends AccessibilityService {
    static volatile Hands on;
    private volatile long lastChange;
    private android.content.BroadcastReceiver screenWatch;
    private long lastVolumeDown;

    @Override protected void onServiceConnected() {
        on = this;
        Leaf.attach(this);
        if (screenWatch != null) return;
        screenWatch = new android.content.BroadcastReceiver() {
            @Override public void onReceive(android.content.Context c, android.content.Intent i) { Leaf.screen(!android.content.Intent.ACTION_SCREEN_OFF.equals(i.getAction())); }
        };
        android.content.IntentFilter f = new android.content.IntentFilter(android.content.Intent.ACTION_SCREEN_OFF);
        f.addAction(android.content.Intent.ACTION_SCREEN_ON);
        f.addAction(android.content.Intent.ACTION_USER_PRESENT);
        registerReceiver(screenWatch, f); // Only Android itself can send these three.
    }

    @Override public void onDestroy() {
        if (screenWatch != null) try { unregisterReceiver(screenWatch); } catch (IllegalArgumentException e) { /* it was not registered */ }
        screenWatch = null;
        if (on == this) { Leaf.detach(); on = null; }
        super.onDestroy();
    }

    @Override public boolean onUnbind(android.content.Intent intent) {
        Leaf.detach();
        on = null;
        App.the.runner.stop();
        return false;
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent e) {
        // OpenAir's own bar and marks change all the time while it works. Waiting for them to be still would only cost time.
        if (getPackageName().contentEquals(String.valueOf(e.getPackageName()))) return;
        int real = AccessibilityEvent.WINDOWS_CHANGE_ACTIVE | AccessibilityEvent.WINDOWS_CHANGE_FOCUSED | AccessibilityEvent.WINDOWS_CHANGE_PIP;
        if (e.getEventType() == AccessibilityEvent.TYPE_WINDOWS_CHANGED && (e.getWindowChanges() & real) == 0) return;
        lastChange = SystemClock.uptimeMillis();
    }
    @Override public void onInterrupt() { }
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); Leaf.turned(); }

    /** Volume down twice within a second stops everything, like Esc twice in Freefall. */
    @Override protected boolean onKeyEvent(KeyEvent e) {
        if (e.getKeyCode() == KeyEvent.KEYCODE_VOLUME_DOWN && e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) {
            long now = SystemClock.uptimeMillis();
            // Not in a call: whoever makes it quieter does not want to end the talk. There the Stop button does it.
            if (!Calls.busy() && now - lastVolumeDown < 1000 && Leaf.isWorking()) App.the.runner.stop();
            lastVolumeDown = now;
        }
        return false;
    }

    /** The sheet has to be gone before OpenAir looks at the app behind it. */
    static void waitForOwnSheet() {
        Hands h = on;
        if (h == null) return;
        long end = SystemClock.uptimeMillis() + 2500;
        while (SystemClock.uptimeMillis() < end) {
            AccessibilityNodeInfo r = h.getRootInActiveWindow();
            if (r != null && !h.getPackageName().contentEquals(String.valueOf(r.getPackageName()))) return;
            SystemClock.sleep(80);
        }
    }

    // ---- the buttons of a call ----

    /** True while this app is open in front of the person. */
    static boolean showing(String pkg) {
        Hands h = on;
        if (h == null || h.getSystemService(KeyguardManager.class).isKeyguardLocked() || !h.getSystemService(android.os.PowerManager.class).isInteractive()) return false;
        AccessibilityNodeInfo r = h.getRootInActiveWindow();
        return r != null && pkg.contentEquals(String.valueOf(r.getPackageName()));
    }

    /** Call screens hide their buttons after a while. A touch on the picture brings them back. */
    static void wake(String pkg) {
        Hands h = on;
        if (h == null || !showing(pkg)) return;
        Point s = h.size();
        h.tap(s.x / 2, s.y * 62 / 100, false);
        SystemClock.sleep(500);
    }

    /**
     * Presses a button by its name on any window of an app, such as the one of a call. want is null for a plain
     * button, or how a switch such as Speaker should be: then it is only pressed when it is not like that yet.
     */
    static boolean press(String pkg, java.util.regex.Pattern name, Boolean want) {
        Hands h = on;
        if (h == null) return false;
        java.util.ArrayDeque<AccessibilityNodeInfo> all = new java.util.ArrayDeque<>();
        for (AccessibilityWindowInfo w : h.getWindows()) {
            AccessibilityNodeInfo r = w.getRoot();
            if (r != null && pkg.contentEquals(String.valueOf(r.getPackageName()))) all.add(r);
        }
        for (int i = 0; i < 1500 && !all.isEmpty(); i++) {
            AccessibilityNodeInfo n = all.poll();
            for (int k = 0; k < n.getChildCount(); k++) { AccessibilityNodeInfo c = n.getChild(k); if (c != null) all.add(c); }
            String s = n.getContentDescription() != null ? n.getContentDescription().toString() : n.getText() == null ? "" : n.getText().toString();
            if (s.length() > 40 || !n.isVisibleToUser() || !name.matcher(s.trim()).matches()) continue;
            AccessibilityNodeInfo b = n;
            for (int up = 0; up < 4 && b != null && !b.isClickable(); up++) b = b.getParent();
            if (b == null) continue;
            if (want != null) {
                String t = s.toLowerCase(java.util.Locale.ROOT);
                boolean now = n.isChecked() || n.isSelected() || b.isChecked() || b.isSelected() || t.contains("turn off") || t.contains("stop ") || t.matches(".*\\bon\\b.*") && !t.contains("turn on");
                if (now == want) return true;
            }
            if (b.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return true;
        }
        return false;
    }

    /**
     * The seconds on the clock that a call screen shows once the other person has picked up, or -1 when the windows
     * of these apps show none. Only short texts are looked at, and never a password field.
     */
    static int clock(java.util.regex.Pattern apps) {
        Hands h = on;
        if (h == null) return -1;
        try {
            java.util.ArrayDeque<AccessibilityNodeInfo> all = new java.util.ArrayDeque<>();
            for (AccessibilityWindowInfo w : h.getWindows()) {
                AccessibilityNodeInfo r = w.getRoot();
                if (r != null && apps.matcher(String.valueOf(r.getPackageName())).matches()) all.add(r);
            }
            for (int i = 0; i < 1500 && !all.isEmpty(); i++) {
                AccessibilityNodeInfo n = all.poll();
                for (int k = 0; k < n.getChildCount(); k++) { AccessibilityNodeInfo c = n.getChild(k); if (c != null) all.add(c); }
                CharSequence t = n.isPassword() ? null : n.getText();
                int s = t == null || t.length() > 16 ? -1 : com.timidlly.openair.core.OnBehalf.clock(t.toString());
                if (s >= 0) return s;
            }
        } catch (RuntimeException e) { /* a window went away while it was read */ }
        return -1;
    }

    // ---- reading ----

    private static final class Reading {
        final Screen screen = new Screen();
        final Map<Integer, AccessibilityNodeInfo> nodes = new HashMap<>();
    }

    private Reading read() {
        Reading r = new Reading();
        Screen s = r.screen;
        Point size = size();
        s.width = size.x;
        s.height = size.y;
        s.locked = getSystemService(KeyguardManager.class).isKeyguardLocked();
        AccessibilityNodeInfo root = getRootInActiveWindow();
        for (AccessibilityWindowInfo w : getWindows()) {
            if (w.getType() == AccessibilityWindowInfo.TYPE_INPUT_METHOD) s.keyboard = true;
            if (w.isActive() && w.getTitle() != null) s.title = w.getTitle().toString();
            if (root == null && w.getType() == AccessibilityWindowInfo.TYPE_APPLICATION && w.isActive()) root = w.getRoot();
        }
        if (root == null) { s.hidden = true; return r; }
        s.app = String.valueOf(root.getPackageName());
        s.appName = App.appName(this, s.app);
        if (s.locked) return r;
        int[] budget = {6000};
        // A menu or a list that drops down is a window of its own, on top of its app. It comes first.
        int main = root.getWindowId(), layer = Integer.MAX_VALUE;
        List<AccessibilityWindowInfo> all = getWindows();
        for (AccessibilityWindowInfo w : all) if (w.getId() == main) layer = w.getLayer();
        for (AccessibilityWindowInfo w : all) {
            if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION || w.getId() == main || w.getLayer() <= layer) continue;
            AccessibilityNodeInfo other = w.getRoot();
            if (other != null && s.app.contentEquals(String.valueOf(other.getPackageName()))) walk(other, r, false, budget, 0);
        }
        walk(root, r, false, budget, 0);
        return r;
    }

    private Point size() {
        Rect b = getSystemService(WindowManager.class).getMaximumWindowMetrics().getBounds();
        return new Point(b.width(), b.height());
    }

    private void walk(AccessibilityNodeInfo n, Reading r, boolean covered, int[] budget, int depth) {
        if (n == null || budget[0]-- <= 0 || depth > 100) return;
        if (!n.isVisibleToUser()) return;
        Rect b = new Rect();
        n.getBoundsInScreen(b);
        boolean press = n.isClickable() || n.isLongClickable() || n.isCheckable() || n.isEditable();
        String own = own(n);
        boolean useful = press || n.isScrollable() || !own.isEmpty() && !covered;
        boolean covers = covered;
        if (useful && b.width() > 1 && b.height() > 1) {
            Screen.Element e = new Screen.Element();
            e.id = r.screen.elements.size() + 1;
            e.role = role(n);
            e.password = n.isPassword();
            e.editable = n.isEditable();
            e.hint = str(n.getHintText());
            // A row's texts belong to the row, so the model sees one thing to press with all its words.
            String label = own.isEmpty() && press && !n.isEditable() ? below(n, new StringBuilder(), 0) : own;
            if (e.editable && n.isShowingHintText()) { e.hint = own.isEmpty() ? e.hint : own; label = ""; }
            e.text = e.password ? "" : Text.clip(label, 400);
            if (e.hint.isEmpty() && e.text.isEmpty() && n.getViewIdResourceName() != null) e.hint = idWords(n.getViewIdResourceName());
            e.left = Math.max(0, b.left);
            e.top = Math.max(0, b.top);
            e.right = Math.min(r.screen.width, b.right);
            e.bottom = Math.min(r.screen.height, b.bottom);
            e.clickable = n.isClickable() || n.isCheckable();
            e.longClickable = n.isLongClickable();
            e.scrollable = n.isScrollable();
            e.checkable = n.isCheckable();
            e.checked = checked(n);
            e.selected = n.isSelected();
            e.focused = n.isFocused();
            e.enabled = n.isEnabled();
            if (e.right > e.left && e.bottom > e.top && !(n.isScrollable() && !press && b.width() < 8)) {
                r.screen.elements.add(e);
                r.nodes.put(e.id, n);
                if (press && !e.text.isEmpty()) covers = true;
            }
        }
        for (int i = 0; i < n.getChildCount(); i++) walk(n.getChild(i), r, covers, budget, depth + 1);
    }

    @SuppressWarnings("deprecation") // The replacement, getChecked(), starts at Android 16.
    private static boolean checked(AccessibilityNodeInfo n) { return n.isChecked(); }

    private static String str(CharSequence c) { return c == null ? "" : Text.oneLine(c.toString()); }

    private static String own(AccessibilityNodeInfo n) {
        String t = str(n.getText()), d = str(n.getContentDescription());
        if (n.isPassword()) return d;
        return t.isEmpty() ? d : d.isEmpty() || d.equals(t) || t.contains(d) ? t : t + " | " + d;
    }

    private static String below(AccessibilityNodeInfo n, StringBuilder sb, int depth) {
        if (depth > 8 || sb.length() > 400) return sb.toString();
        for (int i = 0; i < n.getChildCount(); i++) {
            AccessibilityNodeInfo c = n.getChild(i);
            if (c == null || !c.isVisibleToUser() || c.isClickable() || c.isEditable()) continue;
            String t = own(c);
            if (!t.isEmpty()) sb.append(sb.length() == 0 ? "" : " | ").append(t);
            below(c, sb, depth + 1);
        }
        return sb.toString();
    }

    /** com.app:id/btn_send becomes "send", which helps with buttons that are only a picture. */
    private static String idWords(String id) {
        String w = id.substring(id.lastIndexOf('/') + 1).replaceAll("([a-z])([A-Z])", "$1 $2").replace('_', ' ').toLowerCase(java.util.Locale.ROOT);
        return w.replaceAll("\\b(btn|button|iv|img|image|view|layout|container|ll|rl|fl|tv|icon|id)\\b", " ").replaceAll("\\s+", " ").trim();
    }

    private static String role(AccessibilityNodeInfo n) {
        if (n.isEditable()) return "field";
        String c = String.valueOf(n.getClassName());
        c = c.substring(c.lastIndexOf('.') + 1);
        if (c.contains("Switch") || c.contains("Toggle")) return "switch";
        if (c.contains("CheckBox")) return "checkbox";
        if (c.contains("RadioButton")) return "radio";
        if (c.contains("SeekBar")) return "slider";
        if (c.contains("Button")) return "button";
        if (n.isScrollable()) return "list";
        if (c.contains("Image")) return n.isClickable() ? "picture button" : "picture";
        if (n.isClickable()) return "item";
        return n.isHeading() ? "heading" : "text";
    }

    // ---- acting ----

    private boolean gesture(Path p, int ms) {
        return gesture(new GestureDescription.Builder().addStroke(new GestureDescription.StrokeDescription(p, 0, Math.max(1, ms))).build(), ms);
    }

    private boolean gesture(GestureDescription g, int ms) {
        // Where the fingers go down. The lock opens there and nowhere else.
        int[] spots = new int[g.getStrokeCount() * 2];
        for (int i = 0; i < g.getStrokeCount(); i++) {
            float[] at = g.getStroke(i).getPath().approximate(1);
            spots[2 * i] = Math.round(at[1]);
            spots[2 * i + 1] = Math.round(at[2]);
        }
        // Fingers that go down together are one touch. A double tap is two, one after the other.
        java.util.Set<Long> downs = new java.util.HashSet<>();
        for (int i = 0; i < g.getStrokeCount(); i++) downs.add(g.getStroke(i).getStartTime());
        try {
            for (int again = 0; ; again++) {
                Leaf.open(spots);
                boolean ok = send(g, ms);
                int hits = Leaf.hitLock();
                if (hits == 0) return ok;
                // On a slow phone a touch can land on the lock. Only when all of it did, the app has felt nothing, and it can go again.
                if (hits < downs.size() || again == 2) return false;
                SystemClock.sleep(120);
            }
        } finally {
            Leaf.shut();
        }
    }

    private boolean send(GestureDescription g, int ms) {
        CountDownLatch done = new CountDownLatch(1);
        boolean[] ok = {false};
        boolean sent = dispatchGesture(g, new GestureResultCallback() {
            @Override public void onCompleted(GestureDescription d) { ok[0] = true; done.countDown(); }
            @Override public void onCancelled(GestureDescription d) { done.countDown(); }
        }, null);
        if (!sent) return false;
        try { done.await(ms + 3000L, TimeUnit.MILLISECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        return ok[0];
    }

    private boolean tap(int x, int y, boolean hold) {
        Path p = new Path();
        p.moveTo(x, y);
        p.lineTo(x + 1, y);
        return gesture(p, hold ? 700 : 60);
    }

    /** What the core calls. It follows the service as Android switches it on and off. */
    static final class Driver implements ScreenDriver {
        private volatile Reading last;
        private static final String GONE = "That is not on the screen any more.";
        private static final String OFF = "OpenAir's accessibility service is off.";

        @Override public boolean ready() { return on != null; }

        @Override public Screen read() {
            Hands h = on;
            Reading r = h == null ? new Reading() : h.read();
            // Between two screens Android has no window to give for a moment. That is not an app hiding its screen.
            for (int i = 0; i < 6 && h != null && r.screen.hidden && !r.screen.locked; i++) {
                SystemClock.sleep(200);
                r = h.read();
            }
            if (h != null && r.screen.hidden && !r.screen.locked && Leaf.lifted()) {
                r = h.read();
                Leaf.blind(!r.screen.hidden);
            }
            if (h == null) r.screen.hidden = true;
            // Numbers must keep pointing at the screen the model saw, so a peek does not replace it.
            if (last == null || !last.screen.fingerprint().equals(r.screen.fingerprint())) last = r;
            return last.screen;
        }

        @Override public void settle(int maxMs) {
            Hands h = on;
            long start = SystemClock.uptimeMillis();
            SystemClock.sleep(Math.min(150, maxMs));
            while (h != null && SystemClock.uptimeMillis() - start < maxMs && SystemClock.uptimeMillis() - h.lastChange < 250) SystemClock.sleep(30);
        }

        /** The live element, checked again, because the person may have taken a while to say yes. */
        private AccessibilityNodeInfo same(Screen.Element e) {
            Reading r = last;
            if (r == null || r.screen.find(e.id) == null) return null;
            Screen.Element now = r.screen.find(e.id);
            if (!now.text.equals(e.text) || !now.role.equals(e.role)) return null;
            AccessibilityNodeInfo n = r.nodes.get(e.id);
            if (n == null || !n.refresh() || !n.isVisibleToUser()) return null;
            if (!e.password && !e.editable) {
                String t = own(n);
                if (t.isEmpty()) t = below(n, new StringBuilder(), 0);
                if (!Text.clip(t, 400).equals(e.text) && !e.checkable) return null;
            }
            return n;
        }

        @Override public String press(Screen.Element e, boolean hold) {
            Hands h = on;
            if (h == null) return OFF;
            AccessibilityNodeInfo n = same(e);
            if (n == null) return GONE;
            Rect b = new Rect();
            n.getBoundsInScreen(b);
            Leaf.mark(hold ? Leaf.HOLD : Leaf.TAP, b.centerX(), b.centerY(), b.centerX(), b.centerY(), hold ? 700 : 120);
            boolean ok = hold ? n.isLongClickable() && n.performAction(AccessibilityNodeInfo.ACTION_LONG_CLICK)
                    : n.isClickable() && n.performAction(AccessibilityNodeInfo.ACTION_CLICK);
            if (!ok) {
                Leaf.clear(b.centerX(), b.centerY());
                ok = h.tap(b.centerX(), b.centerY(), hold);
            }
            return ok ? null : "Android did not carry out the press.";
        }

        @Override public String pressAt(int x, int y, boolean hold) {
            Hands h = on;
            if (h == null) return OFF;
            Leaf.clear(x, y);
            Leaf.mark(hold ? Leaf.HOLD : Leaf.TAP, x, y, x, y, hold ? 700 : 120);
            return h.tap(x, y, hold) ? null : "Android did not carry out the press.";
        }

        @Override public String type(Screen.Element e, String text, boolean replace) {
            AccessibilityNodeInfo n = same(e);
            if (n == null) return GONE;
            if (n.isPassword()) return "That is a password field. Only the person types there.";
            Rect b = new Rect();
            n.getBoundsInScreen(b);
            Leaf.mark(Leaf.TYPE, b.left, b.top, b.right, b.bottom, 700);
            if (!n.isFocused()) {
                n.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
                n.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                SystemClock.sleep(120);
                n.refresh();
            }
            String before = n.isShowingHintText() ? "" : n.getText() == null ? "" : n.getText().toString();
            Bundle args = new Bundle();
            args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, replace ? text : before + text);
            if (n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)) return null;
            return "This field does not let OpenAir type in it.";
        }

        @Override public String enter(Screen.Element e) {
            Hands h = on;
            if (h == null) return OFF;
            AccessibilityNodeInfo root = h.getRootInActiveWindow();
            AccessibilityNodeInfo n = root == null ? null : root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
            if (n == null || n.isPassword()) return "No field is ready for Enter.";
            return n.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_IME_ENTER.getId()) ? null
                    : "This field has no Enter key that OpenAir can press. Look for a button instead.";
        }

        @Override public String scroll(Screen.Element e, String direction) {
            Hands h = on;
            if (h == null) return OFF;
            AccessibilityNodeInfo n = e == null ? null : same(e);
            if (n != null) {
                Rect at = new Rect();
                n.getBoundsInScreen(at);
                int ax = at.centerX(), ay = at.centerY(), sx = at.width() / 4, sy = Math.min(at.height(), h.size().y) / 4;
                boolean up = direction.equals("up"), down = direction.equals("down"), left = direction.equals("left");
                Leaf.mark(Leaf.SWIPE, up || down ? ax : left ? ax - sx : ax + sx, down ? ay + sy : up ? ay - sy : ay,
                        up || down ? ax : left ? ax + sx : ax - sx, down ? ay - sy : up ? ay + sy : ay, 260);
                AccessibilityNodeInfo.AccessibilityAction exact = direction.equals("down") ? AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_DOWN
                        : direction.equals("up") ? AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_UP
                        : direction.equals("left") ? AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_LEFT : AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_RIGHT;
                List<AccessibilityNodeInfo.AccessibilityAction> can = n.getActionList();
                if (can.contains(exact) && n.performAction(exact.getId())) return null;
                boolean forward = direction.equals("down") || direction.equals("right");
                int way = forward ? AccessibilityNodeInfo.ACTION_SCROLL_FORWARD : AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD;
                boolean upDown = direction.equals("down") || direction.equals("up");
                if (upDown && n.performAction(way)) return null;
            }
            Point s = h.size();
            Rect b = new Rect(0, s.y / 8, s.x, s.y * 7 / 8);
            if (n != null) { Rect x = new Rect(); n.getBoundsInScreen(x); if (x.intersect(b)) b = x; }
            int cx = b.centerX(), cy = b.centerY(), dx = b.width() * 3 / 10, dy = b.height() * 3 / 10;
            switch (direction) {
                case "down": return swipe(cx, cy + dy, cx, cy - dy, 350);
                case "up": return swipe(cx, cy - dy, cx, cy + dy, 350);
                case "right": return swipe(cx + dx, cy, cx - dx, cy, 350);
                default: return swipe(cx - dx, cy, cx + dx, cy, 350);
            }
        }

        @Override public String swipe(int x1, int y1, int x2, int y2, int ms) {
            Hands h = on;
            if (h == null) return OFF;
            Leaf.clear(x1, y1);
            Leaf.mark(Leaf.SWIPE, x1, y1, x2, y2, ms);
            Path p = new Path();
            p.moveTo(x1, y1);
            p.lineTo(x2, y2);
            return h.gesture(p, ms) ? null : "Android did not carry out the swipe.";
        }

        @Override public String fingers(List<int[]> ways, int ms) {
            Hands h = on;
            if (h == null) return OFF;
            GestureDescription.Builder b = new GestureDescription.Builder();
            for (int[] w : ways) {
                Path p = new Path();
                p.moveTo(w[0], w[1]);
                for (int i = 2; i + 1 < w.length; i += 2) p.lineTo(w[i], w[i + 1]);
                // Android takes no stroke without any length.
                if (w.length < 4) p.lineTo(w[0] + 1, w[1]);
                b.addStroke(new GestureDescription.StrokeDescription(p, 0, Math.max(1, ms)));
                Leaf.clear(w[0], w[1]);
            }
            for (int[] w : ways) Leaf.trail(w, ms);
            return h.gesture(b.build(), ms) ? null : "Android did not carry out the touch.";
        }

        /** Both taps go to Android in one piece, so nothing can come between them. An app allows 300 ms at most. */
        @Override public String doubleTap(int x, int y) {
            Hands h = on;
            if (h == null) return OFF;
            GestureDescription.Builder b = new GestureDescription.Builder();
            for (int start : new int[] {0, 150}) {
                Path p = new Path();
                p.moveTo(x, y);
                p.lineTo(x + 1, y);
                b.addStroke(new GestureDescription.StrokeDescription(p, start, 50));
            }
            Leaf.clear(x, y);
            Leaf.mark(Leaf.TAP, x, y, x, y, 200);
            return h.gesture(b.build(), 200) ? null : "Android did not carry out the touch.";
        }

        @Override public String global(String key) {
            Hands h = on;
            if (h == null) return OFF;
            int a;
            switch (key) {
                case "back": a = GLOBAL_ACTION_BACK; break;
                case "home": a = GLOBAL_ACTION_HOME; break;
                case "recents": a = GLOBAL_ACTION_RECENTS; break;
                case "notifications": a = GLOBAL_ACTION_NOTIFICATIONS; break;
                case "quick_settings": a = GLOBAL_ACTION_QUICK_SETTINGS; break;
                case "lock": a = GLOBAL_ACTION_LOCK_SCREEN; break;
                default: return "There is no key called " + key + ".";
            }
            return h.performGlobalAction(a) ? null : "Android did not carry it out.";
        }

        @Override public Tool.Image picture(int maxSide) {
            Hands h = on;
            if (h == null) return null;
            Leaf.hide(true);
            SystemClock.sleep(80);
            CountDownLatch done = new CountDownLatch(1);
            Bitmap[] got = {null};
            try {
                h.takeScreenshot(Display.DEFAULT_DISPLAY, App.WORK, new TakeScreenshotCallback() {
                    @Override public void onSuccess(ScreenshotResult r) {
                        try (HardwareBuffer b = r.getHardwareBuffer()) {
                            Bitmap hard = Bitmap.wrapHardwareBuffer(b, r.getColorSpace());
                            if (hard != null) got[0] = hard.copy(Bitmap.Config.ARGB_8888, false);
                        }
                        done.countDown();
                    }
                    @Override public void onFailure(int code) { done.countDown(); }
                });
                done.await(4, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            } finally {
                Leaf.hide(false);
            }
            Bitmap full = got[0];
            if (full == null) return null;
            float k = Math.min(1f, (float) maxSide / Math.max(full.getWidth(), full.getHeight()));
            Bitmap small = Bitmap.createScaledBitmap(full, Math.max(1, Math.round(full.getWidth() * k)), Math.max(1, Math.round(full.getHeight() * k)), true);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            small.compress(Bitmap.CompressFormat.JPEG, 72, out);
            return new Tool.Image("image/jpeg", out.toByteArray());
        }

        @Override public void show(String shape, int l, int t, int r, int b, String label) { Leaf.show(shape, new Rect(l, t, r, b), label); }
    }
}
