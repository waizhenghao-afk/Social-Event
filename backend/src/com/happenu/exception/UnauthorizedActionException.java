package com.happenu.exception;

/**
 * Thrown when an authenticated user attempts an action outside their role,
 * quota, or ownership permissions.
 */
public class UnauthorizedActionException extends HappenUException {
    public UnauthorizedActionException(String message) {
        super("UNAUTHORIZED_ACTION", 403, message);
    }
}
