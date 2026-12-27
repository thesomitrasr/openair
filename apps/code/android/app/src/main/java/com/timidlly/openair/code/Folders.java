package com.timidlly.openair.code;

import java.io.*;
import java.util.*;

/** The folders the editor may use, by name: "Projects" is the app's own, "Phone" is the phone's storage once the person allows it. Paths look like /Projects/shop/app.js. */
final class Folders {
    static final class No extends IOException { final int status; No(int status, String m) { super(m); this.status = status; } }
    private final Map<String, File> roots = new LinkedHashMap<>();
    private final Set<String> locked = new HashSet<>();

    synchronized void set(String name, File at, boolean open) { roots.put(name, at); if (open) locked.remove(name); else locked.add(name); }
    synchronized List<String> names() { List<String> n = new ArrayList<>(); for (String r : roots.keySet()) if (!locked.contains(r)) n.add(r); return n; }

    /** The file behind a path. A path can't lead out of its folder, not by ".." and not by a link. */
    File at(String path) throws IOException {
        String[] p = path.split("/", 3);
        if (p.length < 2 || !p[0].isEmpty() || p[1].isEmpty()) throw new No(403, "Pick a folder first.");
        File root; boolean open;
        synchronized (this) { root = roots.get(p[1]); open = !locked.contains(p[1]); }
        if (root == null) throw new No(404, "There is no folder called " + p[1] + ".");
        if (!open) throw new No(403, "Allow access to the phone's files first.");
        File f = p.length > 2 && !p[2].isEmpty() ? new File(root, p[2]) : root;
        String top = root.getCanonicalPath(), real = f.getCanonicalPath();
        if (!real.equals(top) && !real.startsWith(top + File.separator)) throw new No(403, "That leads outside " + p[1] + ".");
        return f;
    }
    boolean isTop(String path) { return path.split("/", 3).length < 3 || path.split("/", 3)[2].isEmpty(); }

    static byte[] read(File f) throws IOException {
        if (f.isDirectory()) throw new No(409, "That is a folder.");
        if (!f.exists()) throw new No(404, "Not there: " + f.getName());
        if (f.length() > 64L << 20) throw new No(413, f.getName() + " is over 64 MB, too large to open here.");
        try (InputStream in = new FileInputStream(f)) { return Site.all(in, 64 << 20); }
    }
    /** Writes beside the old file first, so a full disk or a stop halfway never leaves half a file. */
    static void write(File f, byte[] data, boolean create, boolean over) throws IOException {
        if (f.isDirectory()) throw new No(409, "That is a folder.");
        if (!f.exists() && !create) throw new No(404, "Not there: " + f.getName());
        if (f.exists() && !over) throw new No(412, f.getName() + " is already there.");
        File up = f.getParentFile(); if (!up.isDirectory()) throw new No(404, "Its folder isn't there.");
        File t = new File(up, "." + f.getName() + ".openair-new");
        try (FileOutputStream o = new FileOutputStream(t)) { o.write(data); o.getFD().sync(); } catch (IOException e) { t.delete(); throw e; }
        if (!t.renameTo(f)) { t.delete(); throw new IOException("Could not save " + f.getName()); }
    }
    static void remove(File f) throws IOException {
        if (!f.exists()) throw new No(404, "Not there: " + f.getName());
        File[] in = link(f) ? null : f.listFiles(); if (in != null) for (File x : in) remove(x);
        if (!f.delete()) throw new IOException("Could not delete " + f.getName());
    }
    static boolean link(File f) throws IOException { File up = f.getParentFile(); return up != null && !new File(up.getCanonicalFile(), f.getName()).getCanonicalFile().equals(new File(up.getCanonicalFile(), f.getName()).getAbsoluteFile()); }

    interface Found { boolean file(String path, File f) throws IOException; }
    private static final Set<String> SKIP = new HashSet<>(Arrays.asList("node_modules", ".git", ".hg", ".svn", "Android"));
    /** Walks a folder for search. Stops when told to. */
    static boolean walk(String path, File dir, int depth, Found f) throws IOException {
        File[] in = dir.listFiles(); if (in == null || depth > 24) return true; Arrays.sort(in);
        for (File x : in) { if (link(x)) continue; String p = path + "/" + x.getName(); if (x.isDirectory()) { if (!SKIP.contains(x.getName()) && !walk(p, x, depth + 1, f)) return false; } else if (!f.file(p, x)) return false; }
        return true;
    }
}
