package com.happenu.util;

import com.happenu.exception.RateLimitExceededException;

/**
 * Pure-Java sliding-window rate limiter using plain parallel arrays (zero HashMap).
 * Protects authentication endpoints against brute-force login attempts.
 */
public class RateLimiter {
    private final int maxAttempts;
    private final long windowMillis;

    private String[] keys;
    private long[] windowStarts;
    private int[] counts;
    private int size;

    public RateLimiter(int maxAttempts, long windowMillis) {
        this.maxAttempts = maxAttempts;
        this.windowMillis = windowMillis;
        this.keys = new String[64];
        this.windowStarts = new long[64];
        this.counts = new int[64];
        this.size = 0;
    }

    public synchronized void checkAllowed(String key) throws RateLimitExceededException {
        if (key == null || key.isEmpty()) return;
        long now = System.currentTimeMillis();
        int idx = findKey(key);
        if (idx < 0) return;

        if (now - windowStarts[idx] > windowMillis) {
            removeAt(idx);
            return;
        }
        if (counts[idx] >= maxAttempts) {
            long waitSec = Math.max(1, (windowMillis - (now - windowStarts[idx])) / 1000L);
            throw new RateLimitExceededException(
                    "Too many failed login attempts. Please wait " + waitSec + " seconds and try again.");
        }
    }

    public synchronized void recordFailure(String key) {
        if (key == null || key.isEmpty()) return;
        long now = System.currentTimeMillis();
        int idx = findKey(key);
        if (idx < 0) {
            ensureCapacity();
            keys[size] = key;
            windowStarts[size] = now;
            counts[size] = 1;
            size++;
        } else if (now - windowStarts[idx] > windowMillis) {
            windowStarts[idx] = now;
            counts[idx] = 1;
        } else {
            counts[idx]++;
        }
    }

    public synchronized void reset(String key) {
        int idx = findKey(key);
        if (idx >= 0) {
            removeAt(idx);
        }
    }

    private int findKey(String key) {
        for (int i = 0; i < size; i++) {
            if (keys[i].equals(key)) {
                return i;
            }
        }
        return -1;
    }

    private void removeAt(int idx) {
        for (int j = idx; j < size - 1; j++) {
            keys[j] = keys[j + 1];
            windowStarts[j] = windowStarts[j + 1];
            counts[j] = counts[j + 1];
        }
        size--;
        keys[size] = null;
    }

    private void ensureCapacity() {
        if (size == keys.length) {
            int nextCap = keys.length * 2;
            String[] k2 = new String[nextCap];
            long[] w2 = new long[nextCap];
            int[] c2 = new int[nextCap];
            for (int i = 0; i < size; i++) {
                k2[i] = keys[i];
                w2[i] = windowStarts[i];
                c2[i] = counts[i];
            }
            keys = k2;
            windowStarts = w2;
            counts = c2;
        }
    }
}
