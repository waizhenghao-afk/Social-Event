package com.happenu.console;

import com.happenu.ai.AIResult;
import com.happenu.exception.HappenUException;
import com.happenu.manager.HappenUApp;
import com.happenu.model.Event;
import com.happenu.model.Favourite;
import com.happenu.model.OrganiserApplication;
import com.happenu.model.Registration;
import com.happenu.model.Session;
import com.happenu.model.User;
import com.happenu.util.ValidationUtil;
import java.util.Scanner;

/**
 * Interactive text-based Scanner menu sharing the exact same HappenUApp core
 * as HttpApiServer. Ensures full compliance with both the WIX1002 Scanner-menu
 * check and the GUI frontend architecture.
 */
public class ConsoleApp {
    private final HappenUApp app;
    private final Scanner scanner;
    private User currentUser;
    private String currentToken;

    public ConsoleApp(HappenUApp app) {
        this.app = app;
        this.scanner = new Scanner(System.in);
    }

    public void run() {
        System.out.println("==========================================================");
        System.out.println("  HappenU - Universiti Malaya Event & Community Hub");
        System.out.println("  Discover. Participate. Connect.");
        System.out.println("==========================================================");

        boolean running = true;
        while (running) {
            if (currentUser == null) {
                running = showGuestMenu();
            } else {
                showUserMenu();
            }
        }
        System.out.println("Goodbye! All data has been saved to .txt files.");
    }

    private boolean showGuestMenu() {
        System.out.println("\n--- MAIN MENU (Visitor) ---");
        System.out.println("1. Login");
        System.out.println("2. Register New UM Student Account");
        System.out.println("3. Discover Public UM Events");
        System.out.println("4. View Demo Account Credentials");
        System.out.println("5. Exit");
        System.out.print("Choose option: ");
        String choice = scanner.nextLine().trim();

        try {
            switch (choice) {
                case "1":
                    handleLogin();
                    break;
                case "2":
                    handleRegister();
                    break;
                case "3":
                    handleDiscover(null);
                    break;
                case "4":
                    printDemoAccounts();
                    break;
                case "5":
                    return false;
                default:
                    System.out.println("Invalid option. Please enter 1-5.");
            }
        } catch (HappenUException e) {
            System.out.println("[ERROR - " + e.getErrorCode() + "] " + e.getMessage());
        }
        return true;
    }

    private void showUserMenu() {
        System.out.println("\n==========================================================");
        System.out.println("Logged in as: " + currentUser.getFullName() + " [" + currentUser.getBadgeLabel() + "]");
        System.out.println("Capabilities: " + currentUser.getDashboardSummary());
        System.out.println("----------------------------------------------------------");
        System.out.println("1. Discover / Search UM Events (Verified Boosted)");
        System.out.println("2. View Event Details + AI Event Summariser");
        System.out.println("3. Register / Cancel Event Registration");
        System.out.println("4. AI Personalised Event Recommendations");
        System.out.println("5. My Registrations & Favourites");
        System.out.println("6. Publish New Event (with AI Category Classifier)");
        System.out.println("7. My Hosted Events & Attendee Roster");
        System.out.println("8. Apply for Verified Organiser Certification (Optional)");
        if (currentUser.canExportImpactReports()) {
            System.out.println("9. Export AI Community & SDG Impact Report (.txt)");
        }
        if (currentUser.canReviewApplications()) {
            System.out.println("10. Admin: Review Verified Organiser Applications (with AI)");
        }
        System.out.println("0. Logout");
        System.out.print("Choose option: ");
        String choice = scanner.nextLine().trim();

        try {
            switch (choice) {
                case "1": handleDiscover(currentUser); break;
                case "2": handleViewAndSummarise(); break;
                case "3": handleRegisterOrCancel(); break;
                case "4": handleRecommendations(); break;
                case "5": handleMyLists(); break;
                case "6": handlePublishEvent(); break;
                case "7": handleMyHostedEvents(); break;
                case "8": handleApplyVerification(); break;
                case "9":
                    if (currentUser.canExportImpactReports()) {
                        AIResult report = app.generateImpactReport(currentUser, false);
                        System.out.println("\n" + report.getContent());
                        System.out.println("Saved to: " + report.getReportFilePath());
                    } else {
                        System.out.println("Only Verified Organisers and Admins can export impact reports.");
                    }
                    break;
                case "10":
                    if (currentUser.canReviewApplications()) {
                        handleAdminReview();
                    } else {
                        System.out.println("Administrator privileges required.");
                    }
                    break;
                case "0":
                    app.logout(currentToken);
                    currentUser = null;
                    currentToken = null;
                    System.out.println("Logged out successfully.");
                    break;
                default:
                    System.out.println("Invalid option.");
            }
        } catch (HappenUException e) {
            System.out.println("[ERROR - " + e.getErrorCode() + "] " + e.getMessage());
        }
    }

