package com.timidlly.openair;

import android.content.ComponentName;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.IBinder;
import android.os.Parcel;
import android.os.RemoteException;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.LinkedBlockingDeque;
import java.util.concurrent.TimeUnit;
import java.util.function.BooleanSupplier;

/**
 * The sound of a call straight from the phone, without loudspeaker and microphone. It needs Android 13, a phone whose
 * maker built the way in, and the Shizuku app, because Android keeps this from ordinary apps. Everything here says no
 * quietly when one of them is missing, and the call then goes through the loudspeaker.
 */
final class Direct {
    /** What stands between the person and direct sound. */
    static final int TOO_OLD = 0, NO_SHIZUKU = 1, NOT_RUNNING = 2, NOT_ALLOWED = 3, NOT_CHECKED = 4, WORKS = 5, NOT_HERE = 6, OLD_SHIZUKU = 7;
    /** Goes up when CallLine changes, so that Shizuku starts the new one. */
    private static final int VERSION = 1;
    /** When a call last asked the phone by itself whether it has the way in. */
    private static volatile long asked;

    private final IBinder helper;
    private final LinkedBlockingDeque<byte[]> heard = new LinkedBlockingDeque<>();
    private volatile boolean closed;

    private Direct(IBinder helper) { this.helper = helper; }

    static int state() {
        if (Build.VERSION.SDK_INT < 33) return TOO_OLD;
        if (!Shizuku.running()) {
            try { App.the.getPackageManager().getPackageInfo(Shizuku.APP, 0); return NOT_RUNNING; } catch (PackageManager.NameNotFoundException e) { return NO_SHIZUKU; }
        }
        if (Shizuku.old()) return OLD_SHIZUKU;
        if (!Shizuku.allowed()) return NOT_ALLOWED;
        String s = App.the.store.setting("direct_check", "");
        return s.equals("yes") ? WORKS : s.equals("no") ? NOT_HERE : NOT_CHECKED;
    }

    /**
     * Whether a call can go straight in and out. A call over the phone network needs a way in that the phone's maker
     * built. A call over the internet does not: there Android itself passes the sound on, so only Shizuku counts.
     */
    static boolean ready(boolean phone) {
        int s = state();
        return s == WORKS || !phone && (s == NOT_HERE || s == NOT_CHECKED);
    }

    private static ComponentName who() { return new ComponentName(App.the.getPackageName(), CallLine.NAME); }

    private static IBinder start() throws RemoteException {
        CompletableFuture<IBinder> got = new CompletableFuture<>();
        Shizuku.start(who(), VERSION, got::complete);
        try {
            IBinder b = got.get(8, TimeUnit.SECONDS);
            if (b == null) throw new RemoteException("no helper");
            return b;
        } catch (InterruptedException | java.util.concurrent.ExecutionException | java.util.concurrent.TimeoutException e) {
            throw new RemoteException("the helper did not start");
        }
    }

    private interface Take<T> { T from(Parcel p); }
    private interface Fill { void in(Parcel p); }

    private static <T> T call(IBinder b, int code, Fill fill, Take<T> take) throws RemoteException {
        Parcel data = Parcel.obtain(), reply = Parcel.obtain();
        try {
            data.writeInterfaceToken(CallLine.NAME);
            if (fill != null) fill.in(data);
            b.transact(code, data, reply, 0);
            reply.readException();
            return take == null ? null : take.from(reply);
        } finally {
            data.recycle();
            reply.recycle();
        }
    }

    /** Asks the phone itself whether it has the way into calls. Returns yes, no, or what went wrong. */
    static String check() {
        String s;
        try {
            s = call(start(), CallLine.CHECK, null, Parcel::readString);
        } catch (RemoteException | RuntimeException e) {
            s = String.valueOf(e.getMessage());
        }
        if (!Calls.busy()) Shizuku.end(who());
        boolean clear = "yes".equals(s) || "no".equals(s);
        App.the.store.set("direct_check", clear ? s : "");
        if (!clear) App.the.store.addProblem("call", "direct sound check: " + s);
        return s;
    }

    /** Opens the line of the call that goes on now, or returns null and the loudspeaker does it. */
    static Direct open(boolean phone) {
        App app = App.the;
        if (!app.flag(phone ? "calls_direct" : "calls_direct_net", true)) return null;
        // Nobody has asked this phone yet whether it has the way in, so the first phone call asks. Otherwise such
        // calls would stay on the loudspeaker until the person finds "Check this phone". Once an hour, since a
        // helper that does not start costs seconds of the call.
        long now = android.os.SystemClock.uptimeMillis();
        if (phone && state() == NOT_CHECKED && (asked == 0 || now - asked > 3600000L)) { asked = now; check(); }
        if (!ready(phone)) return null;
        try {
            Direct d = new Direct(start());
            String bad = call(d.helper, CallLine.OPEN, p -> p.writeInt(phone ? 1 : 2), Parcel::readString);
            if ("".equals(bad)) {
                Thread t = new Thread(d::listen, "sound of the call");
                t.setDaemon(true);
                t.start();
                return d;
            }
            app.store.addProblem("call", "direct sound: " + bad);
        } catch (RemoteException | RuntimeException e) {
            app.store.addProblem("call", "direct sound: " + e.getMessage());
        }
        Shizuku.end(who());
        return null;
    }

    /** Takes the sound as it comes and keeps the last two seconds of it at most. */
    private void listen() {
        try {
            while (!closed) {
                byte[] b = call(helper, CallLine.HEAR, null, Parcel::createByteArray);
                if (b == null) break;
                while (heard.size() >= 50) heard.pollFirst();
                heard.addLast(b);
            }
        } catch (RemoteException | RuntimeException e) {
            // Shizuku or the helper is gone.
        }
        closed = true;
    }

    boolean closed() { return closed; }

    /** Leaves out what came in until now. */
    void fresh() { heard.clear(); }

    /** The next piece of the other person's voice at CallLine.RATE, or null when none came in time. */
    byte[] next(int waitMs) {
        try { return heard.pollFirst(waitMs, TimeUnit.MILLISECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); return null; }
    }

    /** Speaks into the call and returns when the other person has heard it. False when the line is gone. */
    boolean say(byte[] pcm, BooleanSupplier goOn) {
        int step = CallLine.RATE * 2 * 60 / 1000;
        try {
            for (int at = 0; at < pcm.length; at += step) {
                if (closed) return false;
                if (!goOn.getAsBoolean()) { call(helper, CallLine.HUSH, null, null); return true; }
                byte[] b = java.util.Arrays.copyOfRange(pcm, at, Math.min(pcm.length, at + step));
                if (call(helper, CallLine.SPEAK, p -> p.writeByteArray(b), Parcel::readInt) == 0) { closed = true; return false; }
            }
        } catch (RemoteException | RuntimeException e) {
            closed = true;
            return false;
        }
        // What still waits in the helper and on the line.
        for (long end = android.os.SystemClock.uptimeMillis() + 500; android.os.SystemClock.uptimeMillis() < end && goOn.getAsBoolean(); ) android.os.SystemClock.sleep(30);
        if (!goOn.getAsBoolean()) try { call(helper, CallLine.HUSH, null, null); } catch (RemoteException | RuntimeException e) { closed = true; }
        return true;
    }

    void close() {
        closed = true;
        try { call(helper, CallLine.CLOSE, null, null); } catch (RemoteException | RuntimeException e) { /* gone already */ }
        Shizuku.end(who());
    }
}
