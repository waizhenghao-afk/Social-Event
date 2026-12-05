package com.happenu.model;

import com.happenu.util.JsonUtil;
import com.happenu.util.TextCodec;

/**
 * Represents a student's registration for a campus event, including a unique
 * Check-In Pass Code (e.g. HU-8F4A2C) so hosts can verify actual physical attendance.
 */
public class Registration {
    public static final String STATUS_REGISTERED = "REGISTERED";
    public static final String STATUS_CANCELLED = "CANCELLED";

    private final String id;
    private final String eventId;
    private final String userId;
    private String attendeeName;
    private String attendeeFaculty;
    private String status;
    private String note;
    private final String checkInCode;
    private boolean checkedIn;
    private String checkedInAt;
    private final String registeredAt;
    private String updatedAt;

    public Registration(String id, String eventId, String userId, String attendeeName,
                        String attendeeFaculty, String status, String note,
                        String checkInCode, boolean checkedIn, String checkedInAt,
                        String registeredAt, String updatedAt) {
        this.id = id;
        this.eventId = eventId;
        this.userId = userId;
        this.attendeeName = attendeeName;
        this.attendeeFaculty = attendeeFaculty == null ? "" : attendeeFaculty;
        this.status = status;
        this.note = note == null ? "" : note;
        this.checkInCode = checkInCode == null ? "" : checkInCode;
        this.checkedIn = checkedIn;
        this.checkedInAt = checkedInAt == null ? "" : checkedInAt;
        this.registeredAt = registeredAt;
        this.updatedAt = updatedAt;
    }

    public String getId() { return id; }
    public String getEventId() { return eventId; }
    public String getUserId() { return userId; }
    public String getAttendeeName() { return attendeeName; }
    public String getAttendeeFaculty() { return attendeeFaculty; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note == null ? "" : note; }
    public String getCheckInCode() { return checkInCode; }
    public boolean isCheckedIn() { return checkedIn; }
    public void setCheckedIn(boolean checkedIn) { this.checkedIn = checkedIn; }
    public String getCheckedInAt() { return checkedInAt; }
    public void setCheckedInAt(String checkedInAt) { this.checkedInAt = checkedInAt == null ? "" : checkedInAt; }
    public String getRegisteredAt() { return registeredAt; }
    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }

    public String toFileLine() {
        String[] fields = {
            id, eventId, userId, attendeeName, attendeeFaculty, status, note,
            checkInCode, String.valueOf(checkedIn), checkedInAt, registeredAt, updatedAt
        };
        return TextCodec.joinFields(fields);
    }

    public String toJson() {
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"id\":").append(JsonUtil.quote(id));
        sb.append(",\"eventId\":").append(JsonUtil.quote(eventId));
        sb.append(",\"userId\":").append(JsonUtil.quote(userId));
        sb.append(",\"attendeeName\":").append(JsonUtil.quote(attendeeName));
        sb.append(",\"attendeeFaculty\":").append(JsonUtil.quote(attendeeFaculty));
        sb.append(",\"status\":").append(JsonUtil.quote(status));
        sb.append(",\"note\":").append(JsonUtil.quote(note));
        sb.append(",\"checkInCode\":").append(JsonUtil.quote(checkInCode));
        sb.append(",\"checkedIn\":").append(checkedIn);
        sb.append(",\"checkedInAt\":").append(JsonUtil.quote(checkedInAt));
        sb.append(",\"registeredAt\":").append(JsonUtil.quote(registeredAt));
        sb.append(",\"updatedAt\":").append(JsonUtil.quote(updatedAt));
        sb.append('}');
        return sb.toString();
    }
}
