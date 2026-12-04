package com.happenu.exception;

/**
 * Thrown when an event overlaps in date and time with another event the student
 * is already registered for.
 */
public class ScheduleConflictException extends HappenUException {
    public ScheduleConflictException(String message) {
        super("SCHEDULE_CONFLICT", 409, message);
    }
}
