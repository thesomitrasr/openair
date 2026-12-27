package com.timidlly.openair.browser;

import android.view.View;
import java.util.List;

/** The personal edition. A company edition gets its own folder beside this one (app/src/company), with the same three functions, so nothing of it is in this app. */
final class Edition {
    static final String NAME = "Personal";

    private Edition() { }

    /** More rows for the menu. */
    static List<View> menu(MainActivity at) { return List.of(); }

    /** Runs once, when the engine starts. */
    static void start(App app) { }
}
