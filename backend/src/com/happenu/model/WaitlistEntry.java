package com.happenu.model;

import com.happenu.util.JsonUtil;
import com.happenu.util.TextCodec;

/**
 * Represents one student waiting in FIFO order for a seat on a full event.
 * Stored inside a plain WaitlistEntry[] array in WaitlistManager and persisted to waitlist.txt.
 */
public class WaitlistEntry {
    private final String id;
    private final String eventId;
    private final String userId;
    private final String userName;
    private final String userFaculty;
    private final String note;
    private final String joinedAt;

    public WaitlistEntry(String id, String eventId, String userId, String userName,
                         String userFaculty, String note, String joinedAt) {
        this.id = id;
        this.eventId = eventId;
        this.userId = userId;
        this.userName = userName;
        this.userFaculty = userFaculty == null ? "" : userFaculty;
        this.note = note == null ? "" : note;
        this.joinedAt = joinedAt;
    }

    public String getId() { return id; }
    public String getEventId() { return eventId; }
    public String getUserId() { return userId; }
    public String getUserName() { return userName; }
    public String getUserFaculty() { return userFaculty; }
    public String getNote() { return note; }
    public String getJoinedAt() { return joinedAt; }

    public String toFileLine() {
        String[] fields = { id, eventId, userId, userName, userFaculty, note, joinedAt };
        return TextCodec.joinFields(fields);
    }

    public String toJson(int position) {
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"id\":").append(JsonUtil.quote(id));
        sb.append(",\"eventId\":").append(JsonUtil.quote(eventId));
        sb.append(",\"userId\":").append(JsonUtil.quote(userId));
        sb.append(",\"userName\":").append(JsonUtil.quote(userName));
        sb.append(",\"userFaculty\":").append(JsonUtil.quote(userFaculty));
        sb.append(",\"note\":").append(JsonUtil.quote(note));
        sb.append(",\"position\":").append(position);
        sb.append(",\"joinedAt\":").append(JsonUtil.quote(joinedAt));
        sb.append('}');
        return sb.toString();
    }
}
