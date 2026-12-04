package com.happenu.util;

/**
 * Safe pipe-delimited text encoder/decoder for .txt persistence.
 * Escapes backslashes, pipe delimiters, and newlines so arbitrary descriptions
 * containing commas, pipes, or line breaks never corrupt data files.
 */
public class TextCodec {
    public static final char DELIMITER = '|';

    /**
     * Escapes a field value for safe single-line storage.
     */
    public static String escape(String raw) {
        if (raw == null) {
            return "";
        }
        StringBuilder sb = new StringBuilder(raw.length() + 8);
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (c == '\\') {
                sb.append("\\\\");
            } else if (c == '|') {
                sb.append("\\p");
            } else if (c == '\n') {
                sb.append("\\n");
            } else if (c == '\r') {
                sb.append("\\r");
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    /**
     * Reverses escape(String) when loading a line from a .txt file.
     */
    public static String unescape(String encoded) {
        if (encoded == null || encoded.isEmpty()) {
            return "";
        }
        StringBuilder sb = new StringBuilder(encoded.length());
        for (int i = 0; i < encoded.length(); i++) {
            char c = encoded.charAt(i);
            if (c == '\\' && i + 1 < encoded.length()) {
                char next = encoded.charAt(i + 1);
                if (next == '\\') {
                    sb.append('\\');
                    i++;
                } else if (next == 'p') {
                    sb.append('|');
                    i++;
                } else if (next == 'n') {
                    sb.append('\n');
                    i++;
                } else if (next == 'r') {
                    sb.append('\r');
                    i++;
                } else {
                    sb.append(c);
                }
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    /**
     * Joins an array of raw fields into a single escaped pipe-delimited line.
     */
    public static String joinFields(String[] fields) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < fields.length; i++) {
            if (i > 0) {
                sb.append(DELIMITER);
            }
            sb.append(escape(fields[i]));
        }
        return sb.toString();
    }

    /**
     * Splits a pipe-delimited line into unescaped fields using a plain String[] array.
     * Preserves trailing empty fields accurately.
     */
    public static String[] splitFields(String line) {
        if (line == null) {
            return new String[0];
        }
        // First pass: count delimiters to allocate exact-size array
        int count = 1;
        for (int i = 0; i < line.length(); i++) {
            if (line.charAt(i) == DELIMITER) {
                count++;
            }
        }

        String[] result = new String[count];
        int fieldIndex = 0;
        int start = 0;
        for (int i = 0; i < line.length(); i++) {
            if (line.charAt(i) == DELIMITER) {
                result[fieldIndex++] = unescape(line.substring(start, i));
                start = i + 1;
            }
        }
        result[fieldIndex] = unescape(line.substring(start));
        return result;
    }
}