    private void handleLogin() throws HappenUException {
        System.out.print("Email: ");
        String email = scanner.nextLine();
        System.out.print("Password: ");
        String pw = scanner.nextLine();
        Session session = app.login(email, pw);
        currentToken = session.getToken();
        currentUser = app.getUserManager().requireById(session.getUserId());
        System.out.println("Welcome back, " + currentUser.getFullName() + "!");
    }

    private void handleRegister() throws HappenUException {
        System.out.print("Full Name: ");
        String name = scanner.nextLine();
        System.out.print("Email: ");
        String email = scanner.nextLine();
        System.out.print("Password (min 6 chars): ");
        String pw = scanner.nextLine();
        System.out.print("Faculty: ");
        String faculty = scanner.nextLine();
        System.out.print("Interests (comma-separated, e.g. Technology,Volunteering): ");
        String interests = scanner.nextLine();
        Session session = app.registerStudentAndLogin(name, email, pw, faculty, interests);
        currentToken = session.getToken();
        currentUser = app.getUserManager().requireById(session.getUserId());
        System.out.println("Account created! You can now discover events and publish community posts.");
    }

    private void handleDiscover(User user) throws HappenUException {
        System.out.print("Search keyword (leave blank for all): ");
        String kw = scanner.nextLine();
        System.out.print("Filter verified organisers only? (y/n): ");
        boolean verifiedOnly = scanner.nextLine().trim().equalsIgnoreCase("y");
        System.out.print("Sort by (priority / popular / recent / date) [priority]: ");
        String sortBy = scanner.nextLine();

        Event[] list = app.discoverEvents(user, kw, null, null, null, verifiedOnly, null, null, sortBy);
        if (list.length == 0) {
            System.out.println("No matching events found.");
            return;
        }
        System.out.println("\nFound " + list.length + " event(s):");
        for (int i = 0; i < list.length; i++) {
            Event e = list[i];
            String badge = e.isHostVerified() ? "[VERIFIED OFFICIAL - " + e.getHostOrganisation() + "]" : "[COMMUNITY POST]";
            System.out.println("  " + e.getId() + " | " + badge + " " + e.getTitle());
            System.out.println("      " + e.getCategory() + " (" + e.getCommunityIntent() + ") | "
                    + e.getEventDate() + " " + e.getStartTime() + "-" + e.getEndTime()
                    + " @ " + e.getVenue() + " | Seats: " + e.getRemainingSeats() + "/" + e.getCapacity());
        }
    }

    private void handleViewAndSummarise() throws HappenUException {
        System.out.print("Enter Event ID (e.g. E0001): ");
        String eventId = scanner.nextLine().trim();
        Event e = app.viewEvent(currentUser, eventId);
        System.out.println("\n--- " + e.getTitle() + " (" + e.getId() + ") ---");
        System.out.println("Tier/Host : " + e.getEventTier() + " | " + e.getHostDisplayName()
                + (e.isHostVerified() ? " [VERIFIED: " + e.getHostOrganisation() + "]" : " [Community]"));
        System.out.println("When/Where: " + e.getEventDate() + " " + e.getStartTime() + "-" + e.getEndTime() + " @ " + e.getVenue());
        System.out.println("Seats     : " + e.getRemainingSeats() + "/" + e.getCapacity() + " (Deadline: " + e.getRegistrationDeadline() + ")");
        System.out.println("Details   : " + e.getDescription());

        System.out.print("\nGenerate AI Summary for this event? (y/n): ");
        if (scanner.nextLine().trim().equalsIgnoreCase("y")) {
            AIResult res = app.summariseEvent(eventId, currentUser, false);
            System.out.println("\n[AI SUMMARY]\n" + res.getContent());
            if (!res.getNotice().isEmpty()) {
                System.out.println("Note: " + res.getNotice());
            }
        }
        System.out.print("Save to favourites? (y/n): ");
        if (scanner.nextLine().trim().equalsIgnoreCase("y")) {
            app.addFavourite(currentUser, eventId);
            System.out.println("Saved to favourites.");
        }
    }

