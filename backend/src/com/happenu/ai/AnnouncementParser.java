package com.happenu.ai;

import com.happenu.exception.AIServiceException;
import com.happenu.exception.DataPersistenceException;
import com.happenu.model.AILogEntry;
import com.happenu.storage.FileManager;
import com.happenu.util.JsonUtil;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * AI Feature 6: WhatsApp / Telegram / Manglish Announcement Magic Parser.
 * Directly solves HappenU's core problem ("scattered messy WhatsApp announcements")
 * by turning raw English, Bahasa Melayu, or Manglish event forwards into structured,
 * ready-to-publish event JSON via AIHelper.ask(prompt) with an offline heuristic fallback.
 */
public class AnnouncementParser {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");
    private final FileManager fileManager;

    public AnnouncementParser(FileManager fileManager) {
        this.fileManager = fileManager;
    }

    public ParsedAnnouncementResult parse(String rawAnnouncement, String requesterUserId, boolean strictMode)
            throws AIServiceException, DataPersistenceException {
        String now = LocalDateTime.now().format(ISO_FMT);
        String today = LocalDate.now().toString();
        String prompt = "Extract structured campus event fields from this messy WhatsApp/Telegram announcement "
                + "(which may be in English, Bahasa Melayu, or Manglish). Today's date is " + today + ".\n"
                + "Reply ONLY using these exact lines (no markdown fences, no extra commentary):\n"
                + "TITLE: <concise event title>\n"
                + "CATEGORY: <Academic|Technology|Sports|Career|Cultural|Community|Volunteering|Other>\n"
                + "INTENT: <GENERAL|RECRUITMENT|SEEKING_HELP|SHARING|STUDY_GROUP|VOLUNTEERING|SOCIAL|WORKSHOP|COMPETITION>\n"
                + "EVENT_DATE: <YYYY-MM-DD>\n"
                + "START_TIME: <HH:MM 24h>\n"
                + "END_TIME: <HH:MM 24h>\n"
                + "VENUE: <location at UM or TBA>\n"
                + "CAPACITY: <integer, default 50 if unspecified>\n"
                + "DEADLINE: <YYYY-MM-DD>\n"
                + "TARGET_AUDIENCE: <who can join>\n"
                + "REGISTRATION_INFO: <how to register / perks>\n"
                + "DESCRIPTION: <clean 2-3 sentence summary of the announcement>\n\n"
                + "Raw Announcement:\n" + rawAnnouncement;

        try {
            String reply = AIHelper.ask(prompt);
            ParsedFields parsed = parseLabeledLines(reply, rawAnnouncement);
            fileManager.appendAiLog(new AILogEntry(
                    now, requesterUserId, "ANNOUNCEMENT_PARSER", "SUCCESS",
                    "Parsed raw announcement (" + rawAnnouncement.length() + " chars)", reply
            ));
            return new ParsedAnnouncementResult(
                    parsed, true, false,
                    "AI-extracted fields from announcement (review and confirm before publishing)."
            );
        } catch (AIServiceException e) {
            if (strictMode) {
                throw e;
            }
            ParsedFields parsed = parseOffline(rawAnnouncement);
            fileManager.appendAiLog(new AILogEntry(
                    now, requesterUserId, "ANNOUNCEMENT_PARSER", "FALLBACK",
                    "Offline parsed announcement (" + rawAnnouncement.length() + " chars)", parsed.toJson()
            ));
            return new ParsedAnnouncementResult(
                    parsed, false, true,
                    "AI service is currently unavailable. Extracted structured fields with HappenU's offline BM/Manglish parser."
            );
        }
    }

