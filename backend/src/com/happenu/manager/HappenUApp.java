package com.happenu.manager;

import com.happenu.ai.AIHelper;
import com.happenu.ai.AIResult;
import com.happenu.ai.AnnouncementParser;
import com.happenu.ai.CategoryClassifier;
import com.happenu.ai.EventRecommendation;
import com.happenu.ai.EventSafetyGuard;
import com.happenu.ai.EventSummariser;
import com.happenu.ai.ImpactReportGenerator;
import com.happenu.ai.OrganiserAssessor;
import com.happenu.exception.AIServiceException;
import com.happenu.exception.AuthenticationException;
import com.happenu.exception.DataPersistenceException;
import com.happenu.exception.DuplicateRegistrationException;
import com.happenu.exception.EntityNotFoundException;
import com.happenu.exception.EventFullException;
import com.happenu.exception.InvalidInputException;
import com.happenu.exception.RateLimitExceededException;
import com.happenu.exception.RegistrationClosedException;
import com.happenu.exception.ScheduleConflictException;
import com.happenu.exception.UnauthorizedActionException;
import com.happenu.model.AdminUser;
import com.happenu.model.Event;
import com.happenu.model.Favourite;
import com.happenu.model.Notification;
import com.happenu.model.OrganiserApplication;
import com.happenu.model.Registration;
import com.happenu.model.Session;
import com.happenu.model.StudentUser;
import com.happenu.model.User;
import com.happenu.model.UserInteraction;
import com.happenu.model.WaitlistEntry;
import com.happenu.storage.FileManager;
import com.happenu.storage.SeedDataLoader;
import com.happenu.util.CalendarUtil;
import com.happenu.util.JsonUtil;
import com.happenu.util.RateLimiter;

/**
 * Central application facade wiring all plain-array managers, atomic .txt persistence,
 * login rate limiting, FIFO waitlist auto-promotion, check-in pass codes, community safety
 * flagging, and all 7 AI features (all routed through AIHelper.ask).
 */
public class HappenUApp {
    private final FileManager fileManager;
    private final UserManager userManager;
    private final SessionManager sessionManager;
    private final EventManager eventManager;
    private final RegistrationManager registrationManager;
    private final FavouriteManager favouriteManager;
    private final OrganiserApplicationManager applicationManager;
    private final InteractionManager interactionManager;
    private final WaitlistManager waitlistManager;
    private final NotificationManager notificationManager;
    private final FlagManager flagManager;
    private final ActivityLogManager activityLogManager;
    private final RateLimiter loginRateLimiter;

    private final EventSummariser eventSummariser;
    private final EventRecommendation eventRecommendation;
    private final CategoryClassifier categoryClassifier;
    private final OrganiserAssessor organiserAssessor;
    private final ImpactReportGenerator impactReportGenerator;
    private final AnnouncementParser announcementParser;
    private final EventSafetyGuard eventSafetyGuard;

    public HappenUApp(String dataDirPath, String reportsDirPath, String configFilePath)
            throws DataPersistenceException {
        AIHelper.setConfigPath(configFilePath);
        this.fileManager = new FileManager(dataDirPath, reportsDirPath);
        this.userManager = new UserManager();
        this.sessionManager = new SessionManager();
        this.eventManager = new EventManager();
        this.registrationManager = new RegistrationManager();
        this.favouriteManager = new FavouriteManager();
        this.applicationManager = new OrganiserApplicationManager();
        this.interactionManager = new InteractionManager();
        this.waitlistManager = new WaitlistManager();
        this.notificationManager = new NotificationManager();
        this.flagManager = new FlagManager();
        this.activityLogManager = new ActivityLogManager();
        this.loginRateLimiter = new RateLimiter(10, 5L * 60L * 1000L); // max 10 failed logins per 5 min

        this.eventSummariser = new EventSummariser(fileManager);
        this.eventRecommendation = new EventRecommendation(fileManager, interactionManager, registrationManager);
        this.categoryClassifier = new CategoryClassifier(fileManager);
        this.organiserAssessor = new OrganiserAssessor(fileManager);
        this.impactReportGenerator = new ImpactReportGenerator(fileManager, registrationManager, waitlistManager);
        this.announcementParser = new AnnouncementParser(fileManager);
        this.eventSafetyGuard = new EventSafetyGuard(fileManager);

        loadOrSeed();
    }

