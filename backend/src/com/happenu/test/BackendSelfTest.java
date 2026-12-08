package com.happenu.test;

import com.happenu.ai.AIResult;
import com.happenu.ai.AnnouncementParser;
import com.happenu.ai.EventSafetyGuard;
import com.happenu.exception.AIServiceException;
import com.happenu.exception.AuthenticationException;
import com.happenu.exception.DuplicateRegistrationException;
import com.happenu.exception.EventFullException;
import com.happenu.exception.InvalidInputException;
import com.happenu.exception.RateLimitExceededException;
import com.happenu.exception.RegistrationClosedException;
import com.happenu.exception.ScheduleConflictException;
import com.happenu.exception.UnauthorizedActionException;
import com.happenu.manager.HappenUApp;
import com.happenu.model.AILogEntry;
import com.happenu.model.Event;
import com.happenu.model.Notification;
import com.happenu.model.OrganiserApplication;
import com.happenu.model.Registration;
import com.happenu.model.Session;
import com.happenu.model.User;
import com.happenu.model.WaitlistEntry;
import com.happenu.server.HttpApiServer;
import com.happenu.util.JsonUtil;
import java.io.BufferedReader;
import java.io.File;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

/**
 * Pure-Java automated verification suite (zero external test libraries, zero java.util Collections).
 * Verifies every core & Stage-2 feature:
 *  - OOP polymorphism, open community publishing, optional Verified Organiser workflow
 *  - All 11 custom exceptions + brute-force login rate limiter
 *  - FIFO Waitlist Queue + automatic promotion on cancellation + notifications.txt
 *  - Venue Check-In Pass Codes + actual attendance tracking
 *  - AI WhatsApp/BM/Manglish Magic Parser + AI Scam & Safety Shield + Community Flagging auto-quarantine
 *  - Pure-Java RFC 5545 .ics calendar export
 *  - Atomic .txt persistence reload across restart
 *  - Multi-threaded HTTP REST API, CORS preflight, security headers, pagination, and 64 KB body cap
 */
public class BackendSelfTest {
    private static int passed = 0;
    private static int failed = 0;

