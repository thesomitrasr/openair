package com.timidlly.openair.browser;

import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.content.Intent;
import android.text.InputType;
import android.view.View;
import android.widget.EditText;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.mozilla.geckoview.AllowOrDeny;
import org.mozilla.geckoview.Autocomplete;
import org.mozilla.geckoview.GeckoResult;
import org.mozilla.geckoview.GeckoSession;

/** The questions a page can ask, each in the app's own look and with the site's name on it. */
final class Prompts implements GeckoSession.PromptDelegate {
    private final MainActivity at;

    Prompts(MainActivity at) { this.at = at; }

    private String site() { return at.tab() == null ? "The page" : Links.shown(at.tab().uri); }

    private static String text(String s) { return s == null ? "" : s; }

    /** Every prompt gets one answer: a button's, or the prompt's own way of saying nothing. */
    private GeckoResult<PromptResponse> show(BasePrompt p, String title, List<View> inside, GeckoResult<PromptResponse> r) {
        var d = at.sheet(title, inside.toArray(new View[0]));
        d.setOnDismissListener(x -> { at.gone(d); if (!p.isComplete()) r.complete(p.dismiss()); });
        return r;
    }

    @Override public GeckoResult<PromptResponse> onAlertPrompt(GeckoSession s, AlertPrompt p) {
        GeckoResult<PromptResponse> r = new GeckoResult<>();
        return show(p, site() + " says", new ArrayList<>(List.of(at.look.label(text(p.message), 16, at.look.ink), at.look.button("OK", true, x -> at.closeSheet()))), r);
    }

    @Override public GeckoResult<PromptResponse> onButtonPrompt(GeckoSession s, ButtonPrompt p) {
        GeckoResult<PromptResponse> r = new GeckoResult<>();
        return show(p, site() + " asks", new ArrayList<>(List.of(at.look.label(text(p.message), 16, at.look.ink),
            at.look.button("OK", true, x -> { r.complete(p.confirm(ButtonPrompt.Type.POSITIVE)); at.closeSheet(); }),
            at.look.button("Cancel", false, x -> { r.complete(p.confirm(ButtonPrompt.Type.NEGATIVE)); at.closeSheet(); }))), r);
    }

    @Override public GeckoResult<PromptResponse> onTextPrompt(GeckoSession s, TextPrompt p) {
        GeckoResult<PromptResponse> r = new GeckoResult<>();
        EditText e = at.look.field("", 0);
        e.setText(text(p.defaultValue));
        return show(p, site() + " asks", new ArrayList<>(List.of(at.look.label(text(p.message), 16, at.look.ink), e, at.look.button("OK", true, x -> { r.complete(p.confirm(e.getText().toString())); at.closeSheet(); }))), r);
    }

