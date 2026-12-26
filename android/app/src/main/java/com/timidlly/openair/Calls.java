package com.timidlly.openair;

import android.Manifest;
import android.app.ActivityOptions;
import android.app.Notification;
import android.app.PendingIntent;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.ContactsContract;
import android.service.notification.StatusBarNotification;
import android.telecom.TelecomManager;

import com.timidlly.openair.core.*;

import java.util.Map;
import java.util.regex.Pattern;

/**
 * Answers phone, WhatsApp and other calls for the person and talks to whoever is calling. Off until the person
 * switches it on and says whose calls it may take. The sound goes straight in and out of the call where Direct can do
 * that, and otherwise through the loudspeaker and the microphone. The person can take over and hand back at any time.
 */
final class Calls {
    private static final class Ring {
        String key = "", app = "", appName = "", who = "";
        boolean phone, video;
        PendingIntent answer, decline;
        /** Set when OpenAir makes this call itself. */
        android.content.Intent start;
        final long since = SystemClock.uptimeMillis();
    }

    private static final Pattern ANSWER = Pattern.compile("(?i)(answer|accept|pick ?up|receive|video|\u091c\u0935\u093e\u092c.*|\u0909\u0924\u094d\u0924\u0930.*|\u0938\u094d\u0935\u0940\u0915\u093e\u0930.*)( (call|audio|voice|video)( call)?)?");
    private static final Pattern DECLINE = Pattern.compile("(?i)(decline|reject|dismiss|ignore|\u0905\u0938\u094d\u0935\u0940\u0915\u093e\u0930.*|\u0915\u093e\u091f\u0947\u0902.*)( call)?");
    private static final Pattern HANG_UP = Pattern.compile("(?i)(hang ?up|end( call)?|leave( call)?|disconnect|\u0915\u0949\u0932 (\u0915\u093e\u091f\u0947\u0902|\u0938\u092e\u093e\u092a\u094d\u0924.*|\u0916\u0924\u094d\u092e.*))");
    private static final Pattern SPEAKER = Pattern.compile("(?i).*\\b(speaker|speakerphone|loudspeaker)\\b.*|.*\u0938\u094d\u092a\u0940\u0915\u0930.*");
    private static final Pattern CAMERA_OFF = Pattern.compile("(?i).*(turn off (video|camera)|(video|camera) off|stop video|disable (video|camera)).*");
    private static final Pattern SHARE = Pattern.compile("(?i)(start )?(share|sharing)( (your |my |the )?screen)?|screen ?shar(e|ing)|.*\u0938\u094d\u0915\u094d\u0930\u0940\u0928 \u0936\u0947\u092f\u0930.*");
    private static final Pattern CAMERA = Pattern.compile("(?i)((turn (on|off)|start|stop|enable|disable) (your |the )?)?(video|camera)( (is )?(on|off))?");
    private static final Pattern CAMERA_ON = Pattern.compile("(?i)(turn on|start|enable) (your |the )?(video|camera)");
    private static final Pattern TURN = Pattern.compile("(?i)flip|((switch|flip|rotate|reverse|change)( to)? ?(your |the )?(front|back|rear|other|front-facing|selfie)? ?camera)|.*\u0915\u0948\u092e\u0930\u093e (\u092c\u0926\u0932|\u0938\u094d\u0935\u093f\u091a).*");
    private static final long LONGEST = 15 * 60000L;
    /** The apps that show a phone call. Its screen is not always in the app that dials. */
    private static final String PHONE_UI = "com\\.(google\\.)?android\\.(dialer|incallui|server\\.telecom|phone)|com\\.samsung\\.android\\.(incallui|dialer)";

    private static volatile Ring ringing;
    private static volatile boolean busy, aside;
    private static volatile Tool.Cancel cancel = new Tool.Cancel();
    private static volatile long lastRing;
    private static volatile String lastApp = "", lastWho = "";
    private static volatile boolean lastPhone;
    /** The ring that is being counted down, so that "Not now" and a second notice for the same call change nothing. */
    private static volatile String counting = "", left = "";
    /** The call that goes on now came in, or OpenAir made it when it was asked to. It talks in no others. */
    private static volatile boolean came;
    private static volatile Direct line;

    private Calls() {}

    /** OpenAir is in a call. Nothing else may use the microphone or speak meanwhile. */
    static boolean busy() { return busy; }

    private static AudioManager sound() { return App.the.getSystemService(AudioManager.class); }

    private static boolean inCall() {
        int m = sound().getMode();
        return m == AudioManager.MODE_IN_CALL || m == AudioManager.MODE_IN_COMMUNICATION;
    }

    private static boolean may(String permission) { return App.the.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED; }

    /** Notices when a call is over, whoever ended it. */
    static void watch(Context c) {
        if (Build.VERSION.SDK_INT >= 31) sound().addOnModeChangedListener(c.getMainExecutor(), m -> {
            if (inCall() || m == AudioManager.MODE_RINGTONE) return;
            came = false;
            if (!busy && counting.isEmpty()) Leaf.callOver();
        });
    }

    // ---- a call comes in ----