    public static void main(String[] args) throws Exception {
        File tempRoot = new File(System.getProperty("java.io.tmpdir"),
                "happenu_selftest_" + System.currentTimeMillis());
        File dataDir = new File(tempRoot, "data");
        File reportsDir = new File(tempRoot, "reports");
        String missingConfig = new File(tempRoot, "no_such_config.txt").getAbsolutePath();

        System.out.println("=== Running HappenU Stage-2 Backend Self-Test Suite ===");
        System.out.println("Test workspace: " + tempRoot.getAbsolutePath());

        HappenUApp app = new HappenUApp(dataDir.getAbsolutePath(), reportsDir.getAbsolutePath(), missingConfig);

        // 1. Seed data & Polymorphism
        User admin = app.getUserManager().findByEmail("admin@happenu.um.edu.my");
        User pekom = app.getUserManager().findByEmail("pekom@um.edu.my");
        User volunteer = app.getUserManager().findByEmail("volunteer@um.edu.my");
        User kasun = app.getUserManager().findByEmail("kasun@siswa.um.edu.my");
        User aisyah = app.getUserManager().findByEmail("aisyah@siswa.um.edu.my");
        check("Seeded users exist", admin != null && pekom != null && kasun != null && aisyah != null);
        check("Polymorphic roles", "ADMIN".equals(admin.getRole())
                && "VERIFIED_ORGANISER".equals(pekom.getRole())
                && "STUDENT".equals(kasun.getRole()));
        check("Polymorphic quotas & priority boost",
                !kasun.isVerifiedOrganiser() && kasun.getFeedPriorityBoost() == 0 && kasun.getMaxEventCapacity() == 100
                && pekom.isVerifiedOrganiser() && pekom.getFeedPriorityBoost() == 100 && pekom.getMaxEventCapacity() == 5000);

        // 2. Auth happy path, failure & brute-force rate limiter
        Session newStudentSess = app.registerStudentAndLogin(
                "Wei Jie Tan", "weijie@siswa.um.edu.my", "Pass1234", "FSKTM", "Technology,Sports");
        User weijie = app.requireAuthenticatedUser(newStudentSess.getToken());
        check("Student registration, session auth & welcome notification",
                "STUDENT".equals(weijie.getRole()) && app.getNotificationManager().countUnread(weijie.getId()) >= 1);

        expectException("Wrong password throws AuthenticationException", AuthenticationException.class, () -> {
            app.login("weijie@siswa.um.edu.my", "WrongPass");
        });
        expectException("Duplicate email throws InvalidInputException", InvalidInputException.class, () -> {
            app.registerStudentAndLogin("Dup", "weijie@siswa.um.edu.my", "Pass1234", "FSKTM", "");
        });

        // Trigger brute-force rate limit on a dedicated email (10 failures -> 11th throws RateLimitExceededException)
        for (int i = 0; i < 10; i++) {
            try { app.login("ratelimit@siswa.um.edu.my", "BadPass" + i); } catch (AuthenticationException ignored) {}
        }
        expectException("11th failed login triggers RateLimitExceededException (HTTP 429)",
                RateLimitExceededException.class, () -> {
            app.login("ratelimit@siswa.um.edu.my", "BadPass10");
        });

        // 3. Open Community Publishing by unverified student + guardrails
        String futureDate = LocalDate.now().plusDays(15).toString();
        Event communityPost = app.createEvent(
                weijie,
                "Seeking 3 Study Buddies | WIX1002 Lab Practice",
                "Open peer-help meetup! Pipes | commas, and\nnewlines should survive atomic .txt reload intact.",
                "Academic", "SEEKING_HELP", "COMMUNITY",
                futureDate, "14:00", "16:00", "FSKTM Block B Room 2",
                "Year 1 CS students", futureDate, "Register on HappenU", 2
        );
        check("Unverified student published COMMUNITY event with SAFE baseline",
                Event.TIER_COMMUNITY.equals(communityPost.getEventTier())
                && !communityPost.isHostVerified()
                && Event.SAFETY_SAFE.equals(communityPost.getSafetyStatus()));

        expectException("Unverified student cannot publish OFFICIAL event", UnauthorizedActionException.class, () -> {
            app.createEvent(weijie, "Fake Official", "Desc", "Academic", "GENERAL", "OFFICIAL",
                    futureDate, "10:00", "11:00", "DTC", "All", futureDate, "", 20);
        });
        expectException("Unverified student cannot exceed 100 capacity", InvalidInputException.class, () -> {
            app.createEvent(weijie, "Too Big", "Desc", "Academic", "GENERAL", "COMMUNITY",
                    futureDate, "10:00", "11:00", "DTC", "All", futureDate, "", 500);
        });

        // 4. Discover feed priority & filters
        Event[] priorityFeed = app.discoverEvents(weijie, null, null, null, null, false, null, null, "priority");
        check("Discover feed places Verified Official event first",
                priorityFeed.length >= 7 && priorityFeed[0].isHostVerified());

        // 5. Registration rules + Check-In Pass Code + FIFO Waitlist Auto-Promotion
        Registration rKasun = app.registerForEvent(kasun, communityPost.getId(), "Excited to join!");
        check("Registration generates HU-XXXXXX check-in pass code & increments seat count",
                rKasun != null && rKasun.getCheckInCode().startsWith("HU-") && communityPost.getRegisteredCount() == 1);

        // Host checks in Kasun using his pass code
        Registration checkedIn = app.checkInAttendee(weijie, communityPost.getId(), rKasun.getCheckInCode());
        check("Host check-in via pass code marks attendee checked in", checkedIn.isCheckedIn());
        expectException("Double check-in rejected cleanly", InvalidInputException.class, () -> {
            app.checkInAttendee(weijie, communityPost.getId(), rKasun.getCheckInCode());
        });

        expectException("Duplicate registration throws DuplicateRegistrationException",
                DuplicateRegistrationException.class, () -> {
            app.registerForEvent(kasun, communityPost.getId(), "Again");
        });

        Event overlappingEvent = app.createEvent(
                pekom, "Clashing Tech Talk", "Overlaps 15:00-17:00", "Technology", "SHARING", "OFFICIAL",
                futureDate, "15:00", "17:00", "FSKTM DK2", "All", futureDate, "", 50
        );
        expectException("Overlapping event throws ScheduleConflictException",
                ScheduleConflictException.class, () -> {
            app.registerForEvent(kasun, overlappingEvent.getId(), "");
        });

        // Fill seat 2 of 2 (weijie), then pekom hits EventFullException and joins FIFO waitlist!
        app.registerForEvent(weijie, communityPost.getId(), "");
        expectException("Full event throws EventFullException", EventFullException.class, () -> {
            app.registerForEvent(pekom, communityPost.getId(), "");
        });

        WaitlistEntry w1 = app.joinWaitlist(pekom, communityPost.getId(), "Please notify if seat opens");
        WaitlistEntry w2 = app.joinWaitlist(aisyah, communityPost.getId(), "Second in FIFO queue");
        check("FIFO waitlist assigns positions #1 and #2 accurately",
                w1 != null && w2 != null
                && app.getWaitlistManager().getPosition(pekom.getId(), communityPost.getId()) == 1
                && app.getWaitlistManager().getPosition(aisyah.getId(), communityPost.getId()) == 2);

        // Weijie cancels -> PEKOM (#1 in FIFO queue) MUST be auto-promoted and notified!
        HappenUApp.CancelResult cancelRes = app.cancelRegistration(weijie, communityPost.getId());
        check("Cancellation auto-promotes #1 FIFO waitlisted student into freed seat",
                cancelRes.promotedFromWaitlist != null
                && pekom.getId().equals(cancelRes.promotedFromWaitlist.getUserId())
                && communityPost.getRegisteredCount() == 2
                && app.getWaitlistManager().getPosition(aisyah.getId(), communityPost.getId()) == 1);

        Notification[] pekomNotes = app.getNotificationManager().getByUser(pekom.getId());
        check("Auto-promoted student receives in-app notification with pass code",
                pekomNotes.length > 0 && "WAITLIST_PROMOTED".equals(pekomNotes[0].getType())
                && pekomNotes[0].getMessage().contains("HU-"));

        // Closed deadline event
        String pastDate = LocalDate.now().minusDays(2).toString();
        Event pastEvent = app.createEvent(
                pekom, "Past Deadline Seminar", "Already closed", "Academic", "SHARING", "OFFICIAL",
                pastDate, "09:00", "10:00", "DTC", "All", pastDate, "", 20
        );
        expectException("Past deadline throws RegistrationClosedException",
                RegistrationClosedException.class, () -> {
            app.registerForEvent(weijie, pastEvent.getId(), "");
        });

        // 6. AI WhatsApp/BM/Manglish Magic Parser + AI Scam & Safety Shield + Community Flag Auto-Quarantine
        AnnouncementParser.ParsedAnnouncementResult parsedWa = app.parseRawAnnouncement(
                kasun,
                "Weh guys! PEKOM buat workshop AI & Java jumaat ni 18 Dis 2pm-5pm kat FSKTM DK1, free food + e-cert, max 80 pax, register cepat!",
                false
        );
        check("AI WhatsApp/Manglish Parser extracts category, intent, times, venue, and capacity",
                "Technology".equals(parsedWa.parsedEvent.category)
                && "WORKSHOP".equals(parsedWa.parsedEvent.communityIntent)
                && "14:00".equals(parsedWa.parsedEvent.startTime)
                && "17:00".equals(parsedWa.parsedEvent.endTime)
                && parsedWa.parsedEvent.capacity == 80
                && parsedWa.parsedEvent.venue.toUpperCase().contains("FSKTM"));

        Event scammyEvent = app.createEvent(
                kasun,
                "Quick Cash Crypto Passive Income Seminar",
                "Transfer RM100 deposit urgently to my personal account Maybank 11223344 for guaranteed profit!",
                "Community", "GENERAL", "COMMUNITY",
                LocalDate.now().plusDays(10).toString(), "20:00", "21:00", "Off campus cafe",
                "All", LocalDate.now().plusDays(9).toString(), "DM Telegram to pay now", 50
        );
        EventSafetyGuard.SafetyScanResult scamScan = app.scanEventSafety(scammyEvent.getId(), aisyah, false);
        check("AI Scam & Safety Shield detects HIGH_RISK scam posting",
                Event.SAFETY_HIGH_RISK.equals(scamScan.riskLevel)
                && Event.SAFETY_HIGH_RISK.equals(scammyEvent.getSafetyStatus()));

        // 3 distinct students flag the unverified scammy post -> auto-quarantines to UNDER_REVIEW!
        boolean q1 = app.flagEvent(weijie, scammyEvent.getId(), "Suspicious bank transfer");
        boolean q2 = app.flagEvent(aisyah, scammyEvent.getId(), "Looks like crypto scam");
        boolean q3 = app.flagEvent(volunteer, scammyEvent.getId(), "Asking for personal account transfer");
        check("3 community flags auto-quarantine unverified event to UNDER_REVIEW",
                !q1 && !q2 && q3 && Event.STATUS_UNDER_REVIEW.equals(scammyEvent.getStatus()));

        // Admin resolves flags by removing the scam event
        app.resolveEventFlags(admin, scammyEvent.getId(), false, "Confirmed scam policy violation.");
        check("Admin resolves flags and removes unsafe event",
                Event.STATUS_REMOVED.equals(scammyEvent.getStatus()));

        // 7. Pure-Java RFC 5545 .ics Calendar Export
        String ics = app.generateEventIcs("E0001");
        check("Pure-Java .ics calendar export produces valid VCALENDAR/VEVENT",
                ics.contains("BEGIN:VCALENDAR") && ics.contains("BEGIN:VEVENT")
                && ics.contains("TZID=Asia/Kuala_Lumpur") && ics.contains("END:VCALENDAR"));

        // 8. Optional Verified Organiser Certification Workflow + AI Assessment + Impact Report + Revocation
        OrganiserApplication newApp = app.applyForVerification(
                weijie, "UM Robotics & Maker Club", "President", "HEPA-UM-ROB-2026",
                "Hosted 3 robotics bootcamps", "https://instagram.com/umrobotics",
                "Requesting Verified Organiser badge for official robotics competitions."
        );
        AIResult assessRes = app.assessOrganiserApplication(admin, newApp.getId(), false);
        check("Admin AI verification brief works offline with fallback",
                assessRes.isFallbackUsed() && !assessRes.getContent().isEmpty());

        app.reviewOrganiserApplication(admin, newApp.getId(), true, "HEPA code verified.");
        User upgradedWeijie = app.getUserManager().requireById(weijie.getId());
        check("Approved student upgraded polymorphically to VerifiedOrganiserUser",
                "VERIFIED_ORGANISER".equals(upgradedWeijie.getRole()) && upgradedWeijie.isVerifiedOrganiser());

        // Strict AIServiceException + all AI features + Impact Report with Turnout %
        expectException("Strict AI call without config.txt throws AIServiceException",
                AIServiceException.class, () -> {
            app.summariseEvent("E0001", kasun, true);
        });
        AIResult sumRes = app.summariseEvent("E0001", kasun, false);
        AIResult recRes = app.recommendEvents(kasun, "AI,Volunteering", false);
        AIResult clsRes = app.classifyEventDraft(kasun, "Looking for Java hackathon teammates", "Need 2 builders", false);
        AIResult repRes = app.generateImpactReport(upgradedWeijie, false);

        check("AI Event Summariser & Recommendations & Classifier fallbacks work",
                sumRes.isFallbackUsed() && recRes.isFallbackUsed() && clsRes.isFallbackUsed());
        File reportFile = new File(repRes.getReportFilePath());
        check("AI Impact Report includes Check-In turnout metrics and saves to .txt file",
                reportFile.exists() && reportFile.length() > 150 && repRes.getContent().contains("Verified Check-Ins"));

        AILogEntry[] logs = app.getFileManager().loadAiLogs();
        check("All AI replies persisted to ai_log.txt", logs.length >= 7);

        // Revoke verification returns user cleanly to StudentUser
        app.revokeUserVerification(admin, upgradedWeijie.getId());
        User revoked = app.getUserManager().requireById(weijie.getId());
        check("Admin revoke returns user to StudentUser", "STUDENT".equals(revoked.getRole()) && !revoked.isVerifiedOrganiser());

        // 9. Atomic Persistence Reload Test Across Full Restart
        HappenUApp reloaded = new HappenUApp(dataDir.getAbsolutePath(), reportsDir.getAbsolutePath(), missingConfig);
        Event reloadedCommunity = reloaded.getEventManager().findById(communityPost.getId());
        Registration reloadedKasunReg = reloaded.getRegistrationManager().findActiveRegistration(kasun.getId(), communityPost.getId());
        check("Atomic reload preserves pipes/commas/newlines, check-in state, waitlist & notifications",
                reloadedCommunity != null
                && reloadedCommunity.getDescription().equals(communityPost.getDescription())
                && reloadedKasunReg != null && reloadedKasunReg.isCheckedIn()
                && reloaded.getWaitlistManager().getPosition(aisyah.getId(), communityPost.getId()) == 1
                && reloaded.getNotificationManager().getByUser(pekom.getId()).length > 0);

        // 10. Multi-Threaded HTTP REST API, CORS Preflight, Security Headers, Pagination & Body Cap
        HttpApiServer server = new HttpApiServer(reloaded, 0);
        server.start();
        try {
            String base = "http://127.0.0.1:" + server.getPort();

            HttpResp cors = httpRequest("OPTIONS", base + "/api/events", null, null);
            check("HTTP CORS preflight OPTIONS returns 204 with Allow-Origin & security headers",
                    cors.status == 204 && "*".equals(cors.allowOrigin) && "nosniff".equals(cors.noSniff));

            HttpResp health = httpRequest("GET", base + "/api/health", null, null);
            check("HTTP GET /api/health returns 200 ok", health.status == 200 && health.body.contains("\"ok\":true"));

            HttpResp login = httpRequest("POST", base + "/api/auth/login", null,
                    "{\"email\":\"kasun@siswa.um.edu.my\",\"password\":\"Student123!\"}");
            String token = JsonUtil.extractStringValueAfterKey(login.body, "token", 0);
            check("HTTP POST /api/auth/login returns bearer token", login.status == 200 && token != null && token.length() > 20);

            HttpResp paged = httpRequest("GET", base + "/api/events?page=1&pageSize=2", token, null);
            check("HTTP GET /api/events pagination returns pageSize=2 and pagination metadata",
                    paged.status == 200 && paged.body.contains("\"pageSize\":2") && paged.body.contains("\"totalPages\""));

            HttpResp parseHttp = httpRequest("POST", base + "/api/ai/parse-announcement", token,
                    "{\"rawText\":\"PEKOM AI Bootcamp 22 Dec 9am-1pm at FSKTM DK1 max 60 pax free food\"}");
            check("HTTP POST /api/ai/parse-announcement returns structured parsedEvent JSON",
                    parseHttp.status == 200 && parseHttp.body.contains("\"parsedEvent\"") && parseHttp.body.contains("09:00"));

            HttpResp icsHttp = httpRequest("GET", base + "/api/events/E0001/calendar.ics", null, null);
            check("HTTP GET /api/events/E0001/calendar.ics returns text/calendar .ics download",
                    icsHttp.status == 200 && icsHttp.contentType.contains("text/calendar") && icsHttp.body.contains("BEGIN:VCALENDAR"));

            HttpResp repHttp = httpRequest("GET", base + "/api/users/" + pekom.getId() + "/reputation", null, null);
            check("HTTP GET /api/users/{id}/reputation returns trustScore",
                    repHttp.status == 200 && repHttp.body.contains("\"trustScore\""));

            HttpResp strictAi = httpRequest("POST", base + "/api/events/E0001/ai-summary?strict=true", token, "{}");
            check("HTTP strict AI without key returns 503 AI_SERVICE_UNAVAILABLE",
                    strictAi.status == 503 && strictAi.body.contains("AI_SERVICE_UNAVAILABLE"));

            HttpResp unauthAdmin = httpRequest("GET", base + "/api/admin/users", token, null);
            check("HTTP student calling admin endpoint returns 403",
                    unauthAdmin.status == 403 && unauthAdmin.body.contains("UNAUTHORIZED_ACTION"));

            // Test 64 KB body size guard
            StringBuilder huge = new StringBuilder("{\"rawText\":\"");
            for (int i = 0; i < 70000; i++) huge.append('a');
            huge.append("\"}");
            HttpResp tooBig = httpRequest("POST", base + "/api/ai/parse-announcement", token, huge.toString());
            check("HTTP request >64 KB rejected safely with 400 INVALID_INPUT",
                    tooBig.status == 400 && tooBig.body.contains("INVALID_INPUT"));

            // React Frontend Contract Verification (exact routes from src/services/*.ts & BACKEND_INTEGRATION.md)
            HttpResp kwLogin = httpRequest("POST", base + "/api/auth/login", null,
                    "{\"email\":\"kangwei@siswa.um.edu.my\",\"password\":\"Password123!\"}");
            String kwToken = JsonUtil.extractStringValueAfterKey(kwLogin.body, "token", 0);
            check("React Student demo login (kangwei@siswa.um.edu.my) returns success:true + token",
                    kwLogin.status == 200 && kwLogin.body.contains("\"success\":true") && kwToken != null);

            HttpResp authMe = httpRequest("GET", base + "/api/auth/me", kwToken, null);
            check("React GET /api/auth/me returns User with name & role",
                    authMe.status == 200 && authMe.body.contains("\"name\":\"Ho Kang Wei\"") && authMe.body.contains("\"role\":\"STUDENT\""));

            HttpResp myRegs = httpRequest("GET", base + "/api/registrations/me", kwToken, null);
            HttpResp wallet = httpRequest("GET", base + "/api/registrations/me/participation-profile", kwToken, null);
            HttpResp favs = httpRequest("GET", base + "/api/favourites", kwToken, null);
            HttpResp aiSum = httpRequest("GET", base + "/api/ai/events/E0001/summary", kwToken, null);
            HttpResp recs = httpRequest("GET", base + "/api/recommendations", kwToken, null);
            check("React student routes (/registrations/me, /participation-profile, /favourites, /ai/summary, /recommendations) all return 200",
                    myRegs.status == 200 && wallet.status == 200 && wallet.body.contains("\"currentTier\"")
                    && favs.status == 200 && aiSum.status == 200 && aiSum.body.contains("\"bullets\"")
                    && recs.status == 200 && recs.body.contains("\"items\""));

            HttpResp pekomLogin = httpRequest("POST", base + "/api/auth/login", null,
                    "{\"email\":\"pekom@siswa.um.edu.my\",\"password\":\"Password123!\"}");
            String pekomToken = JsonUtil.extractStringValueAfterKey(pekomLogin.body, "token", 0);
            HttpResp orgEvents = httpRequest("GET", base + "/api/organiser/events", pekomToken, null);
            check("React Organiser demo login (pekom@siswa.um.edu.my) returns role ORGANISER & /organiser/events 200",
                    pekomLogin.status == 200 && pekomLogin.body.contains("\"role\":\"ORGANISER\"") && orgEvents.status == 200);

            HttpResp adminLogin = httpRequest("POST", base + "/api/auth/login", null,
                    "{\"email\":\"admin.hep@um.edu.my\",\"password\":\"Password123!\"}");
            String adminToken = JsonUtil.extractStringValueAfterKey(adminLogin.body, "token", 0);
            HttpResp adminDash = httpRequest("GET", base + "/api/admin/dashboard", adminToken, null);
            HttpResp adminApps = httpRequest("GET", base + "/api/admin/organiser-applications", adminToken, null);
            HttpResp adminAct = httpRequest("GET", base + "/api/admin/activity", adminToken, null);
            check("React Admin demo login (admin.hep@um.edu.my) & /admin/dashboard + /admin/organiser-applications + /admin/activity return 200",
                    adminLogin.status == 200 && adminDash.status == 200 && adminDash.body.contains("\"categoryDistribution\"")
                    && adminApps.status == 200 && adminAct.status == 200 && adminAct.body.contains("EVENT_CREATED"));

            // UM Campus Map Coordinates check (FSKTM landmark: 3.1282, 101.6505)
            HttpResp fsktmEvt = httpRequest("GET", base + "/api/events/E0001", kwToken, null);
            check("UM Campus Map coordinates returned on GET /api/events/E0001 (FSKTM 3.1282, 101.6505)",
                    fsktmEvt.status == 200 && fsktmEvt.body.contains("3.1282")
                    && fsktmEvt.body.contains("101.6505")
                    && fsktmEvt.body.contains("VERIFIED_CAMPUS_LANDMARK"));

            // Endorsement Multipart PDF Upload + Admin Download + Unauthorized Guard
            byte[] fakePdf = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n".getBytes(StandardCharsets.ISO_8859_1);
            HttpResp pdfUp = multipartUpload(base + "/api/organiser-applications/upload", kwToken,
                    "hep_endorsement.pdf", "application/pdf", fakePdf);
            String uploadedUrl = JsonUtil.extractStringValueAfterKey(pdfUp.body, "supportingDocumentUrl", 0);
            check("Multipart PDF endorsement upload returns 201 and /api/uploads/ URL",
                    pdfUp.status == 201 && uploadedUrl != null && uploadedUrl.startsWith("/api/uploads/"));

            HttpResp badUp = multipartUpload(base + "/api/organiser-applications/upload", kwToken,
                    "malware.exe", "application/octet-stream", "MZbad".getBytes(StandardCharsets.ISO_8859_1));
            check("Multipart upload rejects disallowed .exe extension with 400",
                    badUp.status == 400 && badUp.body.contains("INVALID_INPUT"));

            HttpResp applyWithDoc = httpRequest("POST", base + "/api/organiser/apply", kwToken,
                    "{\"organisationName\":\"UM Robotics Guild\",\"positionTitle\":\"Secretary\","
                    + "\"documentName\":\"hep_endorsement.pdf\",\"supportingDocumentUrl\":\"" + uploadedUrl
                    + "\",\"supportingDocumentSize\":" + fakePdf.length
                    + ",\"supportingDocumentType\":\"application/pdf\","
                    + "\"reason\":\"Organizing official UM robotics workshops and campus competitions.\"}");
            String newAppId = JsonUtil.extractStringValueAfterKey(applyWithDoc.body, "id", 0);
            HttpResp adminDoc = httpRequest("GET", base + "/api/admin/organiser-applications/" + newAppId + "/document", adminToken, null);
            HttpResp otherStudentDoc = httpRequest("GET", base + "/api/admin/organiser-applications/" + newAppId + "/document", token, null);
            check("Admin can download uploaded endorsement PDF (200) while another student gets 403",
                    applyWithDoc.status == 201 && adminDoc.status == 200
                    && adminDoc.contentType.contains("application/pdf")
                    && adminDoc.body.startsWith("%PDF-1.4")
                    && otherStudentDoc.status == 403);

            // Google Calendar OAuth 2.0 & Sync Integration endpoints (graceful fallback when unconfigured)
            HttpResp gcalStatus = httpRequest("GET", base + "/api/integrations/google-calendar/status", kwToken, null);
            HttpResp gcalDisc = httpRequest("POST", base + "/api/integrations/google-calendar/disconnect", kwToken, "{}");
            check("Google Calendar status & disconnect return 200 with clean DISCONNECTED JSON",
                    gcalStatus.status == 200 && gcalStatus.body.contains("\"connectionState\":\"DISCONNECTED\"")
                    && gcalStatus.body.contains("\"backendConfigured\":false")
                    && gcalDisc.status == 200 && gcalDisc.body.contains("\"connectionState\":\"DISCONNECTED\""));
        } finally {
            server.stop();
        }

        deleteRecursive(tempRoot);

        System.out.println("================================================");
        System.out.println("RESULTS: " + passed + " passed, " + failed + " failed.");
        System.out.println("================================================");
        if (failed > 0) {
            System.exit(1);
        }
    }

