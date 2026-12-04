package com.happenu.manager;

import com.happenu.exception.DuplicateRegistrationException;
import com.happenu.exception.EntityNotFoundException;
import com.happenu.exception.EventFullException;
import com.happenu.exception.RegistrationClosedException;
import com.happenu.exception.ScheduleConflictException;
import com.happenu.exception.UnauthorizedActionException;
import com.happenu.model.Event;
import com.happenu.model.Registration;
import com.happenu.model.User;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Manages event registrations using a plain Registration[] array and int counter.
 * Enforces business rules: published status, registration deadline, no duplicate
 * registrations, seat capacity, and schedule time-clash detection.
 */
public class RegistrationManager {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    private Registration[] registrations;
    private int registrationCount;
    private int nextSequence;

    public RegistrationManager() {
        this.registrations = new Registration[128];
        this.registrationCount = 0;
        this.nextSequence = 1;
    }

    public int getRegistrationCount() {
        return registrationCount;
    }

    public void addLoadedRegistration(Registration reg) {
        ensureCapacity();
        registrations[registrationCount++] = reg;
        updateSequenceFromId(reg.getId());
    }

    /**
     * Registers a user for an event after verifying all five business rules.
     */
    public Registration register(User user, Event target, EventManager eventManager, String note)
            throws RegistrationClosedException, DuplicateRegistrationException,
                   EventFullException, ScheduleConflictException {
        if (!Event.STATUS_PUBLISHED.equals(target.getStatus())) {
            throw new RegistrationClosedException("Cannot register: event \"" + target.getTitle()
                    + "\" is currently " + target.getStatus() + ".");
        }

        LocalDate today = LocalDate.now();
        LocalDate deadline = LocalDate.parse(target.getRegistrationDeadline());
        if (today.isAfter(deadline)) {
            throw new RegistrationClosedException("Registration for \"" + target.getTitle()
                    + "\" closed on " + target.getRegistrationDeadline() + ".");
        }

        if (findActiveRegistration(user.getId(), target.getId()) != null) {
            throw new DuplicateRegistrationException("You are already registered for \"" + target.getTitle() + "\".");
        }

        if (target.getRegisteredCount() >= target.getCapacity()) {
            throw new EventFullException("Event \"" + target.getTitle() + "\" is full ("
                    + target.getCapacity() + "/" + target.getCapacity() + " seats taken).");
        }

        // Schedule clash detection against all other active registrations for this user
        for (int i = 0; i < registrationCount; i++) {
            Registration existing = registrations[i];
            if (existing.getUserId().equals(user.getId())
                    && Registration.STATUS_REGISTERED.equals(existing.getStatus())) {
                Event other = eventManager.findById(existing.getEventId());
                if (other != null && Event.STATUS_PUBLISHED.equals(other.getStatus())
                        && timesOverlap(target, other)) {
                    throw new ScheduleConflictException("Schedule conflict with \"" + other.getTitle()
                            + "\" on " + other.getEventDate() + " (" + other.getStartTime()
                            + "-" + other.getEndTime() + ").");
                }
            }
        }

        String id = generateId();
        String now = LocalDateTime.now().format(ISO_FMT);
        String cleanNote = note == null ? "" : note.trim();

        Registration reg = new Registration(
                id, target.getId(), user.getId(), user.getFullName(),
                user.getFaculty(), Registration.STATUS_REGISTERED, cleanNote, now, now
        );
        ensureCapacity();
        registrations[registrationCount++] = reg;
        target.setRegisteredCount(target.getRegisteredCount() + 1);
        return reg;
    }

    /**
     * Cancels a user's active registration and frees the seat on the event.
     */
    public Registration cancelRegistration(User actor, String eventId, EventManager eventManager)
            throws EntityNotFoundException {
        Registration reg = findActiveRegistration(actor.getId(), eventId);
        if (reg == null) {
            throw new EntityNotFoundException("No active registration found for event " + eventId + ".");
        }
        reg.setStatus(Registration.STATUS_CANCELLED);
        reg.setUpdatedAt(LocalDateTime.now().format(ISO_FMT));
        Event event = eventManager.findById(eventId);
        if (event != null && event.getRegisteredCount() > 0) {
            event.setRegisteredCount(event.getRegisteredCount() - 1);
        }
        return reg;
    }

    public Registration findActiveRegistration(String userId, String eventId) {
        for (int i = 0; i < registrationCount; i++) {
            Registration r = registrations[i];
            if (r.getUserId().equals(userId) && r.getEventId().equals(eventId)
                    && Registration.STATUS_REGISTERED.equals(r.getStatus())) {
                return r;
            }
        }
        return null;
    }

    public Registration[] getRegistrationsByUser(String userId, boolean activeOnly) {
        Registration[] temp = new Registration[registrationCount];
        int count = 0;
        for (int i = 0; i < registrationCount; i++) {
            Registration r = registrations[i];
            if (r.getUserId().equals(userId)) {
                if (!activeOnly || Registration.STATUS_REGISTERED.equals(r.getStatus())) {
                    temp[count++] = r;
                }
            }
        }
        Registration[] exact = new Registration[count];
        for (int i = 0; i < count; i++) {
            exact[i] = temp[i];
        }
        return exact;
    }

    /**
     * Returns all registrations for an event. Only the event host or an Admin may inspect the roster.
     */
    public Registration[] getRegistrationsForEvent(User actor, Event event) throws UnauthorizedActionException {
        if (!event.getHostUserId().equals(actor.getId()) && !actor.canModerateAllEvents()) {
            throw new UnauthorizedActionException("Only the event host or an administrator can view event registrations.");
        }
        return getRegistrationsByEventInternal(event.getId(), false);
    }

    public Registration[] getRegistrationsByEventInternal(String eventId, boolean activeOnly) {
        Registration[] temp = new Registration[registrationCount];
        int count = 0;
        for (int i = 0; i < registrationCount; i++) {
            Registration r = registrations[i];
            if (r.getEventId().equals(eventId)) {
                if (!activeOnly || Registration.STATUS_REGISTERED.equals(r.getStatus())) {
                    temp[count++] = r;
                }
            }
        }
        Registration[] exact = new Registration[count];
        for (int i = 0; i < count; i++) {
            exact[i] = temp[i];
        }
        return exact;
    }

    public Registration[] getAllRegistrations() {
        Registration[] copy = new Registration[registrationCount];
        for (int i = 0; i < registrationCount; i++) {
            copy[i] = registrations[i];
        }
        return copy;
    }

    /**
     * Reconciles each event's registeredCount against loaded active registrations.
     */
    public void syncCountsWithEvents(EventManager eventManager) {
        Event[] all = eventManager.getAllEvents();
        for (int i = 0; i < all.length; i++) {
            int active = getRegistrationsByEventInternal(all[i].getId(), true).length;
            all[i].setRegisteredCount(active);
        }
    }

    private boolean timesOverlap(Event a, Event b) {
        if (!a.getEventDate().equals(b.getEventDate())) {
            return false;
        }
        return a.getStartTime().compareTo(b.getEndTime()) < 0
                && b.getStartTime().compareTo(a.getEndTime()) < 0;
    }

    private void ensureCapacity() {
        if (registrationCount == registrations.length) {
            Registration[] bigger = new Registration[registrations.length * 2];
            for (int i = 0; i < registrationCount; i++) {
                bigger[i] = registrations[i];
            }
            registrations = bigger;
        }
    }

    private String generateId() {
        return String.format("R%04d", nextSequence++);
    }

    private void updateSequenceFromId(String id) {
        if (id != null && id.startsWith("R") && id.length() > 1) {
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
