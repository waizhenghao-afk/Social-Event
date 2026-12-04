package com.happenu.model;

import com.happenu.util.TextCodec;

/**
 * Represents one logged AI reply persisted to ai_log.txt, as required by the
 * WIX1002 FOP Hackathon AI specification.
 */
public class AILogEntry {
    private final String timestamp;
    private final String userId;
    private final String featureName;
    private final String status; // SUCCESS or FALLBACK
    private final String promptSummary;
    private final String responseText;

    public AILogEntry(String timestamp, String userId, String featureName,
                      String status, String promptSummary, String responseText) {
        this.timestamp = timestamp;
        this.userId = userId == null ? "ANONYMOUS" : userId;
        this.featureName = featureName;
        this.status = status;
        this.promptSummary = promptSummary == null ? "" : promptSummary;
        this.responseText = responseText == null ? "" : responseText;
    }

    public String getTimestamp() { return timestamp; }
    public String getUserId() { return userId; }
    public String getFeatureName() { return featureName; }
    public String getStatus() { return status; }
    public String getPromptSummary() { return promptSummary; }
    public String getResponseText() { return responseText; }

    public String toFileLine() {
        String[] fields = { timestamp, userId, featureName, status, promptSummary, responseText };
        return TextCodec.joinFields(fields);
    }
}