    /** Android tells about a call with a notification that has an answer button. */
    static void posted(Context c, StatusBarNotification s) {
        Ring r;
        try { r = ring(c, s); } catch (RuntimeException e) { return; } // another app's notification can hold anything
        if (r == null) { gone(s); return; }
        boolean fresh = ringing == null || !ringing.key.equals(r.key);
        ringing = r;
        lastRing = System.currentTimeMillis();
        lastApp = r.app;
        lastWho = r.who;
        lastPhone = r.phone;
        if (busy || !fresh || r.key.equals(left)) return;
        App app = App.the;
        if (!app.flag(r.video ? "calls_video" : r.phone ? "calls_phone" : "calls_net", false) || Hands.on == null) return;
        if (!app.rules.onlyApp.isEmpty() && !app.rules.onlyApp.equals(r.app)) return;
        App.WORK.execute(() -> {
            boolean chooses = app.store.setting("calls_who", "list").equals("ai");
            if (!chooses && !allowed(r.who)) return;
            String bad = notReady();
            if (bad != null) { Leaf.note(bad); return; }
            if (chooses && !chosen(r)) return;
            countdown(r);
        });
    }

    /** The notification went away: the call was answered, turned down or given up. */
    static void gone(StatusBarNotification s) {
        Ring r = ringing;
        if (r != null && r.key.equals(s.getKey())) {
            ringing = null;
            App.WORK.execute(() -> { if (waitFor(true, 3000)) came = true; });
        }
        if (s.getKey().equals(left)) left = "";
    }

    static boolean allowed(String who) {
        return OnBehalf.allowed(App.the.store.setting("calls_who", "list"), App.the.store.setting("calls_list", ""), who, contact(who));
    }

    /** OpenAir decides for itself whether it takes this call. When it cannot, the phone just rings. */
    private static boolean chosen(Ring r) {
        App app = App.the;
        try {
            OnBehalf.Choice c = OnBehalf.decide(app.model(), app.store.setting("my_name", ""), r.who, contact(r.who), r.video,
                    new java.text.SimpleDateFormat("EEEE d MMMM, HH:mm", java.util.Locale.ENGLISH).format(new java.util.Date()), app.store.setting("about_me", ""), new Tool.Cancel());
            if (!c.answer) Leaf.note("OpenAir leaves this call to you: " + c.why);
            return c.answer;
        } catch (Model.Problem e) {
            app.store.addProblem(e.kind, "while it rang: " + e.code);
        } catch (Tool.StoppedException e) { /* nobody stops this */ }
        return false;
    }

    /** What is missing before OpenAir can talk in a call, or null. */
    static String notReady() {
        App app = App.the;
        if (Hands.on == null) return "Switch on OpenAir in Accessibility first.";
        if (!may(Manifest.permission.RECORD_AUDIO)) return "OpenAir needs the microphone to talk in a call.";
        if (CallEars.with().isEmpty()) return "On this Android version OpenAir needs a Fish Audio or Gemini key to understand a caller.";
        try { app.model(); } catch (Model.Problem e) { return e.getMessage(); }
        return null;
    }

    private static Ring ring(Context c, StatusBarNotification s) {
        Notification n = s.getNotification();
        Bundle x = n.extras;
        int type = x.getInt("android.callType", 0); // 1 rings, 2 goes on, 3 is being screened
        if (type != 1 && !(type == 0 && Notification.CATEGORY_CALL.equals(n.category))) return null;
        Ring r = new Ring();
        r.answer = intent(x, "android.answerIntent");
        r.decline = intent(x, "android.declineIntent");
        if (n.actions != null) for (Notification.Action a : n.actions) {
            String t = a.title == null ? "" : a.title.toString().trim();
            if (r.answer == null && ANSWER.matcher(t).matches()) r.answer = a.actionIntent;
            if (r.decline == null && DECLINE.matcher(t).matches()) r.decline = a.actionIntent;
        }
        if (type != 1 && r.answer == null) return null;
        r.key = s.getKey();
        r.app = s.getPackageName();
        r.appName = App.appName(c, r.app);
        CharSequence who = x.getCharSequence(Notification.EXTRA_TITLE);
        r.who = who == null ? "" : Text.clip(Text.oneLine(who.toString()), 60);
        r.phone = r.app.equals(dialer(c)) || r.app.matches(PHONE_UI);
        r.video = (x.getBoolean("android.callIsVideo", false) || String.valueOf(x.getCharSequence(Notification.EXTRA_TEXT)).toLowerCase(java.util.Locale.ROOT).matches(".*(video|\u0935\u0940\u0921\u093f\u092f\u094b).*"));
        return r;
    }

    private static String dialer(Context c) {
        TelecomManager t = c.getSystemService(TelecomManager.class);
        String s = t == null ? null : t.getDefaultDialerPackage();
        return s == null ? "" : s;
    }

    @SuppressWarnings("deprecation") // The typed one is only there from Android 13 on.
    private static PendingIntent intent(Bundle x, String name) {
        Object o = x.getParcelable(name);
        return o instanceof PendingIntent ? (PendingIntent) o : null;
    }

