package com.happenu.manager;

import com.happenu.exception.EntityNotFoundException;
import com.happenu.exception.InvalidInputException;
import com.happenu.exception.UnauthorizedActionException;
import com.happenu.model.Event;
import com.happenu.model.User;
import com.happenu.util.ValidationUtil;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;

/**
 * Manages all HappenU events using a plain Event[] array and int counter.
 * Supports open COMMUNITY publishing by any logged-in student AND certified
 * OFFICIAL publishing with priority boost for Verified Organisers.
 */
public class EventManager {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    private Event[] events;
    private int eventCount;
    private int nextSequence;

    public EventManager() {
        this.events = new Event[64];
        this.eventCount = 0;
        this.nextSequence = 1;
    }

    public int getEventCount() {
        return eventCount;
    }

    public void addLoadedEvent(Event event) {
        ensureCapacity();
        events[eventCount++] = event;
        updateSequenceFromId(event.getId());
    }

    /**
     * Publishes a new event. Normal students publish COMMUNITY events (within their quota);
     * Verified Organisers and Admins may publish OFFICIAL events with feed priority boost.
     */
    public Event createEvent(User host, String title, String description, String category,
                             String communityIntent, String requestedTier, String eventDate,
                             String startTime, String endTime, String venue, String targetAudience,
                             String registrationDeadline, String registrationInfo, int capacity)
            throws InvalidInputException, UnauthorizedActionException {
        if (!host.canPublishEvents()) {
            throw new UnauthorizedActionException("Your account is not permitted to publish events.");
        }

        // Enforce polymorphic active-event quota
        int activeHosted = countActiveEventsByHost(host.getId());
        if (activeHosted >= host.getMaxActiveEvents()) {
            throw new UnauthorizedActionException("Active event limit reached (" + host.getMaxActiveEvents()
                    + "). " + (host.isVerifiedOrganiser()
                    ? "Close or delete an older event to publish a new one."
                    : "Apply for Verified Organiser certification to unlock up to 50 active official events."));
        }

        String cleanTitle = ValidationUtil.requireMaxLength(title, "Title", 140);
        String cleanDesc = ValidationUtil.requireMaxLength(description, "Description", 3000);
        String cleanCategory = ValidationUtil.normalizeCategory(category);
        String cleanIntent = ValidationUtil.normalizeIntent(communityIntent);
        String cleanVenue = ValidationUtil.requireMaxLength(venue, "Venue", 200);

        LocalDate parsedDate = ValidationUtil.requireValidDate(eventDate, "Event date");
        LocalTime parsedStart = ValidationUtil.requireValidTime(startTime, "Start time");
        LocalTime parsedEnd = ValidationUtil.requireValidTime(endTime, "End time");
        if (!parsedEnd.isAfter(parsedStart)) {
            throw new InvalidInputException("End time (" + endTime + ") must be after start time (" + startTime + ").");
        }

        String deadlineStr = (registrationDeadline == null || registrationDeadline.trim().isEmpty())
                ? eventDate.trim() : registrationDeadline.trim();
        LocalDate parsedDeadline = ValidationUtil.requireValidDate(deadlineStr, "Registration deadline");
        if (parsedDeadline.isAfter(parsedDate)) {
            throw new InvalidInputException("Registration deadline cannot be after the event date.");
        }

        if (capacity < 1 || capacity > host.getMaxEventCapacity()) {
            throw new InvalidInputException("Capacity must be between 1 and " + host.getMaxEventCapacity()
                    + " for your account tier (" + host.getRole() + ").");
        }

        // Determine event tier (COMMUNITY vs OFFICIAL)
        String tier;
        if (requestedTier == null || requestedTier.trim().isEmpty()) {
            tier = host.canPublishOfficialEvents() ? Event.TIER_OFFICIAL : Event.TIER_COMMUNITY;
        } else {
            String upper = requestedTier.trim().toUpperCase();
            if (Event.TIER_OFFICIAL.equals(upper)) {
                if (!host.canPublishOfficialEvents()) {
                    throw new UnauthorizedActionException(
                            "Only Verified Organisers can publish OFFICIAL events. Leave tier as COMMUNITY or apply for verification.");
                }
                tier = Event.TIER_OFFICIAL;
            } else if (Event.TIER_COMMUNITY.equals(upper)) {
                tier = Event.TIER_COMMUNITY;
            } else {
                throw new InvalidInputException("Invalid event tier: " + requestedTier + ". Use COMMUNITY or OFFICIAL.");
            }
        }

        String id = generateId();
        String now = LocalDateTime.now().format(ISO_FMT);
        String audience = (targetAudience == null || targetAudience.trim().isEmpty())
                ? "All UM Students" : targetAudience.trim();
        String regInfo = (registrationInfo == null || registrationInfo.trim().isEmpty())
                ? "Register directly through HappenU." : registrationInfo.trim();

        int priority = Event.TIER_OFFICIAL.equals(tier) ? host.getFeedPriorityBoost() : (host.isVerifiedOrganiser() ? 40 : 0);

        Event event = new Event(
                id, cleanTitle, cleanDesc, cleanCategory, cleanIntent, tier,
                parsedDate.toString(), parsedStart.toString(), parsedEnd.toString(),
                cleanVenue, audience, parsedDeadline.toString(), regInfo,
                capacity, 0, 0, host.getId(), host.getFullName(),
                host.isVerifiedOrganiser(), host.getOrganisationName(),
                priority, Event.STATUS_PUBLISHED, now, now
        );

        ensureCapacity();
        events[eventCount++] = event;
        return event;
    }

