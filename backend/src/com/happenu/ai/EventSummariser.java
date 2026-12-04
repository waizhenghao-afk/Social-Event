package com.happenu.ai;

import com.happenu.exception.AIServiceException;
import com.happenu.exception.DataPersistenceException;
import com.happenu.model.AILogEntry;
import com.happenu.model.Event;
import com.happenu.storage.FileManager;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * AI Feature 1: Event Summariser.
 * Turns long campus announcements into crisp structured summaries via AIHelper.ask(prompt),
 * logs every reply to ai_log.txt, and degrades gracefully if AI is offline.
 */
public class EventSummariser {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");
    private final FileManager fileManager;

    public EventSummariser(FileManager fileManager) {
        this.fileManager = fileManager;
    }

    public AIResult summarise(Event event, String requesterUserId, boolean strictMode)
            throws AIServiceException, DataPersistenceException {
        String prompt = buildPrompt(event);
        String now = LocalDateTime.now().format(ISO_FMT);

        try {
            String reply = AIHelper.ask(prompt);
            fileManager.appendAiLog(new AILogEntry(
                    now, requesterUserId, "EVENT_SUMMARISER", "SUCCESS",
                    "Event " + event.getId() + ": " + event.getTitle(), reply
            ));
            return new AIResult(
                    "EVENT_SUMMARISER", reply, true, false,
                    "AI-generated summary (please confirm key details with the organiser).", ""
            );
        } catch (AIServiceException e) {
            if (strictMode) {
                throw e;
            }
            String fallback = buildOfflineSummary(event);
            fileManager.appendAiLog(new AILogEntry(
                    now, requesterUserId, "EVENT_SUMMARISER", "FALLBACK",
                    "Event " + event.getId() + ": " + event.getTitle(), fallback
            ));
            return new AIResult(
                    "EVENT_SUMMARISER", fallback, false, true,
                    "AI service is currently unavailable. Showing a quick structured summary from the event record instead.", ""
            );
        }
    }

    private String buildPrompt(Event e) {
        StringBuilder sb = new StringBuilder();
        sb.append("Summarise this Universiti Malaya campus event in 5 concise bullet points covering: ")
          .append("(1) Purpose & activities, (2) Date, time & venue, (3) Target audience, ")
          .append("(4) Host credibility/tier, and (5) Registration & seats remaining.\n\n");
        sb.append("Title: ").append(e.getTitle()).append('\n');
        sb.append("Category: ").append(e.getCategory()).append(" | Intent: ").append(e.getCommunityIntent()).append('\n');
        sb.append("Tier: ").append(e.getEventTier())
          .append(e.isHostVerified() ? " (Verified Organiser: " + e.getHostOrganisation() + ")" : " (Open Community Post)")
          .append('\n');
        sb.append("Date & Time: ").append(e.getEventDate()).append(' ').append(e.getStartTime())
          .append("-").append(e.getEndTime()).append('\n');
        sb.append("Venue: ").append(e.getVenue()).append('\n');
        sb.append("Target Audience: ").append(e.getTargetAudience()).append('\n');
        sb.append("Seats: ").append(e.getRemainingSeats()).append(" remaining out of ").append(e.getCapacity())
          .append(" (Deadline: ").append(e.getRegistrationDeadline()).append(")\n");
        sb.append("Registration Info: ").append(e.getRegistrationInfo()).append('\n');
        sb.append("Description:\n").append(e.getDescription());
        return sb.toString();
    }

    private String buildOfflineSummary(Event e) {
        String snippet = e.getDescription().length() > 180
                ? e.getDescription().substring(0, 177) + "..."
                : e.getDescription();
        String hostTag = e.isHostVerified()
                ? "Verified Organiser (" + e.getHostOrganisation() + ")"
                : "Community Member (" + e.getHostDisplayName() + ")";
        return "- Event: " + e.getTitle() + " [" + e.getCategory() + " / " + e.getCommunityIntent() + "]\n"
             + "- Purpose: " + snippet + "\n"
             + "- Schedule & Venue: " + e.getEventDate() + ", " + e.getStartTime() + "-" + e.getEndTime()
             + " at " + e.getVenue() + "\n"
             + "- Host & Trust Tier: " + e.getEventTier() + " - " + hostTag + "\n"
             + "- Registration: " + e.getRemainingSeats() + "/" + e.getCapacity()
             + " seats left (Deadline: " + e.getRegistrationDeadline() + "). " + e.getRegistrationInfo();
    }
}
