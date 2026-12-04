package com.happenu.util;

import com.happenu.exception.InvalidInputException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;

/**
 * Boundary validation utilities for HappenU inputs.
 * Keeps domain validation centralized so invalid values are rejected cleanly
 * with InvalidInputException before mutating state.
 */
public class ValidationUtil {

    public static final String[] VALID_CATEGORIES = {
        "Academic", "Technology", "Sports", "Career", "Cultural", "Community", "Volunteering", "Other"
    };

    public static final String[] VALID_INTENTS = {
        "GENERAL", "RECRUITMENT", "SEEKING_HELP", "SHARING", "STUDY_GROUP",
        "VOLUNTEERING", "SOCIAL", "WORKSHOP", "COMPETITION"
    };

    public static String requireNonEmpty(String value, String fieldName) throws InvalidInputException {
        if (value == null || value.trim().isEmpty()) {
            throw new InvalidInputException(fieldName + " is required and cannot be empty.");
        }
        return value.trim();
    }

    public static String requireMaxLength(String value, String fieldName, int maxLen) throws InvalidInputException {
        String clean = requireNonEmpty(value, fieldName);
        if (clean.length() > maxLen) {
            throw new InvalidInputException(fieldName + " must not exceed " + maxLen + " characters.");
        }
        return clean;
    }

    public static String requireValidEmail(String email) throws InvalidInputException {
        String clean = requireNonEmpty(email, "Email").toLowerCase();
        int at = clean.indexOf('@');
        int dot = clean.lastIndexOf('.');
        if (at <= 0 || dot <= at + 1 || dot >= clean.length() - 1 || clean.indexOf(' ') >= 0) {
            throw new InvalidInputException("Invalid email address format: " + email);
        }
        return clean;
    }

    public static String requireValidPassword(String password) throws InvalidInputException {
        if (password == null || password.length() < 6) {
            throw new InvalidInputException("Password must be at least 6 characters long.");
        }
        return password;
    }

    public static LocalDate requireValidDate(String dateStr, String fieldName) throws InvalidInputException {
        String clean = requireNonEmpty(dateStr, fieldName);
        try {
            return LocalDate.parse(clean);
        } catch (DateTimeParseException e) {
            throw new InvalidInputException(fieldName + " must use YYYY-MM-DD format (got: " + clean + ").");
        }
    }

    public static LocalTime requireValidTime(String timeStr, String fieldName) throws InvalidInputException {
        String clean = requireNonEmpty(timeStr, fieldName);
        try {
            return LocalTime.parse(clean);
        } catch (DateTimeParseException e) {
            throw new InvalidInputException(fieldName + " must use HH:MM 24-hour format (got: " + clean + ").");
        }
    }

    public static String normalizeCategory(String category) throws InvalidInputException {
        if (category == null || category.trim().isEmpty()) {
            return "Community";
        }
        String trimmed = category.trim();
        for (int i = 0; i < VALID_CATEGORIES.length; i++) {
            if (VALID_CATEGORIES[i].equalsIgnoreCase(trimmed)) {
                return VALID_CATEGORIES[i];
            }
        }
        throw new InvalidInputException("Invalid event category: " + trimmed
                + ". Allowed: Academic, Technology, Sports, Career, Cultural, Community, Volunteering, Other.");
    }

    public static String normalizeIntent(String intent) throws InvalidInputException {
        if (intent == null || intent.trim().isEmpty()) {
            return "GENERAL";
        }
        String trimmed = intent.trim().toUpperCase().replace(' ', '_');
        for (int i = 0; i < VALID_INTENTS.length; i++) {
            if (VALID_INTENTS[i].equals(trimmed)) {
                return VALID_INTENTS[i];
            }
        }
        throw new InvalidInputException("Invalid community intent: " + intent
                + ". Allowed: GENERAL, RECRUITMENT, SEEKING_HELP, SHARING, STUDY_GROUP, VOLUNTEERING, SOCIAL, WORKSHOP, COMPETITION.");
    }

    public static int parsePositiveInt(String raw, String fieldName, int min, int max) throws InvalidInputException {
        String clean = requireNonEmpty(raw, fieldName);
        try {
            int val = Integer.parseInt(clean);
            if (val < min || val > max) {
                throw new InvalidInputException(fieldName + " must be between " + min + " and " + max + ".");
            }
            return val;
        } catch (NumberFormatException e) {
            throw new InvalidInputException(fieldName + " must be a valid integer.");
        }
    }
}
