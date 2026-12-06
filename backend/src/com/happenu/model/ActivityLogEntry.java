package com.happenu.model;

import com.happenu.util.JsonUtil;
import com.happenu.util.TextCodec;

/**
 * Represents one platform audit log entry shown on the Admin Dashboard and
 * Admin Activity Log page. Persisted to activity_log.txt.
 */
public class ActivityLogEntry {
    private final String id;
    private final String actionType;
    private final String targetType; // USER, APPLICATION, EVENT
    private final String targetId;
    private final String targetLabel;
    private final String timestamp;
    private final String actorName;
    private final String description;

    public ActivityLogEntry(String id, String actionType, String targetType, String targetId,
                            String targetLabel, String timestamp, String actorName, String description) {
        this.id = id;
        this.actionType = actionType;
        this.targetType = targetType;
        this.targetId = targetId;
        this.targetLabel = targetLabel;
        this.timestamp = timestamp;
        this.actorName = actorName == null ? "" : actorName;
        this.description = description == null ? "" : description;
    }

    public String getId() { return id; }
    public String getActionType() { return actionType; }
    public String getTargetType() { return targetType; }
    public String getTargetId() { return targetId; }
    public String getTargetLabel() { return targetLabel; }
    public String getTimestamp() { return timestamp; }
    public String getActorName() { return actorName; }
    public String getDescription() { return description; }

    public String toFileLine() {
        String[] fields = { id, actionType, targetType, targetId, targetLabel, timestamp, actorName, description };
        return TextCodec.joinFields(fields);
    }

    public String toJson() {
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"id\":").append(JsonUtil.quote(id));
        sb.append(",\"actionType\":").append(JsonUtil.quote(actionType));
        sb.append(",\"targetType\":").append(JsonUtil.quote(targetType));
        sb.append(",\"targetId\":").append(JsonUtil.quote(targetId));
        sb.append(",\"targetLabel\":").append(JsonUtil.quote(targetLabel));
        sb.append(",\"timestamp\":").append(JsonUtil.quote(timestamp));
        sb.append(",\"adminName\":").append(JsonUtil.quote(actorName));
        sb.append(",\"description\":").append(JsonUtil.quote(description));
        sb.append(",\"isMockSeed\":false");
        sb.append('}');
        return sb.toString();
    }
}