    private void handleRegisterOrCancel() throws HappenUException {
        System.out.print("1=Register, 2=Cancel Registration: ");
        String action = scanner.nextLine().trim();
        System.out.print("Event ID: ");
        String eventId = scanner.nextLine().trim();
        if ("1".equals(action)) {
            System.out.print("Optional note for host: ");
            String note = scanner.nextLine();
            Registration reg = app.registerForEvent(currentUser, eventId, note);
            System.out.println("Registered successfully! Registration ID: " + reg.getId());
        } else if ("2".equals(action)) {
            app.cancelRegistration(currentUser, eventId);
            System.out.println("Registration cancelled and seat released.");
        }
    }

    private void handleRecommendations() throws HappenUException {
        System.out.print("Any extra interests right now? (optional): ");
        String extra = scanner.nextLine();
        AIResult res = app.recommendEvents(currentUser, extra, false);
        System.out.println("\n[AI PERSONALISED RECOMMENDATIONS]\n" + res.getContent());
        if (!res.getNotice().isEmpty()) {
            System.out.println("Note: " + res.getNotice());
        }
    }

    private void handleMyLists() {
        Registration[] regs = app.getRegistrationManager().getRegistrationsByUser(currentUser.getId(), true);
        System.out.println("\nMy Active Registrations (" + regs.length + "):");
        for (int i = 0; i < regs.length; i++) {
            Event ev = app.getEventManager().findById(regs[i].getEventId());
            System.out.println("  - " + regs[i].getId() + " -> " + regs[i].getEventId()
                    + (ev != null ? " (" + ev.getTitle() + " on " + ev.getEventDate() + ")" : ""));
        }
        Favourite[] favs = app.getFavouriteManager().getFavouritesByUser(currentUser.getId());
        System.out.println("My Favourites (" + favs.length + "):");
        for (int i = 0; i < favs.length; i++) {
            Event ev = app.getEventManager().findById(favs[i].getEventId());
            System.out.println("  - " + favs[i].getEventId() + (ev != null ? ": " + ev.getTitle() : ""));
        }
    }

    private void handlePublishEvent() throws HappenUException {
        System.out.print("Event Title: ");
        String title = scanner.nextLine();
        System.out.print("Description: ");
        String desc = scanner.nextLine();

        System.out.print("Ask AI to suggest Category & Community Intent? (y/n): ");
        if (scanner.nextLine().trim().equalsIgnoreCase("y")) {
            AIResult suggestion = app.classifyEventDraft(currentUser, title, desc, false);
            System.out.println("\n[AI SUGGESTION]\n" + suggestion.getContent() + "\n");
        }

        System.out.print("Category (Academic/Technology/Sports/Career/Cultural/Community/Volunteering/Other): ");
        String category = scanner.nextLine();
        System.out.print("Community Intent (GENERAL/RECRUITMENT/SEEKING_HELP/SHARING/STUDY_GROUP/VOLUNTEERING/SOCIAL/WORKSHOP/COMPETITION): ");
        String intent = scanner.nextLine();
        String tier = Event.TIER_COMMUNITY;
        if (currentUser.canPublishOfficialEvents()) {
            System.out.print("Tier (OFFICIAL / COMMUNITY) [OFFICIAL]: ");
            String t = scanner.nextLine().trim();
            tier = t.isEmpty() ? Event.TIER_OFFICIAL : t;
        }
        System.out.print("Event Date (YYYY-MM-DD): ");
        String date = scanner.nextLine();
        System.out.print("Start Time (HH:MM): ");
        String start = scanner.nextLine();
        System.out.print("End Time (HH:MM): ");
        String end = scanner.nextLine();
        System.out.print("Venue: ");
        String venue = scanner.nextLine();
        System.out.print("Capacity (max " + currentUser.getMaxEventCapacity() + "): ");
        int cap = ValidationUtil.parsePositiveInt(scanner.nextLine(), "Capacity", 1, currentUser.getMaxEventCapacity());

        Event created = app.createEvent(
                currentUser, title, desc, category, intent, tier,
                date, start, end, venue, "All UM Students", date, "Register via HappenU.", cap
        );
        System.out.println("Event published! ID: " + created.getId() + " (" + created.getEventTier() + ")");
    }

