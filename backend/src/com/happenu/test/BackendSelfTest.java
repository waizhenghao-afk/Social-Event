package com.happenu.test;

import com.happenu.ai.AIResult;
import com.happenu.exception.AIServiceException;
import com.happenu.exception.AuthenticationException;
import com.happenu.exception.DuplicateRegistrationException;
import com.happenu.exception.EventFullException;
import com.happenu.exception.InvalidInputException;
import com.happenu.exception.RegistrationClosedException;
import com.happenu.exception.ScheduleConflictException;
import com.happenu.exception.UnauthorizedActionException;
import com.happenu.manager.HappenUApp;
import com.happenu.model.AILogEntry;
import com.happenu.model.Event;
import com.happenu.model.OrganiserApplication;
import com.happenu.model.Registration;
import com.happenu.model.Session;
import com.happenu.model.User;
import com.happenu.server.HttpApiServer;
import com.happenu.util.JsonUtil;
import java.io.BufferedReader;
import java.io.File;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

/**
 * Pure-Java automated verification suite (zero external test libraries, zero java.util Collections).
 * Verifies OOP polymorphism, open community publishing, optional Verified Organiser workflow,
 * all custom exceptions, .txt persistence across restart, AI fallback + logging, and live HTTP API.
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

        System.out.println("=== Running HappenU Backend Self-Test Suite ===");
        System.out.println("Test workspace: " + tempRoot.getAbsolutePath());

        HappenUApp app = new HappenUApp(dataDir.getAbsolutePath(), reportsDir.getAbsolutePath(), missingConfig);

        // 1. Seed data & Polymorphism
        User admin = app.getUserManager().findByEmail("admin@happenu.um.edu.my");
        User pekom = app.getUserManager().findByEmail("pekom@um.edu.my");
        User kasun = app.getUserManager().findByEmail("kasun@siswa.um.edu.my");
        check("Seeded users exist", admin != null && pekom != null && kasun != null);
        check("Polymorphic roles", "ADMIN".equals(admin.getRole())
                && "VERIFIED_ORGANISER".equals(pekom.getRole())
                && "STUDENT".equals(kasun.getRole()));
        check("Polymorphic quotas & priority boost",
                !kasun.isVerifiedOrganiser() && kasun.getFeedPriorityBoost() == 0 && kasun.getMaxEventCapacity() == 100
                && pekom.isVerifiedOrganiser() && pekom.getFeedPriorityBoost() == 100 && pekom.getMaxEventCapacity() == 5000);

        // 2. Auth happy path & failure cases
        Session newStudentSess = app.registerStudentAndLogin(
                "Wei Jie Tan", "weijie@siswa.um.edu.my", "Pass1234", "FSKTM", "Technology,Sports");
        User weijie = app.requireAuthenticatedUser(newStudentSess.getToken());
        check("Student registration & session auth", "STUDENT".equals(weijie.getRole()));

        expectException("Wrong password throws AuthenticationException", AuthenticationException.class, () -> {
            app.login("weijie@siswa.um.edu.my", "WrongPass");
        });
        expectException("Duplicate email throws InvalidInputException", InvalidInputException.class, () -> {
            app.registerStudentAndLogin("Dup", "weijie@siswa.um.edu.my", "Pass1234", "FSKTM", "");
        });

        // 3. Open Community Publishing by unverified student + guardrails
        String futureDate = LocalDate.now().plusDays(15).toString();
        Event communityPost = app.createEvent(
                weijie,
                "Seeking 3 Study Buddies | WIX1002 Lab Practice",
                "Open peer-help meetup! Pipes | commas, and\nnewlines should survive .txt reload intact.",
                "Academic", "SEEKING_HELP", "COMMUNITY",
                futureDate, "14:00", "16:00", "FSKTM Block B Room 2",
                "Year 1 CS students", futureDate, "Register on HappenU", 2
        );
        check("Unverified student published COMMUNITY event",
                Event.TIER_COMMUNITY.equals(communityPost.getEventTier()) && !communityPost.isHostVerified());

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
        Event[] verifiedOnly = app.discoverEvents(weijie, null, null, null, null, true, null, null, "priority");
        boolean allVerified = verifiedOnly.length > 0;
        for (int i = 0; i < verifiedOnly.length; i++) {
            if (!verifiedOnly[i].isHostVerified()) allVerified = false;
        }
        check("verifiedOnly filter returns only certified hosts", allVerified);

        // 5. Registration rules: happy path, duplicate, schedule clash, full, closed, cancel
        Registration r1 = app.registerForEvent(kasun, communityPost.getId(), "Excited to join!");
        check("Registration increments seat count", r1 != null && communityPost.getRegisteredCount() == 1);

        expectException("Duplicate registration throws DuplicateRegistrationException",
                DuplicateRegistrationException.class, () -> {
            app.registerForEvent(kasun, communityPost.getId(), "Again");
        });

        // Overlapping event on same date/time
        Event overlappingEvent = app.createEvent(
                pekom, "Clashing Tech Talk", "Overlaps 15:00-17:00", "Technology", "SHARING", "OFFICIAL",
                futureDate, "15:00", "17:00", "FSKTM DK2", "All", futureDate, "", 50
        );
        expectException("Overlapping event throws ScheduleConflictException",
                ScheduleConflictException.class, () -> {
            app.registerForEvent(kasun, overlappingEvent.getId(), "");
        });

        // Fill capacity (capacity = 2, kasun took seat 1, weijie takes seat 2, pekom fails)
        app.registerForEvent(weijie, communityPost.getId(), "");
        expectException("Full event throws EventFullException", EventFullException.class, () -> {
            app.registerForEvent(pekom, communityPost.getId(), "");
        });

        // Cancel frees seat
        app.cancelRegistration(weijie, communityPost.getId());
        check("Cancel registration frees seat", communityPost.getRegisteredCount() == 1);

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

        // 6. Optional Verified Organiser Certification Workflow + AI Assessment + Revocation
        OrganiserApplication newApp = app.applyForVerification(
                weijie, "UM Robotics & Maker Club", "President", "HEPA-UM-ROB-2026",
                "Hosted 3 robotics bootcamps", "https://instagram.com/umrobotics",
                "Requesting Verified Organiser badge for official robotics competitions."
        );
        check("Student submitted optional verification app", OrganiserApplication.STATUS_PENDING.equals(newApp.getStatus()));

        AIResult assessRes = app.assessOrganiserApplication(admin, newApp.getId(), false);
        check("Admin AI verification brief works offline with fallback",
                assessRes.isFallbackUsed() && !assessRes.getContent().isEmpty());

        app.reviewOrganiserApplication(admin, newApp.getId(), true, "HEPA code verified.");
        User upgradedWeijie = app.getUserManager().requireById(weijie.getId());
        check("Approved student upgraded polymorphically to VerifiedOrganiserUser",
                "VERIFIED_ORGANISER".equals(upgradedWeijie.getRole()) && upgradedWeijie.isVerifiedOrganiser());
        check("Existing event synced with verified host badge",
                app.getEventManager().requireById(communityPost.getId()).isHostVerified());

        Event officialByWeijie = app.createEvent(
                upgradedWeijie, "UM Robotics National Challenge", "Official flagship competition",
                "Technology", "COMPETITION", "OFFICIAL",
                LocalDate.now().plusDays(20).toString(), "09:00", "17:00", "DTC", "All",
                LocalDate.now().plusDays(18).toString(), "Register online", 300
        );
        check("Newly verified organiser can publish OFFICIAL 300-seat event",
                Event.TIER_OFFICIAL.equals(officialByWeijie.getEventTier())
                && officialByWeijie.getPriorityScore() == 100);

        // 7. All 5 AI features: strict AIServiceException + graceful fallback + ai_log.txt + report .txt
        expectException("Strict AI call without config.txt throws AIServiceException",
                AIServiceException.class, () -> {
            app.summariseEvent("E0001", kasun, true);
        });
        AIResult sumRes = app.summariseEvent("E0001", kasun, false);
        AIResult recRes = app.recommendEvents(kasun, "AI,Volunteering", false);
        AIResult clsRes = app.classifyEventDraft(kasun, "Looking for Java hackathon teammates", "Need 2 builders", false);
        AIResult repRes = app.generateImpactReport(upgradedWeijie, false);

        check("AI Event Summariser fallback works", sumRes.isFallbackUsed() && sumRes.getContent().contains("UM AI"));
        check("AI Personalised Recommendation fallback works", recRes.isFallbackUsed() && recRes.getContent().contains("[E"));
        check("AI Category Classifier fallback works", clsRes.isFallbackUsed() && clsRes.getContent().contains("Technology"));
        File reportFile = new File(repRes.getReportFilePath());
        check("AI Impact Report saved to .txt file", reportFile.exists() && reportFile.length() > 100);

        AILogEntry[] logs = app.getFileManager().loadAiLogs();
        check("All AI replies persisted to ai_log.txt", logs.length >= 5);

        // Revoke verification returns user cleanly to StudentUser
        app.revokeUserVerification(admin, upgradedWeijie.getId());
        User revoked = app.getUserManager().requireById(weijie.getId());
        check("Admin revoke returns user to StudentUser", "STUDENT".equals(revoked.getRole()) && !revoked.isVerifiedOrganiser());

        // 8. Full Restart Persistence Reload Test
        HappenUApp reloaded = new HappenUApp(dataDir.getAbsolutePath(), reportsDir.getAbsolutePath(), missingConfig);
        Event reloadedCommunity = reloaded.getEventManager().findById(communityPost.getId());
        check("Persistence reload preserves events with pipes/commas/newlines",
                reloadedCommunity != null
                && reloadedCommunity.getTitle().equals(communityPost.getTitle())
                && reloadedCommunity.getDescription().equals(communityPost.getDescription())
                && reloadedCommunity.getRegisteredCount() == 1);
        check("Persistence reload preserves users, regs, and apps",
                reloaded.getUserManager().getUserCount() == app.getUserManager().getUserCount()
                && reloaded.getApplicationManager().getApplicationCount() == app.getApplicationManager().getApplicationCount());

        // 9. Live HTTP REST API End-to-End Smoke Test on ephemeral port
        HttpApiServer server = new HttpApiServer(reloaded, 0);
        server.start();
        try {
            String base = "http://127.0.0.1:" + server.getPort();
            HttpResp health = httpRequest("GET", base + "/api/health", null, null);
            check("HTTP GET /api/health returns 200 ok", health.status == 200 && health.body.contains("\"ok\":true"));

            HttpResp login = httpRequest("POST", base + "/api/auth/login", null,
                    "{\"email\":\"kasun@siswa.um.edu.my\",\"password\":\"Student123!\"}");
            String token = JsonUtil.extractStringValueAfterKey(login.body, "token", 0);
            check("HTTP POST /api/auth/login returns bearer token", login.status == 200 && token != null && token.length() > 20);

            HttpResp eventsResp = httpRequest("GET", base + "/api/events?verifiedOnly=true", token, null);
            check("HTTP GET /api/events?verifiedOnly=true returns 200", eventsResp.status == 200 && eventsResp.body.contains("E0001"));

            HttpResp strictAi = httpRequest("POST", base + "/api/events/E0001/ai-summary?strict=true", token, "{}");
            check("HTTP strict AI without key returns 503 AI_SERVICE_UNAVAILABLE",
                    strictAi.status == 503 && strictAi.body.contains("AI_SERVICE_UNAVAILABLE"));

            HttpResp fallbackAi = httpRequest("POST", base + "/api/events/E0001/ai-summary", token, "{}");
            check("HTTP fallback AI returns 200 with fallbackUsed=true",
                    fallbackAi.status == 200 && fallbackAi.body.contains("\"fallbackUsed\":true"));

            HttpResp unauthAdmin = httpRequest("GET", base + "/api/admin/users", token, null);
            check("HTTP student calling admin endpoint returns 403",
                    unauthAdmin.status == 403 && unauthAdmin.body.contains("UNAUTHORIZED_ACTION"));
        } finally {
            server.stop();
        }

        // Cleanup temp directory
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

    private static class HttpResp {
        final int status;
        final String body;
        HttpResp(int status, String body) {
            this.status = status;
            this.body = body;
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
        return new HttpResp(status, sb.toString());
    }

    private static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] kids = f.listFiles();
            if (kids != null) {
                for (int i = 0; i < kids.length; i++) {
                    deleteRecursive(kids[i]);
                }
            }
        }
        f.delete();
    }
}