    private void loadOrSeed() throws DataPersistenceException {
        if (fileManager.hasExistingData()) {
            fileManager.loadUsers(userManager);
            fileManager.loadEvents(eventManager);
            fileManager.loadRegistrations(registrationManager);
            fileManager.loadFavourites(favouriteManager);
            fileManager.loadApplications(applicationManager);
            fileManager.loadInteractions(interactionManager);
            fileManager.loadWaitlist(waitlistManager);
            fileManager.loadNotifications(notificationManager);
            fileManager.loadFlags(flagManager);
            fileManager.loadActivityLogs(activityLogManager);
            registrationManager.syncCountsWithEvents(eventManager);
        } else {
            SeedDataLoader.seedIfEmpty(
                    userManager, eventManager, registrationManager,
                    favouriteManager, applicationManager, interactionManager
            );
            activityLogManager.record("ORGANISER_APPLICATION_SUBMITTED", "APPLICATION", "A0001",
                    "UM Debate & Public Speaking Union (Nur Aisyah Rahman)", "Nur Aisyah Rahman",
                    "Submitted optional Verified Organiser certification application.");
            saveAll();
        }
    }

    public synchronized void saveAll() throws DataPersistenceException {
        fileManager.saveUsers(userManager.getAllUsers());
        fileManager.saveEvents(eventManager.getAllEvents());
        fileManager.saveRegistrations(registrationManager.getAllRegistrations());
        fileManager.saveFavourites(favouriteManager.getAllFavourites());
        fileManager.saveApplications(applicationManager.getAllApplications());
        fileManager.saveInteractions(interactionManager.getAllInteractions());
        fileManager.saveWaitlist(waitlistManager.getAllEntries());
        fileManager.saveNotifications(notificationManager.getAllNotifications());
        fileManager.saveFlags(flagManager.getAllFlags());
        fileManager.saveActivityLogs(activityLogManager.getAllChronological());
    }

    // --- Accessors ---

    public FileManager getFileManager() { return fileManager; }
    public UserManager getUserManager() { return userManager; }
    public SessionManager getSessionManager() { return sessionManager; }
    public EventManager getEventManager() { return eventManager; }
    public RegistrationManager getRegistrationManager() { return registrationManager; }
    public FavouriteManager getFavouriteManager() { return favouriteManager; }
    public OrganiserApplicationManager getApplicationManager() { return applicationManager; }
    public InteractionManager getInteractionManager() { return interactionManager; }
    public WaitlistManager getWaitlistManager() { return waitlistManager; }
    public NotificationManager getNotificationManager() { return notificationManager; }
    public FlagManager getFlagManager() { return flagManager; }
    public ActivityLogManager getActivityLogManager() { return activityLogManager; }

    // --- Authentication & Users ---

    public synchronized Session registerStudentAndLogin(String fullName, String email, String password,
                                                        String faculty, String interests)
            throws InvalidInputException, DataPersistenceException {
        StudentUser student = userManager.registerStudent(fullName, email, password, faculty, interests);
        notificationManager.notifyUser(student.getId(), "WELCOME",
                "Welcome to HappenU!",
                "You can discover UM events, register with pass codes, and publish open community posts right away.");
        fileManager.saveUsers(userManager.getAllUsers());
        fileManager.saveNotifications(notificationManager.getAllNotifications());
        return sessionManager.createSession(student.getId());
    }

    public synchronized Session login(String email, String password)
            throws AuthenticationException, InvalidInputException, RateLimitExceededException {
        String key = (email == null) ? "" : email.trim().toLowerCase();
        loginRateLimiter.checkAllowed(key);
        try {
            User user = userManager.authenticate(email, password);
            loginRateLimiter.reset(key);
            return sessionManager.createSession(user.getId());
        } catch (AuthenticationException e) {
            loginRateLimiter.recordFailure(key);
            throw e;
        }
    }

    public synchronized void logout(String token) {
        sessionManager.revokeToken(token);
    }

    public synchronized User requireAuthenticatedUser(String token) throws AuthenticationException {
        String userId = sessionManager.requireUserId(token);
        User user = userManager.findById(userId);
        if (user == null || !user.isActive()) {
            throw new AuthenticationException("Session user is no longer active.");
        }
        return user;
    }

    public synchronized User findOptionalUser(String token) {
        String userId = sessionManager.findUserIdOptional(token);
        if (userId == null) return null;
        User user = userManager.findById(userId);
        return (user != null && user.isActive()) ? user : null;
    }

