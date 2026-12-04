package com.happenu.util;

/**
 * Simple key-value pair used inside plain KeyValuePair[] arrays.
 * Replaces HashMap for JSON fields, HTTP query parameters, and config entries
 * in compliance with the no-Java-Collections requirement.
 */
public class KeyValuePair {
    private final String key;
    private final String value;

    public KeyValuePair(String key, String value) {
        this.key = key;
        this.value = value;
    }

    public String getKey() {
        return key;
    }

    public String getValue() {
        return value;
    }
}
