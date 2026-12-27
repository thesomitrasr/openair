package com.timidlly.openair.browser;

import android.app.Dialog;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** The AI panel: questions about the open page, answered by the person's own model. */
final class Ask {
    private final MainActivity at;
    private final List<Model.Line> talk = new ArrayList<>();
    private final Set<String> sent = new HashSet<>(); // sites the person let go to the online AI, until the app closes
    private String about = "";
    private Model busy;

    Ask(MainActivity at) { this.at = at; }

    void stop() { if (busy != null) { busy.stop(); busy = null; } }

    private Model.Kind kind() { return Model.kind(at.box.getString("ai", "claude")); }

    private String model(Model.Kind k) { return at.box.getString("model:" + k.id(), k.model()); }

    private String base(Model.Kind k) { return k.id().equals("own") ? at.box.getString("base", "") : k.base(); }

    private boolean ready() { Model.Kind k = kind(); return at.box.contains("ai") && !model(k).isEmpty() && !base(k).isEmpty() && (!k.needsKey() || new Keys(at.box).has(k.id())); }

    /** Runs go when the person lets their online AI have the text of this site. */
    void allow(Tab t, Runnable go) {
        if (at.app().tor.on()) { at.say("Ask AI is off in Tor mode, because it would go around Tor."); return; }
        if (!ready()) { settings(); return; }
        String host = Links.host(t.uri);
        if (sent.contains(host)) { go.run(); return; }
        at.confirm("Send the text of this page on " + Links.shown(t.uri) + " to " + kind().name() + "? If you are signed in, it can hold private things.", "Send it", () -> { sent.add(host); go.run(); }, () -> { });
    }

    /** One question without the panel: the whole answer, and what went wrong if anything did. */
    void quick(String q, java.util.function.BiConsumer<String, String> then) {
        Model.Kind k = kind();
        String key;
        try { key = new Keys(at.box).get(k.id()); } catch (Exception e) { then.accept("", "Your key can't be read any more. Add it again under Menu, AI model."); return; }
        StringBuilder all = new StringBuilder();
        new Model().ask(k, base(k), model(k), key, "", List.of(new Model.Line(true, q)), new Model.Heard() {
            @Override public void piece(String s) { all.append(s); }
            @Override public void done(String bad) { then.accept(all.toString(), bad); }
        });
    }