    @FunctionalInterface
    private interface ThrowingAction {
        void run() throws Exception;
    }

    private static void check(String name, boolean condition) {
        if (condition) {
            passed++;
            System.out.println("[PASS] " + name);
        } else {
            failed++;
            System.out.println("[FAIL] " + name);
        }
    }

    private static void expectException(String name, Class<?> expectedType, ThrowingAction action) {
        try {
            action.run();
            failed++;
            System.out.println("[FAIL] " + name + " (no exception thrown)");
        } catch (Exception e) {
            if (expectedType.isInstance(e)) {
                passed++;
                System.out.println("[PASS] " + name + " -> caught " + e.getClass().getSimpleName());
            } else {
                failed++;
                System.out.println("[FAIL] " + name + " (expected " + expectedType.getSimpleName()
                        + ", got " + e.getClass().getSimpleName() + ": " + e.getMessage() + ")");
            }
        }
    }

    private static HttpResp multipartUpload(String urlStr, String bearerToken,
                                            String filename, String mimeType, byte[] fileBytes) throws Exception {
        String boundary = "----HappenUTestBoundary987654";
        HttpURLConnection conn = (HttpURLConnection) URI.create(urlStr).toURL().openConnection();
        conn.setRequestMethod("POST");
        conn.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
        if (bearerToken != null) conn.setRequestProperty("Authorization", "Bearer " + bearerToken);
        conn.setDoOutput(true);
        try (OutputStream os = conn.getOutputStream()) {
            String header = "--" + boundary + "\r\n"
                    + "Content-Disposition: form-data; name=\"file\"; filename=\"" + filename + "\"\r\n"
                    + "Content-Type: " + mimeType + "\r\n\r\n";
            os.write(header.getBytes(StandardCharsets.UTF_8));
            os.write(fileBytes);
            os.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        }
        int status = conn.getResponseCode();
        String ct = conn.getHeaderField("Content-Type");
        String cors = conn.getHeaderField("Access-Control-Allow-Origin");
        String nosniff = conn.getHeaderField("X-Content-Type-Options");
        InputStream is = status >= 200 && status < 400 ? conn.getInputStream() : conn.getErrorStream();
        String bodyStr = "";
        if (is != null) {
            java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = is.read(buf)) != -1) baos.write(buf, 0, n);
            bodyStr = new String(baos.toByteArray(), StandardCharsets.UTF_8);
        }
        conn.disconnect();
        return new HttpResp(status, bodyStr, ct, cors, nosniff);
    }

    private static class HttpResp {
        final int status;
        final String body;
        final String contentType;
        final String allowOrigin;
        final String noSniff;

        HttpResp(int status, String body, String contentType, String allowOrigin, String noSniff) {
            this.status = status;
            this.body = body;
            this.contentType = contentType == null ? "" : contentType;
            this.allowOrigin = allowOrigin == null ? "" : allowOrigin;
            this.noSniff = noSniff == null ? "" : noSniff;
        }
    }

    private static HttpResp httpRequest(String method, String urlStr, String bearerToken, String jsonBody) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) URI.create(urlStr).toURL().openConnection();
        conn.setRequestMethod(method);
        conn.setConnectTimeout(5000);
        conn.setReadTimeout(5000);
        if (bearerToken != null) {
            conn.setRequestProperty("Authorization", "Bearer " + bearerToken);
        }
        if (jsonBody != null) {
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
            try (OutputStream os = conn.getOutputStream()) {
                os.write(jsonBody.getBytes(StandardCharsets.UTF_8));
            }
        }
        int status = conn.getResponseCode();
        String ct = conn.getHeaderField("Content-Type");
        String cors = conn.getHeaderField("Access-Control-Allow-Origin");
        String nosniff = conn.getHeaderField("X-Content-Type-Options");
        InputStream stream = (status >= 200 && status < 300) ? conn.getInputStream() : conn.getErrorStream();
        StringBuilder sb = new StringBuilder();
        if (stream != null) {
            try (BufferedReader br = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) {
                    sb.append(line);
                }
            }
        }
        conn.disconnect();
        return new HttpResp(status, sb.toString(), ct, cors, nosniff);
    }

    private static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] kids = f.listFiles();
            if (kids != null) {
                for (int i = 0; i < kids.length; i++) deleteRecursive(kids[i]);
            }
        }
        f.delete();
    }
}
