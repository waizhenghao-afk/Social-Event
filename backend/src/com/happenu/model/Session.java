package com.happenu.model;

/**
 * Active authentication session stored inside a plain Session[] array in SessionManager.
 */
public class Session {
    private final String token;
    private final String userId;
    private final long createdAtMillis;
    private final long expiresAtMillis;

    public Session(String token, String userId, long createdAtMillis, long expiresAtMillis) {
        this.token = token;
        this.userId = userId;
        this.createdAtMillis = createdAtMillis;
        this.expiresAtMillis = expiresAtMillis;
    }

    public String getToken() { return token; }
    public String getUserId() { return userId; }
    public long getCreatedAtMillis() { return createdAtMillis; }
    public long getExpiresAtMillis() { return expiresAtMillis; }

    public boolean isExpired(long nowMillis) {
        return nowMillis > expiresAtMillis;
    }
}
