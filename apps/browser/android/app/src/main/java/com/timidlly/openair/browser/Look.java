package com.timidlly.openair.browser;

import android.content.Context;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/** TheOpenAir's look on Android: one green, glass surfaces, round shapes, large targets. */
final class Look {
    final Context at;
    final boolean dark;
    final int bg, surface, glass, sunken, ink, ink2, brandText, soft, action, onAction, edge;
    private final Typeface text, title;

    Look(Context at) {
        this.at = at;
        dark = (at.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        bg = dark ? 0xFF071814 : 0xFFF4F6F5;
        surface = dark ? 0xFF0E2620 : 0xFFFFFFFF;
        glass = dark ? 0xE6112E26 : 0xE6FFFFFF;
        sunken = dark ? 0xFF16332C : 0xFFEDF1EF;
        ink = dark ? 0xFFF1F6F4 : 0xFF0A2922;
        ink2 = dark ? 0xFFAEC2BB : 0xFF47605A;
        brandText = dark ? 0xFF5FDDAA : 0xFF017A4E;
        soft = dark ? 0xFF123D2F : 0xFFDDF1E8;
        action = dark ? 0xFF5FDDAA : 0xFF017A4E;
        onAction = dark ? 0xFF06231B : 0xFFFFFFFF;
        edge = dark ? 0x33FFFFFF : 0x1A0A2922;
        text = at.getResources().getFont(R.font.inter);
        title = at.getResources().getFont(R.font.grotesk);
    }

    int dp(float v) { return Math.round(v * at.getResources().getDisplayMetrics().density); }

    GradientDrawable round(int color, float radius) { GradientDrawable d = new GradientDrawable(); d.setColor(color); d.setCornerRadius(dp(radius)); return d; }

    Drawable glass(float radius) { GradientDrawable d = round(glass, radius); d.setStroke(Math.max(1, dp(0.7f)), edge); return d; }

    /** The soft green light behind the start page. */
    Drawable sky() {
        GradientDrawable d = new GradientDrawable(GradientDrawable.Orientation.TL_BR, dark ? new int[] { 0xFF0F3A2C, 0xFF071814, 0xFF0B2B21 } : new int[] { 0xFFB5DFCD, 0xFFF4F6F5, 0xFFC9EBDD });
        return d;
    }

    private Drawable press(int color, float radius) { return new RippleDrawable(ColorStateList.valueOf(dark ? 0x33FFFFFF : 0x1F0A2922), round(color, radius), round(0xFFFFFFFF, radius)); }

    TextView label(String s, float size, int color) { TextView t = new TextView(at); t.setText(s); t.setTextSize(size); t.setTextColor(color); t.setTypeface(text); t.setLineSpacing(0, 1.2f); return t; }

    TextView title(String s, float size) { TextView t = label(s, size, ink); t.setTypeface(Typeface.create(title, Typeface.BOLD)); t.setLetterSpacing(-0.02f); return t; }

    TextView button(String s, boolean main, View.OnClickListener go) {
        TextView t = label(s, 15, main ? onAction : brandText);
        t.setTypeface(Typeface.create(text, 600, false));
        t.setGravity(Gravity.CENTER);
        t.setMinHeight(dp(48));
        t.setPadding(dp(18), 0, dp(18), 0);
        t.setBackground(press(main ? action : soft, 99));
        t.setOnClickListener(go);
        button(t);
        return t;
    }

    /** A word or sign in the bar, without a surface of its own. */
    TextView plain(String s, String says, View.OnClickListener go) {
        TextView t = label(s, 15, brandText);
        t.setTypeface(Typeface.create(text, 600, false));
        t.setGravity(Gravity.CENTER);
        t.setMinWidth(dp(48));
        t.setMinHeight(dp(48));
        t.setPadding(dp(8), 0, dp(8), 0);
        t.setContentDescription(says);
        t.setBackground(press(0, 99));
        t.setOnClickListener(go);
        button(t);
        return t;
    }

    TextView row(String s, View.OnClickListener go) {
        TextView t = label(s, 16, ink);
        t.setGravity(Gravity.CENTER_VERTICAL);
        t.setMinHeight(dp(52));
        t.setPadding(dp(16), dp(8), dp(16), dp(8));
        t.setBackground(press(0, 18));
        t.setOnClickListener(go);
        button(t);
        return t;
    }

    /** A row that is on or off. */
    View toggle(String s, String what, boolean on, java.util.function.Consumer<Boolean> to) {
        LinearLayout r = stack(false);
        r.setMinimumHeight(dp(52));
        r.setPadding(dp(16), dp(8), dp(12), dp(8));
        r.setBackground(press(0, 18));
        LinearLayout w = stack(true);
        w.addView(label(s, 16, ink));
        if (!what.isEmpty()) w.addView(label(what, 13, ink2));
        r.addView(w, size(0, -2, 1, 0));
        TextView t = label("", 13, ink);
        t.setGravity(Gravity.CENTER);
        t.setPadding(dp(12), dp(5), dp(12), dp(5));
        t.setMinWidth(dp(52));
        r.addView(t);
        boolean[] is = { on };
        Runnable show = () -> { t.setText(is[0] ? "On" : "Off"); t.setTextColor(is[0] ? onAction : ink2); t.setBackground(round(is[0] ? action : sunken, 99)); r.setContentDescription(s + ", " + (is[0] ? "on" : "off") + ". " + what); };
        show.run();
        r.setOnClickListener(v -> { is[0] = !is[0]; show.run(); to.accept(is[0]); });
        button(r);
        return r;
    }

    private static void button(View v) {
        v.setAccessibilityDelegate(new View.AccessibilityDelegate() {
            @Override public void onInitializeAccessibilityNodeInfo(View host, android.view.accessibility.AccessibilityNodeInfo info) { super.onInitializeAccessibilityNodeInfo(host, info); info.setClassName("android.widget.Button"); }
        });
    }

    EditText field(String hint, int type) {
        EditText e = new EditText(at);
        e.setHint(hint);
        e.setTextSize(16);
        e.setTypeface(text);
        e.setTextColor(ink);
        e.setHintTextColor(ink2);
        e.setInputType(type == 0 ? InputType.TYPE_CLASS_TEXT : type);
        e.setTypeface(text);
        e.setMinHeight(dp(48));
        e.setPadding(dp(16), dp(10), dp(16), dp(10));
        e.setBackground(round(sunken, 24));
        e.setImeOptions(EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        return e;
    }

    LinearLayout stack(boolean down) { LinearLayout l = new LinearLayout(at); l.setOrientation(down ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL); if (!down) l.setGravity(Gravity.CENTER_VERTICAL); return l; }

    LinearLayout.LayoutParams size(int w, int h, float weight, int top) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(w, h, weight); p.topMargin = dp(top); return p; }

    LinearLayout.LayoutParams wide(int top) { return size(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, 0, top); }
}