    private ParsedFields parseLabeledLines(String aiReply, String originalRaw) {
        ParsedFields f = parseOffline(originalRaw); // start with safe defaults
        String[] lines = splitLines(aiReply);
        for (int i = 0; i < lines.length; i++) {
            String line = lines[i].trim();
            int colon = line.indexOf(':');
            if (colon <= 0) continue;
            String key = line.substring(0, colon).trim().toUpperCase();
            String val = line.substring(colon + 1).trim();
            if (val.isEmpty()) continue;

            if ("TITLE".equals(key)) f.title = trimTo(val, 140);
            else if ("CATEGORY".equals(key)) f.category = safeCategory(val, f.category);
            else if ("INTENT".equals(key)) f.communityIntent = safeIntent(val, f.communityIntent);
            else if ("EVENT_DATE".equals(key) && isIsoDate(val)) f.eventDate = val;
            else if ("START_TIME".equals(key) && isTime(val)) f.startTime = val;
            else if ("END_TIME".equals(key) && isTime(val)) f.endTime = val;
            else if ("VENUE".equals(key)) f.venue = trimTo(val, 200);
            else if ("CAPACITY".equals(key)) f.capacity = parseIntClamped(val, f.capacity, 1, 5000);
            else if ("DEADLINE".equals(key) && isIsoDate(val)) f.registrationDeadline = val;
            else if ("TARGET_AUDIENCE".equals(key)) f.targetAudience = val;
            else if ("REGISTRATION_INFO".equals(key)) f.registrationInfo = val;
            else if ("DESCRIPTION".equals(key)) f.description = val;
        }
        if (f.endTime.compareTo(f.startTime) <= 0) {
            f.endTime = addTwoHours(f.startTime);
        }
        if (f.registrationDeadline.compareTo(f.eventDate) > 0) {
            f.registrationDeadline = f.eventDate;
        }
        return f;
    }

    /**
     * Pure-Java offline extractor capable of reading English, BM, and Manglish
     * campus announcements without external NLP libraries or regex collections.
     */
    private ParsedFields parseOffline(String raw) {
        ParsedFields f = new ParsedFields();
        String text = raw == null ? "" : raw.trim();
        String lower = text.toLowerCase();

        // 1. Title from first non-empty line (stripped of leading emojis/bullets)
        String[] lines = splitLines(text);
        String firstLine = "UM Campus Event";
        for (int i = 0; i < lines.length; i++) {
            String candidate = stripDecorations(lines[i]);
            if (candidate.length() >= 4) {
                firstLine = candidate;
                break;
            }
        }
        f.title = trimTo(firstLine, 120);
        f.description = trimTo(text, 2000);

        // 2. Category & Intent
        f.category = detectCategory(lower);
        f.communityIntent = detectIntent(lower);

        // 3. Event Date (ISO YYYY-MM-DD or "18 Dec" / "18 Dis" / default +7 days)
        LocalDate detectedDate = detectDate(text);
        f.eventDate = detectedDate.toString();
        f.registrationDeadline = detectedDate.minusDays(1).toString();
        if (f.registrationDeadline.compareTo(LocalDate.now().toString()) < 0) {
            f.registrationDeadline = f.eventDate;
        }

        // 4. Time range (e.g. 2pm-5pm, 14:00-17:00, 9:30am - 12:00pm)
        String[] times = detectTimeRange(lower);
        f.startTime = times[0];
        f.endTime = times[1];

        // 5. Capacity (e.g. "80 pax", "max 50", "terhad 40 orang", "100 seats")
        f.capacity = detectCapacity(lower);

        // 6. Venue (UM campus landmarks or "venue:" / "kat " / "at ")
        f.venue = detectVenue(text, lower);

        // 7. Audience & Registration Info
        f.targetAudience = lower.contains("fsktm") ? "FSKTM & UM Students" : "All UM Students";
        if (lower.contains("free") || lower.contains("percuma")) {
            f.registrationInfo = "Free admission. Register via HappenU before deadline.";
        } else {
            f.registrationInfo = "Register directly via HappenU. Check description for details.";
        }
        return f;
    }

    private String detectCategory(String lower) {
        if (containsAny(lower, new String[]{"ai", "coding", "java", "python", "hackathon", "tech", "web", "rag", "pekom", "fsktm"})) return "Technology";
        if (containsAny(lower, new String[]{"volunteer", "charity", "food", "rescue", "gotong", "b40", "derma", "sukarelawan"})) return "Volunteering";
        if (containsAny(lower, new String[]{"career", "resume", "internship", "kerjaya", "temuduga", "alumni", "recruiter"})) return "Career";
        if (containsAny(lower, new String[]{"badminton", "futsal", "run", "marathon", "sukan", "basketball", "sports"})) return "Sports";
        if (containsAny(lower, new String[]{"exam", "revision", "study", "maths", "tutorial", "kuliah", "seminar", "debate"})) return "Academic";
        if (containsAny(lower, new String[]{"cultural", "budaya", "music", "dance", "festival", "raya", "konsert"})) return "Cultural";
        return "Community";
    }

