package com.happenu.console;

import com.happenu.ai.AIResult;
import com.happenu.ai.AnnouncementParser;
import com.happenu.ai.EventSafetyGuard;
import com.happenu.exception.HappenUException;
import com.happenu.manager.HappenUApp;
import com.happenu.model.Event;
import com.happenu.model.Favourite;
import com.happenu.model.Notification;
import com.happenu.model.OrganiserApplication;
import com.happenu.model.Registration;
import com.happenu.model.Session;
import com.happenu.model.User;
import com.happenu.util.ValidationUtil;
import java.util.Scanner;

/**
 * Interactive text-based Scanner menu sharing the exact same HappenUApp core
 * as HttpApiServer (including AI WhatsApp Parser, Scam Shield, FIFO Waitlist, and Check-In).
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
        System.out.println("Goodbye! All data has been saved atomically to .txt files.");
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
                case "1": handleLogin(); break;
                case "2": handleRegister(); break;
                case "3": handleDiscover(null); break;
                case "4": printDemoAccounts(); break;
                case "5": return false;
                default: System.out.println("Invalid option. Please enter 1-5.");
            }
        } catch (HappenUException e) {
            System.out.println("[ERROR - " + e.getErrorCode() + "] " + e.getMessage());
        }
        return true;
    }

    private void showUserMenu() {
        int unread = app.getNotificationManager().countUnread(currentUser.getId());
        System.out.println("\n==========================================================");
        System.out.println("Logged in as: " + currentUser.getFullName() + " [" + currentUser.getBadgeLabel() + "]");
        System.out.println("Unread Notifications: " + unread);
        System.out.println("----------------------------------------------------------");
        System.out.println("1. Discover / Search UM Events (Verified Boosted)");
        System.out.println("2. View Event Details + AI Summary + AI Scam Shield");
        System.out.println("3. Register / Cancel / Join FIFO Waitlist");
        System.out.println("4. AI Personalised Event Recommendations");
        System.out.println("5. My Registrations (Pass Codes), Favourites & Notifications");
        System.out.println("6. Publish Event (Manual OR AI WhatsApp/Manglish Magic Parser)");
        System.out.println("7. My Hosted Events, Attendee Roster & Pass-Code Check-In");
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
                case "2": handleViewAndAiTools(); break;
                case "3": handleRegisterWaitlistOrCancel(); break;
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
            System.out.println("  " + e.getId() + " | " + badge + " [" + e.getSafetyStatus() + "] " + e.getTitle());
            System.out.println("      " + e.getCategory() + " (" + e.getCommunityIntent() + ") | "
                    + e.getEventDate() + " " + e.getStartTime() + "-" + e.getEndTime()
                    + " @ " + e.getVenue() + " | Seats: " + e.getRemainingSeats() + "/" + e.getCapacity());
        }
    }

    private void handleViewAndAiTools() throws HappenUException {
        System.out.print("Enter Event ID (e.g. E0001): ");
        String eventId = scanner.nextLine().trim();
        Event e = app.viewEvent(currentUser, eventId);
        System.out.println("\n--- " + e.getTitle() + " (" + e.getId() + ") ---");
        System.out.println("Tier/Host : " + e.getEventTier() + " | " + e.getHostDisplayName()
                + (e.isHostVerified() ? " [VERIFIED: " + e.getHostOrganisation() + "]" : " [Community]"));
        System.out.println("Safety    : " + e.getSafetyStatus() + " — " + e.getSafetyNotes());
        System.out.println("When/Where: " + e.getEventDate() + " " + e.getStartTime() + "-" + e.getEndTime() + " @ " + e.getVenue());
        System.out.println("Seats     : " + e.getRemainingSeats() + "/" + e.getCapacity() + " (Waitlist: "
                + app.getWaitlistManager().countForEvent(eventId) + ")");
        System.out.println("Details   : " + e.getDescription());

        System.out.print("\nGenerate AI Summary? (y/n): ");
        if (scanner.nextLine().trim().equalsIgnoreCase("y")) {
            AIResult res = app.summariseEvent(eventId, currentUser, false);
            System.out.println("\n[AI SUMMARY]\n" + res.getContent());
        }
        System.out.print("Run AI Scam & Safety Shield? (y/n): ");
        if (scanner.nextLine().trim().equalsIgnoreCase("y")) {
            EventSafetyGuard.SafetyScanResult scan = app.scanEventSafety(eventId, currentUser, false);
            System.out.println("\n[AI SAFETY SHIELD] " + scan.riskLevel + " — " + scan.explanation);
        }
        System.out.print("Save to favourites? (y/n): ");
        if (scanner.nextLine().trim().equalsIgnoreCase("y")) {
            app.addFavourite(currentUser, eventId);
            System.out.println("Saved to favourites.");
        }
    }

    private void handleRegisterWaitlistOrCancel() throws HappenUException {
        System.out.print("1=Register, 2=Cancel Registration, 3=Join FIFO Waitlist: ");
        String action = scanner.nextLine().trim();
        System.out.print("Event ID: ");
        String eventId = scanner.nextLine().trim();
        if ("1".equals(action)) {
            System.out.print("Optional note for host: ");
            String note = scanner.nextLine();
            Registration reg = app.registerForEvent(currentUser, eventId, note);
            System.out.println("Registered! Pass Code: " + reg.getCheckInCode());
        } else if ("2".equals(action)) {
            HappenUApp.CancelResult res = app.cancelRegistration(currentUser, eventId);
            System.out.println("Registration cancelled.");
            if (res.promotedFromWaitlist != null) {
                System.out.println("Auto-promoted next waitlisted student: "
                        + res.promotedFromWaitlist.getAttendeeName() + "!");
            }
        } else if ("3".equals(action)) {
            app.joinWaitlist(currentUser, eventId, "");
            int pos = app.getWaitlistManager().getPosition(currentUser.getId(), eventId);
            System.out.println("Joined FIFO waitlist at position #" + pos + ".");
        }
    }

    private void handleRecommendations() throws HappenUException {
        System.out.print("Any extra interests right now? (optional): ");
        String extra = scanner.nextLine();
        AIResult res = app.recommendEvents(currentUser, extra, false);
        System.out.println("\n[AI PERSONALISED RECOMMENDATIONS]\n" + res.getContent());
    }

    private void handleMyLists() {
        Registration[] regs = app.getRegistrationManager().getRegistrationsByUser(currentUser.getId(), true);
        System.out.println("\nMy Active Registrations (" + regs.length + "):");
        for (int i = 0; i < regs.length; i++) {
            Event ev = app.getEventManager().findById(regs[i].getEventId());
            System.out.println("  - " + regs[i].getEventId() + " | Pass: " + regs[i].getCheckInCode()
                    + (regs[i].isCheckedIn() ? " [CHECKED IN]" : "")
                    + (ev != null ? " | " + ev.getTitle() : ""));
        }
        Favourite[] favs = app.getFavouriteManager().getFavouritesByUser(currentUser.getId());
        System.out.println("My Favourites (" + favs.length + "):");
        for (int i = 0; i < favs.length; i++) {
            Event ev = app.getEventManager().findById(favs[i].getEventId());
            System.out.println("  - " + favs[i].getEventId() + (ev != null ? ": " + ev.getTitle() : ""));
        }
        Notification[] notes = app.getNotificationManager().getByUser(currentUser.getId());
        System.out.println("Notifications (" + notes.length + "):");
        for (int i = 0; i < notes.length && i < 5; i++) {
            System.out.println("  - [" + (notes[i].isRead() ? "READ" : "NEW") + "] "
                    + notes[i].getTitle() + ": " + notes[i].getMessage());
        }
    }

    private void handlePublishEvent() throws HappenUException {
        System.out.print("Paste raw WhatsApp/Telegram announcement for AI Magic Parse? (y/n): ");
        if (scanner.nextLine().trim().equalsIgnoreCase("y")) {
            System.out.print("Paste announcement (single line): ");
            String raw = scanner.nextLine();
            AnnouncementParser.ParsedAnnouncementResult res = app.parseRawAnnouncement(currentUser, raw, false);
            AnnouncementParser.ParsedFields p = res.parsedEvent;
            System.out.println("\n[AI MAGIC PARSED EVENT]");
            System.out.println("Title: " + p.title + " | Category: " + p.category + " | Intent: " + p.communityIntent);
            System.out.println("When : " + p.eventDate + " " + p.startTime + "-" + p.endTime + " @ " + p.venue + " | Cap: " + p.capacity);
            System.out.print("Publish these extracted details now? (y/n): ");
            if (scanner.nextLine().trim().equalsIgnoreCase("y")) {
                String tier = currentUser.canPublishOfficialEvents() ? Event.TIER_OFFICIAL : Event.TIER_COMMUNITY;
                int cap = Math.min(p.capacity, currentUser.getMaxEventCapacity());
                Event created = app.createEvent(currentUser, p.title, p.description, p.category,
                        p.communityIntent, tier, p.eventDate, p.startTime, p.endTime, p.venue,
                        p.targetAudience, p.registrationDeadline, p.registrationInfo, cap);
                System.out.println("Published! Event ID: " + created.getId());
                return;
            }
        }

        System.out.print("Event Title: ");
        String title = scanner.nextLine();
        System.out.print("Description: ");
        String desc = scanner.nextLine();
        System.out.print("Category (Academic/Technology/Sports/Career/Cultural/Community/Volunteering/Other): ");
        String category = scanner.nextLine();
        System.out.print("Community Intent (GENERAL/RECRUITMENT/SEEKING_HELP/SHARING/STUDY_GROUP/VOLUNTEERING/SOCIAL/WORKSHOP/COMPETITION): ");
        String intent = scanner.nextLine();
        String tier = currentUser.canPublishOfficialEvents() ? Event.TIER_OFFICIAL : Event.TIER_COMMUNITY;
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
            int checked = app.getRegistrationManager().countCheckedInForEvent(e.getId());
            System.out.println("  - " + e.getId() + " [" + e.getEventTier() + "] " + e.getTitle()
                    + " (" + e.getRegisteredCount() + "/" + e.getCapacity() + " registered, " + checked + " checked in)");
        }
        if (hosted.length > 0) {
            System.out.print("Enter Event ID to inspect roster / check-in (or blank): ");
            String eid = scanner.nextLine().trim();
            if (!eid.isEmpty()) {
                Event ev = app.getEventManager().requireById(eid);
                Registration[] roster = app.getRegistrationManager().getRegistrationsForEvent(currentUser, ev);
                for (int i = 0; i < roster.length; i++) {
                    System.out.println("  * " + roster[i].getAttendeeName() + " | Code: " + roster[i].getCheckInCode()
                            + " | CheckedIn: " + roster[i].isCheckedIn());
                }
                System.out.print("Enter Pass Code to check in an attendee (or blank): ");
                String code = scanner.nextLine().trim();
                if (!code.isEmpty()) {
                    Registration checked = app.checkInAttendee(currentUser, eid, code);
                    System.out.println("Checked in: " + checked.getAttendeeName() + " at " + checked.getCheckedInAt());
                }
            }
        }
    }

    private void handleApplyVerification() throws HappenUException {
        System.out.print("Club / Society / Organisation Name: ");
        String org = scanner.nextLine();
        System.out.print("Your Role: ");
        String role = scanner.nextLine();
        System.out.print("Club / HEPA Reference Code: ");
        String ref = scanner.nextLine();
        System.out.print("Past Event Track Record: ");
        String track = scanner.nextLine();
        System.out.print("Proof Link: ");
        String proof = scanner.nextLine();
        System.out.print("Verification Statement: ");
        String stmt = scanner.nextLine();

        OrganiserApplication created = app.applyForVerification(currentUser, org, role, ref, track, proof, stmt);
        System.out.println("Application submitted! ID: " + created.getId() + " (Status: PENDING)");
    }

    private void handleAdminReview() throws HappenUException {
        OrganiserApplication[] pending = app.getApplicationManager().getApplications(OrganiserApplication.STATUS_PENDING);
        if (pending.length == 0) {
            System.out.println("No pending organiser applications.");
            return;
        }
        for (int i = 0; i < pending.length; i++) {
            OrganiserApplication a = pending[i];
            System.out.println("  " + a.getId() + " | " + a.getApplicantName() + " -> "
                    + a.getOrganisationName() + " (" + a.getRoleInOrganisation() + ")");
        }
        System.out.print("Enter Application ID to review (or blank): ");
        String appId = scanner.nextLine().trim();
        if (appId.isEmpty()) return;

        System.out.print("Run AI Verification Brief? (y/n): ");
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