    /** The phone app shows a contact by name, so a name is known when the address book has it. */
    static boolean contact(String who) {
        if (Text.blank(who) || !may(Manifest.permission.READ_CONTACTS)) return false;
        boolean number = OnBehalf.isNumber(who);
        Uri where = number ? Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(who)) : ContactsContract.Contacts.CONTENT_URI;
        try (Cursor q = App.the.getContentResolver().query(where, new String[] {"_id"}, number ? null : ContactsContract.Contacts.DISPLAY_NAME_PRIMARY + " = ? COLLATE NOCASE", number ? null : new String[] {who}, null)) {
            return q != null && q.moveToFirst();
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** Gives the person time to answer themselves, with a button to answer now and one to leave it. */
    private static void countdown(Ring r) {
        synchronized (Calls.class) { if (r.key.equals(counting)) return; counting = r.key; }
        try {
            long end = r.since + 1000L * Math.max(3, Math.min(40, number("calls_after", 15)));
            boolean[] now = {false};
            String name = r.who.isEmpty() ? "Someone" : r.who;
            while (ringing != null && r.key.equals(ringing.key) && !busy && !r.key.equals(left)) {
                if (inCall()) return; // the person took it, or is in another call
                long rest = end - SystemClock.uptimeMillis();
                if (rest <= 0 || now[0]) { App.WORK.execute(() -> talk(r, "")); return; }
                Leaf.call(name + " is calling", "OpenAir answers in " + (rest / 1000 + 1) + " s", "Leave it", () -> left = r.key, "Answer now", () -> now[0] = true);
                SystemClock.sleep(200);
            }
        } finally {
            counting = "";
            if (!busy) Leaf.callOver();
        }
    }

    private static long number(String name, long fallback) {
        try { return Long.parseLong(App.the.store.setting(name, "")); } catch (NumberFormatException e) { return fallback; }
    }

    // ---- pressing the call's buttons ----

    private static boolean fire(PendingIntent p) {
        if (p == null) return false;
        Bundle b = null;
        if (Build.VERSION.SDK_INT >= 34) b = ActivityOptions.makeBasic().setPendingIntentBackgroundActivityStartMode(ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED).toBundle();
        try { p.send(App.the, 0, null, null, null, null, b); return true; } catch (PendingIntent.CanceledException e) { return false; }
    }

    private static boolean waitFor(boolean calling, int ms) {
        for (long end = SystemClock.uptimeMillis() + ms; SystemClock.uptimeMillis() < end; SystemClock.sleep(100)) if (inCall() == calling) return true;
        return inCall() == calling;
    }

    @SuppressWarnings("deprecation") // Android offers apps that are not the phone app nothing newer.
    private static boolean accept(Ring r) {
        if (r.phone && may(Manifest.permission.ANSWER_PHONE_CALLS)) {
            try { App.the.getSystemService(TelecomManager.class).acceptRingingCall(); } catch (RuntimeException e) { /* the button does it too */ }
            if (waitFor(true, 4000)) return true;
        }
        if (fire(r.answer) && waitFor(true, 8000)) return true;
        return Hands.press(r.app, ANSWER, null) && waitFor(true, 8000);
    }

    @SuppressWarnings("deprecation")
    private static boolean end(String app, boolean phone) {
        if (!inCall()) return true;
        if (phone && may(Manifest.permission.ANSWER_PHONE_CALLS)) {
            try { App.the.getSystemService(TelecomManager.class).endCall(); } catch (RuntimeException e) { /* the button does it too */ }
            if (waitFor(false, 3000)) return true;
        }
        if (fire(Notices.callButton(app, "android.hangUpIntent", HANG_UP)) && waitFor(false, 4000)) return true;
        return Hands.press(app, HANG_UP, null) && waitFor(false, 4000);
    }

    /** The call's own button first, because the app that has the call decides where its sound goes. */
    @SuppressWarnings("deprecation")
    private static void speaker(String app, boolean on) {
        AudioManager a = sound();
        for (int i = 0; i < 4 && inCall() && a.isSpeakerphoneOn() != on; i++) {
            if (i % 2 == 0) Hands.press(app, SPEAKER, on);
            else if (Build.VERSION.SDK_INT >= 31) {
                if (!on) a.clearCommunicationDevice();
                else for (AudioDeviceInfo d : a.getAvailableCommunicationDevices()) if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) a.setCommunicationDevice(d);
            } else a.setSpeakerphoneOn(on);
            SystemClock.sleep(700);
        }
    }

    // ---- a call that OpenAir makes ----

    private static final int AN_HOUR = 5;