    public synchronized User updateProfile(User actor, String fullName, String faculty, String interests)
            throws InvalidInputException, DataPersistenceException {
        User updated = userManager.updateProfile(actor, fullName, faculty, interests);
        eventManager.syncHostVerification(updated);
        fileManager.saveUsers(userManager.getAllUsers());
        fileManager.saveEvents(eventManager.getAllEvents());
        return updated;
    }

    // --- Events (Open Community + Verified Official) ---

    public synchronized Event[] discoverEvents(User optionalUser, String keyword, String category,
                                               String intent, String tier, boolean verifiedOnly,
                                               String dateFrom, String dateTo, String sortBy)
            throws DataPersistenceException {
        Event[] results = eventManager.discoverEvents(
                keyword, category, intent, tier, verifiedOnly, dateFrom, dateTo, sortBy, false
        );
        if (optionalUser != null && keyword != null && !keyword.trim().isEmpty()) {
            interactionManager.record(optionalUser.getId(), UserInteraction.TYPE_SEARCH, "",
                    category == null ? "" : category, keyword.trim());
            fileManager.saveInteractions(interactionManager.getAllInteractions());
        }
        return results;
    }

    public synchronized Event viewEvent(User optionalUser, String eventId)
            throws EntityNotFoundException, DataPersistenceException {
        Event event = eventManager.requireById(eventId);
        event.incrementViewCount();
        fileManager.saveEvents(eventManager.getAllEvents());
        if (optionalUser != null) {
            interactionManager.record(optionalUser.getId(), UserInteraction.TYPE_VIEW,
                    event.getId(), event.getCategory(), event.getTitle());
            fileManager.saveInteractions(interactionManager.getAllInteractions());
        }
        return event;
    }

    public synchronized Event createEvent(User host, String title, String description, String category,
                                          String communityIntent, String requestedTier, String eventDate,
                                          String startTime, String endTime, String venue,
                                          String targetAudience, String registrationDeadline,
                                          String registrationInfo, int capacity)
            throws InvalidInputException, UnauthorizedActionException, DataPersistenceException {
        Event created = eventManager.createEvent(
                host, title, description, category, communityIntent, requestedTier,
                eventDate, startTime, endTime, venue, targetAudience,
                registrationDeadline, registrationInfo, capacity
        );
        // Instant non-blocking baseline safety screening on publish (deep AI scan also available on demand)
        applyInstantBaselineSafety(created);
        activityLogManager.record("EVENT_CREATED", "EVENT", created.getId(), created.getTitle(),
                host.getFullName(), "Published " + created.getEventTier() + " event \"" + created.getTitle() + "\".");
        fileManager.saveEvents(eventManager.getAllEvents());
        fileManager.saveActivityLogs(activityLogManager.getAllChronological());
        return created;
    }

    public synchronized Event updateEvent(User actor, String eventId, String title, String description,
                                          String category, String communityIntent, String eventDate,
                                          String startTime, String endTime, String venue,
                                          String targetAudience, String registrationDeadline,
                                          String registrationInfo, Integer capacity, String status)
            throws EntityNotFoundException, UnauthorizedActionException,
                   InvalidInputException, DataPersistenceException {
        Event updated = eventManager.updateEvent(
                actor, eventId, title, description, category, communityIntent,
                eventDate, startTime, endTime, venue, targetAudience,
                registrationDeadline, registrationInfo, capacity, status
        );
        String action = Event.STATUS_CANCELLED.equals(updated.getStatus()) ? "EVENT_CANCELLED" : "EVENT_UPDATED";
        activityLogManager.record(action, "EVENT", updated.getId(), updated.getTitle(),
                actor.getFullName(), action + ": \"" + updated.getTitle() + "\" (" + updated.getStatus() + ").");
        fileManager.saveEvents(eventManager.getAllEvents());
        fileManager.saveActivityLogs(activityLogManager.getAllChronological());
        return updated;
    }

    public synchronized void deleteEvent(User actor, String eventId)
            throws EntityNotFoundException, UnauthorizedActionException, DataPersistenceException {
        eventManager.deleteEvent(actor, eventId);
        fileManager.saveEvents(eventManager.getAllEvents());
    }

    public synchronized String generateEventIcs(String eventId) throws EntityNotFoundException {
        Event event = eventManager.requireById(eventId);
        return CalendarUtil.generateIcs(event);
    }

    // --- Registrations, Check-In Pass Codes, Waitlist Auto-Promotion & Favourites ---

