package com.happenu.util;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;

/**
 * Pure-Java security helper providing salted SHA-256 password hashing
 * and cryptographically strong session tokens without external dependencies.
 */
public class SecurityUtil {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final char[] HEX = "0123456789abcdef".toCharArray();

    /**
     * Generates a random hex string of the specified byte length.
     */
    public static String randomHex(int numBytes) {
        byte[] bytes = new byte[numBytes];
        RANDOM.nextBytes(bytes);
        return toHex(bytes);
    }

    /**
     * Hashes a plaintext password with a fresh 16-byte salt in the format "salt$hash".
     */
    public static String hashPassword(String plainPassword) {
        String salt = randomHex(16);
        String hash = sha256(salt + ":" + plainPassword);
        return salt + "$" + hash;
    }

    /**
     * Verifies a plaintext password against a stored "salt$hash" value using
     * constant-time comparison to avoid timing leaks.
     */
    public static boolean verifyPassword(String plainPassword, String storedSaltAndHash) {
        if (plainPassword == null || storedSaltAndHash == null) {
            return false;
        }
        int sep = storedSaltAndHash.indexOf('$');
        if (sep <= 0 || sep >= storedSaltAndHash.length() - 1) {
            return false;
        }
        String salt = storedSaltAndHash.substring(0, sep);
        String expected = storedSaltAndHash.substring(sep + 1);
        String actual = sha256(salt + ":" + plainPassword);
        return constantTimeEquals(expected, actual);
    }

    /**
     * Generates a 32-byte (64-char) random authentication session token.
     */
    public static String generateSessionToken() {
        return randomHex(32);
    }

    private static String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] encoded = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return toHex(encoded);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm unavailable in JVM", e);
        }
    }

    private static String toHex(byte[] bytes) {
        char[] out = new char[bytes.length * 2];
        for (int i = 0; i < bytes.length; i++) {
            int v = bytes[i] & 0xFF;
            out[i * 2] = HEX[v >>> 4];
            out[i * 2 + 1] = HEX[v & 0x0F];
        }
        return new String(out);
    }

    private static boolean constantTimeEquals(String a, String b) {
        if (a == null || b == null || a.length() != b.length()) {
            return false;
        }
        int diff = 0;
        for (int i = 0; i < a.length(); i++) {
            diff |= a.charAt(i) ^ b.charAt(i);
        }
        return diff == 0;
    }
}