    /**
     * Updates an existing event (partial update: null fields keep current values).
     * Permitted only for the event host or an Administrator.
     */
    public Event updateEvent(User actor, String eventId, String title, String description,
                             String category, String communityIntent, String eventDate,
                             String startTime, String endTime, String venue,
                             String targetAudience, String registrationDeadline,
                             String registrationInfo, Integer capacity, String status)
            throws EntityNotFoundException, UnauthorizedActionException, InvalidInputException {
        Event event = requireById(eventId);
        if (!event.getHostUserId().equals(actor.getId()) && !actor.canModerateAllEvents()) {
            throw new UnauthorizedActionException("Only the event host or an administrator can edit this event.");
        }

        if (title != null && !title.trim().isEmpty()) {
            event.setTitle(ValidationUtil.requireMaxLength(title, "Title", 140));
        }
        if (description != null && !description.trim().isEmpty()) {
            event.setDescription(ValidationUtil.requireMaxLength(description, "Description", 3000));
        }
        if (category != null && !category.trim().isEmpty()) {
            event.setCategory(ValidationUtil.normalizeCategory(category));
        }
        if (communityIntent != null && !communityIntent.trim().isEmpty()) {
            event.setCommunityIntent(ValidationUtil.normalizeIntent(communityIntent));
        }
        if (venue != null && !venue.trim().isEmpty()) {
            event.setVenue(ValidationUtil.requireMaxLength(venue, "Venue", 200));
        }
        if (targetAudience != null && !targetAudience.trim().isEmpty()) {
            event.setTargetAudience(targetAudience.trim());
        }
        if (registrationInfo != null && !registrationInfo.trim().isEmpty()) {
            event.setRegistrationInfo(registrationInfo.trim());
        }

        String newDate = (eventDate != null && !eventDate.trim().isEmpty()) ? eventDate.trim() : event.getEventDate();
        String newStart = (startTime != null && !startTime.trim().isEmpty()) ? startTime.trim() : event.getStartTime();
        String newEnd = (endTime != null && !endTime.trim().isEmpty()) ? endTime.trim() : event.getEndTime();
        String newDeadline = (registrationDeadline != null && !registrationDeadline.trim().isEmpty())
                ? registrationDeadline.trim() : event.getRegistrationDeadline();

        LocalDate parsedDate = ValidationUtil.requireValidDate(newDate, "Event date");
        LocalTime parsedStart = ValidationUtil.requireValidTime(newStart, "Start time");
        LocalTime parsedEnd = ValidationUtil.requireValidTime(newEnd, "End time");
        if (!parsedEnd.isAfter(parsedStart)) {
            throw new InvalidInputException("End time must be after start time.");
        }
        LocalDate parsedDeadline = ValidationUtil.requireValidDate(newDeadline, "Registration deadline");
        if (parsedDeadline.isAfter(parsedDate)) {
            throw new InvalidInputException("Registration deadline cannot be after the event date.");
        }

        event.setEventDate(parsedDate.toString());
        event.setStartTime(parsedStart.toString());
        event.setEndTime(parsedEnd.toString());
        event.setRegistrationDeadline(parsedDeadline.toString());

        if (capacity != null) {
            int maxAllowed = actor.canModerateAllEvents() ? 10000 : actor.getMaxEventCapacity();
            if (capacity < event.getRegisteredCount()) {
                throw new InvalidInputException("Capacity cannot be lower than current registered count ("
                        + event.getRegisteredCount() + ").");
            }
            if (capacity < 1 || capacity > maxAllowed) {
                throw new InvalidInputException("Capacity must be between 1 and " + maxAllowed + ".");
            }
            event.setCapacity(capacity);
        }

        if (status != null && !status.trim().isEmpty()) {
            String upper = status.trim().toUpperCase();
            if (!Event.STATUS_PUBLISHED.equals(upper)
                    && !Event.STATUS_CANCELLED.equals(upper)
                    && !Event.STATUS_REMOVED.equals(upper)) {
                throw new InvalidInputException("Invalid status. Allowed: PUBLISHED, CANCELLED, REMOVED.");
            }
            event.setStatus(upper);
        }

        event.setUpdatedAt(LocalDateTime.now().format(ISO_FMT));
        return event;
    }

