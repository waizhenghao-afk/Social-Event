package com.happenu.manager;

import com.happenu.exception.InvalidInputException;
import com.happenu.model.Event;
import com.happenu.model.EventFlag;
import com.happenu.model.User;
import com.happenu.util.ValidationUtil;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Manages community safety flags using a plain EventFlag[] array and int counter.
 * Protects open community publishing: once an unverified event receives 3 distinct
 * community flags, it is automatically quarantined to UNDER_REVIEW for Admin inspection.
 */
public class FlagManager {
    public static final int AUTO_QUARANTINE_THRESHOLD = 3;
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    private EventFlag[] flags;
    private int flagCount;
    private int nextSequence;

    public FlagManager() {
        this.flags = new EventFlag[64];
        this.flagCount = 0;
        this.nextSequence = 1;
    }

    public void addLoadedFlag(EventFlag flag) {
        ensureCapacity();
        flags[flagCount++] = flag;
        updateSequenceFromId(flag.getId());
    }

    /**
     * Records a community flag on an event. Returns true if this flag triggered auto-quarantine.
     */
    public boolean flagEvent(User reporter, Event event, String reason) throws InvalidInputException {
        String cleanReason = ValidationUtil.requireMaxLength(reason, "Flag reason", 400);
        if (event.getHostUserId().equals(reporter.getId())) {
            throw new InvalidInputException("You cannot flag your own event.");
        }
        if (hasFlagged(reporter.getId(), event.getId())) {
            throw new InvalidInputException("You have already flagged this event.");
        }

        String id = generateId();
        String now = LocalDateTime.now().format(ISO_FMT);
        EventFlag flag = new EventFlag(id, event.getId(), reporter.getId(), cleanReason, now);
        ensureCapacity();
        flags[flagCount++] = flag;

        int totalForEvent = countForEvent(event.getId());
        event.setFlagCount(totalForEvent);

        // Auto-quarantine unverified community posts hitting the threshold
        if (!event.isHostVerified() && totalForEvent >= AUTO_QUARANTINE_THRESHOLD
                && Event.STATUS_PUBLISHED.equals(event.getStatus())) {
            event.setStatus(Event.STATUS_UNDER_REVIEW);
            return true;
        }
        return false;
    }

    public boolean hasFlagged(String userId, String eventId) {
        for (int i = 0; i < flagCount; i++) {
            if (flags[i].getReporterUserId().equals(userId) && flags[i].getEventId().equals(eventId)) {
                return true;
            }
        }
        return false;
    }

    public int countForEvent(String eventId) {
        int total = 0;
        for (int i = 0; i < flagCount; i++) {
            if (flags[i].getEventId().equals(eventId)) {
                total++;
            }
        }
        return total;
    }

    public void clearFlagsForEvent(Event event) {
        int i = 0;
        while (i < flagCount) {
            if (flags[i].getEventId().equals(event.getId())) {
                for (int j = i; j < flagCount - 1; j++) {
                    flags[j] = flags[j + 1];
                }
                flags[--flagCount] = null;
            } else {
                i++;
            }
        }
        event.setFlagCount(0);
    }

    public EventFlag[] getFlagsForEvent(String eventId) {
        EventFlag[] temp = new EventFlag[flagCount];
        int count = 0;
        for (int i = 0; i < flagCount; i++) {
            if (flags[i].getEventId().equals(eventId)) {
                temp[count++] = flags[i];
            }
        }
        EventFlag[] exact = new EventFlag[count];
        for (int i = 0; i < count; i++) {
            exact[i] = temp[i];
        }
        return exact;
    }

    public EventFlag[] getAllFlags() {
        EventFlag[] copy = new EventFlag[flagCount];
        for (int i = 0; i < flagCount; i++) {
            copy[i] = flags[i];
        }
        return copy;
    }

    private void ensureCapacity() {
        if (flagCount == flags.length) {
            EventFlag[] bigger = new EventFlag[flags.length * 2];
            for (int i = 0; i < flagCount; i++) {
                bigger[i] = flags[i];
            }
            flags = bigger;
        }
    }

    private String generateId() {
        return String.format("FL%04d", nextSequence++);
    }

    private void updateSequenceFromId(String id) {
        if (id != null && id.startsWith("FL") && id.length() > 2) {
            try {
                int num = Integer.parseInt(id.substring(2));
                if (num >= nextSequence) {
                    nextSequence = num + 1;
                }
            } catch (NumberFormatException ignored) {
                // ignore
            }
        }
    }
}
