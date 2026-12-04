package com.happenu.ai;

import com.happenu.exception.AIServiceException;
import com.happenu.exception.DataPersistenceException;
import com.happenu.model.AILogEntry;
import com.happenu.storage.FileManager;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * AI Feature 3: Event Category & Community Intent Classifier.
 * Helps any event host (both normal students and Verified Organisers) pick the
 * best category, community intent tag, and spot missing details before publishing.
 */
public class CategoryClassifier {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");
    private final FileManager fileManager;

    public CategoryClassifier(FileManager fileManager) {
        this.fileManager = fileManager;
    }

    public AIResult classify(String title, String description, String requesterUserId, boolean strictMode)
            throws AIServiceException, DataPersistenceException {
        String now = LocalDateTime.now().format(ISO_FMT);
        String prompt = "Classify this Universiti Malaya event submission.\n"
                + "Choose EXACTLY ONE Category from: Academic, Technology, Sports, Career, Cultural, Community, Volunteering, Other.\n"
                + "Choose EXACTLY ONE Community Intent from: GENERAL, RECRUITMENT, SEEKING_HELP, SHARING, STUDY_GROUP, VOLUNTEERING, SOCIAL, WORKSHOP, COMPETITION.\n"
                + "Also give 1 short sentence of feedback if any key detail (like target audience, prerequisites, or what to bring) is missing.\n"
                + "Reply in this exact 3-line format:\n"
                + "Category: <category>\n"
                + "Intent: <intent>\n"
                + "Tip: <1 sentence>\n\n"
                + "Title: " + title + "\n"
                + "Description: " + description;

        try {
            String reply = AIHelper.ask(prompt);
            fileManager.appendAiLog(new AILogEntry(
                    now, requesterUserId, "CATEGORY_CLASSIFIER", "SUCCESS",
                    "Classify: " + title, reply
            ));
            return new AIResult(
                    "CATEGORY_CLASSIFIER", reply, true, false,
                    "AI-suggested category and intent (review before saving).", ""
            );
        } catch (AIServiceException e) {
            if (strictMode) {
                throw e;
            }
            String fallback = classifyOffline(title, description);
            fileManager.appendAiLog(new AILogEntry(
                    now, requesterUserId, "CATEGORY_CLASSIFIER", "FALLBACK",
                    "Offline classify: " + title, fallback
            ));
            return new AIResult(
                    "CATEGORY_CLASSIFIER", fallback, false, true,
                    "AI service is currently unavailable. Showing keyword-based category suggestion.", ""
            );
        }
    }

    private String classifyOffline(String title, String description) {
        String text = ((title == null ? "" : title) + " " + (description == null ? "" : description)).toLowerCase();
        String category = "Community";
        if (containsAny(text, new String[]{"ai", "java", "coding", "hackathon", "programming", "software", "tech", "web", "react", "rag"})) {
            category = "Technology";
        } else if (containsAny(text, new String[]{"volunteer", "charity", "food", "rescue", "donation", "orphanage", "b40", "cleanup"})) {
            category = "Volunteering";
        } else if (containsAny(text, new String[]{"career", "resume", "internship", "job", "recruiter", "interview", "alumni"})) {
            category = "Career";
        } else if (containsAny(text, new String[]{"badminton", "futsal", "football", "run", "marathon", "gym", "sports", "basketball"})) {
            category = "Sports";
        } else if (containsAny(text, new String[]{"exam", "revision", "study", "maths", "tutorial", "lecture", "research", "seminar"})) {
            category = "Academic";
        } else if (containsAny(text, new String[]{"cultural", "music", "dance", "festival", "raya", "deepavali", "cny", "art"})) {
            category = "Cultural";
        }

        String intent = "GENERAL";
        if (containsAny(text, new String[]{"recruit", "looking for", "teammate", "committee", "join our team"})) {
            intent = "RECRUITMENT";
        } else if (containsAny(text, new String[]{"seeking help", "need help", "tutor", "helpers", "looking for volunteers"})) {
            intent = "SEEKING_HELP";
        } else if (containsAny(text, new String[]{"study", "revision", "exam"})) {
            intent = "STUDY_GROUP";
        } else if (containsAny(text, new String[]{"workshop", "bootcamp", "hands-on"})) {
            intent = "WORKSHOP";
        } else if (containsAny(text, new String[]{"hackathon", "competition", "tournament", "debate"})) {
            intent = "COMPETITION";
        } else if (containsAny(text, new String[]{"volunteer", "charity", "food"})) {
            intent = "VOLUNTEERING";
        } else if (containsAny(text, new String[]{"sharing", "talk", "panel", "clinic"})) {
            intent = "SHARING";
        } else if (containsAny(text, new String[]{"mixer", "chill", "night", "social"})) {
            intent = "SOCIAL";
        }

        String tip = (description != null && description.length() >= 80)
                ? "Description looks clear; confirm venue and registration deadline before publishing."
                : "Consider adding a bit more detail on what participants will do and what to bring.";

        return "Category: " + category + "\nIntent: " + intent + "\nTip: " + tip;
    }

    private boolean containsAny(String haystack, String[] words) {
        for (int i = 0; i < words.length; i++) {
            if (haystack.contains(words[i])) {
                return true;
            }
        }
        return false;
    }
}
