package com.happenu.exception;

/**
 * Thrown when an event has reached its maximum participant capacity.
 */
public class EventFullException extends HappenUException {
    public EventFullException(String message) {
        super("EVENT_FULL", 409, message);
    }
}