    /** Finds out whom to call. Returns the call, or puts what is wrong into bad. */
    private static Ring dialled(String to, String with, String[] bad) {
        App app = App.the;
        Ring r = new Ring();
        boolean number = OnBehalf.isNumber(to), net = with.startsWith("whatsapp");
        if (!may(Manifest.permission.CALL_PHONE)) { bad[0] = "OpenAir may not make calls yet. The person allows it in OpenAir, under Calls and chats."; return null; }
        if (net && number) { bad[0] = "For WhatsApp give the name as it is in the contacts."; return null; }
        if (!number && !may(Manifest.permission.READ_CONTACTS)) { bad[0] = "OpenAir may not read the contacts, so it needs the number."; return null; }
        r.phone = !net;
        r.video = with.equals("whatsapp_video");
        r.who = to;
        String call = to;
        if (!number) {
            String kind = net ? "vnd.android.cursor.item/vnd.com.whatsapp." + (r.video ? "video.call" : "voip.call") : ContactsContract.CommonDataKinds.Phone.CONTENT_ITEM_TYPE;
            java.util.LinkedHashMap<String, String> found = new java.util.LinkedHashMap<>();
            String same = null;
            try (Cursor q = app.getContentResolver().query(ContactsContract.Data.CONTENT_URI, new String[] {"_id", ContactsContract.Data.DISPLAY_NAME, ContactsContract.Data.DATA1},
                    ContactsContract.Data.MIMETYPE + " = ? AND " + ContactsContract.Data.DISPLAY_NAME + " LIKE ?", new String[] {kind, "%" + to.trim().replaceAll("[%_]", "") + "%"}, ContactsContract.Data.IS_SUPER_PRIMARY + " DESC")) {
                while (q != null && q.moveToNext() && found.size() < 20) {
                    String name = String.valueOf(q.getString(1));
                    if (!found.containsKey(name)) found.put(name, net ? q.getString(0) : String.valueOf(q.getString(2)));
                    if (name.equalsIgnoreCase(to.trim())) same = name;
                }
            } catch (RuntimeException e) { bad[0] = "The contacts could not be read."; return null; }
            if (same == null && found.size() == 1) same = found.keySet().iterator().next();
            if (same == null) { bad[0] = found.isEmpty() ? "No contact" + (net ? " with WhatsApp" : " with a number") + " is called that. Ask the person for the number." : "Several contacts fit: " + String.join(", ", found.keySet()) + ". Ask the person which one."; return null; }
            r.who = same;
            call = found.get(same);
        }
        if (net) {
            r.app = "com.whatsapp";
            r.start = new android.content.Intent(android.content.Intent.ACTION_VIEW).setPackage(r.app)
                    .setDataAndType(Uri.withAppendedPath(ContactsContract.Data.CONTENT_URI, call), "vnd.android.cursor.item/vnd.com.whatsapp." + (r.video ? "video.call" : "voip.call"));
        } else {
            boolean help = false;
            try { help = app.getSystemService(android.telephony.TelephonyManager.class).isEmergencyNumber(call); } catch (RuntimeException e) { /* no phone line here */ }
            // Short numbers are helplines, paid services and codes that change the phone line.
            if (help || call.replaceAll("[^0-9]", "").length() < 7 || call.matches(".*[*#].*")) { bad[0] = help ? "OpenAir makes no emergency calls. The person has to call this number themselves, now if someone is in danger." : "OpenAir does not call short numbers or codes. The person can call it themselves."; return null; }
            r.app = dialer(app);
            r.start = new android.content.Intent(android.content.Intent.ACTION_CALL, Uri.fromParts("tel", call, null));
        }
        r.appName = App.appName(app, r.app);
        r.start.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
        return r;
    }

    /** At most a few calls an hour, whoever asks for them, so that OpenAir can never become a machine that rings people up. */
    private static synchronized boolean room(boolean take) {
        long now = System.currentTimeMillis();
        StringBuilder keep = new StringBuilder();
        int n = 0;
        for (String s : App.the.store.setting("calls_made", "").split(",")) if (s.matches("[0-9]{10,15}") && now - Long.parseLong(s) < 3600000L) { keep.append(s).append(','); n++; }
        if (n >= AN_HOUR) return false;
        if (take) App.the.store.set("calls_made", keep.toString() + now);
        return true;
    }

    private static boolean dial(Ring r) {
        try { (Hands.on != null ? Hands.on : App.the).startActivity(r.start); } catch (RuntimeException e) { return false; }
        if (waitFor(true, 12000)) return true;
        // A phone with two SIMs and none set for calls asks which one to use, and no call starts until somebody
        // answers. Which SIM pays for the call is the person's choice, so OpenAir waits for it and presses nothing.
        if (!r.phone || cancel.on() || !asksForSim(r.app)) return false;
        Leaf.note("The phone asks which SIM to use. Choose one, and OpenAir talks when the call starts.");
        for (long end = SystemClock.uptimeMillis() + 30000; SystemClock.uptimeMillis() < end && !cancel.on(); SystemClock.sleep(200)) if (inCall()) return true;
        return inCall();
    }

    /** The phone app or Android's own call service is in front and waits, although no call has started. */
    private static boolean asksForSim(String app) {
        for (String pkg : new String[] {app, "com.android.server.telecom", "com.android.incallui", "com.samsung.android.incallui"}) if (!pkg.isEmpty() && Hands.showing(pkg)) return true;
        return false;
    }

    /** The person touched "They answered" while it rang. */
    private static volatile boolean answered;

    private static void ringing(String who) {
        answered = false;
        mood = Face.Mood.LISTEN;
        Leaf.call("OpenAir is calling " + who, "Ringing. Touch They answered if OpenAir does not notice it.", "They answered", () -> answered = true, "Hang up", Calls::stop, pictures);
    }

