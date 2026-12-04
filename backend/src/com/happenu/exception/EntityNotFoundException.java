package com.happenu.exception;

/**
 * Thrown when a requested user, event, registration, or organiser application does not exist.
 */
public class EntityNotFoundException extends HappenUException {
    public EntityNotFoundException(String message) {
        super("ENTITY_NOT_FOUND", 404, message);
    }
}
