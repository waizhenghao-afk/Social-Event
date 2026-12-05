package com.happenu.model;

import com.happenu.util.JsonUtil;
import com.happenu.util.TextCodec;

/**
 * Represents a community moderation report/flag submitted against a suspicious
 * or misleading event posting. Persisted to flags.txt.
 */
public class EventFlag {
    private final String id;
    private final String eventId;
    private final String reporterUserId;
    private final String reason;
    private final String createdAt;

    public EventFlag(String id, String eventId, String reporterUserId, String reason, String createdAt) {
        this.id = id;
        this.eventId = eventId;
        this.reporterUserId = reporterUserId;
        this.reason = reason;
        this.createdAt = createdAt;
    }

    public String getId() { return id; }
    public String getEventId() { return eventId; }
    public String getReporterUserId() { return reporterUserId; }
    public String getReason() { return reason; }
    public String getCreatedAt() { return createdAt; }

    public String toFileLine() {
        String[] fields = { id, eventId, reporterUserId, reason, createdAt };
        return TextCodec.joinFields(fields);
    }

    public String toJson() {
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"id\":").append(JsonUtil.quote(id));
        sb.append(",\"eventId\":").append(JsonUtil.quote(eventId));
        sb.append(",\"reporterUserId\":").append(JsonUtil.quote(reporterUserId));
        sb.append(",\"reason\":").append(JsonUtil.quote(reason));
        sb.append(",\"createdAt\":").append(JsonUtil.quote(createdAt));
        sb.append('}');
        return sb.toString();
    }
}
