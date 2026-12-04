package com.happenu.manager;

import com.happenu.ai.AIHelper;
import com.happenu.ai.AIResult;
import com.happenu.ai.CategoryClassifier;
import com.happenu.ai.EventRecommendation;
import com.happenu.ai.EventSummariser;
import com.happenu.ai.ImpactReportGenerator;
import com.happenu.exception.AIServiceException;
import com.happenu.exception.AuthenticationException;
import com.happenu.exception.DataPersistenceException;
import com.happenu.exception.DuplicateRegistrationException;
import com.happenu.exception.EntityNotFoundException;
import com.happenu.exception.EventFullException;
import com.happenu.exception.InvalidInputException;
import com.happenu.exception.RegistrationClosedException;
import com.happenu.exception.ScheduleConflictException;
import com.happenu.exception.UnauthorizedActionException;
import com.happenu.ai.OrganiserAssessor;
import com.happenu.model.Event;
import com.happenu.model.Favourite;
import com.happenu.model.OrganiserApplication;
import com.happenu.model.Registration;
import com.happenu.model.Session;
import com.happenu.model.StudentUser;
import com.happenu.model.User;
import com.happenu.model.UserInteraction;
import com.happenu.storage.FileManager;
import com.happenu.storage.SeedDataLoader;
import com.happenu.util.JsonUtil;