    public synchronized Registration registerForEvent(User student, String eventId, String note)
            throws EntityNotFoundException, RegistrationClosedException, DuplicateRegistrationException,
                   EventFullException, ScheduleConflictException, DataPersistenceException {
        Event target = eventManager.requireById(eventId);
        Registration reg = registrationManager.register(student, target, eventManager, note);
        interactionManager.record(student.getId(), UserInteraction.TYPE_REGISTER,
                target.getId(), target.getCategory(), target.getTitle());
        fileManager.saveRegistrations(registrationManager.getAllRegistrations());
        fileManager.saveEvents(eventManager.getAllEvents());
        fileManager.saveInteractions(interactionManager.getAllInteractions());
        return reg;
    }

    /**
     * Cancels a registration AND automatically promotes the #1 student on the FIFO waitlist
     * into the freed seat (sending them an in-app notification with their Check-In Pass Code).
     */
    public synchronized CancelResult cancelRegistration(User actor, String eventId)
            throws EntityNotFoundException, DataPersistenceException {
        Registration cancelled = registrationManager.cancelRegistration(actor, eventId, eventManager);
        return promoteAfterCancel(cancelled, eventId);
    }

    public synchronized CancelResult cancelRegistrationById(User actor, String registrationId)
            throws EntityNotFoundException, DataPersistenceException {
        Registration[] mine = registrationManager.getRegistrationsByUser(actor.getId(), true);
        Registration target = null;
        for (int i = 0; i < mine.length; i++) {
            if (mine[i].getId().equals(registrationId)) {
                target = mine[i];
                break;
            }
        }
        if (target == null) {
            throw new EntityNotFoundException("Active registration not found: " + registrationId);
        }
        Registration cancelled = registrationManager.cancelRegistration(actor, target.getEventId(), eventManager);
        return promoteAfterCancel(cancelled, target.getEventId());
    }

    private CancelResult promoteAfterCancel(Registration cancelled, String eventId) throws DataPersistenceException {
        Event event = eventManager.findById(eventId);
        Registration promoted = null;

        if (event != null && Event.STATUS_PUBLISHED.equals(event.getStatus()) && event.getRemainingSeats() > 0) {
            WaitlistEntry next = waitlistManager.popNextForEvent(eventId);
            while (next != null) {
                User waitingUser = userManager.findById(next.getUserId());
                if (waitingUser != null && waitingUser.isActive()) {
                    try {
                        promoted = registrationManager.register(waitingUser, event, eventManager, next.getNote());
                        interactionManager.record(waitingUser.getId(), UserInteraction.TYPE_REGISTER,
                                event.getId(), event.getCategory(), event.getTitle());
                        notificationManager.notifyUser(
                                waitingUser.getId(), "WAITLIST_PROMOTED",
                                "Seat Opened: " + event.getTitle(),
                                "You have been automatically promoted from the waitlist! Your Check-In Pass Code is "
                                        + promoted.getCheckInCode() + "."
                        );
                        break;
                    } catch (Exception skipReason) {
                        notificationManager.notifyUser(
                                waitingUser.getId(), "WAITLIST_SKIPPED",
                                "Waitlist Spot Skipped: " + event.getTitle(),
                                "A seat opened, but auto-registration could not complete: " + skipReason.getMessage()
                        );
                    }
                }
                next = waitlistManager.popNextForEvent(eventId);
            }
        }

        fileManager.saveRegistrations(registrationManager.getAllRegistrations());
        fileManager.saveEvents(eventManager.getAllEvents());
        fileManager.saveWaitlist(waitlistManager.getAllEntries());
        fileManager.saveNotifications(notificationManager.getAllNotifications());
        fileManager.saveInteractions(interactionManager.getAllInteractions());
        return new CancelResult(cancelled, promoted);
    }

    public synchronized Registration checkInAttendee(User actor, String eventId, String checkInCode)
            throws EntityNotFoundException, UnauthorizedActionException,
                   InvalidInputException, DataPersistenceException {
        Event event = eventManager.requireById(eventId);
        Registration checkedIn = registrationManager.checkInByCode(actor, event, checkInCode);
        fileManager.saveRegistrations(registrationManager.getAllRegistrations());
        return checkedIn;
    }

    public synchronized WaitlistEntry joinWaitlist(User student, String eventId, String note)
            throws EntityNotFoundException, RegistrationClosedException,
                   InvalidInputException, DataPersistenceException {
        Event event = eventManager.requireById(eventId);
        WaitlistEntry entry = waitlistManager.joinWaitlist(student, event, registrationManager, note);
        fileManager.saveWaitlist(waitlistManager.getAllEntries());
        return entry;
    }

