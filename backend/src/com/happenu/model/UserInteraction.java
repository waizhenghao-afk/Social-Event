package com.happenu.model;

import com.happenu.util.TextCodec;

/**
 * Tracks student discovery interactions (VIEW, SEARCH, FAVOURITE, REGISTER)
 * so the AI recommendation engine can personalise suggestions from real behaviour.
 */
public class UserInteraction {
    public static final String TYPE_VIEW = "VIEW";
    public static final String TYPE_SEARCH = "SEARCH";
    public static final String TYPE_FAVOURITE = "FAVOURITE";
    public static final String TYPE_REGISTER = "REGISTER";

    private final String id;
    private final String userId;
    private final String type;
    private final String eventId;
    private final String category;
    private final String detail;
    private final String timestamp;

    public UserInteraction(String id, String userId, String type, String eventId,
                           String category, String detail, String timestamp) {
        this.id = id;
        this.userId = userId;
        this.type = type;
        this.eventId = eventId == null ? "" : eventId;
        this.category = category == null ? "" : category;
        this.detail = detail == null ? "" : detail;
        this.timestamp = timestamp;
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getType() { return type; }
    public String getEventId() { return eventId; }
    public String getCategory() { return category; }
    public String getDetail() { return detail; }
    public String getTimestamp() { return timestamp; }

    public String toFileLine() {
        String[] fields = { id, userId, type, eventId, category, detail, timestamp };
        return TextCodec.joinFields(fields);
    }
}