/**
 * Central application facade wiring all managers, persistence (.txt files),
 * and AI services together. Shared identically by both HttpApiServer (web GUI)
 * and ConsoleApp (Scanner menu), guaranteeing synchronized state and zero duplicated logic.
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

    private final EventSummariser eventSummariser;
    private final EventRecommendation eventRecommendation;
    private final CategoryClassifier categoryClassifier;
    private final OrganiserAssessor organiserAssessor;
    private final ImpactReportGenerator impactReportGenerator;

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

        this.eventSummariser = new EventSummariser(fileManager);
        this.eventRecommendation = new EventRecommendation(fileManager, interactionManager, registrationManager);
        this.categoryClassifier = new CategoryClassifier(fileManager);
        this.organiserAssessor = new OrganiserAssessor(fileManager);
        this.impactReportGenerator = new ImpactReportGenerator(fileManager);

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
            registrationManager.syncCountsWithEvents(eventManager);
        } else {
            SeedDataLoader.seedIfEmpty(
                    userManager, eventManager, registrationManager,
                    favouriteManager, applicationManager, interactionManager
            );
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

    // --- Authentication & Users ---

    public synchronized Session registerStudentAndLogin(String fullName, String email, String password,
                                                        String faculty, String interests)
            throws InvalidInputException, DataPersistenceException {
        StudentUser student = userManager.registerStudent(fullName, email, password, faculty, interests);
        fileManager.saveUsers(userManager.getAllUsers());
        return sessionManager.createSession(student.getId());
    }

    public synchronized Session login(String email, String password)
            throws AuthenticationException, InvalidInputException {
        User user = userManager.authenticate(email, password);
        return sessionManager.createSession(user.getId());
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
        boolean includeAllStatuses = false;
        Event[] results = eventManager.discoverEvents(
                keyword, category, intent, tier, verifiedOnly, dateFrom, dateTo, sortBy, includeAllStatuses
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
        fileManager.saveEvents(eventManager.getAllEvents());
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
        fileManager.saveEvents(eventManager.getAllEvents());
        return updated;
    }

    public synchronized void deleteEvent(User actor, String eventId)
            throws EntityNotFoundException, UnauthorizedActionException, DataPersistenceException {
        eventManager.deleteEvent(actor, eventId);
        fileManager.saveEvents(eventManager.getAllEvents());
    }

    // --- Registrations & Favourites ---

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

    public synchronized Registration cancelRegistration(User actor, String eventId)
            throws EntityNotFoundException, DataPersistenceException {
        Registration reg = registrationManager.cancelRegistration(actor, eventId, eventManager);
        fileManager.saveRegistrations(registrationManager.getAllRegistrations());
        fileManager.saveEvents(eventManager.getAllEvents());
        return reg;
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

    // --- Optional Verified Organiser Certification & Admin Operations ---

    public synchronized OrganiserApplication applyForVerification(User applicant, String orgName,
                                                                  String roleInOrg, String verificationRef,
                                                                  String pastTrackRecord, String proofLink,
                                                                  String statement)
            throws InvalidInputException, DataPersistenceException {
        OrganiserApplication app = applicationManager.submitApplication(
                applicant, orgName, roleInOrg, verificationRef, pastTrackRecord, proofLink, statement
        );
        fileManager.saveApplications(applicationManager.getAllApplications());
        fileManager.saveUsers(userManager.getAllUsers());
        return app;
    }

    public synchronized OrganiserApplication reviewOrganiserApplication(User admin, String appId,
                                                                        boolean approve, String adminNotes)
            throws UnauthorizedActionException, EntityNotFoundException,
                   InvalidInputException, DataPersistenceException {
        OrganiserApplication reviewed = applicationManager.reviewApplication(
                admin, appId, approve, adminNotes, userManager, eventManager
        );
        fileManager.saveApplications(applicationManager.getAllApplications());
        fileManager.saveUsers(userManager.getAllUsers());
        fileManager.saveEvents(eventManager.getAllEvents());
        return reviewed;
    }

    public synchronized StudentUser revokeUserVerification(User admin, String targetUserId)
            throws UnauthorizedActionException, EntityNotFoundException,
                   InvalidInputException, DataPersistenceException {
        StudentUser downgraded = userManager.revokeVerification(admin, targetUserId);
        eventManager.syncHostVerification(downgraded);
        fileManager.saveUsers(userManager.getAllUsers());
        fileManager.saveEvents(eventManager.getAllEvents());
        return downgraded;
    }

    public synchronized User setUserActive(User admin, String targetUserId, boolean active)
            throws UnauthorizedActionException, EntityNotFoundException,
                   InvalidInputException, DataPersistenceException {
        User updated = userManager.setAccountActive(admin, targetUserId, active);
        if (!active) {
            sessionManager.revokeAllForUser(targetUserId);
        }
        fileManager.saveUsers(userManager.getAllUsers());
        return updated;
    }

    // --- 5 AI Features (All routed through AIHelper.ask) ---

    public AIResult summariseEvent(String eventId, User optionalUser, boolean strictMode)
            throws EntityNotFoundException, AIServiceException, DataPersistenceException {
        Event event = eventManager.requireById(eventId);
        String uid = optionalUser == null ? "VISITOR" : optionalUser.getId();
        return eventSummariser.summarise(event, uid, strictMode);
    }

    public AIResult recommendEvents(User student, String extraInterests, boolean strictMode)
            throws AIServiceException, DataPersistenceException {
        return eventRecommendation.recommend(student, eventManager.getAllEvents(), extraInterests, strictMode);
    }

    public AIResult classifyEventDraft(User actor, String title, String description, boolean strictMode)
            throws InvalidInputException, AIServiceException, DataPersistenceException {
        if ((title == null || title.trim().isEmpty()) && (description == null || description.trim().isEmpty())) {
            throw new InvalidInputException("Provide a title or description to classify.");
        }
        return categoryClassifier.classify(title, description, actor.getId(), strictMode);
    }

    public synchronized AIResult assessOrganiserApplication(User admin, String appId, boolean strictMode)
            throws UnauthorizedActionException, EntityNotFoundException,
                   AIServiceException, DataPersistenceException {
        if (!admin.canReviewApplications()) {
            throw new UnauthorizedActionException("Only administrators can run AI organiser assessments.");
        }
        OrganiserApplication app = applicationManager.requireById(appId);
        AIResult result = organiserAssessor.assess(app, admin.getId(), strictMode);
        fileManager.saveApplications(applicationManager.getAllApplications());
        return result;
    }

    public AIResult generateImpactReport(User actor, boolean strictMode)
            throws UnauthorizedActionException, AIServiceException, DataPersistenceException {
        if (!actor.canExportImpactReports()) {
            throw new UnauthorizedActionException(
                    "Only Verified Organisers and Administrators can generate Community Impact Reports.");
        }
        Event[] scoped = actor.canModerateAllEvents()
                ? eventManager.getAllEvents()
                : eventManager.getEventsByHost(actor.getId());
        String scopeLabel = actor.canModerateAllEvents()
                ? "Platform-Wide UM Campus Activity"
                : "Organiser Portfolio - " + actor.getOrganisationName();
        return impactReportGenerator.generateReport(actor, scoped, scopeLabel, strictMode);
    }

    // --- Platform Stats Summary JSON ---

    public String getPlatformStatsJson() {
        Event[] allEvents = eventManager.getAllEvents();
        int published = 0, official = 0, community = 0, totalRegs = 0, totalViews = 0;
        for (int i = 0; i < allEvents.length; i++) {
            if (Event.STATUS_PUBLISHED.equals(allEvents[i].getStatus())) {
                published++;
                if (Event.TIER_OFFICIAL.equals(allEvents[i].getEventTier())) official++;
                else community++;
                totalRegs += allEvents[i].getRegisteredCount();
                totalViews += allEvents[i].getViewCount();
            }
        }
        int pendingApps = applicationManager.getApplications(OrganiserApplication.STATUS_PENDING).length;

        StringBuilder sb = new StringBuilder("{");
        sb.append("\"totalUsers\":").append(userManager.getUserCount());
        sb.append(",\"verifiedOrganisers\":").append(userManager.countByRole("VERIFIED_ORGANISER"));
        sb.append(",\"students\":").append(userManager.countByRole("STUDENT"));
        sb.append(",\"publishedEvents\":").append(published);
        sb.append(",\"officialEvents\":").append(official);
        sb.append(",\"communityEvents\":").append(community);
        sb.append(",\"activeRegistrations\":").append(totalRegs);
        sb.append(",\"totalViews\":").append(totalViews);
        sb.append(",\"pendingVerificationApplications\":").append(pendingApps);
        sb.append(",\"aiConfigured\":").append(AIHelper.isConfigured());
        sb.append(",\"sdgAlignment\":").append(JsonUtil.quote("SDG 11 (Sustainable Communities), SDG 4 (Quality Education), SDG 10 (Reduced Inequalities)"));
        sb.append('}');
        return sb.toString();
    }
}
