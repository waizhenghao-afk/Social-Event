package com.happenu.util;

/**
 * Zero-library JSON builder and parser built purely with String methods
 * (indexOf, substring, charAt) and plain KeyValuePair[] arrays.
 * Complies strictly with the FOP Hackathon rule prohibiting external JSON
 * libraries and Java Collections Framework classes.
 */
public class JsonUtil {

    /**
     * Escapes a Java string so it can be placed safely inside JSON quotes.
     */
    public static String escape(String value) {
        if (value == null) {
            return "";
        }
        StringBuilder sb = new StringBuilder(value.length() + 16);
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"':  sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\b': sb.append("\\b");  break;
                case '\f': sb.append("\\f");  break;
                case '\n': sb.append("\\n");  break;
                case '\r': sb.append("\\r");  break;
                case '\t': sb.append("\\t");  break;
                default:
                    if (c < 0x20) {
                        String hex = Integer.toHexString(c);
                        sb.append("\\u");
                        for (int p = hex.length(); p < 4; p++) {
                            sb.append('0');
                        }
                        sb.append(hex);
                    } else {
                        sb.append(c);
                    }
            }
        }
        return sb.toString();
    }

    public static String quote(String value) {
        if (value == null) {
            return "null";
        }
        return "\"" + escape(value) + "\"";
    }

    /**
     * Unescapes a raw JSON string literal (without the surrounding quotes).
     */
    public static String unescape(String raw) {
        if (raw == null || raw.isEmpty()) {
            return "";
        }
        StringBuilder sb = new StringBuilder(raw.length());
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (c == '\\' && i + 1 < raw.length()) {
                char next = raw.charAt(i + 1);
                if (next == '"') {
                    sb.append('"');
                    i++;
                } else if (next == '\\') {
                    sb.append('\\');
                    i++;
                } else if (next == '/') {
                    sb.append('/');
                    i++;
                } else if (next == 'n') {
                    sb.append('\n');
                    i++;
                } else if (next == 'r') {
                    sb.append('\r');
                    i++;
                } else if (next == 't') {
                    sb.append('\t');
                    i++;
                } else if (next == 'b') {
                    sb.append('\b');
                    i++;
                } else if (next == 'f') {
                    sb.append('\f');
                    i++;
                } else if (next == 'u' && i + 5 < raw.length()) {
                    String hex = raw.substring(i + 2, i + 6);
                    try {
                        sb.append((char) Integer.parseInt(hex, 16));
                        i += 5;
                    } catch (NumberFormatException e) {
                        sb.append(c);
                    }
                } else {
                    sb.append(next);
                    i++;
                }
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    /**
     * Parses a flat JSON object (e.g. HTTP request body) into a plain KeyValuePair[] array.
     * Supports string, number, boolean, null, and simple array/object values (stored as raw text).
     */
    public static KeyValuePair[] parseFlatObject(String json) {
        KeyValuePair[] pairs = new KeyValuePair[16];
        int count = 0;
        if (json == null) {
            return new KeyValuePair[0];
        }
        String trimmed = json.trim();
        if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) {
            return new KeyValuePair[0];
        }

        int i = 1;
        int len = trimmed.length() - 1;
        while (i < len) {
            i = skipWhitespaceAndCommas(trimmed, i, len);
            if (i >= len || trimmed.charAt(i) != '"') {
                break;
            }
            int keyEnd = findClosingQuote(trimmed, i + 1);
            if (keyEnd < 0) {
                break;
            }
            String key = unescape(trimmed.substring(i + 1, keyEnd));
            i = skipWhitespace(trimmed, keyEnd + 1, len);
            if (i >= len || trimmed.charAt(i) != ':') {
                break;
            }
            i = skipWhitespace(trimmed, i + 1, len);
            if (i >= len) {
                break;
            }

            String value;
            char startChar = trimmed.charAt(i);
            if (startChar == '"') {
                int valEnd = findClosingQuote(trimmed, i + 1);
                if (valEnd < 0) {
                    break;
                }
                value = unescape(trimmed.substring(i + 1, valEnd));
                i = valEnd + 1;
            } else if (startChar == '{' || startChar == '[') {
                int blockEnd = findMatchingBracket(trimmed, i);
                if (blockEnd < 0) {
                    break;
                }
                value = trimmed.substring(i, blockEnd + 1);
                i = blockEnd + 1;
            } else {
                int valEnd = i;
                while (valEnd < len && trimmed.charAt(valEnd) != ',' && trimmed.charAt(valEnd) != '}') {
                    valEnd++;
                }
                String literal = trimmed.substring(i, valEnd).trim();
                value = "null".equals(literal) ? null : literal;
                i = valEnd;
            }

            if (count == pairs.length) {
                KeyValuePair[] bigger = new KeyValuePair[pairs.length * 2];
                for (int k = 0; k < count; k++) {
                    bigger[k] = pairs[k];
                }
                pairs = bigger;
            }
            pairs[count++] = new KeyValuePair(key, value);
        }

        KeyValuePair[] exact = new KeyValuePair[count];
        for (int k = 0; k < count; k++) {
            exact[k] = pairs[k];
        }
        return exact;
    }

    /**
     * Looks up a value by key in a KeyValuePair[] array using a simple loop.
     */
    public static String getField(KeyValuePair[] pairs, String key) {
        if (pairs == null || key == null) {
            return null;
        }
        for (int i = 0; i < pairs.length; i++) {
            if (pairs[i] != null && key.equals(pairs[i].getKey())) {
                return pairs[i].getValue();
            }
        }
        return null;
    }

    /**
     * Extracts the assistant message text from an OpenAI/ILMU chat completion JSON response
     * purely via String indexOf/substring scanning.
     */
    public static String extractAssistantContent(String jsonResponse) {
        if (jsonResponse == null || jsonResponse.isEmpty()) {
            return null;
        }
        // Prefer locating "choices" -> "message" -> "content"
        int searchFrom = 0;
        int choicesIdx = jsonResponse.indexOf("\"choices\"");
        if (choicesIdx >= 0) {
            searchFrom = choicesIdx;
        }
        int messageIdx = jsonResponse.indexOf("\"message\"", searchFrom);
        if (messageIdx >= 0) {
            searchFrom = messageIdx;
        }
        return extractStringValueAfterKey(jsonResponse, "content", searchFrom);
    }

    /**
     * Extracts an error message from an API error JSON response, if present.
     */
    public static String extractErrorMessage(String jsonResponse) {
        if (jsonResponse == null || jsonResponse.isEmpty()) {
            return null;
        }
        return extractStringValueAfterKey(jsonResponse, "message", 0);
    }

    /**
     * Finds `"key": "value"` starting from `fromIndex` and returns the unescaped value.
     */
    public static String extractStringValueAfterKey(String json, String key, int fromIndex) {
        String pattern = "\"" + key + "\"";
        int idx = json.indexOf(pattern, fromIndex);
        while (idx >= 0) {
            int pos = skipWhitespace(json, idx + pattern.length(), json.length());
            if (pos < json.length() && json.charAt(pos) == ':') {
                pos = skipWhitespace(json, pos + 1, json.length());
                if (pos < json.length() && json.charAt(pos) == '"') {
                    int end = findClosingQuote(json, pos + 1);
                    if (end >= 0) {
                        return unescape(json.substring(pos + 1, end));
                    }
                }
            }
            idx = json.indexOf(pattern, idx + pattern.length());
        }
        return null;
    }

    /**
     * Converts a String[] array into a JSON string array: ["a","b"].
     */
    public static String toJsonStringArray(String[] items) {
        StringBuilder sb = new StringBuilder("[");
        if (items != null) {
            for (int i = 0; i < items.length; i++) {
                if (i > 0) {
                    sb.append(',');
                }
                sb.append(quote(items[i]));
            }
        }
        sb.append(']');
        return sb.toString();
    }

    private static int skipWhitespace(String s, int i, int len) {
        while (i < len && Character.isWhitespace(s.charAt(i))) {
            i++;
        }
        return i;
    }

    private static int skipWhitespaceAndCommas(String s, int i, int len) {
        while (i < len && (Character.isWhitespace(s.charAt(i)) || s.charAt(i) == ',')) {
            i++;
        }
        return i;
    }

    private static int findClosingQuote(String s, int start) {
        boolean escaped = false;
        for (int i = start; i < s.length(); i++) {
            char c = s.charAt(i);
            if (escaped) {
                escaped = false;
            } else if (c == '\\') {
                escaped = true;
            } else if (c == '"') {
                return i;
            }
        }
        return -1;
    }

    private static int findMatchingBracket(String s, int openIdx) {
        char open = s.charAt(openIdx);
        char close = (open == '{') ? '}' : ']';
        int depth = 0;
        boolean inString = false;
        boolean escaped = false;
        for (int i = openIdx; i < s.length(); i++) {
            char c = s.charAt(i);
            if (inString) {
                if (escaped) {
                    escaped = false;
                } else if (c == '\\') {
                    escaped = true;
                } else if (c == '"') {
                    inString = false;
                }
            } else {
                if (c == '"') {
                    inString = true;
                } else if (c == open) {
                    depth++;
                } else if (c == close) {
                    depth--;
                    if (depth == 0) {
                        return i;
                    }
                }
            }
        }
        return -1;
    }
}
