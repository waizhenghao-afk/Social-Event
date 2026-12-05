package com.happenu.server;

import com.happenu.ai.AIHelper;
import com.happenu.ai.AIResult;
import com.happenu.ai.AnnouncementParser;
import com.happenu.ai.EventSafetyGuard;
import com.happenu.exception.EntityNotFoundException;
import com.happenu.exception.HappenUException;
import com.happenu.exception.InvalidInputException;
import com.happenu.exception.UnauthorizedActionException;
import com.happenu.manager.HappenUApp;
import com.happenu.model.AILogEntry;
import com.happenu.model.Event;
import com.happenu.model.EventFlag;
import com.happenu.model.Favourite;
import com.happenu.model.Notification;
import com.happenu.model.OrganiserApplication;
import com.happenu.model.Registration;
import com.happenu.model.Session;
import com.happenu.model.StudentUser;
import com.happenu.model.User;
import com.happenu.model.WaitlistEntry;
import com.happenu.util.JsonUtil;
import com.happenu.util.KeyValuePair;
import com.happenu.util.ValidationUtil;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Production-hardened, zero-dependency pure-Java HTTP REST API server built on
 * JDK's com.sun.net.httpserver.
 * - Bounded thread pool (8 threads) so slow AI calls never freeze normal browsing
 * - Full CORS preflight + security headers + 64 KB request body cap
 * - Pagination on GET /api/events
 * - Serves live browser playground at GET / and frontend SDK at GET /happenu-api.js
 */
public class HttpApiServer {
    private static final int MAX_BODY_BYTES = 65536; // 64 KB request size guard

    private final HappenUApp app;
    private final int port;
    private HttpServer server;
    private ExecutorService executor;

    public HttpApiServer(HappenUApp app, int port) {
        this.app = app;
        this.port = port;
    }

