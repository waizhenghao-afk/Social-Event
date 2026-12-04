package com.happenu.exception;

/**
 * Thrown when registration is attempted after the deadline or on a non-published event.
 */
public class RegistrationClosedException extends HappenUException {
    public RegistrationClosedException(String message) {
        super("REGISTRATION_CLOSED", 400, message);
    }
}