    public synchronized void leaveWaitlist(User student, String eventId)
            throws EntityNotFoundException, DataPersistenceException {
        waitlistManager.leaveWaitlist(student.getId(), eventId);
        fileManager.saveWaitlist(waitlistManager.getAllEntries());
    }

    public synchronized Favourite addFavourite(User user, String eventId)
            throws EntityNotFoundException, DataPersistenceException {
        Event event = eventManager.requireById(eventId);
        Favourite fav = favouriteManager.addFavourite(user.getId(), event.getId());
        interactionManager.record(user.getId(), UserInteraction.TYPE_FAVOURITE,
                event.getId(), event.getCategory(), event.getTitle());
        fileManager.saveFavourites(favouriteManager.getAllFavourites());
        fileManager.saveInteractions(interactionManager.getAllInteractions());
        return fav;
    }

    public synchronized void removeFavourite(User user, String eventId)
            throws EntityNotFoundException, DataPersistenceException {
        favouriteManager.removeFavourite(user.getId(), eventId);
        fileManager.saveFavourites(favouriteManager.getAllFavourites());
    }

    public synchronized Notification markNotificationRead(User user, String notificationId)
            throws EntityNotFoundException, DataPersistenceException {
        Notification n = notificationManager.markRead(user.getId(), notificationId);
        fileManager.saveNotifications(notificationManager.getAllNotifications());
        return n;
    }

    // --- Community Flagging & Admin Moderation ---

    public synchronized boolean flagEvent(User reporter, String eventId, String reason)
            throws EntityNotFoundException, InvalidInputException, DataPersistenceException {
        Event event = eventManager.requireById(eventId);
        boolean quarantined = flagManager.flagEvent(reporter, event, reason);
        if (quarantined) {
            notificationManager.notifyUser(
                    event.getHostUserId(), "EVENT_QUARANTINED",
                    "Event Under Review: " + event.getTitle(),
                    "Your community post received " + FlagManager.AUTO_QUARANTINE_THRESHOLD
                            + " community reports and is temporarily hidden pending Admin review."
            );
            User[] allUsers = userManager.getAllUsers();
            for (int i = 0; i < allUsers.length; i++) {
                if (allUsers[i] instanceof AdminUser) {
                    notificationManager.notifyUser(
                            allUsers[i].getId(), "MODERATION_ALERT",
                            "Auto-Quarantined Event: " + event.getId(),
                            "Unverified event \"" + event.getTitle() + "\" reached 3 community flags and requires review."
                    );
                }
            }
        }
        fileManager.saveFlags(flagManager.getAllFlags());
        fileManager.saveEvents(eventManager.getAllEvents());
        fileManager.saveNotifications(notificationManager.getAllNotifications());
        return quarantined;
    }

    public synchronized Event resolveEventFlags(User admin, String eventId, boolean restorePublished, String note)
            throws UnauthorizedActionException, EntityNotFoundException, DataPersistenceException {
        if (!admin.canModerateAllEvents()) {
            throw new UnauthorizedActionException("Only administrators can resolve moderation flags.");
        }
        Event event = eventManager.requireById(eventId);
        if (restorePublished) {
            flagManager.clearFlagsForEvent(event);
            event.setStatus(Event.STATUS_PUBLISHED);
            event.setSafetyStatus(Event.SAFETY_SAFE);
            notificationManager.notifyUser(event.getHostUserId(), "MODERATION_CLEARED",
                    "Event Restored: " + event.getTitle(),
                    "An administrator cleared community reports and restored your event. " + (note == null ? "" : note));
        } else {
            event.setStatus(Event.STATUS_REMOVED);
            notificationManager.notifyUser(event.getHostUserId(), "EVENT_REMOVED",
                    "Event Removed by Admin: " + event.getTitle(),
                    "An administrator removed this event following safety review. " + (note == null ? "" : note));
        }
        fileManager.saveFlags(flagManager.getAllFlags());
        fileManager.saveEvents(eventManager.getAllEvents());
        fileManager.saveNotifications(notificationManager.getAllNotifications());
        return event;
    }

    // --- Optional Verified Organiser Certification & Admin Operations ---