    /**
     * Permanently deletes an event from the plain Event[] array using a shift-left loop.
     */
    public void deleteEvent(User actor, String eventId)
            throws EntityNotFoundException, UnauthorizedActionException {
        int index = findIndexById(eventId);
        if (index < 0) {
            throw new EntityNotFoundException("Event not found: " + eventId);
        }
        Event target = events[index];
        if (!target.getHostUserId().equals(actor.getId()) && !actor.canModerateAllEvents()) {
            throw new UnauthorizedActionException("Only the event host or an administrator can delete this event.");
        }
        for (int j = index; j < eventCount - 1; j++) {
            events[j] = events[j + 1];
        }
        events[--eventCount] = null;
    }

    public Event findById(String eventId) {
        if (eventId == null) {
            return null;
        }
        for (int i = 0; i < eventCount; i++) {
            if (events[i].getId().equals(eventId)) {
                return events[i];
            }
        }
        return null;
    }

    public Event requireById(String eventId) throws EntityNotFoundException {
        Event event = findById(eventId);
        if (event == null) {
            throw new EntityNotFoundException("Event not found: " + eventId);
        }
        return event;
    }

    /**
     * Discovers published events with optional multi-field filtering and manual array sorting.
     * sortBy options: "priority" (default - verified official events boosted), "popular", "recent", "date".
     */
    public Event[] discoverEvents(String keyword, String category, String intent,
                                  String tier, boolean verifiedOnly,
                                  String dateFrom, String dateTo, String sortBy,
                                  boolean includeNonPublished) {
        Event[] matched = new Event[eventCount];
        int matchCount = 0;
        String lowerKw = (keyword == null) ? "" : keyword.trim().toLowerCase();

        for (int i = 0; i < eventCount; i++) {
            Event e = events[i];
            if (!includeNonPublished && !Event.STATUS_PUBLISHED.equals(e.getStatus())) {
                continue;
            }
            if (!lowerKw.isEmpty()) {
                boolean hit = containsIgnoreCase(e.getTitle(), lowerKw)
                        || containsIgnoreCase(e.getDescription(), lowerKw)
                        || containsIgnoreCase(e.getVenue(), lowerKw)
                        || containsIgnoreCase(e.getHostDisplayName(), lowerKw)
                        || containsIgnoreCase(e.getHostOrganisation(), lowerKw)
                        || containsIgnoreCase(e.getCategory(), lowerKw)
                        || containsIgnoreCase(e.getCommunityIntent(), lowerKw);
                if (!hit) {
                    continue;
                }
            }
            if (category != null && !category.trim().isEmpty()
                    && !e.getCategory().equalsIgnoreCase(category.trim())) {
                continue;
            }
            if (intent != null && !intent.trim().isEmpty()
                    && !e.getCommunityIntent().equalsIgnoreCase(intent.trim())) {
                continue;
            }
            if (tier != null && !tier.trim().isEmpty()
                    && !e.getEventTier().equalsIgnoreCase(tier.trim())) {
                continue;
            }
            if (verifiedOnly && !e.isHostVerified()) {
                continue;
            }
            if (dateFrom != null && !dateFrom.trim().isEmpty()
                    && e.getEventDate().compareTo(dateFrom.trim()) < 0) {
                continue;
            }
            if (dateTo != null && !dateTo.trim().isEmpty()
                    && e.getEventDate().compareTo(dateTo.trim()) > 0) {
                continue;
            }
            matched[matchCount++] = e;
        }

        // Copy to exact-size array
        Event[] result = new Event[matchCount];
        for (int i = 0; i < matchCount; i++) {
            result[i] = matched[i];
        }

        // Manual insertion sort (no java.util.Collections / Arrays.sort)
        String mode = (sortBy == null || sortBy.trim().isEmpty()) ? "priority" : sortBy.trim().toLowerCase();
        for (int i = 1; i < result.length; i++) {
            Event key = result[i];
            int j = i - 1;
            while (j >= 0 && shouldComeBefore(key, result[j], mode)) {
                result[j + 1] = result[j];
                j--;
            }
            result[j + 1] = key;
        }
        return result;
    }

