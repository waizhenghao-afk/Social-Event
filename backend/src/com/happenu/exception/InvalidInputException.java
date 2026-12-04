package com.happenu.exception;

/**
 * Thrown when user-supplied input fails boundary validation (empty fields,
 * invalid date/time format, negative capacity, duplicate email, etc.).
 */
public class InvalidInputException extends HappenUException {
    public InvalidInputException(String message) {
        super("INVALID_INPUT", 400, message);
    }
}