    private void handleMyHostedEvents() throws HappenUException {
        Event[] hosted = app.getEventManager().getEventsByHost(currentUser.getId());
        System.out.println("\nYour Hosted Events (" + hosted.length + "):");
        for (int i = 0; i < hosted.length; i++) {
            Event e = hosted[i];
            System.out.println("  - " + e.getId() + " [" + e.getEventTier() + "] " + e.getTitle()
                    + " (" + e.getRegisteredCount() + "/" + e.getCapacity() + " registered)");
        }
        if (hosted.length > 0) {
            System.out.print("Enter Event ID to inspect roster (or blank to return): ");
            String eid = scanner.nextLine().trim();
            if (!eid.isEmpty()) {
                Event ev = app.getEventManager().requireById(eid);
                Registration[] roster = app.getRegistrationManager().getRegistrationsForEvent(currentUser, ev);
                System.out.println("Attendee Roster (" + roster.length + "):");
                for (int i = 0; i < roster.length; i++) {
                    System.out.println("  * " + roster[i].getAttendeeName() + " (" + roster[i].getAttendeeFaculty()
                            + ") - " + roster[i].getStatus());
                }
            }
        }
    }

    private void handleApplyVerification() throws HappenUException {
        System.out.println("Note: You can already publish COMMUNITY events without verification.");
        System.out.println("Verified Organiser certification adds a certified badge, Discover feed priority boost, and OFFICIAL tier.");
        System.out.print("Club / Society / Organisation Name: ");
        String org = scanner.nextLine();
        System.out.print("Your Role (e.g. President, Event Director): ");
        String role = scanner.nextLine();
        System.out.print("Club / HEPA Reference Code: ");
        String ref = scanner.nextLine();
        System.out.print("Past Event Track Record: ");
        String track = scanner.nextLine();
        System.out.print("Proof Link (Instagram / Website / Letter URL): ");
        String proof = scanner.nextLine();
        System.out.print("Verification Statement: ");
        String stmt = scanner.nextLine();

        OrganiserApplication created = app.applyForVerification(currentUser, org, role, ref, track, proof, stmt);
        System.out.println("Application submitted! ID: " + created.getId() + " (Status: PENDING admin review)");
    }

    private void handleAdminReview() throws HappenUException {
        OrganiserApplication[] pending = app.getApplicationManager().getApplications(OrganiserApplication.STATUS_PENDING);
        if (pending.length == 0) {
            System.out.println("No pending organiser applications.");
            return;
        }
        System.out.println("\nPending Verified Organiser Applications (" + pending.length + "):");
        for (int i = 0; i < pending.length; i++) {
            OrganiserApplication a = pending[i];
            System.out.println("  " + a.getId() + " | " + a.getApplicantName() + " -> "
                    + a.getOrganisationName() + " (" + a.getRoleInOrganisation() + ") Ref: " + a.getVerificationCodeRef());
        }
        System.out.print("Enter Application ID to review (or blank to cancel): ");
        String appId = scanner.nextLine().trim();
        if (appId.isEmpty()) return;

        System.out.print("Run AI Verification Assessment first? (y/n): ");
        if (scanner.nextLine().trim().equalsIgnoreCase("y")) {
            AIResult ai = app.assessOrganiserApplication(currentUser, appId, false);
            System.out.println("\n[AI VERIFICATION BRIEF]\n" + ai.getContent() + "\n");
        }
        System.out.print("Decision (approve / reject / skip): ");
        String dec = scanner.nextLine().trim().toLowerCase();
        if ("approve".equals(dec) || "reject".equals(dec)) {
            System.out.print("Admin review notes: ");
            String notes = scanner.nextLine();
            OrganiserApplication reviewed = app.reviewOrganiserApplication(
                    currentUser, appId, "approve".equals(dec), notes);
            System.out.println("Application " + reviewed.getId() + " marked as " + reviewed.getStatus() + ".");
        }
    }

    private void printDemoAccounts() {
        System.out.println("\n--- Demo Accounts (Seeded UM Data) ---");
        System.out.println("Admin              : admin@happenu.um.edu.my   / Admin123!");
        System.out.println("Verified Organiser : pekom@um.edu.my           / Pekom123!");
        System.out.println("Verified Organiser : volunteer@um.edu.my       / Volunteer123!");
        System.out.println("Normal Student     : kasun@siswa.um.edu.my     / Student123!");
        System.out.println("Normal Student     : aisyah@siswa.um.edu.my    / Student123! (has PENDING verification app)");
    }
}