    void show() {
        if (at.app().tor.on()) { at.say("Ask AI is off in Tor mode, because it would go around Tor."); return; }
        if (!ready()) { settings(); return; }
        Look l = at.look;
        Tab t = at.tab();
        if (!about.equals(t.uri)) { talk.clear(); about = t.uri; }
        LinearLayout lines = l.stack(true);
        for (Model.Line x : talk) lines.addView(bubble(x.mine(), x.text()), place(x.mine()));
        if (talk.isEmpty()) lines.addView(l.label(t.empty() ? "Ask me anything." : "Ask about " + Links.shown(t.uri) + ", or anything else.", 15, l.ink2), l.wide(0));
        EditText e = l.field("Ask about this page", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        e.setMaxLines(4);
        LinearLayout row = l.stack(false);
        row.addView(e, l.size(0, -2, 1, 0));
        TextView send = l.button(busy == null ? "Send" : "Stop", true, null);
        LinearLayout.LayoutParams p = l.size(-2, -2, 0, 0);
        p.leftMargin = l.dp(8);
        row.addView(send, p);
        row.setLayoutParams(l.wide(14));
        Dialog d = at.sheet("Ask AI", lines, row, l.label(kind().online() ? "Uses " + kind().name() + ". What you send it leaves this phone." : "", 13, l.ink2));
        send.setOnClickListener(v -> {
            if (busy != null) { stop(); send.setText("Send"); return; }
            String q = e.getText().toString().trim();
            if (q.isEmpty()) return;
            String host = Links.host(t.uri);
            if (t.empty() || sent.contains(host)) { e.setText(""); go(q, t, lines, send, d); return; }
            // The panel closes for the question, and comes back with the answer.
            at.confirm("Send the text of this page on " + Links.shown(t.uri) + " to " + kind().name() + "? If you are signed in, it can hold private things.", "Send it", () -> { sent.add(host); talk.add(new Model.Line(true, q)); show(q); }, () -> { talk.add(new Model.Line(true, q)); show(q); });
        });
        if (talk.isEmpty()) e.requestFocus();
    }

    /** Opens the panel again with a question already in it, and asks it. */
    private void show(String q) {
        talk.remove(talk.size() - 1);
        at.getWindow().getDecorView().post(() -> {
            Look l = at.look;
            LinearLayout lines = l.stack(true);
            for (Model.Line x : talk) lines.addView(bubble(x.mine(), x.text()), place(x.mine()));
            TextView stop = l.button("Stop", true, null);
            Dialog d = at.sheet("Ask AI", lines, stop);
            stop.setLayoutParams(l.wide(14));
            stop.setOnClickListener(v -> { if (busy != null) stop(); show(); });
            go(q, at.tab(), lines, stop, d);
        });
    }

    private void go(String q, Tab t, LinearLayout lines, TextView button, Dialog d) {
        talk.add(new Model.Line(true, q));
        lines.addView(bubble(true, q), place(true));
        TextView answer = bubble(false, "\u2026");
        lines.addView(answer, place(false));
        button.setText("Stop");
        Model m = new Model();
        busy = m;
        Model.Kind k = kind();
        String key;
        try { key = new Keys(at.box).get(k.id()); } catch (Exception e) { answer.setText("Your key can't be read any more. Add it again under Menu, AI model."); busy = null; button.setText("Send"); return; }
        StringBuilder all = new StringBuilder();
        Model.Heard heard = new Model.Heard() {
            @Override public void piece(String s) { all.append(s); answer.setText(all); }
            @Override public void done(String bad) {
                if (busy == m) busy = null;
                button.setText("Ask more");
                button.setOnClickListener(v -> show());
                if (bad != null) { answer.setText(all.length() == 0 ? bad : all + "\n\n" + bad); if (all.length() == 0) { talk.remove(talk.size() - 1); return; } }
                talk.add(new Model.Line(false, all.toString()));
            }
        };
        boolean page = !t.empty() && sent.contains(Links.host(t.uri));
        if (!page) { m.ask(k, base(k), model(k), key, "", talk, heard); return; }
        t.page.getSessionPageExtractor().getPageContent().accept(
            x -> at.runOnUiThread(() -> m.ask(k, base(k), model(k), key, "Address: " + t.uri + "\nTitle: " + t.title + "\n" + (x == null ? "" : x.substring(0, Math.min(x.length(), 60000))), talk, heard)),
            x -> at.runOnUiThread(() -> heard.done("This page can't be read.")));
    }

    private TextView bubble(boolean mine, String s) {
        Look l = at.look;
        TextView t = l.label(s, 16, mine ? l.onAction : l.ink);
        t.setTextIsSelectable(true);
        t.setPadding(l.dp(16), l.dp(10), l.dp(16), l.dp(10));
        t.setBackground(l.round(mine ? l.action : l.sunken, 20));
        return t;
    }

    private LinearLayout.LayoutParams place(boolean mine) { LinearLayout.LayoutParams p = at.look.size(-2, -2, 0, 8); p.gravity = mine ? Gravity.END : Gravity.START; if (mine) p.leftMargin = at.look.dp(40); else p.rightMargin = at.look.dp(24); return p; }

    /* ---- choosing the model ---- */
    void settings() {
        Look l = at.look;
        List<View> v = new ArrayList<>();
        v.add(l.label("Pick the AI that answers you. Its key is encrypted on this phone.", 15, l.ink2));
        for (Model.Kind k : Model.KINDS) v.add(l.row((ready() && kind() == k ? "\u2713 " : "") + k.name() + "\n" + k.hint(), x -> edit(k)));
        at.sheet("AI model", v.toArray(new View[0]));
    }

    private void edit(Model.Kind k) {
        Look l = at.look;
        Keys keys = new Keys(at.box);
        EditText base = l.field("Address, such as http://192.168.1.20:11434/v1", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI), key = l.field(keys.has(k.id()) ? "Key saved. Type a new one to change it" : k.needsKey() ? "Your key" : "Key, if the server wants one", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD), model = l.field("Model name", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD);
        base.setText(at.box.getString("base", ""));
        model.setText(model(k));
        List<View> v = new ArrayList<>();
        v.add(l.label(k.hint(), 15, l.ink2));
        if (k.id().equals("own")) v.add(base);
        v.add(key);
        v.add(model);
        TextView save = l.button("Save", true, x -> {
            String b = base.getText().toString().trim().replaceFirst("/+$", ""), m = model.getText().toString().trim(), s = key.getText().toString().trim();
            if (k.id().equals("own") && !(b.startsWith("https://") || b.startsWith("http://") && Links.home(b))) { base.setError("On the internet it has to start with https"); return; }
            if (m.isEmpty()) { model.setError("Write the model's name"); return; }
            if (k.needsKey() && s.isEmpty() && !keys.has(k.id())) { key.setError("Paste your key"); return; }
            try { if (!s.isEmpty()) keys.put(k.id(), s); } catch (Exception e) { at.say("The key could not be saved"); return; }
            at.box.edit().putString("ai", k.id()).putString("model:" + k.id(), m).putString("base", b).apply();
            at.closeSheet();
            at.say("Now using " + k.name());
        });
        save.setLayoutParams(l.wide(12));
        v.add(save);
        if (keys.has(k.id())) v.add(l.row("Delete this key from the phone", x -> { try { keys.put(k.id(), ""); } catch (Exception e) { /* it is gone */ } settings(); }));
        at.sheet(k.name(), v.toArray(new View[0]));
    }
}
