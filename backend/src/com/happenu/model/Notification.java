package com.happenu.model;

import com.happenu.util.JsonUtil;
import com.happenu.util.TextCodec;

/**
 * Represents an in-app notification (e.g., waitlist auto-promotion, verification decision,
 * moderation alert) persisted to notifications.txt.
 */
public class Notification {
    private final String id;
    private final String userId;
    private final String type;
    private final String title;
    private final String message;
    private boolean read;
    private final String createdAt;

    public Notification(String id, String userId, String type, String title,
                        String message, boolean read, String createdAt) {
        this.id = id;
        this.userId = userId;
        this.type = type;
        this.title = title;
        this.message = message;
        this.read = read;
        this.createdAt = createdAt;
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getType() { return type; }
    public String getTitle() { return title; }
    public String getMessage() { return message; }
    public boolean isRead() { return read; }
    public void setRead(boolean read) { this.read = read; }
    public String getCreatedAt() { return createdAt; }

    public String toFileLine() {
        String[] fields = { id, userId, type, title, message, String.valueOf(read), createdAt };
        return TextCodec.joinFields(fields);
    }

    public String toJson() {
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"id\":").append(JsonUtil.quote(id));
        sb.append(",\"userId\":").append(JsonUtil.quote(userId));
        sb.append(",\"type\":").append(JsonUtil.quote(type));
        sb.append(",\"title\":").append(JsonUtil.quote(title));
        sb.append(",\"message\":").append(JsonUtil.quote(message));
        sb.append(",\"read\":").append(read);
        sb.append(",\"createdAt\":").append(JsonUtil.quote(createdAt));
        sb.append('}');
        return sb.toString();
    }
}
