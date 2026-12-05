package com.happenu.ai;

import com.happenu.exception.AIServiceException;
import com.happenu.exception.DataPersistenceException;
import com.happenu.model.AILogEntry;
import com.happenu.model.Event;
import com.happenu.storage.FileManager;
import com.happenu.util.JsonUtil;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * AI Feature 7: Campus Scam & Safety Shield.
 * Protects open community publishing by screening event posts for fraud/scam red flags
 * (personal bank transfers, crypto/MLM pitches, urgent deposit requests, vague off-campus venues)
 * via AIHelper.ask(prompt) with a deterministic red-flag detector fallback.
 */
public class EventSafetyGuard {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");
    private final FileManager fileManager;

    public EventSafetyGuard(FileManager fileManager) {
        this.fileManager = fileManager;
    }

    public SafetyScanResult scanEvent(Event event, String requesterUserId, boolean strictMode)
            throws AIServiceException, DataPersistenceException {
        String now = LocalDateTime.now().format(ISO_FMT);
        String prompt = "You are a campus safety moderator for Universiti Malaya's HappenU event platform.\n"
                + "Inspect this event posting for scam, fraud, or student-safety red flags "
                + "(e.g. transfer money to personal bank/TnG account, crypto/forex/MLM recruitment, "
                + "urgent deposit pressure, suspicious external WhatsApp-only payment, or unverifiable off-campus meeting).\n"
                + "Reply in this EXACT 2-line format:\n"
                + "RISK: <SAFE|CAUTION|HIGH_RISK>\n"
                + "REASON: <1-2 concise sentences explaining why and what students should verify>\n\n"
                + "Host Tier: " + (event.isHostVerified() ? "Verified UM Organiser (" + event.getHostOrganisation() + ")" : "Unverified Community Student Post") + "\n"
                + "Title: " + event.getTitle() + "\n"
                + "Category / Intent: " + event.getCategory() + " / " + event.getCommunityIntent() + "\n"
                + "Venue: " + event.getVenue() + "\n"
                + "Registration Info: " + event.getRegistrationInfo() + "\n"
                + "Description: " + event.getDescription();

        try {
            String reply = AIHelper.ask(prompt);
            String risk = extractRisk(reply);
            String reason = extractReason(reply);
            event.setSafetyStatus(risk);
            event.setSafetyNotes(reason);
            fileManager.appendAiLog(new AILogEntry(
                    now, requesterUserId, "EVENT_SAFETY_SHIELD", "SUCCESS",
                    "Safety scan " + event.getId() + " -> " + risk, reply
            ));
            return new SafetyScanResult(
                    event.getId(), risk, reason, true, false,
                    "AI-assisted safety check. Always verify payment details through official UM channels."
            );
        } catch (AIServiceException e) {
            if (strictMode) {
                throw e;
            }
            SafetyScanResult offline = scanOffline(event);
            event.setSafetyStatus(offline.riskLevel);
            event.setSafetyNotes(offline.explanation);
            fileManager.appendAiLog(new AILogEntry(
                    now, requesterUserId, "EVENT_SAFETY_SHIELD", "FALLBACK",
                    "Offline safety scan " + event.getId() + " -> " + offline.riskLevel, offline.explanation
            ));
            return offline;
        }
    }

    private SafetyScanResult scanOffline(Event event) {
        String combined = (event.getTitle() + " " + event.getDescription() + " "
                + event.getRegistrationInfo() + " " + event.getVenue()).toLowerCase();

        int riskPoints = 0;
        StringBuilder reasons = new StringBuilder();

        if (containsAny(combined, new String[]{"maybank", "cimb", "public bank", "bank transfer", "personal account", "account no", "akaun peribadi", "duitnow to 01"})) {
            riskPoints += 50;
            reasons.append("Requests transfer to a personal bank/e-wallet account; ");
        }
        if (containsAny(combined, new String[]{"guaranteed profit", "crypto", "forex", "passive income", "mlm", "investment scheme", "pulangan pasti", "quick cash"})) {
            riskPoints += 60;
            reasons.append("Contains high-risk financial/investment scheme keywords; ");
        }
        if (containsAny(combined, new String[]{"transfer now", "pay deposit urgently", "dm telegram to pay", "send ic", "bank password", "otp"})) {
            riskPoints += 60;
            reasons.append("Contains urgency/sensitive-data solicitation signals; ");
        }
        if (containsAny(combined, new String[]{"rm50", "rm100", "rm200", "deposit", "registration fee", "yuran"}) && !event.isHostVerified()) {
            riskPoints += 25;
            reasons.append("Unverified community post mentions a fee/deposit — verify organiser identity before paying; ");
        }

        String level;
        String explanation;
        if (riskPoints >= 50) {
            level = Event.SAFETY_HIGH_RISK;
            explanation = "HIGH_RISK signals detected: " + reasons.toString() + "Do NOT transfer money to personal accounts.";
        } else if (riskPoints >= 20) {
            level = Event.SAFETY_CAUTION;
            explanation = "CAUTION: " + reasons.toString() + "Confirm details directly on campus before sending payment.";
        } else {
            level = Event.SAFETY_SAFE;
            explanation = event.isHostVerified()
                    ? "SAFE: Hosted by a Verified UM Organiser (" + event.getHostOrganisation() + ") with no scam indicators detected."
                    : "SAFE: Standard UM community posting with no suspicious payment or scam patterns detected.";
        }

        return new SafetyScanResult(
                event.getId(), level, explanation, false, true,
                "AI service is currently unavailable. Evaluated with HappenU's offline scam-pattern detector."
        );
    }

    private String extractRisk(String reply) {
        String upper = reply.toUpperCase();
        if (upper.contains("HIGH_RISK")) return Event.SAFETY_HIGH_RISK;
        if (upper.contains("CAUTION")) return Event.SAFETY_CAUTION;
        return Event.SAFETY_SAFE;
    }

    private String extractReason(String reply) {
        int idx = reply.toUpperCase().indexOf("REASON:");
        if (idx >= 0) {
            return reply.substring(idx + 7).trim();
        }
        return reply.trim();
    }

    private boolean containsAny(String haystack, String[] words) {
        for (int i = 0; i < words.length; i++) {
            if (haystack.contains(words[i])) return true;
        }
        return false;
    }

    public static class SafetyScanResult {
        public final String eventId;
        public final String riskLevel;
        public final String explanation;
        public final boolean aiGenerated;
        public final boolean fallbackUsed;
        public final String notice;

        public SafetyScanResult(String eventId, String riskLevel, String explanation,
                                boolean aiGenerated, boolean fallbackUsed, String notice) {
            this.eventId = eventId;
            this.riskLevel = riskLevel;
            this.explanation = explanation;
            this.aiGenerated = aiGenerated;
            this.fallbackUsed = fallbackUsed;
            this.notice = notice;
        }

        public String toJson() {
            StringBuilder sb = new StringBuilder("{");
            sb.append("\"feature\":\"EVENT_SAFETY_SHIELD\"");
            sb.append(",\"eventId\":").append(JsonUtil.quote(eventId));
            sb.append(",\"riskLevel\":").append(JsonUtil.quote(riskLevel));
            sb.append(",\"explanation\":").append(JsonUtil.quote(explanation));
            sb.append(",\"aiGenerated\":").append(aiGenerated);
            sb.append(",\"fallbackUsed\":").append(fallbackUsed);
            sb.append(",\"notice\":").append(JsonUtil.quote(notice));
            sb.append('}');
            return sb.toString();
        }
    }
}
