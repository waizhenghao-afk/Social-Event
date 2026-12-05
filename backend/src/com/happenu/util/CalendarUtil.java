package com.happenu.util;

import com.happenu.model.Event;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Pure-Java RFC 5545 iCalendar (.ics) generator (zero external libraries).
 * Lets UM students download a real calendar invite compatible with Google Calendar,
 * Apple Calendar, and Microsoft Outlook directly from HappenU.
 */
public class CalendarUtil {
    private static final DateTimeFormatter STAMP_FMT = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss");

    public static String generateIcs(Event event) {
        String datePart = event.getEventDate().replace("-", "");
        String startPart = event.getStartTime().replace(":", "") + "00";
        String endPart = event.getEndTime().replace(":", "") + "00";
        String stamp = LocalDateTime.now().format(STAMP_FMT);

        String hostLine = event.isHostVerified()
                ? "Verified Organiser: " + event.getHostOrganisation()
                : "Community Host: " + event.getHostDisplayName();
        String fullDesc = hostLine + " | Category: " + event.getCategory()
                + " (" + event.getCommunityIntent() + ")\\n\\n" + event.getDescription()
                + "\\n\\nRegistration: " + event.getRegistrationInfo();

        StringBuilder sb = new StringBuilder();
        sb.append("BEGIN:VCALENDAR\r\n");
        sb.append("VERSION:2.0\r\n");
        sb.append("PRODID:-//HappenU UM//Campus Event Hub//EN\r\n");
        sb.append("CALSCALE:GREGORIAN\r\n");
        sb.append("METHOD:PUBLISH\r\n");
        sb.append("BEGIN:VEVENT\r\n");
        sb.append("UID:happenu-").append(event.getId()).append("@um.edu.my\r\n");
        sb.append("DTSTAMP:").append(stamp).append("\r\n");
        sb.append("DTSTART;TZID=Asia/Kuala_Lumpur:").append(datePart).append('T').append(startPart).append("\r\n");
        sb.append("DTEND;TZID=Asia/Kuala_Lumpur:").append(datePart).append('T').append(endPart).append("\r\n");
        sb.append("SUMMARY:").append(escapeIcs(event.getTitle())).append("\r\n");
        sb.append("LOCATION:").append(escapeIcs(event.getVenue())).append("\r\n");
        sb.append("DESCRIPTION:").append(escapeIcs(fullDesc)).append("\r\n");
        sb.append("STATUS:CONFIRMED\r\n");
        sb.append("END:VEVENT\r\n");
        sb.append("END:VCALENDAR\r\n");
        return sb.toString();
    }

    private static String escapeIcs(String raw) {
        if (raw == null) return "";
        StringBuilder sb = new StringBuilder(raw.length() + 16);
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (c == '\\') {
                sb.append("\\\\");
            } else if (c == ';') {
                sb.append("\\;");
            } else if (c == ',') {
                sb.append("\\,");
            } else if (c == '\n') {
                sb.append("\\n");
            } else if (c == '\r') {
                // skip CR inside text
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }
}
