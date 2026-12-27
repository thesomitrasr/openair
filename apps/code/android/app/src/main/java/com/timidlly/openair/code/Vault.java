package com.timidlly.openair.code;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;

/** Keeps the AI key locked with a key that never leaves the phone's own key store. */
final class Vault implements Ai.Safe {
    private final Context c; Vault(Context c) { this.c = c; }
    private static SecretKey key() throws Exception { KeyStore k = KeyStore.getInstance("AndroidKeyStore"); k.load(null); if (k.containsAlias("ai")) return (SecretKey) k.getKey("ai", null); KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore"); g.init(new KeyGenParameterSpec.Builder("ai", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build()); return g.generateKey(); }
    @Override public String get() { try { byte[] b = Base64.decode(c.getSharedPreferences("ai", 0).getString("s", ""), Base64.NO_WRAP); if (b.length < 13) return ""; Cipher x = Cipher.getInstance("AES/GCM/NoPadding"); x.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Arrays.copyOf(b, 12))); return new String(x.doFinal(b, 12, b.length - 12), StandardCharsets.UTF_8); } catch (Exception e) { return ""; } }
    @Override public void put(String s) { try { if (s.isEmpty()) { c.getSharedPreferences("ai", 0).edit().clear().apply(); return; } Cipher x = Cipher.getInstance("AES/GCM/NoPadding"); x.init(Cipher.ENCRYPT_MODE, key()); byte[] iv = x.getIV(), e = x.doFinal(s.getBytes(StandardCharsets.UTF_8)), b = Arrays.copyOf(iv, iv.length + e.length); System.arraycopy(e, 0, b, iv.length, e.length); c.getSharedPreferences("ai", 0).edit().putString("s", Base64.encodeToString(b, Base64.NO_WRAP)).apply(); } catch (Exception e) { throw new IllegalStateException("This phone could not lock the key, so it was not kept."); } }
}
