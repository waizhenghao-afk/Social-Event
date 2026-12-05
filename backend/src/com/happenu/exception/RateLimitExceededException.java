package com.happenu.exception;

/**
 * Thrown when a client exceeds the allowed request or failed-login rate window.
 */
public class RateLimitExceededException extends HappenUException {
    public RateLimitExceededException(String message) {
        super("RATE_LIMIT_EXCEEDED", 429, message);
    }
}
