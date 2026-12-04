package com.happenu.model;

import com.happenu.util.JsonUtil;
import com.happenu.util.TextCodec;

/**
 * Represents a user bookmarking / saving an event to favourites.
 */
public class Favourite {
    private final String id;
    private final String userId;
    private final String eventId;
    private final String savedAt;

    public Favourite(String id, String userId, String eventId, String savedAt) {
        this.id = id;
        this.userId = userId;
        this.eventId = eventId;
        this.savedAt = savedAt;
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getEventId() { return eventId; }
    public String getSavedAt() { return savedAt; }

    public String toFileLine() {
        String[] fields = { id, userId, eventId, savedAt };
        return TextCodec.joinFields(fields);
    }

    public String toJson() {
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"id\":").append(JsonUtil.quote(id));
        sb.append(",\"userId\":").append(JsonUtil.quote(userId));
        sb.append(",\"eventId\":").append(JsonUtil.quote(eventId));
        sb.append(",\"savedAt\":").append(JsonUtil.quote(savedAt));
        sb.append('}');
        return sb.toString();
    }
}