    public synchronized OrganiserApplication applyForVerification(User applicant, String orgName,
                                                                  String roleInOrg, String verificationRef,
                                                                  String pastTrackRecord, String proofLink,
                                                                  String statement)
            throws InvalidInputException, DataPersistenceException {
        OrganiserApplication app = applicationManager.submitApplication(
                applicant, orgName, roleInOrg, verificationRef, pastTrackRecord, proofLink, statement
        );
        activityLogManager.record("ORGANISER_APPLICATION_SUBMITTED", "APPLICATION", app.getId(),
                app.getOrganisationName() + " (" + app.getApplicantName() + ")", app.getApplicantName(),
                "Submitted Verified Organiser application for " + app.getOrganisationName() + ".");
        fileManager.saveApplications(applicationManager.getAllApplications());
        fileManager.saveUsers(userManager.getAllUsers());
        fileManager.saveActivityLogs(activityLogManager.getAllChronological());
        return app;
    }

    public synchronized OrganiserApplication reviewOrganiserApplication(User admin, String appId,
                                                                        boolean approve, String adminNotes)
            throws UnauthorizedActionException, EntityNotFoundException,
                   InvalidInputException, DataPersistenceException {
        OrganiserApplication reviewed = applicationManager.reviewApplication(
                admin, appId, approve, adminNotes, userManager, eventManager
        );
        notificationManager.notifyUser(
                reviewed.getUserId(),
                approve ? "VERIFICATION_APPROVED" : "VERIFICATION_REJECTED",
                approve ? "Verified Organiser Certified!" : "Verification Application Update",
                approve ? ("Congratulations! " + reviewed.getOrganisationName()
                        + " is now a Verified UM Organiser with priority feed boost and OFFICIAL event tier.")
                        : ("Your application for " + reviewed.getOrganisationName()
                        + " was not approved yet. You can continue posting open community events. Notes: "
                        + reviewed.getAdminNotes())
        );
        activityLogManager.record(
                approve ? "ORGANISER_APPLICATION_APPROVED" : "ORGANISER_APPLICATION_REJECTED",
                "APPLICATION", reviewed.getId(),
                reviewed.getOrganisationName() + " (" + reviewed.getApplicantName() + ")",
                admin.getFullName(),
                (approve ? "Approved" : "Rejected") + " organiser application for " + reviewed.getOrganisationName() + "."
        );
        fileManager.saveApplications(applicationManager.getAllApplications());
        fileManager.saveUsers(userManager.getAllUsers());
        fileManager.saveEvents(eventManager.getAllEvents());
        fileManager.saveNotifications(notificationManager.getAllNotifications());
        fileManager.saveActivityLogs(activityLogManager.getAllChronological());
        return reviewed;
    }

    public synchronized StudentUser revokeUserVerification(User admin, String targetUserId)
            throws UnauthorizedActionException, EntityNotFoundException,
                   InvalidInputException, DataPersistenceException {
        StudentUser downgraded = userManager.revokeVerification(admin, targetUserId);
        eventManager.syncHostVerification(downgraded);
        notificationManager.notifyUser(targetUserId, "VERIFICATION_REVOKED",
                "Verified Organiser Badge Revoked",
                "Your account has returned to normal UM Community Member status. You may still publish community events.");
        fileManager.saveUsers(userManager.getAllUsers());
        fileManager.saveEvents(eventManager.getAllEvents());
        fileManager.saveNotifications(notificationManager.getAllNotifications());
        return downgraded;
    }

    public synchronized User setUserActive(User admin, String targetUserId, boolean active)
            throws UnauthorizedActionException, EntityNotFoundException,
                   InvalidInputException, DataPersistenceException {
        User updated = userManager.setAccountActive(admin, targetUserId, active);
        if (!active) {
            sessionManager.revokeAllForUser(targetUserId);
        }
        activityLogManager.record(
                active ? "USER_REACTIVATED" : "USER_SUSPENDED",
                "USER", updated.getId(), updated.getFullName() + " (" + updated.getEmail() + ")",
                admin.getFullName(), (active ? "Reactivated" : "Suspended") + " user account."
        );
        fileManager.saveUsers(userManager.getAllUsers());
        fileManager.saveActivityLogs(activityLogManager.getAllChronological());
        return updated;
    }

    // --- All 7 AI Features (Routed via AIHelper.ask; network calls run OUTSIDE synchronized lock!) ---

    public AIResult summariseEvent(String eventId, User optionalUser, boolean strictMode)
            throws EntityNotFoundException, AIServiceException, DataPersistenceException {
        Event event;
        synchronized (this) {
            event = eventManager.requireById(eventId);
        }
        String uid = optionalUser == null ? "VISITOR" : optionalUser.getId();
        return eventSummariser.summarise(event, uid, strictMode);
    }