    public void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/api", new ApiRouter());
        server.createContext("/", new StaticPlaygroundHandler());
        executor = Executors.newFixedThreadPool(8);
        server.setExecutor(executor);
        server.start();
    }

    public void stop() {
        if (server != null) {
            server.stop(0);
        }
        if (executor != null) {
            executor.shutdownNow();
        }
    }

    public int getPort() {
        return server != null ? server.getAddress().getPort() : port;
    }

    private class StaticPlaygroundHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            addSecurityHeaders(ex);
            String path = ex.getRequestURI().getPath();
            if ("/".equals(path) || "/playground.html".equals(path)) {
                File html = resolveExistingFile("backend/playground.html", "playground.html");
                if (html != null) {
                    serveStaticFile(ex, html, "text/html; charset=UTF-8");
                    return;
                }
                sendOk(ex, 200, "{\"service\":\"HappenU Java Backend\",\"apiBase\":\"/api\",\"health\":\"/api/health\"}");
                return;
            }
            if ("/happenu-api.js".equals(path)) {
                File js = resolveExistingFile("frontend/happenu-api.js", "../frontend/happenu-api.js");
                if (js != null) {
                    serveStaticFile(ex, js, "application/javascript; charset=UTF-8");
                    return;
                }
            }
            sendError(ex, 404, "NOT_FOUND", "Resource not found: " + path);
        }
    }

    private class ApiRouter implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            addCorsAndSecurityHeaders(exchange);
            String method = exchange.getRequestMethod().toUpperCase();
            if ("OPTIONS".equals(method)) {
                exchange.sendResponseHeaders(204, -1);
                exchange.close();
                return;
            }

            String path = normalizePath(exchange.getRequestURI().getPath());
            KeyValuePair[] query = parseQuery(exchange.getRequestURI().getRawQuery());
            String token = extractBearerToken(exchange);

            try {
                routeRequest(exchange, method, path, query, token);
            } catch (HappenUException e) {
                sendError(exchange, e.getHttpStatus(), e.getErrorCode(), e.getMessage());
            } catch (Exception e) {
                sendError(exchange, 500, "INTERNAL_ERROR",
                        "Unexpected server error: " + (e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage()));
            }
        }
    }

    private void routeRequest(HttpExchange ex, String method, String path,
                              KeyValuePair[] query, String token) throws Exception {
        // --- Health & Metadata ---
        if ("GET".equals(method) && "/api/health".equals(path)) {
            String data = "{\"status\":\"UP\",\"service\":\"HappenU Java Backend\",\"aiConfigured\":"
                    + AIHelper.isConfigured() + ",\"stats\":" + app.getPlatformStatsJson() + "}";
            sendOk(ex, 200, data);
            return;
        }
        if ("GET".equals(method) && "/api/meta".equals(path)) {
            String data = "{\"categories\":" + JsonUtil.toJsonStringArray(ValidationUtil.VALID_CATEGORIES)
                    + ",\"communityIntents\":" + JsonUtil.toJsonStringArray(ValidationUtil.VALID_INTENTS)
                    + ",\"eventTiers\":[\"COMMUNITY\",\"OFFICIAL\"]"
                    + ",\"roles\":[\"STUDENT\",\"VERIFIED_ORGANISER\",\"ADMIN\"]"
                    + ",\"safetyLevels\":[\"SAFE\",\"CAUTION\",\"HIGH_RISK\"]}";
            sendOk(ex, 200, data);
            return;
        }

        // --- Auth ---
        if ("POST".equals(method) && "/api/auth/register".equals(path)) {
            KeyValuePair[] body = readJsonBody(ex);
            Session session = app.registerStudentAndLogin(
                    JsonUtil.getField(body, "fullName"),
                    JsonUtil.getField(body, "email"),
                    JsonUtil.getField(body, "password"),
                    JsonUtil.getField(body, "faculty"),
                    JsonUtil.getField(body, "interests")
            );
            User user = app.getUserManager().requireById(session.getUserId());
            sendOk(ex, 201, "{\"token\":" + JsonUtil.quote(session.getToken()) + ",\"user\":" + user.toJson() + "}");
            return;
        }
        if ("POST".equals(method) && "/api/auth/login".equals(path)) {
            KeyValuePair[] body = readJsonBody(ex);
            Session session = app.login(
                    JsonUtil.getField(body, "email"),
                    JsonUtil.getField(body, "password")
            );
            User user = app.getUserManager().requireById(session.getUserId());
            sendOk(ex, 200, "{\"token\":" + JsonUtil.quote(session.getToken()) + ",\"user\":" + user.toJson() + "}");
            return;
        }
        if ("POST".equals(method) && "/api/auth/logout".equals(path)) {
            app.logout(token);
            sendOk(ex, 200, "{\"loggedOut\":true}");
            return;
        }

        // --- Current User Profile, Lists, Notifications, Waitlist & Public Reputation ---
        if ("GET".equals(method) && "/api/users/me".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            sendOk(ex, 200, me.toJson());
            return;
        }
        if (("PATCH".equals(method) || "PUT".equals(method)) && "/api/users/me".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            KeyValuePair[] body = readJsonBody(ex);
            User updated = app.updateProfile(
                    me,
                    JsonUtil.getField(body, "fullName"),
                    JsonUtil.getField(body, "faculty"),
                    JsonUtil.getField(body, "interests")
            );
            sendOk(ex, 200, updated.toJson());
            return;
        }
        if ("GET".equals(method) && "/api/users/me/events".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            Event[] hosted = app.getEventManager().getEventsByHost(me.getId());
            sendOk(ex, 200, eventsToJsonArray(hosted));
            return;
        }
        if ("GET".equals(method) && "/api/users/me/registrations".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            boolean activeOnly = !"false".equalsIgnoreCase(JsonUtil.getField(query, "activeOnly"));
            Registration[] regs = app.getRegistrationManager().getRegistrationsByUser(me.getId(), activeOnly);
            sendOk(ex, 200, enrichedRegistrationsJson(regs));
            return;
        }
        if ("GET".equals(method) && "/api/users/me/favourites".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            Favourite[] favs = app.getFavouriteManager().getFavouritesByUser(me.getId());
            sendOk(ex, 200, enrichedFavouritesJson(favs));
            return;
        }
        if ("GET".equals(method) && "/api/users/me/waitlist".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            WaitlistEntry[] mine = app.getWaitlistManager().getByUser(me.getId());
            sendOk(ex, 200, enrichedWaitlistJson(mine));
            return;
        }
        if ("GET".equals(method) && "/api/users/me/notifications".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            Notification[] notes = app.getNotificationManager().getByUser(me.getId());
            int unread = app.getNotificationManager().countUnread(me.getId());
            sendOk(ex, 200, "{\"unreadCount\":" + unread + ",\"notifications\":" + notificationsToJsonArray(notes) + "}");
            return;
        }
        if (path.startsWith("/api/users/me/notifications/") && "POST".equals(method)) {
            User me = app.requireAuthenticatedUser(token);
            String rem = path.substring("/api/users/me/notifications/".length());
            String[] parts = splitPath(rem);
            if (parts.length == 2 && "read".equals(parts[1])) {
                Notification updated = app.markNotificationRead(me, parts[0]);
                sendOk(ex, 200, updated.toJson());
                return;
            }
        }
        if (path.startsWith("/api/users/") && path.endsWith("/reputation") && "GET".equals(method)) {
            String rem = path.substring("/api/users/".length());
            String[] parts = splitPath(rem);
            if (parts.length == 2 && "reputation".equals(parts[1])) {
                sendOk(ex, 200, app.computeHostReputationJson(parts[0]));
                return;
            }
        }

        // --- Events Collection (Paginated!) ---
        if ("GET".equals(method) && "/api/events".equals(path)) {
            User optional = app.findOptionalUser(token);
            boolean verifiedOnly = "true".equalsIgnoreCase(JsonUtil.getField(query, "verifiedOnly"));
            Event[] allMatched = app.discoverEvents(
                    optional,
                    JsonUtil.getField(query, "q"),
                    JsonUtil.getField(query, "category"),
                    JsonUtil.getField(query, "intent"),
                    JsonUtil.getField(query, "tier"),
                    verifiedOnly,
                    JsonUtil.getField(query, "dateFrom"),
                    JsonUtil.getField(query, "dateTo"),
                    JsonUtil.getField(query, "sortBy")
            );
            int page = parseIntOrDefault(JsonUtil.getField(query, "page"), 1, 1, 10000);
            int pageSize = parseIntOrDefault(JsonUtil.getField(query, "pageSize"), 20, 1, 100);
            int totalItems = allMatched.length;
            int totalPages = totalItems == 0 ? 1 : (totalItems + pageSize - 1) / pageSize;
            int start = (page - 1) * pageSize;
            int end = Math.min(totalItems, start + pageSize);
            int sliceLen = start >= totalItems ? 0 : (end - start);
            Event[] slice = new Event[sliceLen];
            for (int i = 0; i < sliceLen; i++) {
                slice[i] = allMatched[start + i];
            }
            String data = "{\"count\":" + slice.length
                    + ",\"pagination\":{\"page\":" + page + ",\"pageSize\":" + pageSize
                    + ",\"totalItems\":" + totalItems + ",\"totalPages\":" + totalPages + "}"
                    + ",\"events\":" + eventsToJsonArray(slice) + "}";
            sendOk(ex, 200, data);
            return;
        }
        if ("POST".equals(method) && "/api/events".equals(path)) {
            User host = app.requireAuthenticatedUser(token);
            KeyValuePair[] body = readJsonBody(ex);
            int capacity = ValidationUtil.parsePositiveInt(
                    JsonUtil.getField(body, "capacity"), "Capacity", 1, 10000);
            Event created = app.createEvent(
                    host,
                    JsonUtil.getField(body, "title"),
                    JsonUtil.getField(body, "description"),
                    JsonUtil.getField(body, "category"),
                    JsonUtil.getField(body, "communityIntent"),
                    JsonUtil.getField(body, "eventTier"),
                    JsonUtil.getField(body, "eventDate"),
                    JsonUtil.getField(body, "startTime"),
                    JsonUtil.getField(body, "endTime"),
                    JsonUtil.getField(body, "venue"),
                    JsonUtil.getField(body, "targetAudience"),
                    JsonUtil.getField(body, "registrationDeadline"),
                    JsonUtil.getField(body, "registrationInfo"),
                    capacity
            );
            sendOk(ex, 201, created.toJson());
            return;
        }

        // --- Event Item & Sub-resources: /api/events/{id}[/action] ---
        if (path.startsWith("/api/events/")) {
            String remainder = path.substring("/api/events/".length());
            String[] parts = splitPath(remainder);
            if (parts.length == 1) {
                String eventId = parts[0];
                if ("GET".equals(method)) {
                    User optional = app.findOptionalUser(token);
                    Event event = app.viewEvent(optional, eventId);
                    Registration activeReg = optional == null ? null
                            : app.getRegistrationManager().findActiveRegistration(optional.getId(), eventId);
                    boolean isFavourited = optional != null
                            && app.getFavouriteManager().isFavourited(optional.getId(), eventId);
                    int waitlistPos = optional == null ? 0
                            : app.getWaitlistManager().getPosition(optional.getId(), eventId);
                    int waitlistCount = app.getWaitlistManager().countForEvent(eventId);
                    String data = "{\"event\":" + event.toJson()
                            + ",\"isRegistered\":" + (activeReg != null)
                            + ",\"myCheckInCode\":" + JsonUtil.quote(activeReg == null ? "" : activeReg.getCheckInCode())
                            + ",\"isFavourited\":" + isFavourited
                            + ",\"waitlistCount\":" + waitlistCount
                            + ",\"myWaitlistPosition\":" + waitlistPos + "}";
                    sendOk(ex, 200, data);
                    return;
                }
                if ("PATCH".equals(method) || "PUT".equals(method)) {
                    User actor = app.requireAuthenticatedUser(token);
                    KeyValuePair[] body = readJsonBody(ex);
                    String capRaw = JsonUtil.getField(body, "capacity");
                    Integer capObj = (capRaw == null || capRaw.trim().isEmpty())
                            ? null : Integer.valueOf(ValidationUtil.parsePositiveInt(capRaw, "Capacity", 1, 10000));
                    Event updated = app.updateEvent(
                            actor, eventId,
                            JsonUtil.getField(body, "title"),
                            JsonUtil.getField(body, "description"),
                            JsonUtil.getField(body, "category"),
                            JsonUtil.getField(body, "communityIntent"),
                            JsonUtil.getField(body, "eventDate"),
                            JsonUtil.getField(body, "startTime"),
                            JsonUtil.getField(body, "endTime"),
                            JsonUtil.getField(body, "venue"),
                            JsonUtil.getField(body, "targetAudience"),
                            JsonUtil.getField(body, "registrationDeadline"),
                            JsonUtil.getField(body, "registrationInfo"),
                            capObj,
                            JsonUtil.getField(body, "status")
                    );
                    sendOk(ex, 200, updated.toJson());
                    return;
                }
                if ("DELETE".equals(method)) {
                    User actor = app.requireAuthenticatedUser(token);
                    app.deleteEvent(actor, eventId);
                    sendOk(ex, 200, "{\"deleted\":true,\"eventId\":" + JsonUtil.quote(eventId) + "}");
                    return;
                }
            } else if (parts.length == 2) {
                String eventId = parts[0];
                String action = parts[1];

                if ("register".equals(action) && "POST".equals(method)) {
                    User student = app.requireAuthenticatedUser(token);
                    KeyValuePair[] body = readJsonBody(ex);
                    Registration reg = app.registerForEvent(student, eventId, JsonUtil.getField(body, "note"));
                    sendOk(ex, 201, reg.toJson());
                    return;
                }
                if ("register".equals(action) && "DELETE".equals(method)) {
                    User student = app.requireAuthenticatedUser(token);
                    HappenUApp.CancelResult res = app.cancelRegistration(student, eventId);
                    String data = "{\"cancelled\":" + res.cancelled.toJson()
                            + ",\"promotedFromWaitlist\":"
                            + (res.promotedFromWaitlist == null ? "null" : res.promotedFromWaitlist.toJson()) + "}";
                    sendOk(ex, 200, data);
                    return;
                }
                if ("registrations".equals(action) && "GET".equals(method)) {
                    User actor = app.requireAuthenticatedUser(token);
                    Event event = app.getEventManager().requireById(eventId);
                    Registration[] roster = app.getRegistrationManager().getRegistrationsForEvent(actor, event);
                    int checkedIn = app.getRegistrationManager().countCheckedInForEvent(eventId);
                    sendOk(ex, 200, "{\"count\":" + roster.length + ",\"checkedInCount\":" + checkedIn
                            + ",\"registrations\":" + registrationsToJsonArray(roster) + "}");
                    return;
                }
                if ("check-in".equals(action) && "POST".equals(method)) {
                    User actor = app.requireAuthenticatedUser(token);
                    KeyValuePair[] body = readJsonBody(ex);
                    Registration checked = app.checkInAttendee(actor, eventId, JsonUtil.getField(body, "checkInCode"));
                    sendOk(ex, 200, checked.toJson());
                    return;
                }
                if ("waitlist".equals(action) && "POST".equals(method)) {
                    User student = app.requireAuthenticatedUser(token);
                    KeyValuePair[] body = readJsonBody(ex);
                    WaitlistEntry entry = app.joinWaitlist(student, eventId, JsonUtil.getField(body, "note"));
                    int pos = app.getWaitlistManager().getPosition(student.getId(), eventId);
                    sendOk(ex, 201, entry.toJson(pos));
                    return;
                }
                if ("waitlist".equals(action) && "DELETE".equals(method)) {
                    User student = app.requireAuthenticatedUser(token);
                    app.leaveWaitlist(student, eventId);
                    sendOk(ex, 200, "{\"removed\":true,\"eventId\":" + JsonUtil.quote(eventId) + "}");
                    return;
                }
                if ("waitlist".equals(action) && "GET".equals(method)) {
                    User optional = app.findOptionalUser(token);
                    int count = app.getWaitlistManager().countForEvent(eventId);
                    int pos = optional == null ? 0 : app.getWaitlistManager().getPosition(optional.getId(), eventId);
                    sendOk(ex, 200, "{\"eventId\":" + JsonUtil.quote(eventId)
                            + ",\"waitlistCount\":" + count + ",\"myPosition\":" + pos + "}");
                    return;
                }
                if ("calendar.ics".equals(action) && "GET".equals(method)) {
                    String ics = app.generateEventIcs(eventId);
                    ex.getResponseHeaders().set("Content-Type", "text/calendar; charset=UTF-8");
                    ex.getResponseHeaders().set("Content-Disposition",
                            "attachment; filename=\"happenu-" + eventId + ".ics\"");
                    byte[] bytes = ics.getBytes(StandardCharsets.UTF_8);
                    ex.sendResponseHeaders(200, bytes.length);
                    try (OutputStream os = ex.getResponseBody()) {
                        os.write(bytes);
                    }
                    return;
                }
                if ("favourite".equals(action) && "POST".equals(method)) {
                    User user = app.requireAuthenticatedUser(token);
                    Favourite fav = app.addFavourite(user, eventId);
                    sendOk(ex, 201, fav.toJson());
                    return;
                }
                if ("favourite".equals(action) && "DELETE".equals(method)) {
                    User user = app.requireAuthenticatedUser(token);
                    app.removeFavourite(user, eventId);
                    sendOk(ex, 200, "{\"removed\":true,\"eventId\":" + JsonUtil.quote(eventId) + "}");
                    return;
                }
                if ("flag".equals(action) && "POST".equals(method)) {
                    User reporter = app.requireAuthenticatedUser(token);
                    KeyValuePair[] body = readJsonBody(ex);
                    boolean quarantined = app.flagEvent(reporter, eventId, JsonUtil.getField(body, "reason"));
                    Event ev = app.getEventManager().requireById(eventId);
                    sendOk(ex, 201, "{\"eventId\":" + JsonUtil.quote(eventId)
                            + ",\"flagCount\":" + ev.getFlagCount()
                            + ",\"autoQuarantined\":" + quarantined
                            + ",\"eventStatus\":" + JsonUtil.quote(ev.getStatus()) + "}");
                    return;
                }
                if ("ai-summary".equals(action) && "POST".equals(method)) {
                    User optional = app.findOptionalUser(token);
                    boolean strict = "true".equalsIgnoreCase(JsonUtil.getField(query, "strict"));
                    AIResult result = app.summariseEvent(eventId, optional, strict);
                    sendOk(ex, 200, result.toJson());
                    return;
                }
                if ("ai-safety".equals(action) && "POST".equals(method)) {
                    User optional = app.findOptionalUser(token);
                    boolean strict = "true".equalsIgnoreCase(JsonUtil.getField(query, "strict"));
                    EventSafetyGuard.SafetyScanResult result = app.scanEventSafety(eventId, optional, strict);
                    sendOk(ex, 200, result.toJson());
                    return;
                }
            }
        }

        // --- AI Endpoints ---
        if ("POST".equals(method) && "/api/ai/recommendations".equals(path)) {
            User student = app.requireAuthenticatedUser(token);
            KeyValuePair[] body = readJsonBody(ex);
            boolean strict = "true".equalsIgnoreCase(JsonUtil.getField(query, "strict"));
            AIResult result = app.recommendEvents(student, JsonUtil.getField(body, "interests"), strict);
            sendOk(ex, 200, result.toJson());
            return;
        }
        if ("POST".equals(method) && "/api/ai/classify-event".equals(path)) {
            User actor = app.requireAuthenticatedUser(token);
            KeyValuePair[] body = readJsonBody(ex);
            boolean strict = "true".equalsIgnoreCase(JsonUtil.getField(query, "strict"));
            AIResult result = app.classifyEventDraft(
                    actor,
                    JsonUtil.getField(body, "title"),
                    JsonUtil.getField(body, "description"),
                    strict
            );
            sendOk(ex, 200, result.toJson());
            return;
        }
        if ("POST".equals(method) && "/api/ai/parse-announcement".equals(path)) {
            User actor = app.requireAuthenticatedUser(token);
            KeyValuePair[] body = readJsonBody(ex);
            boolean strict = "true".equalsIgnoreCase(JsonUtil.getField(query, "strict"));
            AnnouncementParser.ParsedAnnouncementResult parsed =
                    app.parseRawAnnouncement(actor, JsonUtil.getField(body, "rawText"), strict);
            sendOk(ex, 200, parsed.toJson());
            return;
        }
        if ("POST".equals(method) && "/api/ai/impact-report".equals(path)) {
            User actor = app.requireAuthenticatedUser(token);
            boolean strict = "true".equalsIgnoreCase(JsonUtil.getField(query, "strict"));
            AIResult result = app.generateImpactReport(actor, strict);
            sendOk(ex, 200, result.toJson());
            return;
        }

        // --- Optional Verified Organiser Applications ---
        if ("POST".equals(method) && "/api/organiser-applications".equals(path)) {
            User applicant = app.requireAuthenticatedUser(token);
            KeyValuePair[] body = readJsonBody(ex);
            OrganiserApplication created = app.applyForVerification(
                    applicant,
                    JsonUtil.getField(body, "organisationName"),
                    JsonUtil.getField(body, "roleInOrganisation"),
                    JsonUtil.getField(body, "verificationCodeRef"),
                    JsonUtil.getField(body, "pastTrackRecord"),
                    JsonUtil.getField(body, "proofLink"),
                    JsonUtil.getField(body, "statement")
            );
            sendOk(ex, 201, created.toJson());
            return;
        }
        if ("GET".equals(method) && "/api/organiser-applications/me".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            OrganiserApplication[] mine = app.getApplicationManager().getApplicationsByUser(me.getId());
            sendOk(ex, 200, applicationsToJsonArray(mine));
            return;
        }

        // --- Admin Endpoints ---
        if ("GET".equals(method) && "/api/admin/organiser-applications".equals(path)) {
            requireAdmin(token);
            OrganiserApplication[] apps = app.getApplicationManager().getApplications(JsonUtil.getField(query, "status"));
            sendOk(ex, 200, "{\"count\":" + apps.length + ",\"applications\":" + applicationsToJsonArray(apps) + "}");
            return;
        }
        if (path.startsWith("/api/admin/organiser-applications/")) {
            String remainder = path.substring("/api/admin/organiser-applications/".length());
            String[] parts = splitPath(remainder);
            if (parts.length == 2 && "POST".equals(method)) {
                User admin = requireAdmin(token);
                String appId = parts[0];
                String action = parts[1];
                if ("ai-assess".equals(action)) {
                    boolean strict = "true".equalsIgnoreCase(JsonUtil.getField(query, "strict"));
                    AIResult result = app.assessOrganiserApplication(admin, appId, strict);
                    sendOk(ex, 200, result.toJson());
                    return;
                }
                if ("review".equals(action)) {
                    KeyValuePair[] body = readJsonBody(ex);
                    String approveRaw = JsonUtil.getField(body, "approve");
                    if (approveRaw == null) {
                        throw new InvalidInputException("Field 'approve' (true or false) is required.");
                    }
                    boolean approve = Boolean.parseBoolean(approveRaw);
                    OrganiserApplication reviewed = app.reviewOrganiserApplication(
                            admin, appId, approve, JsonUtil.getField(body, "adminNotes")
                    );
                    sendOk(ex, 200, reviewed.toJson());
                    return;
                }
            }
        }
        if (path.startsWith("/api/admin/events/")) {
            String remainder = path.substring("/api/admin/events/".length());
            String[] parts = splitPath(remainder);
            if (parts.length == 2) {
                User admin = requireAdmin(token);
                String eventId = parts[0];
                String action = parts[1];
                if ("flags".equals(action) && "GET".equals(method)) {
                    EventFlag[] flags = app.getFlagManager().getFlagsForEvent(eventId);
                    sendOk(ex, 200, "{\"count\":" + flags.length + ",\"flags\":" + flagsToJsonArray(flags) + "}");
                    return;
                }
                if ("resolve-flags".equals(action) && "POST".equals(method)) {
                    KeyValuePair[] body = readJsonBody(ex);
                    String restoreRaw = JsonUtil.getField(body, "restorePublished");
                    if (restoreRaw == null) {
                        throw new InvalidInputException("Field 'restorePublished' (true or false) is required.");
                    }
                    Event resolved = app.resolveEventFlags(
                            admin, eventId, Boolean.parseBoolean(restoreRaw), JsonUtil.getField(body, "adminNote")
                    );
                    sendOk(ex, 200, resolved.toJson());
                    return;
                }
            }
        }
        if ("GET".equals(method) && "/api/admin/users".equals(path)) {
            requireAdmin(token);
            User[] all = app.getUserManager().getAllUsers();
            sendOk(ex, 200, "{\"count\":" + all.length + ",\"users\":" + usersToJsonArray(all) + "}");
            return;
        }
        if (path.startsWith("/api/admin/users/")) {
            String remainder = path.substring("/api/admin/users/".length());
            String[] parts = splitPath(remainder);
            if (parts.length == 2) {
                User admin = requireAdmin(token);
                String targetUserId = parts[0];
                String action = parts[1];
                if ("revoke-verification".equals(action) && "POST".equals(method)) {
                    StudentUser downgraded = app.revokeUserVerification(admin, targetUserId);
                    sendOk(ex, 200, downgraded.toJson());
                    return;
                }
                if ("status".equals(action) && ("PATCH".equals(method) || "PUT".equals(method))) {
                    KeyValuePair[] body = readJsonBody(ex);
                    String activeRaw = JsonUtil.getField(body, "active");
                    if (activeRaw == null) {
                        throw new InvalidInputException("Field 'active' (true or false) is required.");
                    }
                    User updated = app.setUserActive(admin, targetUserId, Boolean.parseBoolean(activeRaw));
                    sendOk(ex, 200, updated.toJson());
                    return;
                }
            }
        }
        if ("GET".equals(method) && "/api/admin/stats".equals(path)) {
            requireAdmin(token);
            sendOk(ex, 200, app.getPlatformStatsJson());
            return;
        }
        if ("GET".equals(method) && "/api/admin/ai-logs".equals(path)) {
            requireAdmin(token);
            AILogEntry[] logs = app.getFileManager().loadAiLogs();
            sendOk(ex, 200, "{\"count\":" + logs.length + ",\"logs\":" + aiLogsToJsonArray(logs) + "}");
            return;
        }

        throw new EntityNotFoundException("Endpoint not found: " + method + " " + path);
    }

    private User requireAdmin(String token) throws Exception {
        User user = app.requireAuthenticatedUser(token);
        if (!user.canReviewApplications()) {
            throw new UnauthorizedActionException("Administrator privileges are required for this endpoint.");
        }
        return user;
    }

    // --- JSON Array Serialization Helpers ---

    private String eventsToJsonArray(Event[] list) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(list[i].toJson());
        }
        sb.append(']');
        return sb.toString();
    }

    private String usersToJsonArray(User[] list) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(list[i].toJson());
        }
        sb.append(']');
        return sb.toString();
    }

    private String registrationsToJsonArray(Registration[] list) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(list[i].toJson());
        }
        sb.append(']');
        return sb.toString();
    }

    private String notificationsToJsonArray(Notification[] list) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(list[i].toJson());
        }
        sb.append(']');
        return sb.toString();
    }

    private String flagsToJsonArray(EventFlag[] list) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(list[i].toJson());
        }
        sb.append(']');
        return sb.toString();
    }

    private String enrichedRegistrationsJson(Registration[] regs) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < regs.length; i++) {
            if (i > 0) sb.append(',');
            Event ev = app.getEventManager().findById(regs[i].getEventId());
            sb.append("{\"registration\":").append(regs[i].toJson())
              .append(",\"event\":").append(ev == null ? "null" : ev.toJson())
              .append('}');
        }
        sb.append(']');
        return sb.toString();
    }

    private String enrichedFavouritesJson(Favourite[] favs) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < favs.length; i++) {
            if (i > 0) sb.append(',');
            Event ev = app.getEventManager().findById(favs[i].getEventId());
            sb.append("{\"favourite\":").append(favs[i].toJson())
              .append(",\"event\":").append(ev == null ? "null" : ev.toJson())
              .append('}');
        }
        sb.append(']');
        return sb.toString();
    }

    private String enrichedWaitlistJson(WaitlistEntry[] entries) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < entries.length; i++) {
            if (i > 0) sb.append(',');
            int pos = app.getWaitlistManager().getPosition(entries[i].getUserId(), entries[i].getEventId());
            Event ev = app.getEventManager().findById(entries[i].getEventId());
            sb.append("{\"waitlist\":").append(entries[i].toJson(pos))
              .append(",\"event\":").append(ev == null ? "null" : ev.toJson())
              .append('}');
        }
        sb.append(']');
        return sb.toString();
    }

    private String applicationsToJsonArray(OrganiserApplication[] apps) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < apps.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(apps[i].toJson());
        }
        sb.append(']');
        return sb.toString();
    }

    private String aiLogsToJsonArray(AILogEntry[] logs) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < logs.length; i++) {
            if (i > 0) sb.append(',');
            sb.append("{\"timestamp\":").append(JsonUtil.quote(logs[i].getTimestamp()))
              .append(",\"userId\":").append(JsonUtil.quote(logs[i].getUserId()))
              .append(",\"feature\":").append(JsonUtil.quote(logs[i].getFeatureName()))
              .append(",\"status\":").append(JsonUtil.quote(logs[i].getStatus()))
              .append(",\"promptSummary\":").append(JsonUtil.quote(logs[i].getPromptSummary()))
              .append(",\"response\":").append(JsonUtil.quote(logs[i].getResponseText()))
              .append('}');
        }
        sb.append(']');
        return sb.toString();
    }

    // --- HTTP & Security Helpers ---

    private void addSecurityHeaders(HttpExchange ex) {
        ex.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        ex.getResponseHeaders().set("X-Frame-Options", "DENY");
        ex.getResponseHeaders().set("Referrer-Policy", "no-referrer");
        ex.getResponseHeaders().set("Cache-Control", "no-store");
    }

    private void addCorsAndSecurityHeaders(HttpExchange ex) {
        addSecurityHeaders(ex);
        ex.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
        ex.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
        ex.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type, Authorization");
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
    }

    private void sendOk(HttpExchange ex, int status, String dataJson) throws IOException {
        writeJson(ex, status, "{\"ok\":true,\"data\":" + dataJson + "}");
    }

    private void sendError(HttpExchange ex, int status, String code, String message) throws IOException {
        writeJson(ex, status, "{\"ok\":false,\"error\":{\"code\":" + JsonUtil.quote(code)
                + ",\"message\":" + JsonUtil.quote(message) + "}}");
    }

    private void writeJson(HttpExchange ex, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    private void serveStaticFile(HttpExchange ex, File file, String contentType) throws IOException {
        byte[] bytes = Files.readAllBytes(file.toPath());
        ex.getResponseHeaders().set("Content-Type", contentType);
        ex.sendResponseHeaders(200, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    private File resolveExistingFile(String primary, String fallback) {
        File f1 = new File(primary);
        if (f1.exists() && f1.isFile()) return f1;
        File f2 = new File(fallback);
        if (f2.exists() && f2.isFile()) return f2;
        return null;
    }

    private KeyValuePair[] readJsonBody(HttpExchange ex) throws IOException, InvalidInputException {
        InputStream in = ex.getRequestBody();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        int total = 0;
        int read;
        while ((read = in.read(buf)) != -1) {
            total += read;
            if (total > MAX_BODY_BYTES) {
                throw new InvalidInputException("Request body exceeds maximum allowed size (64 KB).");
            }
            out.write(buf, 0, read);
        }
        String raw = new String(out.toByteArray(), StandardCharsets.UTF_8);
        return JsonUtil.parseFlatObject(raw);
    }

    private String extractBearerToken(HttpExchange ex) {
        String auth = ex.getRequestHeaders().getFirst("Authorization");
        if (auth == null) return null;
        String trimmed = auth.trim();
        if (trimmed.length() > 7 && trimmed.substring(0, 7).equalsIgnoreCase("Bearer ")) {
            return trimmed.substring(7).trim();
        }
        return trimmed;
    }

    private String normalizePath(String path) {
        if (path == null || path.isEmpty()) return "/";
        if (path.length() > 1 && path.endsWith("/")) return path.substring(0, path.length() - 1);
        return path;
    }

    private String[] splitPath(String segment) {
        if (segment == null || segment.isEmpty()) return new String[0];
        int count = 1;
        for (int i = 0; i < segment.length(); i++) {
            if (segment.charAt(i) == '/') count++;
        }
        String[] parts = new String[count];
        int idx = 0, start = 0;
        for (int i = 0; i < segment.length(); i++) {
            if (segment.charAt(i) == '/') {
                parts[idx++] = segment.substring(start, i);
                start = i + 1;
            }
        }
        parts[idx] = segment.substring(start);
        return parts;
    }

    private KeyValuePair[] parseQuery(String rawQuery) {
        if (rawQuery == null || rawQuery.isEmpty()) return new KeyValuePair[0];
        int count = 1;
        for (int i = 0; i < rawQuery.length(); i++) {
            if (rawQuery.charAt(i) == '&') count++;
        }
        KeyValuePair[] temp = new KeyValuePair[count];
        int outCount = 0;
        int start = 0;
        for (int i = 0; i <= rawQuery.length(); i++) {
            if (i == rawQuery.length() || rawQuery.charAt(i) == '&') {
                String pair = rawQuery.substring(start, i);
                start = i + 1;
                if (pair.isEmpty()) continue;
                int eq = pair.indexOf('=');
                String k = eq >= 0 ? urlDecode(pair.substring(0, eq)) : urlDecode(pair);
                String v = eq >= 0 ? urlDecode(pair.substring(eq + 1)) : "";
                temp[outCount++] = new KeyValuePair(k, v);
            }
        }
        KeyValuePair[] exact = new KeyValuePair[outCount];
        for (int i = 0; i < outCount; i++) exact[i] = temp[i];
        return exact;
    }

    private int parseIntOrDefault(String raw, int def, int min, int max) {
        if (raw == null || raw.trim().isEmpty()) return def;
        try {
            int v = Integer.parseInt(raw.trim());
            if (v < min) return min;
            if (v > max) return max;
            return v;
        } catch (NumberFormatException e) {
            return def;
        }
    }

    private String urlDecode(String s) {
        try {
            return URLDecoder.decode(s, "UTF-8");
        } catch (Exception e) {
            return s;
        }
    }
}
