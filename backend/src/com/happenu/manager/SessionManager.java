package com.happenu.manager;

import com.happenu.exception.AuthenticationException;
import com.happenu.model.Session;
import com.happenu.util.SecurityUtil;

/**
 * Manages active authentication sessions using a plain Session[] array and int counter.
 */
public class SessionManager {
    private static final long SESSION_TTL_MILLIS = 24L * 60L * 60L * 1000L; // 24 hours

    private Session[] sessions;
    private int sessionCount;

    public SessionManager() {
        this.sessions = new Session[32];
        this.sessionCount = 0;
    }

    public Session createSession(String userId) {
        purgeExpired();
        long now = System.currentTimeMillis();
        Session session = new Session(SecurityUtil.generateSessionToken(), userId, now, now + SESSION_TTL_MILLIS);
        ensureCapacity();
        sessions[sessionCount++] = session;
        return session;
    }

    public String requireUserId(String token) throws AuthenticationException {
        if (token == null || token.trim().isEmpty()) {
            throw new AuthenticationException("Authentication token is required.");
        }
        purgeExpired();
        String clean = token.trim();
        for (int i = 0; i < sessionCount; i++) {
            if (sessions[i].getToken().equals(clean)) {
                return sessions[i].getUserId();
            }
        }
        throw new AuthenticationException("Invalid or expired session token. Please log in again.");
    }

    public String findUserIdOptional(String token) {
        if (token == null || token.trim().isEmpty()) {
            return null;
        }
        purgeExpired();
        String clean = token.trim();
        for (int i = 0; i < sessionCount; i++) {
            if (sessions[i].getToken().equals(clean)) {
                return sessions[i].getUserId();
            }
        }
        return null;
    }

    public void revokeToken(String token) {
        if (token == null) {
            return;
        }
        for (int i = 0; i < sessionCount; i++) {
            if (sessions[i].getToken().equals(token)) {
                removeAt(i);
                return;
            }
        }
    }

    public void revokeAllForUser(String userId) {
        if (userId == null) {
            return;
        }
        int i = 0;
        while (i < sessionCount) {
            if (sessions[i].getUserId().equals(userId)) {
                removeAt(i);
            } else {
                i++;
            }
        }
    }

    private void purgeExpired() {
        long now = System.currentTimeMillis();
        int i = 0;
        while (i < sessionCount) {
            if (sessions[i].isExpired(now)) {
                removeAt(i);
            } else {
                i++;
            }
        }
    }

    private void removeAt(int index) {
        for (int j = index; j < sessionCount - 1; j++) {
            sessions[j] = sessions[j + 1];
        }
        sessions[--sessionCount] = null;
    }

    private void ensureCapacity() {
        if (sessionCount == sessions.length) {
            Session[] bigger = new Session[sessions.length * 2];
            for (int i = 0; i < sessionCount; i++) {
                bigger[i] = sessions[i];
            }
            sessions = bigger;
        }
    }
}
