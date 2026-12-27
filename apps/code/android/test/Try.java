package com.timidlly.openair.code;
import java.io.*; import java.nio.file.*; import org.json.*;
/** Runs the app's own server on a computer, for a browser at phone size: java … Try <site folder> <folder for Projects> <folder for Phone> <port> */
public class Try {
    static boolean all = false; static String kept = "";
    public static void main(String[] a) throws Exception {
        Folders f = new Folders(); f.set("Projects", new File(a[1]), true); f.set("Phone", new File(a[2]), false); Path site = Paths.get(a[0]);
        Site s = new Site(p -> Files.newInputStream(site.resolve(p)), f, new Ai(new Ai.Safe() { public String get() { return kept; } public void put(String x) { kept = x; } }), new Site.Phone() { public JSONObject about() throws JSONException { return new JSONObject().put("allFiles", all).put("canAsk", true); } public void askAllFiles() { all = true; f.set("Phone", new File(a[2]), true); } }, "test-key", Integer.parseInt(a[3]));
        System.out.println(s.start()); Thread.sleep(Long.MAX_VALUE);
    }
}