    public AIResult recommendEvents(User student, String extraInterests, boolean strictMode)
            throws AIServiceException, DataPersistenceException {
        Event[] snapshot;
        synchronized (this) {
            snapshot = eventManager.getAllEvents();
        }
        return eventRecommendation.recommend(student, snapshot, extraInterests, strictMode);
    }

    public AIResult classifyEventDraft(User actor, String title, String description, boolean strictMode)
            throws InvalidInputException, AIServiceException, DataPersistenceException {
        if ((title == null || title.trim().isEmpty()) && (description == null || description.trim().isEmpty())) {
            throw new InvalidInputException("Provide a title or description to classify.");
        }
        return categoryClassifier.classify(title, description, actor.getId(), strictMode);
    }

    public AnnouncementParser.ParsedAnnouncementResult parseRawAnnouncement(User actor, String rawText, boolean strictMode)
            throws InvalidInputException, AIServiceException, DataPersistenceException {
        if (rawText == null || rawText.trim().length() < 10) {
            throw new InvalidInputException("Paste at least 10 characters of an event announcement to parse.");
        }
        return announcementParser.parse(rawText.trim(), actor.getId(), strictMode);
    }

    public EventSafetyGuard.SafetyScanResult scanEventSafety(String eventId, User optionalUser, boolean strictMode)
            throws EntityNotFoundException, AIServiceException, DataPersistenceException {
        Event event;
        synchronized (this) {
            event = eventManager.requireById(eventId);
        }
        String uid = optionalUser == null ? "VISITOR" : optionalUser.getId();
        EventSafetyGuard.SafetyScanResult result = eventSafetyGuard.scanEvent(event, uid, strictMode);
        synchronized (this) {
            fileManager.saveEvents(eventManager.getAllEvents());
        }
        return result;
    }

    public AIResult assessOrganiserApplication(User admin, String appId, boolean strictMode)
            throws UnauthorizedActionException, EntityNotFoundException,
                   AIServiceException, DataPersistenceException {
        OrganiserApplication app;
        synchronized (this) {
            if (!admin.canReviewApplications()) {
                throw new UnauthorizedActionException("Only administrators can run AI organiser assessments.");
            }
            app = applicationManager.requireById(appId);
        }
        AIResult result = organiserAssessor.assess(app, admin.getId(), strictMode);
        synchronized (this) {
            fileManager.saveApplications(applicationManager.getAllApplications());
        }
        return result;
    }

    public AIResult generateImpactReport(User actor, boolean strictMode)
            throws UnauthorizedActionException, AIServiceException, DataPersistenceException {
        Event[] scoped;
        String scopeLabel;
        synchronized (this) {
            if (!actor.canExportImpactReports()) {
                throw new UnauthorizedActionException(
                        "Only Verified Organisers and Administrators can generate Community Impact Reports.");
            }
            scoped = actor.canModerateAllEvents()
                    ? eventManager.getAllEvents()
                    : eventManager.getEventsByHost(actor.getId());
            scopeLabel = actor.canModerateAllEvents()
                    ? "Platform-Wide UM Campus Activity"
                    : "Organiser Portfolio - " + actor.getOrganisationName();
        }
        return impactReportGenerator.generateReport(actor, scoped, scopeLabel, strictMode);
    }

    // --- Reputation & Platform Stats ---

    public synchronized String computeHostReputationJson(String userId) throws EntityNotFoundException {
        User user = userManager.requireById(userId);
        Event[] hosted = eventManager.getEventsByHost(userId);
        int totalRegs = 0, totalCheckIns = 0, totalFlags = 0, publishedCount = 0;
        for (int i = 0; i < hosted.length; i++) {
            if (Event.STATUS_PUBLISHED.equals(hosted[i].getStatus())) publishedCount++;
            totalRegs += hosted[i].getRegisteredCount();
            totalCheckIns += registrationManager.countCheckedInForEvent(hosted[i].getId());
            totalFlags += hosted[i].getFlagCount();
        }

        int score = 50;
        if (user.isVerifiedOrganiser()) score += 30;
        score += Math.min(10, publishedCount * 2);
        score += Math.min(10, totalCheckIns * 2);
        score -= (totalFlags * 15);
        if (score < 0) score = 0;
        if (score > 100) score = 100;

        StringBuilder sb = new StringBuilder("{");
        sb.append("\"userId\":").append(JsonUtil.quote(user.getId()));
        sb.append(",\"fullName\":").append(JsonUtil.quote(user.getFullName()));
        sb.append(",\"role\":").append(JsonUtil.quote(user.getRole()));
        sb.append(",\"badgeLabel\":").append(JsonUtil.quote(user.getBadgeLabel()));
        sb.append(",\"isVerifiedOrganiser\":").append(user.isVerifiedOrganiser());
        sb.append(",\"organisationName\":").append(JsonUtil.quote(user.getOrganisationName()));
        sb.append(",\"trustScore\":").append(score);
        sb.append(",\"hostedEvents\":").append(hosted.length);
        sb.append(",\"publishedEvents\":").append(publishedCount);
        sb.append(",\"totalRegistrations\":").append(totalRegs);
        sb.append(",\"verifiedCheckIns\":").append(totalCheckIns);
        sb.append(",\"communityFlags\":").append(totalFlags);
        sb.append('}');
        return sb.toString();
    }