    private String detectIntent(String lower) {
        if (containsAny(lower, new String[]{"recruit", "looking for", "cari teammate", "cari ahli", "need 2", "join our team"})) return "RECRUITMENT";
        if (containsAny(lower, new String[]{"seeking help", "need help", "tolong", "tutor", "helpers"})) return "SEEKING_HELP";
        if (containsAny(lower, new String[]{"workshop", "bootcamp", "bengkel", "hands-on"})) return "WORKSHOP";
        if (containsAny(lower, new String[]{"study", "revision", "exam", "ulangkaji"})) return "STUDY_GROUP";
        if (containsAny(lower, new String[]{"hackathon", "competition", "pertandingan", "tournament"})) return "COMPETITION";
        if (containsAny(lower, new String[]{"volunteer", "sukarelawan", "food rescue", "charity"})) return "VOLUNTEERING";
        if (containsAny(lower, new String[]{"sharing", "perkongsian", "talk", "panel", "clinic"})) return "SHARING";
        if (containsAny(lower, new String[]{"chill", "mixer", "lepak", "social"})) return "SOCIAL";
        return "GENERAL";
    }

    private LocalDate detectDate(String text) {
        // Check for YYYY-MM-DD directly
        for (int i = 0; i <= text.length() - 10; i++) {
            if (isIsoDate(text.substring(i, i + 10))) {
                return LocalDate.parse(text.substring(i, i + 10));
            }
        }
        // Check for "DD Mon" in English or BM (e.g. "18 Dec", "18 Dis", "5 Jan")
        String[] months = {
            "jan", "feb", "mar", "mac", "apr", "may", "mei", "jun", "jul", "aug", "ogo", "sep", "oct", "okt", "nov", "dec", "dis"
        };
        int[] monthNums = { 1, 2, 3, 3, 4, 5, 5, 6, 7, 8, 8, 9, 10, 10, 11, 12, 12 };
        String lower = text.toLowerCase();
        int year = LocalDate.now().getYear();
        for (int m = 0; m < months.length; m++) {
            int idx = lower.indexOf(months[m]);
            while (idx > 0) {
                // Scan backwards over spaces to find a 1-2 digit day
                int p = idx - 1;
                while (p >= 0 && lower.charAt(p) == ' ') p--;
                int endDigit = p;
                while (p >= 0 && Character.isDigit(lower.charAt(p))) p--;
                if (endDigit > p) {
                    try {
                        int day = Integer.parseInt(lower.substring(p + 1, endDigit + 1));
                        if (day >= 1 && day <= 31) {
                            LocalDate candidate = LocalDate.of(year, monthNums[m], day);
                            if (candidate.isBefore(LocalDate.now().minusDays(1))) {
                                candidate = candidate.plusYears(1);
                            }
                            return candidate;
                        }
                    } catch (Exception ignored) {
                        // keep scanning
                    }
                }
                idx = lower.indexOf(months[m], idx + 3);
            }
        }
        return LocalDate.now().plusDays(7);
    }

    private String[] detectTimeRange(String lower) {
        String[] found = new String[2];
        int foundCount = 0;

        int i = 0;
        while (i < lower.length() && foundCount < 2) {
            if (Character.isDigit(lower.charAt(i))) {
                int start = i;
                while (i < lower.length() && (Character.isDigit(lower.charAt(i)) || lower.charAt(i) == ':')) {
                    i++;
                }
                String numPart = lower.substring(start, i);
                int j = i;
                while (j < lower.length() && lower.charAt(j) == ' ') j++;
                String suffix = (j + 2 <= lower.length()) ? lower.substring(j, j + 2) : "";

                String parsed = null;
                if ("am".equals(suffix) || "pm".equals(suffix)) {
                    parsed = to24Hour(numPart, "pm".equals(suffix));
                    i = j + 2;
                } else if (numPart.indexOf(':') > 0 && isTime(padTime(numPart))) {
                    parsed = padTime(numPart);
                }
                if (parsed != null) {
                    found[foundCount++] = parsed;
                }
            } else {
                i++;
            }
        }

        if (foundCount == 2 && found[1].compareTo(found[0]) > 0) {
            return found;
        }
        if (foundCount >= 1) {
            return new String[]{ found[0], addTwoHours(found[0]) };
        }
        return new String[]{ "14:00", "16:00" };
    }

