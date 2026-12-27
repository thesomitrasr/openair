package com.timidlly.openair.code;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import org.json.*;

/** The person's own AI model on this phone. The key goes only to the maker the person picked, and never to the editor's page. */
final class Ai {
    interface Piece { void say(String text) throws IOException; }
    interface Safe { String get() ; void put(String secret); }
    static final class No extends IOException { No(String m) { super(m); } }
    private static final String[][] KINDS = { // id, name, address, first model
        { "claude", "Claude", "https://api.anthropic.com/v1/messages", "claude-opus-5-6" }, { "gemini", "Gemini", "https://generativelanguage.googleapis.com/v1beta/openai", "" },
        { "openai", "OpenAI", "https://api.openai.com/v1", "" }, { "openrouter", "OpenRouter", "https://openrouter.ai/api/v1", "" }, { "other", "Another server", "", "" } };
    private final Safe safe; private JSONObject s;
    Ai(Safe safe) { this.safe = safe; try { s = new JSONObject(safe.get()); } catch (Exception e) { s = new JSONObject(); } }
    private static String[] kind(String id) { for (String[] k : KINDS) if (k[0].equals(id)) return k; return null; }

    synchronized JSONObject info() throws JSONException {
        String[] k = kind(s.optString("kind")); JSONArray kinds = new JSONArray(); for (String[] x : KINDS) kinds.put(new JSONObject().put("id", x[0]).put("name", x[1]).put("model", x[3]));
        JSONObject o = new JSONObject().put("kinds", kinds).put("ready", k != null);
        if (k == null) return o.put("says", "No AI model is set yet. Everything else works without one.");
        String name = k[0].equals("other") ? host() : k[1]; return o.put("name", name).put("model", s.optString("model")).put("online", true).put("says", "Uses " + name + ". What you send it leaves this phone.");
    }
    private String host() { try { return new URL(s.optString("base")).getHost(); } catch (MalformedURLException e) { return "your server"; } }
    synchronized void set(JSONObject q) throws IOException, JSONException {
        if (q.optBoolean("remove")) { s = new JSONObject(); safe.put(""); return; }
        String[] k = kind(q.optString("kind")); if (k == null) throw new Folders.No(400, "Pick a kind of model."); String key = q.optString("key").trim(), model = q.optString("model").trim(), base = k[2];
        if (model.isEmpty()) throw new Folders.No(400, "Write the name of the model."); if (key.isEmpty() && !k[0].equals("other")) throw new Folders.No(400, "Paste your " + k[1] + " key.");
        if (k[0].equals("other")) { base = q.optString("base").trim().replaceAll("/+$", ""); URL u; try { u = new URL(base); } catch (MalformedURLException e) { throw new Folders.No(400, "That is not a web address."); } if (!u.getProtocol().equals("https") && !(u.getProtocol().equals("http") && near(u.getHost()))) throw new Folders.No(400, "On the internet the address has to start with https."); if (u.getUserInfo() != null) throw new Folders.No(400, "Put the key in its own field, not in the address."); }
        s = new JSONObject().put("kind", k[0]).put("model", model).put("base", base).put("key", key); safe.put(s.toString());
    }
    static boolean near(String h) { return h.matches("localhost|127\\.\\d+\\.\\d+\\.\\d+|10\\.\\d+\\.\\d+\\.\\d+|192\\.168\\.\\d+\\.\\d+|172\\.(1[6-9]|2\\d|3[01])\\.\\d+\\.\\d+|[\\w-]+\\.local"); }

    void run(JSONObject q, Piece piece) throws IOException, JSONException {
        JSONObject c; synchronized (this) { c = s; } String[] k = kind(c.optString("kind")); if (k == null) throw new No("No AI model is set yet."); boolean claude = k[0].equals("claude"); String name = k[0].equals("other") ? host() : k[1];
        JSONArray talk = new JSONArray(), in = q.getJSONArray("messages"); String system = q.optString("system"); if (!claude && !system.isEmpty()) talk.put(new JSONObject().put("role", "system").put("content", system));
        for (int i = 0; i < in.length(); i++) talk.put(new JSONObject().put("role", in.getJSONObject(i).getString("role").equals("assistant") ? "assistant" : "user").put("content", in.getJSONObject(i).getString("content")));
        JSONObject body = new JSONObject().put("model", c.getString("model")).put("messages", talk).put("stream", true); if (claude) { body.put("max_tokens", 16000); if (!system.isEmpty()) body.put("system", system); }
        HttpURLConnection h = (HttpURLConnection) new URL(claude ? c.getString("base") : c.getString("base") + "/chat/completions").openConnection();
        try {
            h.setInstanceFollowRedirects(false); h.setConnectTimeout(15000); h.setReadTimeout(120000); h.setRequestMethod("POST"); h.setDoOutput(true); h.setRequestProperty("Content-Type", "application/json"); String key = c.optString("key");
            if (claude) { h.setRequestProperty("x-api-key", key); h.setRequestProperty("anthropic-version", "2023-06-01"); } else if (!key.isEmpty()) h.setRequestProperty("Authorization", "Bearer " + key);
            int status; try { h.getOutputStream().write(body.toString().getBytes(StandardCharsets.UTF_8)); status = h.getResponseCode(); } catch (IOException e) { throw new No(name + " can't be reached. Check the internet connection."); }
            if (status != 200) throw new No(status == 401 || status == 403 ? name + " did not accept the key." : status == 404 ? name + " has no model called " + c.getString("model") + "." : status == 429 ? name + " is busy, or your limit is used up." : name + " could not answer (" + status + ").");
            BufferedReader r = new BufferedReader(new InputStreamReader(h.getInputStream(), StandardCharsets.UTF_8)); boolean any = false;
            for (String l; (l = r.readLine()) != null; ) {
                if (!l.startsWith("data:")) continue; String d = l.substring(5).trim(); if (d.equals("[DONE]")) break; if (d.isEmpty()) continue; JSONObject e = new JSONObject(d), x; String t = "";
                if (claude) { if (e.optString("type").equals("error")) throw new No(name + " stopped before the end."); x = e.optJSONObject("delta"); if (x != null) { t = x.optString("text"); if (x.optString("stop_reason").equals("refusal")) throw new No("Claude won't help with that request."); } }
                else { JSONArray a = e.optJSONArray("choices"); if (a != null && a.length() > 0 && (x = a.getJSONObject(0).optJSONObject("delta")) != null && !x.isNull("content")) t = x.optString("content"); }
                if (!t.isEmpty()) { any = true; piece.say(t); }
            }
            if (!any) throw new No(name + " gave an empty answer.");
        } finally { h.disconnect(); }
    }
}
