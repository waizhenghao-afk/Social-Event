package com.happenu.exception;

/**
 * Thrown when a student tries to register for an event they are already registered for.
 */
public class DuplicateRegistrationException extends HappenUException {
    public DuplicateRegistrationException(String message) {
        super("DUPLICATE_REGISTRATION", 409, message);
    }
}
