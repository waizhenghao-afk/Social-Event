package com.happenu.manager;

import com.happenu.model.ActivityLogEntry;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Manages Admin & platform audit log entries using a plain ActivityLogEntry[] array
 * and int counter (zero java.util Collections).
 */
public class ActivityLogManager {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    private ActivityLogEntry[] entries;
    private int entryCount;
    private int nextSequence;

    public ActivityLogManager() {
        this.entries = new ActivityLogEntry[64];
        this.entryCount = 0;
        this.nextSequence = 1;
    }

    public void addLoadedEntry(ActivityLogEntry entry) {
        ensureCapacity();
        entries[entryCount++] = entry;
        updateSequenceFromId(entry.getId());
    }

    public ActivityLogEntry record(String actionType, String targetType, String targetId,
                                   String targetLabel, String actorName, String description) {
        String id = String.format("ACT%04d", nextSequence++);
        String now = LocalDateTime.now().format(ISO_FMT);
        ActivityLogEntry entry = new ActivityLogEntry(
                id, actionType, targetType, targetId, targetLabel, now, actorName, description
        );
        ensureCapacity();
        entries[entryCount++] = entry;
        return entry;
    }

    /**
     * Returns entries newest-first, capped to `limit` if limit > 0.
     */
    public ActivityLogEntry[] getRecent(int limit) {
        int outSize = (limit > 0 && limit < entryCount) ? limit : entryCount;
        ActivityLogEntry[] result = new ActivityLogEntry[outSize];
        for (int i = 0; i < outSize; i++) {
            result[i] = entries[entryCount - 1 - i];
        }
        return result;
    }

    public ActivityLogEntry[] getAllChronological() {
        ActivityLogEntry[] copy = new ActivityLogEntry[entryCount];
        for (int i = 0; i < entryCount; i++) {
            copy[i] = entries[i];
        }
        return copy;
    }

    private void ensureCapacity() {
        if (entryCount == entries.length) {
            ActivityLogEntry[] bigger = new ActivityLogEntry[entries.length * 2];
            for (int i = 0; i < entryCount; i++) {
                bigger[i] = entries[i];
            }
            entries = bigger;
        }
    }

    private void updateSequenceFromId(String id) {
        if (id != null && id.startsWith("ACT") && id.length() > 3) {
            try {
                int num = Integer.parseInt(id.substring(3));
                if (num >= nextSequence) nextSequence = num + 1;
            } catch (NumberFormatException ignored) {
                // ignore
            }
        }
    }
}