    public synchronized String getPlatformStatsJson() {
        Event[] allEvents = eventManager.getAllEvents();
        int published = 0, underReview = 0, official = 0, community = 0;
        int totalRegs = 0, totalCheckIns = 0, totalViews = 0;
        for (int i = 0; i < allEvents.length; i++) {
            if (Event.STATUS_UNDER_REVIEW.equals(allEvents[i].getStatus())) underReview++;
            if (Event.STATUS_PUBLISHED.equals(allEvents[i].getStatus())) {
                published++;
                if (Event.TIER_OFFICIAL.equals(allEvents[i].getEventTier())) official++;
                else community++;
                totalRegs += allEvents[i].getRegisteredCount();
                totalCheckIns += registrationManager.countCheckedInForEvent(allEvents[i].getId());
                totalViews += allEvents[i].getViewCount();
            }
        }
        int pendingApps = applicationManager.getApplications(OrganiserApplication.STATUS_PENDING).length;

        StringBuilder sb = new StringBuilder("{");
        sb.append("\"totalUsers\":").append(userManager.getUserCount());
        sb.append(",\"verifiedOrganisers\":").append(userManager.countByRole("VERIFIED_ORGANISER"));
        sb.append(",\"students\":").append(userManager.countByRole("STUDENT"));
        sb.append(",\"publishedEvents\":").append(published);
        sb.append(",\"underReviewEvents\":").append(underReview);
        sb.append(",\"officialEvents\":").append(official);
        sb.append(",\"communityEvents\":").append(community);
        sb.append(",\"activeRegistrations\":").append(totalRegs);
        sb.append(",\"verifiedCheckIns\":").append(totalCheckIns);
        sb.append(",\"waitlistTotal\":").append(waitlistManager.getEntryCount());
        sb.append(",\"totalViews\":").append(totalViews);
        sb.append(",\"pendingVerificationApplications\":").append(pendingApps);
        sb.append(",\"aiConfigured\":").append(AIHelper.isConfigured());
        sb.append(",\"sdgAlignment\":").append(JsonUtil.quote("SDG 11 (Sustainable Communities), SDG 4 (Quality Education), SDG 10 (Reduced Inequalities)"));
        sb.append('}');
        return sb.toString();
    }

    private void applyInstantBaselineSafety(Event event) {
        String text = (event.getTitle() + " " + event.getDescription() + " " + event.getRegistrationInfo()).toLowerCase();
        if (text.contains("personal account") || text.contains("guaranteed profit")
                || text.contains("crypto") || text.contains("bank transfer") || text.contains("send ic")) {
            event.setSafetyStatus(Event.SAFETY_HIGH_RISK);
            event.setSafetyNotes("Auto-flagged: contains high-risk payment/scam keywords. Run AI Safety Shield or verify with UM.");
        } else if ((text.contains("deposit") || text.contains("rm50") || text.contains("rm100")) && !event.isHostVerified()) {
            event.setSafetyStatus(Event.SAFETY_CAUTION);
            event.setSafetyNotes("Unverified community post mentions a fee/deposit. Confirm organiser identity before paying.");
        } else {
            event.setSafetyStatus(Event.SAFETY_SAFE);
            event.setSafetyNotes(event.isHostVerified()
                    ? "Verified UM Organiser posting."
                    : "Standard UM community posting.");
        }
    }

    public static class CancelResult {
        public final Registration cancelled;
        public final Registration promotedFromWaitlist;

        public CancelResult(Registration cancelled, Registration promotedFromWaitlist) {
            this.cancelled = cancelled;
            this.promotedFromWaitlist = promotedFromWaitlist;
        }
    }
}
