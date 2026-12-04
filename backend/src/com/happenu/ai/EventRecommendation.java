package com.happenu.ai;

import com.happenu.exception.AIServiceException;
import com.happenu.exception.DataPersistenceException;
import com.happenu.manager.InteractionManager;
import com.happenu.manager.RegistrationManager;
import com.happenu.model.AILogEntry;
import com.happenu.model.Event;
import com.happenu.model.User;
import com.happenu.storage.FileManager;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * AI Feature 2: Behaviour-Aware Personalised Event Recommendations.
 * Passes ONLY current live published events from Event[] + anonymised student
 * behaviour profile (zero PII) into AIHelper.ask(prompt) so the AI never fabricates events.
 */
public class EventRecommendation {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    private final FileManager fileManager;
    private final InteractionManager interactionManager;
    private final RegistrationManager registrationManager;

    public EventRecommendation(FileManager fileManager, InteractionManager interactionManager,
                               RegistrationManager registrationManager) {
        this.fileManager = fileManager;
        this.interactionManager = interactionManager;
        this.registrationManager = registrationManager;
    }

    public AIResult recommend(User student, Event[] allEvents, String extraInterests, boolean strictMode)
            throws AIServiceException, DataPersistenceException {
        // Filter candidate published upcoming events the student hasn't registered for yet
        Event[] candidates = filterCandidates(student, allEvents);
        String now = LocalDateTime.now().format(ISO_FMT);

        if (candidates.length == 0) {
            return new AIResult(
                    "EVENT_RECOMMENDATION",
                    "There are currently no new open events available to recommend.",
                    false, false, "", ""
            );
        }

        String profile = interactionManager.buildAnonymisedProfile(student, extraInterests);
        String prompt = buildPrompt(profile, candidates);

        try {
            String reply = AIHelper.ask(prompt);
            fileManager.appendAiLog(new AILogEntry(
                    now, student.getId(), "EVENT_RECOMMENDATION", "SUCCESS",
                    "Recommended from " + candidates.length + " live events", reply
            ));
            return new AIResult(
                    "EVENT_RECOMMENDATION", reply, true, false,
                    "AI-personalised recommendations grounded strictly in current HappenU events.", ""
            );
        } catch (AIServiceException e) {
            if (strictMode) {
                throw e;
            }
            String fallback = buildOfflineRecommendations(student, candidates, extraInterests);
            fileManager.appendAiLog(new AILogEntry(
                    now, student.getId(), "EVENT_RECOMMENDATION", "FALLBACK",
                    "Offline fallback from " + candidates.length + " live events", fallback
            ));
            return new AIResult(
                    "EVENT_RECOMMENDATION", fallback, false, true,
                    "AI service is currently unavailable. Showing personalised matches ranked from your interests and campus activity.", ""
            );
        }
    }

    private Event[] filterCandidates(User student, Event[] allEvents) {
        Event[] temp = new Event[allEvents.length];
        int count = 0;
        String today = LocalDate.now().toString();
        for (int i = 0; i < allEvents.length; i++) {
            Event e = allEvents[i];
            if (!Event.STATUS_PUBLISHED.equals(e.getStatus())) continue;
            if (e.getRemainingSeats() <= 0) continue;
            if (e.getRegistrationDeadline().compareTo(today) < 0) continue;
            if (registrationManager.findActiveRegistration(student.getId(), e.getId()) != null) continue;
            temp[count++] = e;
        }
        Event[] exact = new Event[count];
        for (int i = 0; i < count; i++) {
            exact[i] = temp[i];
        }
        return exact;
    }

    private String buildPrompt(String anonymisedProfile, Event[] candidates) {
        StringBuilder sb = new StringBuilder();
        sb.append("You are recommending Universiti Malaya campus events to a student.\n")
          .append("CRITICAL RULE: ONLY recommend events from the Available Events list below using their exact Event ID, title, date, and venue. ")
          .append("Do NOT invent any events. Pick up to 3 best matches and give a short 1-sentence reason for each. Mention when an event is from a Verified Organiser vs Open Community.\n\n");
        sb.append("Student Profile (Anonymised):\n").append(anonymisedProfile).append('\n');
        sb.append("Available Live Events:\n");
        int limit = candidates.length < 15 ? candidates.length : 15;
        for (int i = 0; i < limit; i++) {
            Event e = candidates[i];
            sb.append(i + 1).append(". [").append(e.getId()).append("] ")
              .append(e.getTitle())
              .append(" | Category: ").append(e.getCategory())
              .append(" | Intent: ").append(e.getCommunityIntent())
              .append(" | Tier: ").append(e.getEventTier())
              .append(e.isHostVerified() ? " (Verified: " + e.getHostOrganisation() + ")" : " (Community)")
              .append(" | Date: ").append(e.getEventDate()).append(" ").append(e.getStartTime())
              .append(" | Venue: ").append(e.getVenue())
              .append(" | Seats left: ").append(e.getRemainingSeats())
              .append('\n');
        }
        return sb.toString();
    }

    private String buildOfflineRecommendations(User student, Event[] candidates, String extraInterests) {
        // Compute scores using parallel int[] array and manual selection sort
        int[] scores = new int[candidates.length];
        Event[] ranked = new Event[candidates.length];
        for (int i = 0; i < candidates.length; i++) {
            ranked[i] = candidates[i];
            String text = candidates[i].getTitle() + " " + candidates[i].getDescription() + " " + candidates[i].getCommunityIntent();
            int affinity = interactionManager.computeOfflineAffinityScore(
                    student, candidates[i].getCategory(), text, extraInterests);
            int verifiedBonus = candidates[i].isHostVerified() ? 15 : 0;
            scores[i] = affinity + verifiedBonus;
        }

        // Manual insertion sort descending by score
        for (int i = 1; i < ranked.length; i++) {
            Event keyEvent = ranked[i];
            int keyScore = scores[i];
            int j = i - 1;
            while (j >= 0 && scores[j] < keyScore) {
                ranked[j + 1] = ranked[j];
                scores[j + 1] = scores[j];
                j--;
            }
            ranked[j + 1] = keyEvent;
            scores[j + 1] = keyScore;
        }

        StringBuilder sb = new StringBuilder();
        int top = ranked.length < 3 ? ranked.length : 3;
        for (int i = 0; i < top; i++) {
            Event e = ranked[i];
            sb.append(i + 1).append(". [").append(e.getId()).append("] ").append(e.getTitle())
              .append(" (").append(e.getEventDate()).append(" ").append(e.getStartTime())
              .append(" @ ").append(e.getVenue()).append(")\n")
              .append("   Why: Matches your ").append(e.getCategory()).append(" / ").append(e.getCommunityIntent())
              .append(" profile")
              .append(e.isHostVerified() ? " and is hosted by Verified Organiser " + e.getHostOrganisation() + "." : " (open UM community post).")
              .append('\n');
        }
        return sb.toString().trim();
    }
}
