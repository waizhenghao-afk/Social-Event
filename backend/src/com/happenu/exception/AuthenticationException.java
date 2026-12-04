package com.happenu.exception;

/**
 * Thrown when login credentials are wrong or a session token is missing/expired.
 */
public class AuthenticationException extends HappenUException {
    public AuthenticationException(String message) {
        super("AUTHENTICATION_FAILED", 401, message);
    }
}