    /**
     * Waits until the other person has picked up. Android tells only the phone app when that happens, so OpenAir
     * takes what it can get: the clock that starts in the call's notice or on its screen, a hello, or the person's
     * touch. When nobody seems to pick up, why says what OpenAir noticed.
     */
    private static boolean pickedUp(CallEars ears, Tool.Cancel mine, String pkg, boolean phone, String[] why) {
        long from = SystemClock.uptimeMillis(), end = from + 60000;
        java.util.concurrent.atomic.AtomicBoolean yes = new java.util.concurrent.atomic.AtomicBoolean(), words = new java.util.concurrent.atomic.AtomicBoolean();
        Pattern screens = Pattern.compile(Pattern.quote(pkg) + (phone ? "|" + PHONE_UI : ""));
        int[] clock = {-1};
        long[] looked = {0};
        // Asked many times a second while OpenAir listens, so a clock is seen even when a melody plays instead of a ringing tone.
        java.util.function.BooleanSupplier rings = () -> {
            if (yes.get() || answered || mine.on() || !inCall()) return false;
            long now = SystemClock.uptimeMillis();
            if (now - looked[0] < 400) return true;
            looked[0] = now;
            StatusBarNotification s = Notices.call();
            Bundle x = s == null ? null : s.getNotification().extras;
            if (x != null && x.getBoolean(Notification.EXTRA_SHOW_CHRONOMETER, false)) { yes.set(true); return false; }
            // Not every phone app marks its notice like that. Many write the clock out, there or on the call's screen.
            int at = Math.max(Hands.clock(screens), x == null ? -1 : OnBehalf.clock(String.valueOf(x.getCharSequence(Notification.EXTRA_TEXT))));
            if (OnBehalf.counts(clock[0], at)) { yes.set(true); return false; }
            if (at >= 0) clock[0] = at;
            return true;
        };
        // Turning sound into words takes a second or more. It runs beside the listening, or a hello said meanwhile would be lost.
        java.util.concurrent.ExecutorService reads = java.util.concurrent.Executors.newSingleThreadExecutor();
        boolean sound = false;
        try {
            while (SystemClock.uptimeMillis() < end && rings.getAsBoolean()) {
                if (SystemClock.uptimeMillis() - from < 6000) { SystemClock.sleep(300); continue; }
                // Not every phone app shows a clock, so a hello counts as well.
                final byte[] said = ears.sentence(1500, rings, line);
                if (said == null || said == CallEars.QUIET) continue;
                sound = true;
                reads.execute(() -> {
                    String heard = CallEars.words(said);
                    if (!heard.isEmpty()) words.set(true);
                    if (OnBehalf.pickedUp(heard)) yes.set(true);
                });
            }
            if (yes.get() || answered) return true;
            if (mine.on() || !inCall()) return false;
            // The time is up, and a hello may still be on its way through the speech service.
            reads.shutdown();
            try { reads.awaitTermination(4, java.util.concurrent.TimeUnit.SECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            if (yes.get()) return true;
            if (sound && !words.get()) why[0] = "OpenAir did not notice anybody picking up. It heard sound in the call and understood no words in it. If they did answer, touch They answered next time while it rings. ";
            return false;
        } finally {
            reads.shutdownNow();
        }
    }

    // ---- the conversation ----

    private static volatile long task;

    /** Keeps the conversation in writing, when the person wants that. The sound itself is never kept. */
    private static void write(String who, String words) {
        if (words.isEmpty() || !App.the.flag("calls_written", true)) return;
        for (String s = Text.oneLine(words); !s.isEmpty(); ) {
            int n = s.length() <= 380 ? s.length() : Math.max(200, s.lastIndexOf(' ', 380));
            App.the.store.addStep(task, who, Json.obj(), Tool.Result.ok(s.substring(0, n)));
            s = s.substring(n).trim();
        }
    }

    /** The person takes the call over. OpenAir goes quiet and the call goes on. */
    static void takeOver() { if (busy) { aside = true; stop(); } }

    private static boolean incoming() { return came || Build.VERSION.SDK_INT < 31 && System.currentTimeMillis() - lastRing < 60 * 60000L; }

    /** The person touched the OpenAir button. In a call that opens the switches for who talks and what is seen. */
    static boolean touched() {
        if (busy) return true;
        if (!inCall() || ringing != null) return false;
        StatusBarNotification s = Notices.call();
        if (s == null) return false;
        App.WORK.execute(() -> {
            boolean net = !s.getPackageName().equals(dialer(App.the)) && !(lastPhone && s.getPackageName().equals(lastApp));
            String bad = incoming() ? notReady() : "OpenAir talks only in calls that came in or that it made.";
            CharSequence who = s.getNotification().extras.getCharSequence(Notification.EXTRA_TITLE);
            if (busy || !inCall()) return;
            if (lastApp.isEmpty() || !s.getPackageName().equals(lastApp)) { lastApp = s.getPackageName(); lastPhone = !net; lastWho = who == null ? "" : Text.clip(Text.oneLine(who.toString()), 60); }
            Leaf.call("You are talking", bad == null ? "OpenAir can take over and say that it is your AI assistant." : bad, "Close", Leaf::callOver,
                    bad == null ? "Let OpenAir talk" : "OK", bad == null ? () -> App.WORK.execute(() -> talk(null, "")) : Leaf::callOver, net);
        });
        return true;
    }

    /** Presses the call app's own camera buttons: on, off, or turn for the other camera. */
    static void camera(String what) {
        App.WORK.execute(() -> {
            String pkg = lastApp;
            if (pkg.isEmpty() || !inCall()) return;
            for (int i = 0; i < 2; i++) {
                if (what.equals("turn") ? Hands.press(pkg, TURN, null) : what.equals("on") ? Hands.press(pkg, CAMERA_ON, null) || Hands.press(pkg, CAMERA, true)
                        : Hands.press(pkg, CAMERA_OFF, null) || Hands.press(pkg, CAMERA, false)) return;
                Hands.wake(pkg);
            }
            Leaf.note(Hands.showing(pkg) ? "This call has no such button right now." : "Open the call's own screen first, then touch it again.");
        });
    }

    /** From the line to the loudspeaker, when the line gives nothing. */
    private static void aloud(String pkg) {
        AudioManager a = sound();
        Direct d = line;
        line = App.the.voice.line = null;
        if (d != null) { d.close(); a.setMicrophoneMute(false); }
        speaker(pkg, true);
        volume(a, AudioManager.STREAM_MUSIC, a.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
        volume(a, AudioManager.STREAM_VOICE_CALL, a.getStreamMaxVolume(AudioManager.STREAM_VOICE_CALL));
    }

    private static final String FILTERED = "Your phone may keep OpenAir's voice out of this call. Direct sound, under Calls and chats, puts it straight in.",
            UNHEARD = "The other person did not seem to hear OpenAir, because this phone filters its own loudspeaker out of calls. Set up Direct sound under Calls and chats. ";

    private static void stop() { cancel.now(); App.the.voice.quiet(); }

    private static void say(String s) {
        if (s.isEmpty() || cancel.on()) return;
        write("OpenAir", s);
        java.util.concurrent.CountDownLatch done = new java.util.concurrent.CountDownLatch(1);
        App.the.voice.say(s, done::countDown);
        try {
            for (int i = 0; i < 450 && !cancel.on() && inCall(); i++) if (done.await(100, java.util.concurrent.TimeUnit.MILLISECONDS)) return;
        } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        App.the.voice.quiet();
    }

    /** For the face: what OpenAir does in the call right now. */
    static volatile Face.Mood mood = Face.Mood.LISTEN;

    /**
     * Shows OpenAir's face to the other person through the call app's own screen sharing. OpenAir presses Share screen
     * there. Android then asks the person, and that answer is theirs alone.
     */
    static void face() {
        App.WORK.execute(() -> {
            String pkg = lastApp;
            if (!busy || pkg.isEmpty() || !inCall()) return;
            boolean pressed = Hands.press(pkg, SHARE, null);
            if (!pressed) { Hands.wake(pkg); pressed = Hands.press(pkg, SHARE, null); }
            if (!pressed) { Leaf.note(Hands.showing(pkg) ? "This call has no Share screen button right now. It is there in video calls." : "Open the call's own screen first, then touch it again."); return; }
            Leaf.note("Android asks you now. Choose one app and OpenAir if you can, so nothing else is seen. Then press Start.");
            faceUntil = SystemClock.uptimeMillis() + 60000;
            boolean asked = false;
            while (busy && inCall() && SystemClock.uptimeMillis() < faceUntil && FaceActivity.shown == null) {
                boolean asks = Hands.showing("com.android.systemui") || Hands.showing("android") || Hands.showing("com.android.intentresolver");
                if (asks) asked = true;
                else if (asked) {
                    SystemClock.sleep(1500);
                    if (FaceActivity.shown == null && busy && Hands.on != null) Hands.on.startActivity(new android.content.Intent(Hands.on, FaceActivity.class).addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK));
                    break;
                }
                SystemClock.sleep(250);
            }
            faceUntil = 0;
        });
    }

    private static volatile long faceUntil;
    /** The person chose OpenAir as the one app to share, so it opens. The face has to be in that same window. */
    static boolean wantsFace() { return busy && SystemClock.uptimeMillis() < faceUntil && FaceActivity.shown == null; }

    private static void show(String who, String line) {
        mood = line.equals("Listening") ? Face.Mood.LISTEN : line.equals("Saying hello") ? Face.Mood.HELLO : line.equals("Thinking") || line.startsWith("\u201c") ? Face.Mood.THINK : Face.Mood.TALK;
        Leaf.call("OpenAir is talking to " + who, line, "Stop, I'll talk", Calls::takeOver, "Hang up", Calls::stop, pictures);
    }

    /** The call that OpenAir is in goes over the internet, so it can have pictures. */
    private static volatile boolean pictures;

    /** Answers r, or joins the call that has just been answered when r is null, and talks until it is over. */
    private static void talk(Ring r, String brief) {
        synchronized (Calls.class) { if (busy) return; busy = true; }
        App app = App.the;
        Tool.Cancel mine = cancel = new Tool.Cancel();
        aside = false;
        String pkg = r == null ? lastApp : r.app, name = r == null ? lastWho : r.who, who = name.isEmpty() ? "a caller" : name;
        boolean phone = r == null ? lastPhone : r.phone, video = r != null && r.video;
        pictures = !phone;
        AudioManager a = sound();
        int media = -1, call = -1;
        boolean made = r != null && r.start != null;
        task = app.store.startTask((made ? "Call to " : "Call with ") + who, "call", "running");
        String state = "failed", result = made ? "The call could not be started." : "The call could not be answered.";
        OnBehalf other = null;
        Leaf.callStarts();
        try {
            Model model = app.model();
            show(who, r == null ? "Joining" : made ? "Calling" : "Answering");
            if (r != null && !(made ? dial(r) : accept(r)) || !inCall()) return;
            result = "";
            state = "done";
            SystemClock.sleep(600);
            if (r != null) came = true;
            if (video) camera("off");
            media = a.getStreamVolume(AudioManager.STREAM_MUSIC);
            call = a.getStreamVolume(AudioManager.STREAM_VOICE_CALL);
            line = Direct.open(phone);
            app.voice.line = line;
            // On some phones a muted microphone silences the voice that goes into the call too, so that is the person's choice.
            if (line == null) { aloud(pkg); Leaf.note(FILTERED); } else if (phone && app.flag("calls_mute", false)) a.setMicrophoneMute(true);
            app.voice.inCall = true;

            String owner = app.store.setting("my_name", "");
            CallEars ears = new CallEars();
            if (made) {
                ringing(who);
                String[] why = {"Nobody picked up. "};
                if (!pickedUp(ears, mine, pkg, phone, why)) { result = mine.on() ? "" : why[0]; state = mine.on() ? "stopped" : "failed"; return; }
                state = "done";
            }
            other = new OnBehalf(model, false, made, owner, name, app.store.setting("about_me", ""), brief);
            show(who, "Saying hello");
            say(OnBehalf.opening(owner, Voice.mixed(), Voice.hindi(), made, app.flag("calls_written", true)));
            int quiet = 0, lost = 0, deaf = 0;
            boolean over = false;
            if (!Text.blank(brief)) { OnBehalf.Turn t = other.begin(mine); say(t.say); over = t.over; }
            long end = SystemClock.uptimeMillis() + LONGEST;
            while (!over && inCall() && !mine.on()) {
                if (SystemClock.uptimeMillis() > end) { say("I have to end the call here. I will pass everything on. Goodbye."); break; }
                show(who, "Listening");
                byte[] said = ears.sentence(9000, () -> !mine.on() && inCall(), line);
                if (said == null) break;
                if (line != null) app.store.set("direct_last", said == CallEars.QUIET && ears.blocked ? "nothing" : "heard");
                if (said == CallEars.QUIET) {
                    if (line != null && ears.blocked) aloud(pkg);
                    if (++quiet == 1) say("Are you still there?");
                    else if (quiet >= 3) {
                        if (line == null && result.isEmpty()) result = UNHEARD;
                        if (ears.blocked) { app.store.addProblem("call", "no sound from the microphone, mode " + a.getMode()); result = "OpenAir answered, but this phone gave it no sound from the call. "; }
                        say("I can't hear you, so please send a message instead. Goodbye.");
                        break;
                    }
                    continue;
                }
                show(who, "Thinking");
                String words = CallEars.words(said);
                if (words.isEmpty()) {
                    if (++lost == 2) say("Sorry, I didn't catch that. Could you say it again?");
                    else if (lost >= 5) { result = "OpenAir could not understand the caller. "; say("I can't understand you well on this line, so please send a message instead. Goodbye."); break; }
                    continue;
                }
                quiet = lost = 0;
                write(who, words);
                // Hello after hello means that the phone filters the voice out. Then the person has to know, while the call lasts.
                deaf = line == null && OnBehalf.unheard(words) ? deaf + 1 : 0;
                if (deaf == 0 && result.equals(UNHEARD)) result = "";
                if (deaf == 2) { result = UNHEARD; Leaf.note("The other person does not seem to hear OpenAir. Touch Stop, I'll talk."); }
                show(who, "\u201c" + Text.clip(words, 90) + "\u201d");
                OnBehalf.Turn t = other.hear(words, mine);
                show(who, Text.clip(t.say, 90));
                if (t.over) mood = Face.Mood.BYE;
                say(t.say);
                over = t.over;
            }
        } catch (Model.Problem e) {
            app.store.addProblem(e.kind, app.brain() + " " + e.code);
            state = "failed";
            result = e.getMessage() + " ";
            say("I'm sorry, I have a technical problem and have to end the call. Please send a message. Goodbye.");
        } catch (Tool.StoppedException e) {
            // Taken over, or hung up by the person.
        } catch (RuntimeException e) {
            app.store.addProblem("call", Store.where(e));
            state = "failed";
            result = "Something went wrong inside OpenAir. ";
        } finally {
            app.voice.inCall = false;
            Direct d = line;
            line = app.voice.line = null;
            if (d != null) { d.close(); a.setMicrophoneMute(false); }
            boolean taken = aside;
            if (taken) speaker(pkg, false);
            else if (r == null || !state.equals("failed") || inCall()) end(pkg, phone);
            if (media >= 0) volume(a, AudioManager.STREAM_MUSIC, media);
            if (call >= 0) volume(a, AudioManager.STREAM_VOICE_CALL, call);
            if (Build.VERSION.SDK_INT >= 31) a.clearCommunicationDevice();
            String left = other == null ? "" : other.summary(new Tool.Cancel());
            String all = (result + left).trim();
            if (all.isEmpty()) all = taken ? "You took the call over." : "Nothing was said.";
            app.store.endTask(task, state, all);
            busy = false;
            FaceActivity.close();
            Leaf.callOver();
            if (taken) Leaf.note("You are talking now. Touch the OpenAir button to let it talk again.");
            else {
                String next = made ? then : "";
                then = "";
                boolean talked = state.equals("done") && !left.isEmpty();
                if (talked && !next.isEmpty()) app.runner.afterCall(who, all, next);
                else {
                    Leaf.answer((made ? "Call to " : "Call with ") + who + ": " + all, state.equals("done"), false);
                    // The person asked for this call, so they hear what came of it.
                    if (made) app.runner.tell(all);
                }
            }
        }
    }

    private static void volume(AudioManager a, int stream, int to) {
        try { a.setStreamVolume(stream, to, 0); } catch (SecurityException e) { /* Do not disturb is on */ }
    }

    // ---- when the person asks for it ----

    /** What the person still wants done after the call that OpenAir makes. */
    private static volatile String then = "";

    static final Tool TOOL = new Tool("phone_call", Tool.Scope.ACT, false,
            "Handle a call that rings or goes on, by phone, WhatsApp or video. talk: answer it, or join a call that came in, and speak with the other person for the person, as their AI assistant. answer: only pick up, the person talks. call: ring somebody up whom the person asked you to call, and talk for them until their task is settled. Only with a reason that the person gave. It returns at once; the talk goes on by itself.",
            Tool.object(Tool.need("do"), "do", Tool.choice("What to do", "talk", "answer", "decline", "hang_up", "call"), "say", Tool.text("For talk and call: what the person wants said, asked or arranged, in their own words, with every day, time and name they gave"),
                    "steps", Tool.text("For call: your plan for the talk, one step to a line: what to say, what to find out or arrange, and what the person accepts instead. Only what follows from their words"),
                    "then", Tool.text("For call: what is left to do on the phone after the call so that the person's task is complete, such as putting the agreed time in the calendar. Only what they asked for. Leave it out when the call is all"),
                    "to", Tool.text("For call: the name in the contacts, or the number"), "with", Tool.choice("For call: phone unless they said otherwise", "phone", "whatsapp", "whatsapp_video"))) {
        @Override public Result run(Map<String, Object> args, Context c) throws StoppedException {
            String what = Json.str(args, "do");
            Ring r = ringing;
            if (what.equals("hang_up")) {
                if (busy) return Result.fail(Runner.IN_CALL);
                if (!inCall()) return Result.fail("There is no call going on.");
                return end(lastApp, lastPhone) ? Result.ok("The call is over.") : Result.fail("The call could not be ended from here. Use the call screen.");
            }
            if (busy) return Result.fail("OpenAir is already talking in a call.");
            if (what.equals("decline")) return r != null && (fire(r.decline) || Hands.press(r.app, DECLINE, null)) ? Result.ok("Turned the call down.") : Result.fail("No call is ringing that can be turned down from here.");
            if (what.equals("call")) {
                String[] no = {null};
                if (inCall() || r != null) return Result.fail("The phone is already in a call.");
                if (Text.blank(Json.str(args, "say"))) return Result.fail("Say what the call is for. Ask the person if they did not say.");
                if (!room(false)) return Result.fail("OpenAir makes at most " + AN_HOUR + " calls an hour.");
                no[0] = notReady();
                Ring o = no[0] == null ? dialled(Json.str(args, "to").trim(), Json.str(args, "with"), no) : null;
                if (o == null) return Result.fail(no[0]);
                SafetyGate.Step s = new SafetyGate.Step();
                s.declared = SafetyGate.Kind.CALL;
                s.app = o.app;
                s.appName = o.appName;
                s.action = "Call " + o.who;
                s.detail = Json.str(args, "say");
                SafetyGate.Decision d = c.gate.check(s, c);
                if (d.answer != SafetyGate.Answer.ALLOW) return Result.fail(d.why).decided(d.tag());
                if (!room(true)) return Result.fail("OpenAir makes at most " + AN_HOUR + " calls an hour.");
                lastApp = o.app;
                lastWho = o.who;
                lastPhone = o.phone;
                String steps = Json.str(args, "steps").trim();
                then = c.external ? "" : Json.str(args, "then").trim(); // it runs as the person's own task, so no other agent may set it
                App.WORK.execute(() -> talk(o, Json.str(args, "say") + (steps.isEmpty() ? "" : "\n\nStep by step:\n" + steps)));
                return Result.ok("OpenAir is calling " + o.who + " now. Afterwards OpenAir tells the person what came of it" + (then.isEmpty() ? "" : ", and you get the result to do the rest") + ". Say no more, and end the task.").decided(d.tag());
            }
            if (r == null && !(what.equals("talk") && inCall() && System.currentTimeMillis() - lastRing < 60 * 60000L)) {
                return Result.fail(Notices.on == null ? "OpenAir sees calls only with notification access. open_settings with notification_access opens the page." : "No call is ringing. OpenAir talks only in calls that came in.");
            }
            SafetyGate.Step s = new SafetyGate.Step();
            s.declared = SafetyGate.Kind.CALL;
            s.app = r == null ? lastApp : r.app;
            s.appName = r == null ? "" : r.appName;
            s.action = (what.equals("talk") ? "Talk to " : "Answer ") + (lastWho.isEmpty() ? "the caller" : lastWho);
            s.detail = Json.str(args, "say");
            SafetyGate.Decision d = c.gate.check(s, c);
            if (d.answer != SafetyGate.Answer.ALLOW) return Result.fail(d.why).decided(d.tag());
            if (what.equals("answer")) return (accept(r) ? Result.ok("Answered. The person can talk now.") : Result.fail("The call could not be answered.")).decided(d.tag());
            String bad = notReady();
            if (bad != null) return Result.fail(bad).decided(d.tag());
            App.WORK.execute(() -> talk(r, Json.str(args, "say")));
            return Result.ok("OpenAir is in the call now. Say no more, and end the task.").decided(d.tag());
        }
    };
}