    public Event[] getEventsByHost(String hostUserId) {
        Event[] temp = new Event[eventCount];
        int count = 0;
        for (int i = 0; i < eventCount; i++) {
            if (events[i].getHostUserId().equals(hostUserId)) {
                temp[count++] = events[i];
            }
        }
        Event[] exact = new Event[count];
        for (int i = 0; i < count; i++) {
            exact[i] = temp[i];
        }
        return exact;
    }

    public Event[] getAllEvents() {
        Event[] copy = new Event[eventCount];
        for (int i = 0; i < eventCount; i++) {
            copy[i] = events[i];
        }
        return copy;
    }

    public int countActiveEventsByHost(String hostUserId) {
        int count = 0;
        for (int i = 0; i < eventCount; i++) {
            if (events[i].getHostUserId().equals(hostUserId)
                    && Event.STATUS_PUBLISHED.equals(events[i].getStatus())) {
                count++;
            }
        }
        return count;
    }

    /**
     * Synchronizes host verification status & priority boost across a user's existing events
     * when they become certified (or if verification is revoked).
     */
    public void syncHostVerification(User updatedHost) {
        for (int i = 0; i < eventCount; i++) {
            Event e = events[i];
            if (e.getHostUserId().equals(updatedHost.getId())) {
                e.setHostDisplayName(updatedHost.getFullName());
                e.setHostVerified(updatedHost.isVerifiedOrganiser());
                e.setHostOrganisation(updatedHost.getOrganisationName());
                if (updatedHost.isVerifiedOrganiser()) {
                    e.setPriorityScore(Event.TIER_OFFICIAL.equals(e.getEventTier())
                            ? updatedHost.getFeedPriorityBoost() : 40);
                } else {
                    e.setEventTier(Event.TIER_COMMUNITY);
                    e.setPriorityScore(0);
                }
            }
        }
    }

    private boolean shouldComeBefore(Event a, Event b, String mode) {
        if ("popular".equals(mode)) {
            int scoreA = (a.getRegisteredCount() * 5) + a.getViewCount();
            int scoreB = (b.getRegisteredCount() * 5) + b.getViewCount();
            if (scoreA != scoreB) {
                return scoreA > scoreB;
            }
            return a.getEventDate().compareTo(b.getEventDate()) < 0;
        }
        if ("recent".equals(mode)) {
            return a.getCreatedAt().compareTo(b.getCreatedAt()) > 0;
        }
        if ("date".equals(mode)) {
            int cmp = a.getEventDate().compareTo(b.getEventDate());
            if (cmp != 0) {
                return cmp < 0;
            }
            return a.getStartTime().compareTo(b.getStartTime()) < 0;
        }
        // Default "priority": verified authority boost + engagement, tie-break by soonest date
        int rankA = a.computeDiscoverRank();
        int rankB = b.computeDiscoverRank();
        if (rankA != rankB) {
            return rankA > rankB;
        }
        return a.getEventDate().compareTo(b.getEventDate()) < 0;
    }

    private boolean containsIgnoreCase(String haystack, String lowerNeedle) {
        return haystack != null && haystack.toLowerCase().contains(lowerNeedle);
    }

    private int findIndexById(String eventId) {
        for (int i = 0; i < eventCount; i++) {
            if (events[i].getId().equals(eventId)) {
                return i;
            }
        }
        return -1;
    }

    private void ensureCapacity() {
        if (eventCount == events.length) {
            Event[] bigger = new Event[events.length * 2];
            for (int i = 0; i < eventCount; i++) {
                bigger[i] = events[i];
            }
            events = bigger;
        }
    }

    private String generateId() {
        return String.format("E%04d", nextSequence++);
    }

    private void updateSequenceFromId(String id) {
        if (id != null && id.startsWith("E") && id.length() > 1) {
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