    @Override public GeckoResult<PromptResponse> onAuthPrompt(GeckoSession s, AuthPrompt p) {
        GeckoResult<PromptResponse> r = new GeckoResult<>();
        boolean only = (p.authOptions.flags & AuthPrompt.AuthOptions.Flags.ONLY_PASSWORD) != 0;
        EditText name = at.look.field("User name", 0), pass = at.look.field("Password", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        name.setText(text(p.authOptions.username));
        List<View> v = new ArrayList<>();
        v.add(at.look.label(site() + " wants you to sign in.", 16, at.look.ink));
        if (!only) v.add(name);
        v.add(pass);
        v.add(at.look.button("Sign in", true, x -> { r.complete(only ? p.confirm(pass.getText().toString()) : p.confirm(name.getText().toString(), pass.getText().toString())); at.closeSheet(); }));
        return show(p, "Sign in", v, r);
    }

    @Override public GeckoResult<PromptResponse> onChoicePrompt(GeckoSession s, ChoicePrompt p) {
        GeckoResult<PromptResponse> r = new GeckoResult<>();
        List<View> v = new ArrayList<>();
        List<String> on = new ArrayList<>();
        boolean many = p.type == ChoicePrompt.Type.MULTIPLE;
        add(p, p.choices, v, on, many, r);
        if (many) v.add(at.look.button("Done", true, x -> { r.complete(p.confirm(on.toArray(new String[0]))); at.closeSheet(); }));
        return show(p, text(p.title).isEmpty() ? "Choose" : p.title, v, r);
    }

    private void add(ChoicePrompt p, ChoicePrompt.Choice[] all, List<View> v, List<String> on, boolean many, GeckoResult<PromptResponse> r) {
        for (ChoicePrompt.Choice c : all) {
            if (c.separator) continue;
            if (c.items != null) { v.add(at.look.label(c.label, 13, at.look.ink2)); add(p, c.items, v, on, many, r); continue; }
            if (c.selected) on.add(c.id);
            var row = at.look.row((c.selected ? "\u2713  " : "") + c.label, null);
            row.setEnabled(!c.disabled);
            if (c.disabled) row.setAlpha(.5f);
            row.setOnClickListener(x -> {
                if (!many) { r.complete(p.confirm(c.id)); at.closeSheet(); return; }
                if (!on.remove(c.id)) on.add(c.id);
                row.setText((on.contains(c.id) ? "\u2713  " : "") + c.label);
            });
            v.add(row);
        }
    }

    @Override public GeckoResult<PromptResponse> onDateTimePrompt(GeckoSession s, DateTimePrompt p) {
        GeckoResult<PromptResponse> r = new GeckoResult<>();
        java.util.Calendar c = java.util.Calendar.getInstance();
        String was = text(p.defaultValue);
        try {
            if (was.matches("\\d{4}-\\d{2}-\\d{2}.*")) c.set(Integer.parseInt(was.substring(0, 4)), Integer.parseInt(was.substring(5, 7)) - 1, Integer.parseInt(was.substring(8, 10)));
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d{2}):(\\d{2})").matcher(was);
            if (m.find()) { c.set(java.util.Calendar.HOUR_OF_DAY, Integer.parseInt(m.group(1))); c.set(java.util.Calendar.MINUTE, Integer.parseInt(m.group(2))); }
        } catch (NumberFormatException e) { /* today */ }
        if (p.type == DateTimePrompt.Type.TIME) { time(p, "", c, r); return r; }
        DatePickerDialog d = new DatePickerDialog(at, null, c.get(java.util.Calendar.YEAR), c.get(java.util.Calendar.MONTH), c.get(java.util.Calendar.DAY_OF_MONTH));
        d.setOnDateSetListener((v, y, m, day) -> {
            String date = String.format(Locale.ROOT, "%04d-%02d-%02d", y, m + 1, day);
            if (p.type == DateTimePrompt.Type.DATETIME_LOCAL) { time(p, date + "T", c, r); return; }
            if (p.type == DateTimePrompt.Type.MONTH) date = date.substring(0, 7);
            if (p.type == DateTimePrompt.Type.WEEK) { java.time.LocalDate l = java.time.LocalDate.of(y, m + 1, day); date = String.format(Locale.ROOT, "%04d-W%02d", l.get(java.time.temporal.IsoFields.WEEK_BASED_YEAR), l.get(java.time.temporal.IsoFields.WEEK_OF_WEEK_BASED_YEAR)); }
            r.complete(p.confirm(date));
        });
        d.setOnCancelListener(x -> { if (!p.isComplete()) r.complete(p.dismiss()); });
        d.show();
        return r;
    }

    private void time(DateTimePrompt p, String before, java.util.Calendar c, GeckoResult<PromptResponse> r) {
        TimePickerDialog t = new TimePickerDialog(at, (v, h, m) -> r.complete(p.confirm(before + String.format(Locale.ROOT, "%02d:%02d", h, m))), c.get(java.util.Calendar.HOUR_OF_DAY), c.get(java.util.Calendar.MINUTE), android.text.format.DateFormat.is24HourFormat(at));
        t.setOnCancelListener(x -> { if (!p.isComplete()) r.complete(p.dismiss()); });
        t.show();
    }

    @Override public GeckoResult<PromptResponse> onColorPrompt(GeckoSession s, ColorPrompt p) {
        GeckoResult<PromptResponse> r = new GeckoResult<>();
        EditText e = at.look.field("#019961", 0);
        e.setText(text(p.defaultValue));
        return show(p, "Pick a color", new ArrayList<>(List.of(e, at.look.button("OK", true, x -> { String v = e.getText().toString().trim(); if (v.matches("#[0-9a-fA-F]{6}")) { r.complete(p.confirm(v)); at.closeSheet(); } else e.setError("Six letters or digits after #"); }))), r);
    }

