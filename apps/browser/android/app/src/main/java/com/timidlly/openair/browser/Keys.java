package com.timidlly.openair.browser;

import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Keeps the person's AI keys encrypted. The key that opens them never leaves the phone's own key store. */
final class Keys {
    private static final String NAME = "ai-keys";
    private final SharedPreferences box;

    Keys(SharedPreferences box) { this.box = box; }

    private static SecretKey key() throws Exception {
        KeyStore s = KeyStore.getInstance("AndroidKeyStore");
        s.load(null);
        if (s.getKey(NAME, null) instanceof SecretKey k) return k;
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(NAME, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return g.generateKey();
    }

    boolean has(String id) { return box.contains("key:" + id); }

    void put(String id, String secret) throws Exception {
        if (secret.isEmpty()) { box.edit().remove("key:" + id).apply(); return; }
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, key());
        c.updateAAD(id.getBytes(StandardCharsets.UTF_8));
        byte[] e = c.doFinal(secret.getBytes(StandardCharsets.UTF_8));
        box.edit().putString("key:" + id, Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + "." + Base64.encodeToString(e, Base64.NO_WRAP)).apply();
    }

    String get(String id) throws Exception {
        String v = box.getString("key:" + id, "");
        if (v.isEmpty()) return "";
        String[] p = v.split("\\.");
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
        c.updateAAD(id.getBytes(StandardCharsets.UTF_8));
        return new String(c.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
    }
}
