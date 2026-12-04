package com.happenu.manager;

import com.happenu.model.User;
import com.happenu.model.UserInteraction;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Tracks student discovery behaviour (VIEW, SEARCH, FAVOURITE, REGISTER) using a
 * plain UserInteraction[] array and int counter.
 * Builds an anonymised interest profile (zero PII) for AI Event Recommendations.
 */
public class InteractionManager {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    private UserInteraction[] interactions;
    private int interactionCount;
    private int nextSequence;

    public InteractionManager() {
        this.interactions = new UserInteraction[256];
        this.interactionCount = 0;
        this.nextSequence = 1;
    }

    public int getInteractionCount() {
        return interactionCount;
    }

    public void addLoadedInteraction(UserInteraction interaction) {
        ensureCapacity();
        interactions[interactionCount++] = interaction;
        updateSequenceFromId(interaction.getId());
    }

    public UserInteraction record(String userId, String type, String eventId, String category, String detail) {
        if (userId == null || userId.trim().isEmpty()) {
            return null;
        }
        String id = generateId();
        String now = LocalDateTime.now().format(ISO_FMT);
        UserInteraction entry = new UserInteraction(id, userId, type, eventId, category, detail, now);
        ensureCapacity();
        interactions[interactionCount++] = entry;
        return entry;
    }

    public UserInteraction[] getAllInteractions() {
        UserInteraction[] copy = new UserInteraction[interactionCount];
        for (int i = 0; i < interactionCount; i++) {
            copy[i] = interactions[i];
        }
        return copy;
    }

    /**
     * Builds an anonymised summary of the student's preferences & recent activity
     * (never includes personal data such as email, name, or matric number).
     */
    public String buildAnonymisedProfile(User user, String extraInterests) {
        StringBuilder sb = new StringBuilder();
        sb.append("Faculty: ").append(user.getFaculty().isEmpty() ? "Universiti Malaya" : user.getFaculty()).append('\n');

        String declared = user.getInterestsCsv();
        if (extraInterests != null && !extraInterests.trim().isEmpty()) {
            declared = declared.isEmpty() ? extraInterests.trim() : (declared + ", " + extraInterests.trim());
        }
        sb.append("Declared Interests: ").append(declared.isEmpty() ? "General campus activities" : declared).append('\n');

        // Collect up to 15 most recent interactions (scanning backwards)
        StringBuilder regSummary = new StringBuilder();
        StringBuilder favSummary = new StringBuilder();
        StringBuilder viewSummary = new StringBuilder();
        StringBuilder searchSummary = new StringBuilder();

        int seen = 0;
        for (int i = interactionCount - 1; i >= 0 && seen < 20; i--) {
            UserInteraction it = interactions[i];
            if (!it.getUserId().equals(user.getId())) {
                continue;
            }
            seen++;
            String item = (it.getCategory().isEmpty() ? "" : "[" + it.getCategory() + "] ") + it.getDetail();
            if (UserInteraction.TYPE_REGISTER.equals(it.getType())) {
                appendLimited(regSummary, item, 5);
            } else if (UserInteraction.TYPE_FAVOURITE.equals(it.getType())) {
                appendLimited(favSummary, item, 5);
            } else if (UserInteraction.TYPE_VIEW.equals(it.getType())) {
                appendLimited(viewSummary, item, 5);
            } else if (UserInteraction.TYPE_SEARCH.equals(it.getType())) {
                appendLimited(searchSummary, item, 5);
            }
        }

        if (regSummary.length() > 0) sb.append("Past Registrations: ").append(regSummary).append('\n');
        if (favSummary.length() > 0) sb.append("Favourited Events: ").append(favSummary).append('\n');
        if (viewSummary.length() > 0) sb.append("Recently Viewed: ").append(viewSummary).append('\n');
        if (searchSummary.length() > 0) sb.append("Recent Searches: ").append(searchSummary).append('\n');
        return sb.toString();
    }

    /**
     * Computes a simple deterministic relevance score for offline fallback recommendations.
     */
    public int computeOfflineAffinityScore(User user, String eventCategory, String eventText, String extraInterests) {
        int score = 0;
        String combinedInterests = (user.getInterestsCsv() + "," + (extraInterests == null ? "" : extraInterests)).toLowerCase();
        String lowerCat = eventCategory == null ? "" : eventCategory.toLowerCase();
        String lowerText = eventText == null ? "" : eventText.toLowerCase();

        // Split comma-separated interests manually
        String[] tokens = splitComma(combinedInterests);
        for (int i = 0; i < tokens.length; i++) {
            String tok = tokens[i].trim();
            if (tok.isEmpty()) continue;
            if (lowerCat.contains(tok)) score += 30;
            if (lowerText.contains(tok)) score += 15;
        }

        // Boost from past interactions in matching category
        for (int i = 0; i < interactionCount; i++) {
            UserInteraction it = interactions[i];
            if (!it.getUserId().equals(user.getId())) continue;
            if (!it.getCategory().isEmpty() && it.getCategory().equalsIgnoreCase(eventCategory)) {
                if (UserInteraction.TYPE_REGISTER.equals(it.getType())) score += 20;
                else if (UserInteraction.TYPE_FAVOURITE.equals(it.getType())) score += 15;
                else if (UserInteraction.TYPE_VIEW.equals(it.getType())) score += 5;
            }
            if (UserInteraction.TYPE_SEARCH.equals(it.getType()) && !it.getDetail().isEmpty()
                    && lowerText.contains(it.getDetail().toLowerCase())) {
                score += 12;
            }
        }
        return score;
    }

    private String[] splitComma(String s) {
        if (s == null || s.isEmpty()) return new String[0];
        int count = 1;
        for (int i = 0; i < s.length(); i++) {
            if (s.charAt(i) == ',') count++;
        }
        String[] out = new String[count];
        int idx = 0, start = 0;
        for (int i = 0; i < s.length(); i++) {
            if (s.charAt(i) == ',') {
                out[idx++] = s.substring(start, i);
                start = i + 1;
            }
        }
        out[idx] = s.substring(start);
        return out;
    }

    private void appendLimited(StringBuilder target, String text, int maxItems) {
        if (text == null || text.trim().isEmpty()) return;
        // Count existing semicolons to cap list length
        int existing = 0;
        for (int i = 0; i < target.length(); i++) {
            if (target.charAt(i) == ';') existing++;
        }
        if (existing >= maxItems) return;
        if (target.length() > 0) target.append("; ");
        target.append(text.trim());
    }

    private void ensureCapacity() {
        if (interactionCount == interactions.length) {
            UserInteraction[] bigger = new UserInteraction[interactions.length * 2];
            for (int i = 0; i < interactionCount; i++) {
                bigger[i] = interactions[i];
            }
            interactions = bigger;
        }
    }

    private String generateId() {
        return String.format("I%04d", nextSequence++);
    }

    private void updateSequenceFromId(String id) {
        if (id != null && id.startsWith("I") && id.length() > 1) {
            try {
                int num = Integer.parseInt(id.substring(1));
                if (num >= nextSequence) {
                    nextSequence = num + 1;
                }
            } catch (NumberFormatException ignored) {
                // ignore
            }
        }
    }
}