    @Override public GeckoResult<PromptResponse> onFilePrompt(GeckoSession s, FilePrompt p) {
        GeckoResult<PromptResponse> r = new GeckoResult<>();
        List<String> kinds = new ArrayList<>();
        if (p.mimeTypes != null) for (String m : p.mimeTypes) {
            if (m.startsWith(".")) m = android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(m.substring(1).toLowerCase(Locale.ROOT));
            if (m != null && m.contains("/")) kinds.add(m);
        }
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(kinds.size() == 1 ? kinds.get(0) : "*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.type == FilePrompt.Type.MULTIPLE);
        if (kinds.size() > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, kinds.toArray(new String[0]));
        at.pick(i, u -> r.complete(u == null ? p.dismiss() : p.type == FilePrompt.Type.MULTIPLE ? p.confirm(at, u) : p.confirm(at, u[0])));
        return r;
    }

    @Override public GeckoResult<PromptResponse> onPopupPrompt(GeckoSession s, PopupPrompt p) { return GeckoResult.fromValue(p.confirm(AllowOrDeny.DENY)); }

    @Override public GeckoResult<PromptResponse> onBeforeUnloadPrompt(GeckoSession s, BeforeUnloadPrompt p) {
        GeckoResult<PromptResponse> r = new GeckoResult<>();
        return show(p, "Leave this page?", new ArrayList<>(List.of(at.look.label("What you typed here may be lost.", 16, at.look.ink), at.look.button("Leave", true, x -> { r.complete(p.confirm(AllowOrDeny.ALLOW)); at.closeSheet(); }), at.look.button("Stay", false, x -> at.closeSheet()))), r);
    }

    @Override public GeckoResult<PromptResponse> onRepostConfirmPrompt(GeckoSession s, RepostConfirmPrompt p) {
        GeckoResult<PromptResponse> r = new GeckoResult<>();
        return show(p, "Send again?", new ArrayList<>(List.of(at.look.label("Loading this page again sends what you filled in once more. That could repeat an order.", 16, at.look.ink), at.look.button("Send again", false, x -> { r.complete(p.confirm(AllowOrDeny.ALLOW)); at.closeSheet(); }), at.look.button("Don't", true, x -> at.closeSheet()))), r);
    }

    /* ---- passwords and details ---- */
    @Override public GeckoResult<PromptResponse> onLoginSave(GeckoSession s, AutocompleteRequest<Autocomplete.LoginSaveOption> p) {
        Tab t = at.tab();
        if (p.options.length == 0 || t == null || t.secret || at.app().vault.logins() == null || at.box.getStringSet("never", java.util.Set.of()).contains(Links.host(p.options[0].value.origin))) return GeckoResult.fromValue(p.dismiss());
        GeckoResult<PromptResponse> r = new GeckoResult<>();
        var o = p.options[0];
        return show(p, "Save this password?", new ArrayList<>(List.of(at.look.label((o.value.username.isEmpty() ? "" : o.value.username + " on ") + Links.shown(o.value.origin) + ". It is encrypted on this phone.", 16, at.look.ink),
            at.look.button("Save", true, x -> { r.complete(p.confirm(o)); at.closeSheet(); }), at.look.button("Not now", false, x -> at.closeSheet()),
            at.look.row("Never for this site", x -> { var n = new java.util.HashSet<>(at.box.getStringSet("never", java.util.Set.of())); n.add(Links.host(o.value.origin)); at.box.edit().putStringSet("never", n).apply(); at.closeSheet(); }))), r);
    }

    @Override public GeckoResult<PromptResponse> onLoginSelect(GeckoSession s, AutocompleteRequest<Autocomplete.LoginSelectOption> p) {
        GeckoResult<PromptResponse> r = new GeckoResult<>();
        List<View> v = new ArrayList<>();
        for (var o : p.options) {
            if (o.value.password.isEmpty()) continue;
            boolean made = (o.hint & Autocomplete.SelectOption.Hint.GENERATED) != 0;
            v.add(at.look.row(made ? "Use a new strong password\n" + o.value.password : (o.value.username.isEmpty() ? "Without a name" : o.value.username) + "\n" + Links.shown(o.value.origin) + ((o.hint & Autocomplete.SelectOption.Hint.INSECURE_FORM) != 0 ? ". This page is not encrypted: others can read it" : ""), x -> { r.complete(p.confirm(o)); at.closeSheet(); }));
        }
        if (v.isEmpty()) return GeckoResult.fromValue(p.dismiss());
        return show(p, "Sign in with", v, r);
    }

    @Override public GeckoResult<PromptResponse> onAddressSelect(GeckoSession s, AutocompleteRequest<Autocomplete.AddressSelectOption> p) {
        if (p.options.length == 0) return GeckoResult.fromValue(p.dismiss());
        GeckoResult<PromptResponse> r = new GeckoResult<>();
        List<View> v = new ArrayList<>();
        for (var o : p.options) v.add(at.look.row(o.value.name + "\n" + (o.value.streetAddress + ", " + o.value.addressLevel2 + ", " + o.value.email + ", " + o.value.tel).replaceAll("(, )+", ", ").replaceAll("^, |, $", ""), x -> { r.complete(p.confirm(o)); at.closeSheet(); }));
        return show(p, "Fill in your details?", v, r);
    }

    @Override public GeckoResult<PromptResponse> onSharePrompt(GeckoSession s, SharePrompt p) {
        String t = (text(p.text) + " " + text(p.uri)).trim();
        at.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), null));
        return GeckoResult.fromValue(p.confirm(SharePrompt.Result.SUCCESS));
    }
}