    private int detectCapacity(String lower) {
        String[] markers = { "pax", "seats", "seat", "orang", "slots", "slot", "spots", "participants" };
        for (int m = 0; m < markers.length; m++) {
            int idx = lower.indexOf(markers[m]);
            if (idx > 0) {
                int p = idx - 1;
                while (p >= 0 && lower.charAt(p) == ' ') p--;
                int end = p;
                while (p >= 0 && Character.isDigit(lower.charAt(p))) p--;
                if (end > p) {
                    return parseIntClamped(lower.substring(p + 1, end + 1), 50, 1, 5000);
                }
            }
        }
        String[] prefixes = { "max ", "limit ", "terhad ", "capacity " };
        for (int k = 0; k < prefixes.length; k++) {
            int idx = lower.indexOf(prefixes[k]);
            if (idx >= 0) {
                int s = idx + prefixes[k].length();
                while (s < lower.length() && !Character.isDigit(lower.charAt(s)) && s < idx + prefixes[k].length() + 10) s++;
                int e = s;
                while (e < lower.length() && Character.isDigit(lower.charAt(e))) e++;
                if (e > s) {
                    return parseIntClamped(lower.substring(s, e), 50, 1, 5000);
                }
            }
        }
        return 50;
    }

    private String detectVenue(String text, String lower) {
        // Explicit venue/lokasi/kat line
        String[] labels = { "venue:", "location:", "tempat:", "lokasi:", "kat ", "di " };
        for (int i = 0; i < labels.length; i++) {
            int idx = lower.indexOf(labels[i]);
            if (idx >= 0) {
                int start = idx + labels[i].length();
                int end = start;
                while (end < text.length() && text.charAt(end) != '\n' && text.charAt(end) != ',' && end - start < 70) {
                    end++;
                }
                String v = text.substring(start, end).trim();
                if (v.length() >= 3) {
                    return v;
                }
            }
        }
        // Known UM landmarks
        String[] umPlaces = {
            "Dewan Tunku Canselor", "FSKTM DK1", "FSKTM DK2", "FSKTM", "Perdanasiswa",
            "UM Central Library", "UM Sports Centre", "UM Arena", "KK8", "KK12", "DTC"
        };
        for (int i = 0; i < umPlaces.length; i++) {
            if (lower.contains(umPlaces[i].toLowerCase())) {
                return umPlaces[i] + ", Universiti Malaya";
            }
        }
        return "Universiti Malaya Campus (TBA)";
    }

