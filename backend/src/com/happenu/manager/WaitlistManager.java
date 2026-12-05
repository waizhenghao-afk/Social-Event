package com.happenu.manager;

import com.happenu.exception.EntityNotFoundException;
import com.happenu.exception.InvalidInputException;
import com.happenu.exception.RegistrationClosedException;
import com.happenu.model.Event;
import com.happenu.model.User;
import com.happenu.model.WaitlistEntry;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Plain-array FIFO Waitlist Queue for full events.
 * When a confirmed seat is cancelled, popNextForEvent(eventId) dequeues the
 * first waiting student in FIFO order so they are automatically promoted.
 */
public class WaitlistManager {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    private WaitlistEntry[] entries;
    private int entryCount;
    private int nextSequence;

    public WaitlistManager() {
        this.entries = new WaitlistEntry[64];
        this.entryCount = 0;
        this.nextSequence = 1;
    }

    public int getEntryCount() {
        return entryCount;
    }

    public void addLoadedEntry(WaitlistEntry entry) {
        ensureCapacity();
        entries[entryCount++] = entry;
        updateSequenceFromId(entry.getId());
    }

    /**
     * Enqueues a student onto the FIFO waitlist for a full event.
     */
    public WaitlistEntry joinWaitlist(User user, Event event, RegistrationManager regManager, String note)
            throws RegistrationClosedException, InvalidInputException {
        if (!Event.STATUS_PUBLISHED.equals(event.getStatus())) {
            throw new RegistrationClosedException("Cannot join waitlist: event is " + event.getStatus() + ".");
        }
        LocalDate deadline = LocalDate.parse(event.getRegistrationDeadline());
        if (LocalDate.now().isAfter(deadline)) {
            throw new RegistrationClosedException("Registration and waitlist closed on " + event.getRegistrationDeadline() + ".");
        }
        if (regManager.findActiveRegistration(user.getId(), event.getId()) != null) {
            throw new InvalidInputException("You are already confirmed for this event.");
        }
        if (event.getRemainingSeats() > 0) {
            throw new InvalidInputException("Seats are currently available (" + event.getRemainingSeats()
                    + " left). Please register directly instead of joining the waitlist.");
        }
        if (getPosition(user.getId(), event.getId()) > 0) {
            throw new InvalidInputException("You are already on the waitlist at position #"
                    + getPosition(user.getId(), event.getId()) + ".");
        }

        String id = generateId();
        String now = LocalDateTime.now().format(ISO_FMT);
        WaitlistEntry entry = new WaitlistEntry(
                id, event.getId(), user.getId(), user.getFullName(),
                user.getFaculty(), note == null ? "" : note.trim(), now
        );
        ensureCapacity();
        entries[entryCount++] = entry;
        return entry;
    }

    /**
     * Removes a student from an event's waitlist using a shift-left loop.
     */
    public void leaveWaitlist(String userId, String eventId) throws EntityNotFoundException {
        for (int i = 0; i < entryCount; i++) {
            if (entries[i].getUserId().equals(userId) && entries[i].getEventId().equals(eventId)) {
                removeAt(i);
                return;
            }
        }
        throw new EntityNotFoundException("You are not on the waitlist for event " + eventId + ".");
    }

    /**
     * Dequeues the first waiting student for the given event (FIFO order).
     */
    public WaitlistEntry popNextForEvent(String eventId) {
        for (int i = 0; i < entryCount; i++) {
            if (entries[i].getEventId().equals(eventId)) {
                WaitlistEntry first = entries[i];
                removeAt(i);
                return first;
            }
        }
        return null;
    }

    /**
     * Returns 1-based FIFO position for userId on eventId, or 0 if not waitlisted.
     */
    public int getPosition(String userId, String eventId) {
        int pos = 0;
        for (int i = 0; i < entryCount; i++) {
            if (entries[i].getEventId().equals(eventId)) {
                pos++;
                if (entries[i].getUserId().equals(userId)) {
                    return pos;
                }
            }
        }
        return 0;
    }

    public int countForEvent(String eventId) {
        int total = 0;
        for (int i = 0; i < entryCount; i++) {
            if (entries[i].getEventId().equals(eventId)) {
                total++;
            }
        }
        return total;
    }

    public WaitlistEntry[] getByEvent(String eventId) {
        WaitlistEntry[] temp = new WaitlistEntry[entryCount];
        int count = 0;
        for (int i = 0; i < entryCount; i++) {
            if (entries[i].getEventId().equals(eventId)) {
                temp[count++] = entries[i];
            }
        }
        WaitlistEntry[] exact = new WaitlistEntry[count];
        for (int i = 0; i < count; i++) {
            exact[i] = temp[i];
        }
        return exact;
    }

    public WaitlistEntry[] getByUser(String userId) {
        WaitlistEntry[] temp = new WaitlistEntry[entryCount];
        int count = 0;
        for (int i = 0; i < entryCount; i++) {
            if (entries[i].getUserId().equals(userId)) {
                temp[count++] = entries[i];
            }
        }
        WaitlistEntry[] exact = new WaitlistEntry[count];
        for (int i = 0; i < count; i++) {
            exact[i] = temp[i];
        }
        return exact;
    }

    public WaitlistEntry[] getAllEntries() {
        WaitlistEntry[] copy = new WaitlistEntry[entryCount];
        for (int i = 0; i < entryCount; i++) {
            copy[i] = entries[i];
        }
        return copy;
    }

    private void removeAt(int index) {
        for (int j = index; j < entryCount - 1; j++) {
            entries[j] = entries[j + 1];
        }
        entries[--entryCount] = null;
    }

    private void ensureCapacity() {
        if (entryCount == entries.length) {
            WaitlistEntry[] bigger = new WaitlistEntry[entries.length * 2];
            for (int i = 0; i < entryCount; i++) {
                bigger[i] = entries[i];
            }
            entries = bigger;
        }
    }

    private String generateId() {
        return String.format("W%04d", nextSequence++);
    }

    private void updateSequenceFromId(String id) {
        if (id != null && id.startsWith("W") && id.length() > 1) {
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