    private String to24Hour(String numPart, boolean isPm) {
        int colon = numPart.indexOf(':');
        try {
            int hour = colon > 0 ? Integer.parseInt(numPart.substring(0, colon)) : Integer.parseInt(numPart);
            int min = colon > 0 ? Integer.parseInt(numPart.substring(colon + 1)) : 0;
            if (hour < 1 || hour > 12 || min < 0 || min > 59) return null;
            if (isPm && hour < 12) hour += 12;
            if (!isPm && hour == 12) hour = 0;
            return String.format("%02d:%02d", hour, min);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private String padTime(String t) {
        int c = t.indexOf(':');
        if (c <= 0) return t;
        String h = t.substring(0, c);
        String m = t.substring(c + 1);
        if (h.length() == 1) h = "0" + h;
        if (m.length() == 1) m = "0" + m;
        return h + ":" + m;
    }

    private String addTwoHours(String hhmm) {
        try {
            int h = Integer.parseInt(hhmm.substring(0, 2));
            int m = Integer.parseInt(hhmm.substring(3, 5));
            h = Math.min(23, h + 2);
            return String.format("%02d:%02d", h, m);
        } catch (Exception e) {
            return "18:00";
        }
    }

    private boolean isIsoDate(String s) {
        if (s == null || s.length() != 10) return false;
        try {
            LocalDate.parse(s);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private boolean isTime(String s) {
        if (s == null || s.length() != 5 || s.charAt(2) != ':') return false;
        try {
            int h = Integer.parseInt(s.substring(0, 2));
            int m = Integer.parseInt(s.substring(3, 5));
            return h >= 0 && h <= 23 && m >= 0 && m <= 59;
        } catch (Exception e) {
            return false;
        }
    }

    private String safeCategory(String val, String fallback) {
        String[] allowed = { "Academic", "Technology", "Sports", "Career", "Cultural", "Community", "Volunteering", "Other" };
        for (int i = 0; i < allowed.length; i++) {
            if (allowed[i].equalsIgnoreCase(val)) return allowed[i];
        }
        return fallback;
    }

    private String safeIntent(String val, String fallback) {
        String[] allowed = { "GENERAL", "RECRUITMENT", "SEEKING_HELP", "SHARING", "STUDY_GROUP", "VOLUNTEERING", "SOCIAL", "WORKSHOP", "COMPETITION" };
        String u = val.toUpperCase().replace(' ', '_');
        for (int i = 0; i < allowed.length; i++) {
            if (allowed[i].equals(u)) return allowed[i];
        }
        return fallback;
    }

    private int parseIntClamped(String s, int fallback, int min, int max) {
        try {
            int v = Integer.parseInt(s.trim());
            if (v < min) return min;
            if (v > max) return max;
            return v;
        } catch (Exception e) {
            return fallback;
        }
    }

    private String stripDecorations(String s) {
        String trimmed = s == null ? "" : s.trim();
        int i = 0;
        while (i < trimmed.length() && !Character.isLetterOrDigit(trimmed.charAt(i))) {
            i++;
        }
        return trimmed.substring(i).trim();
    }

    private String trimTo(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max - 3) + "...";
    }

    private boolean containsAny(String haystack, String[] words) {
        for (int i = 0; i < words.length; i++) {
            if (haystack.contains(words[i])) return true;
        }
        return false;
    }

    private String[] splitLines(String s) {
        if (s == null || s.isEmpty()) return new String[0];
        int count = 1;
        for (int i = 0; i < s.length(); i++) {
            if (s.charAt(i) == '\n') count++;
        }
        String[] out = new String[count];
        int idx = 0, start = 0;
        for (int i = 0; i < s.length(); i++) {
            if (s.charAt(i) == '\n') {
                out[idx++] = s.substring(start, i).replace("\r", "");
                start = i + 1;
            }
        }
        out[idx] = s.substring(start).replace("\r", "");
        return out;
    }

    public static class ParsedFields {
        public String title = "UM Campus Event";
        public String description = "";
        public String category = "Community";
        public String communityIntent = "GENERAL";
        public String eventDate = LocalDate.now().plusDays(7).toString();
        public String startTime = "14:00";
        public String endTime = "16:00";
        public String venue = "Universiti Malaya";
        public int capacity = 50;
        public String registrationDeadline = LocalDate.now().plusDays(6).toString();
        public String targetAudience = "All UM Students";
        public String registrationInfo = "Register via HappenU.";

        public String toJson() {
            StringBuilder sb = new StringBuilder("{");
            sb.append("\"title\":").append(JsonUtil.quote(title));
            sb.append(",\"description\":").append(JsonUtil.quote(description));
            sb.append(",\"category\":").append(JsonUtil.quote(category));
            sb.append(",\"communityIntent\":").append(JsonUtil.quote(communityIntent));
            sb.append(",\"eventDate\":").append(JsonUtil.quote(eventDate));
            sb.append(",\"startTime\":").append(JsonUtil.quote(startTime));
            sb.append(",\"endTime\":").append(JsonUtil.quote(endTime));
            sb.append(",\"venue\":").append(JsonUtil.quote(venue));
            sb.append(",\"capacity\":").append(capacity);
            sb.append(",\"registrationDeadline\":").append(JsonUtil.quote(registrationDeadline));
            sb.append(",\"targetAudience\":").append(JsonUtil.quote(targetAudience));
            sb.append(",\"registrationInfo\":").append(JsonUtil.quote(registrationInfo));
            sb.append('}');
            return sb.toString();
        }
    }

    public static class ParsedAnnouncementResult {
        public final ParsedFields parsedEvent;
        public final boolean aiGenerated;
        public final boolean fallbackUsed;
        public final String notice;

        public ParsedAnnouncementResult(ParsedFields parsedEvent, boolean aiGenerated,
                                        boolean fallbackUsed, String notice) {
            this.parsedEvent = parsedEvent;
            this.aiGenerated = aiGenerated;
            this.fallbackUsed = fallbackUsed;
            this.notice = notice;
        }

        public String toJson() {
            StringBuilder sb = new StringBuilder("{");
            sb.append("\"feature\":\"ANNOUNCEMENT_PARSER\"");
            sb.append(",\"aiGenerated\":").append(aiGenerated);
            sb.append(",\"fallbackUsed\":").append(fallbackUsed);
            sb.append(",\"notice\":").append(JsonUtil.quote(notice));
            sb.append(",\"parsedEvent\":").append(parsedEvent.toJson());
            sb.append('}');
            return sb.toString();
        }
    }
}
