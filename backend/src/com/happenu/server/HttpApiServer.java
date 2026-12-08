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
 * Speaks natively to the React/TypeScript frontend (src/services/*.ts) AND all
 * HappenU Stage-2 endpoints (AI WhatsApp Parser, Scam Shield, FIFO Waitlist,
 * Check-In Pass Codes, .ics Calendar, Notifications).
 */
public class HttpApiServer {
    private static final int MAX_BODY_BYTES = 65536;
    private static final int MAX_UPLOAD_FILE_BYTES = 10 * 1024 * 1024;       // 10 MB max endorsement file
    private static final int MAX_MULTIPART_BODY_BYTES = 10 * 1024 * 1024 + 512 * 1024; // 10.5 MB incl. headers

    private final HappenUApp app;
    private final GoogleCalendarIntegrationService googleCalendarService;
    private final int port;
    private HttpServer server;
    private ExecutorService executor;

    public HttpApiServer(HappenUApp app, int port) {
        this.app = app;
        this.googleCalendarService = new GoogleCalendarIntegrationService(app);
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
        if (server != null) server.stop(0);
        if (executor != null) executor.shutdownNow();
    }

    public int getPort() {
        return server != null ? server.getAddress().getPort() : port;
    }

    private class StaticPlaygroundHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            addSecurityHeaders(ex);
            String path = ex.getRequestURI().getPath();
            if (path == null || path.isEmpty()) path = "/";

            if ("/playground.html".equals(path)) {
                File html = resolveExistingFile("backend/playground.html", "playground.html");
                if (html != null) {
                    serveStaticFile(ex, html, "text/html; charset=UTF-8");
                    return;
                }
            }
            if ("/happenu-api.js".equals(path)) {
                File js = resolveExistingFile("frontend/happenu-api.js", "../frontend/happenu-api.js");
                if (js != null) {
                    serveStaticFile(ex, js, "application/javascript; charset=UTF-8");
                    return;
                }
            }

            // Serve built React SPA from dist/ if present (single-URL deployment & local run!)
            File distDir = resolveExistingDir("dist", "../dist");
            if (distDir != null) {
                String cleanPath = "/".equals(path) ? "/index.html" : path;
                if (!cleanPath.contains("..")) {
                    File candidate = new File(distDir, cleanPath.substring(1));
                    String canonicalDist = distDir.getCanonicalPath();
                    String canonicalTarget = candidate.getCanonicalPath();
                    if (canonicalTarget.startsWith(canonicalDist) && candidate.exists() && candidate.isFile()) {
                        serveStaticFile(ex, candidate, guessContentType(candidate.getName()));
                        return;
                    }
                }
                // SPA fallback for React Router routes (/discover, /events/E0001, /login, /admin, etc.)
                File indexHtml = new File(distDir, "index.html");
                if (indexHtml.exists() && indexHtml.isFile()) {
                    serveStaticFile(ex, indexHtml, "text/html; charset=UTF-8");
                    return;
                }
            }

            if ("/".equals(path)) {
                File html = resolveExistingFile("backend/playground.html", "playground.html");
                if (html != null) {
                    serveStaticFile(ex, html, "text/html; charset=UTF-8");
                    return;
                }
                sendOk(ex, 200, "{\"service\":\"HappenU Java Backend\",\"apiBase\":\"/api\",\"health\":\"/api/health\"}");
                return;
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
                    + ",\"roles\":[\"STUDENT\",\"ORGANISER\",\"ADMIN\"]"
                    + ",\"safetyLevels\":[\"SAFE\",\"CAUTION\",\"HIGH_RISK\"]}";
            sendOk(ex, 200, data);
            return;
        }

        // --- Auth & Profile (supports both React /api/auth/me, /api/users/profile & /api/users/me) ---
        if ("POST".equals(method) && "/api/auth/register".equals(path)) {
            KeyValuePair[] body = readJsonBody(ex);
            String fullName = firstNonEmpty(JsonUtil.getField(body, "fullName"), JsonUtil.getField(body, "name"));
            String interests = normalizeInterestsField(JsonUtil.getField(body, "interests"));
            Session session = app.registerStudentAndLogin(
                    fullName,
                    JsonUtil.getField(body, "email"),
                    JsonUtil.getField(body, "password"),
                    JsonUtil.getField(body, "faculty"),
                    interests
            );
            User user = app.getUserManager().requireById(session.getUserId());
            String matric = JsonUtil.getField(body, "matricNumber");
            if (matric != null && !matric.trim().isEmpty()) {
                user.setMatricNumber(matric);
                app.getFileManager().saveUsers(app.getUserManager().getAllUsers());
            }
            sendOk(ex, 201, "{\"token\":" + JsonUtil.quote(session.getToken())
                    + ",\"user\":" + FrontendDtoMapper.toUserJson(user) + "}");
            return;
        }
        if ("POST".equals(method) && "/api/auth/login".equals(path)) {
            KeyValuePair[] body = readJsonBody(ex);
            Session session = app.login(
                    JsonUtil.getField(body, "email"),
                    JsonUtil.getField(body, "password")
            );
            User user = app.getUserManager().requireById(session.getUserId());
            sendOk(ex, 200, "{\"token\":" + JsonUtil.quote(session.getToken())
                    + ",\"user\":" + FrontendDtoMapper.toUserJson(user) + "}");
            return;
        }
        if ("POST".equals(method) && "/api/auth/logout".equals(path)) {
            app.logout(token);
            sendOk(ex, 200, "{\"loggedOut\":true}");
            return;
        }
        if ("GET".equals(method) && ("/api/auth/me".equals(path) || "/api/users/me".equals(path))) {
            User me = app.requireAuthenticatedUser(token);
            sendOk(ex, 200, FrontendDtoMapper.toUserJson(me));
            return;
        }
        if (("PATCH".equals(method) || "PUT".equals(method))
                && ("/api/users/me".equals(path) || "/api/users/profile".equals(path) || "/api/auth/profile".equals(path))) {
            User me = app.requireAuthenticatedUser(token);
            KeyValuePair[] body = readJsonBody(ex);
            String fullName = firstNonEmpty(JsonUtil.getField(body, "fullName"), JsonUtil.getField(body, "name"));
            String interests = bodyHasField(body, "interests")
                    ? normalizeInterestsField(JsonUtil.getField(body, "interests")) : null;
            User updated = app.updateProfile(me, fullName, JsonUtil.getField(body, "faculty"), interests);
            String matric = JsonUtil.getField(body, "matricNumber");
            if (matric != null) {
                updated.setMatricNumber(matric);
                app.getFileManager().saveUsers(app.getUserManager().getAllUsers());
            }
            sendOk(ex, 200, FrontendDtoMapper.toUserJson(updated));
            return;
        }

        // --- Personal Lists, Notifications, Waitlist & Host Reputation ---
        if ("GET".equals(method) && "/api/users/me/events".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            sendOk(ex, 200, eventsToJsonArray(app.getEventManager().getEventsByHost(me.getId())));
            return;
        }
        if ("GET".equals(method) && "/api/users/me/registrations".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            boolean activeOnly = !"false".equalsIgnoreCase(JsonUtil.getField(query, "activeOnly"));
            Registration[] regs = app.getRegistrationManager().getRegistrationsByUser(me.getId(), activeOnly);
            sendOk(ex, 200, enrichedRegistrationsJson(regs));
            return;
        }
        if ("GET".equals(method) && "/api/registrations/me".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            Registration[] regs = app.getRegistrationManager().getRegistrationsByUser(me.getId(), false);
            sendOk(ex, 200, registrationsToJsonArray(regs));
            return;
        }
        if ("GET".equals(method) && "/api/registrations/me/participation-profile".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            sendOk(ex, 200, FrontendDtoMapper.buildParticipationProfileJson(me, app));
            return;
        }
        if (path.startsWith("/api/registrations/") && path.endsWith("/cancel") && "POST".equals(method)) {
            User me = app.requireAuthenticatedUser(token);
            String rem = path.substring("/api/registrations/".length());
            String[] parts = splitPath(rem);
            if (parts.length == 2 && "cancel".equals(parts[1])) {
                HappenUApp.CancelResult res = app.cancelRegistrationById(me, parts[0]);
                sendOk(ex, 200, FrontendDtoMapper.toRegistrationJson(res.cancelled, app));
                return;
            }
        }
        if ("GET".equals(method) && "/api/users/me/favourites".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            Favourite[] favs = app.getFavouriteManager().getFavouritesByUser(me.getId());
            sendOk(ex, 200, enrichedFavouritesJson(favs));
            return;
        }
        if ("GET".equals(method) && "/api/favourites".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            Favourite[] favs = app.getFavouriteManager().getFavouritesByUser(me.getId());
            Event[] favEvents = resolveEventsFromFavourites(favs);
            sendOk(ex, 200, eventsToJsonArray(favEvents));
            return;
        }
        if (path.startsWith("/api/favourites/")) {
            String eventId = path.substring("/api/favourites/".length());
            if ("POST".equals(method)) {
                User me = app.requireAuthenticatedUser(token);
                app.addFavourite(me, eventId);
                sendOk(ex, 200, "{\"eventIds\":" + favouriteIdsJson(me.getId()) + "}");
                return;
            }
            if ("DELETE".equals(method)) {
                User me = app.requireAuthenticatedUser(token);
                app.removeFavourite(me, eventId);
                sendOk(ex, 200, "{\"eventIds\":" + favouriteIdsJson(me.getId()) + "}");
                return;
            }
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

        // --- Events Collection (Paginated, supports React & Stage-2 query params) ---
        if ("GET".equals(method) && "/api/events".equals(path)) {
            User optional = app.findOptionalUser(token);
            String kw = firstNonEmpty(JsonUtil.getField(query, "q"), JsonUtil.getField(query, "searchQuery"));
            String cat = JsonUtil.getField(query, "category");
            if ("All Categories".equalsIgnoreCase(cat)) cat = null;
            boolean verifiedOnly = "true".equalsIgnoreCase(JsonUtil.getField(query, "verifiedOnly"));
            String sortParam = mapSortParam(JsonUtil.getField(query, "sortBy"));

            Event[] allMatched = app.discoverEvents(
                    optional, kw, cat,
                    JsonUtil.getField(query, "intent"),
                    JsonUtil.getField(query, "tier"),
                    verifiedOnly,
                    JsonUtil.getField(query, "dateFrom"),
                    JsonUtil.getField(query, "dateTo"),
                    sortParam
            );
            int page = parseIntOrDefault(JsonUtil.getField(query, "page"), 1, 1, 10000);
            int pageSize = parseIntOrDefault(
                    firstNonEmpty(JsonUtil.getField(query, "pageSize"), JsonUtil.getField(query, "size")), 20, 1, 100);
            int totalItems = allMatched.length;
            int totalPages = totalItems == 0 ? 1 : (totalItems + pageSize - 1) / pageSize;
            int start = (page - 1) * pageSize;
            int end = Math.min(totalItems, start + pageSize);
            int sliceLen = start >= totalItems ? 0 : (end - start);
            Event[] slice = new Event[sliceLen];
            for (int i = 0; i < sliceLen; i++) slice[i] = allMatched[start + i];

            String data = "{\"count\":" + slice.length
                    + ",\"pagination\":{\"page\":" + page + ",\"pageSize\":" + pageSize
                    + ",\"totalItems\":" + totalItems + ",\"totalPages\":" + totalPages + "}"
                    + ",\"events\":" + eventsToJsonArray(slice) + "}";
            sendOk(ex, 200, data);
            return;
        }
        if ("POST".equals(method) && ("/api/events".equals(path) || "/api/organiser/events".equals(path))) {
            User host = app.requireAuthenticatedUser(token);
            KeyValuePair[] body = readJsonBody(ex);
            Event created = createEventFromFlexibleBody(host, body);
            sendOk(ex, 201, FrontendDtoMapper.toEventJson(created));
            return;
        }

        // --- React Organiser Routes (/api/organiser/*) ---
        if ("GET".equals(method) && "/api/organiser/events".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            Event[] mine = app.getEventManager().getEventsByHost(me.getId());
            sendOk(ex, 200, eventsToJsonArray(mine));
            return;
        }
        if ("POST".equals(method) && "/api/organiser/apply".equals(path)) {
            User applicant = app.requireAuthenticatedUser(token);
            KeyValuePair[] body = readJsonBody(ex);
            OrganiserApplication created = createApplicationFromFlexibleBody(applicant, body);
            sendOk(ex, 201, FrontendDtoMapper.toApplicationJson(created, app));
            return;
        }
        if ("GET".equals(method) && "/api/organiser/application/me".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            OrganiserApplication[] mine = app.getApplicationManager().getApplicationsByUser(me.getId());
            if (mine.length == 0) {
                sendOk(ex, 200, "null");
            } else {
                sendOk(ex, 200, FrontendDtoMapper.toApplicationJson(mine[mine.length - 1], app));
            }
            return;
        }
        if (path.startsWith("/api/organiser/events/")) {
            String rem = path.substring("/api/organiser/events/".length());
            String[] parts = splitPath(rem);
            if (parts.length == 1) {
                String eventId = parts[0];
                User actor = app.requireAuthenticatedUser(token);
                if ("GET".equals(method)) {
                    Event ev = app.getEventManager().requireById(eventId);
                    if (!ev.getHostUserId().equals(actor.getId()) && !actor.canModerateAllEvents()) {
                        throw new UnauthorizedActionException("You can only view or manage your own events.");
                    }
                    sendOk(ex, 200, FrontendDtoMapper.toEventJson(ev));
                    return;
                }
                if ("PUT".equals(method) || "PATCH".equals(method)) {
                    KeyValuePair[] body = readJsonBody(ex);
                    Event updated = updateEventFromFlexibleBody(actor, eventId, body);
                    sendOk(ex, 200, FrontendDtoMapper.toEventJson(updated));
                    return;
                }
            } else if (parts.length == 2) {
                String eventId = parts[0];
                String action = parts[1];
                User actor = app.requireAuthenticatedUser(token);
                if ("cancel".equals(action) && "POST".equals(method)) {
                    Event cancelled = app.updateEvent(actor, eventId, null, null, null, null,
                            null, null, null, null, null, null, null, null, Event.STATUS_CANCELLED);
                    sendOk(ex, 200, FrontendDtoMapper.toEventJson(cancelled));
                    return;
                }
                if ("registrations".equals(action) && "GET".equals(method)) {
                    Event ev = app.getEventManager().requireById(eventId);
                    Registration[] roster = app.getRegistrationManager().getRegistrationsForEvent(actor, ev);
                    sendOk(ex, 200, registrationsToJsonArray(roster));
                    return;
                }
            }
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
                    String data = "{\"event\":" + FrontendDtoMapper.toEventJson(event)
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
                    Event updated = updateEventFromFlexibleBody(actor, eventId, body);
                    sendOk(ex, 200, FrontendDtoMapper.toEventJson(updated));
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

                if (("register".equals(action) || "registrations".equals(action)) && "POST".equals(method)) {
                    User student = app.requireAuthenticatedUser(token);
                    KeyValuePair[] body = readJsonBody(ex);
                    Registration reg = app.registerForEvent(student, eventId, JsonUtil.getField(body, "note"));
                    sendOk(ex, 201, FrontendDtoMapper.toRegistrationJson(reg, app));
                    return;
                }
                if ("register".equals(action) && "DELETE".equals(method)) {
                    User student = app.requireAuthenticatedUser(token);
                    HappenUApp.CancelResult res = app.cancelRegistration(student, eventId);
                    String data = "{\"cancelled\":" + FrontendDtoMapper.toRegistrationJson(res.cancelled, app)
                            + ",\"promotedFromWaitlist\":"
                            + (res.promotedFromWaitlist == null ? "null" : FrontendDtoMapper.toRegistrationJson(res.promotedFromWaitlist, app)) + "}";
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
                    sendOk(ex, 200, FrontendDtoMapper.toRegistrationJson(checked, app));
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
                    sendOk(ex, 200, FrontendDtoMapper.toEventSummaryResponseJson(eventId, result));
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

        // --- AI Endpoints (React Contracts + Stage-2 Contracts) ---
        if (path.startsWith("/api/ai/events/") && path.endsWith("/summary") && "GET".equals(method)) {
            String rem = path.substring("/api/ai/events/".length());
            String[] parts = splitPath(rem);
            if (parts.length == 2 && "summary".equals(parts[1])) {
                User optional = app.findOptionalUser(token);
                boolean strict = "true".equalsIgnoreCase(JsonUtil.getField(query, "strict"));
                AIResult result = app.summariseEvent(parts[0], optional, strict);
                sendOk(ex, 200, FrontendDtoMapper.toEventSummaryResponseJson(parts[0], result));
                return;
            }
        }
        if ("GET".equals(method) && "/api/recommendations".equals(path)) {
            User optional = app.findOptionalUser(token);
            Event[] top = app.discoverEvents(optional, null, null, null, null, false, null, null, "priority");
            if (optional == null) {
                String guestRes = "{\"source\":\"GUEST_FEATURED\",\"items\":" + buildGuestRecItemsJson(top) + "}";
                sendOk(ex, 200, guestRes);
                return;
            }
            boolean strict = "true".equalsIgnoreCase(JsonUtil.getField(query, "strict"));
            AIResult result = app.recommendEvents(optional, "", strict);
            sendOk(ex, 200, FrontendDtoMapper.toRecommendationResponseJson(result, top));
            return;
        }
        if ("POST".equals(method) && "/api/ai/recommendations".equals(path)) {
            User student = app.requireAuthenticatedUser(token);
            KeyValuePair[] body = readJsonBody(ex);
            boolean strict = "true".equalsIgnoreCase(JsonUtil.getField(query, "strict"));
            AIResult result = app.recommendEvents(student, JsonUtil.getField(body, "interests"), strict);
            Event[] top = app.discoverEvents(student, null, null, null, null, false, null, null, "priority");
            sendOk(ex, 200, FrontendDtoMapper.toRecommendationResponseJson(result, top));
            return;
        }
        if ("POST".equals(method) && "/api/ai/classify-event".equals(path)) {
            User actor = app.requireAuthenticatedUser(token);
            KeyValuePair[] body = readJsonBody(ex);
            boolean strict = "true".equalsIgnoreCase(JsonUtil.getField(query, "strict"));
            AIResult result = app.classifyEventDraft(
                    actor, JsonUtil.getField(body, "title"), JsonUtil.getField(body, "description"), strict);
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

        // --- Google Calendar OAuth 2.0 & Calendar API v3 Integration ---
        if ("GET".equals(method) && "/api/integrations/google-calendar/status".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            sendOk(ex, 200, googleCalendarService.getStatusJson(me));
            return;
        }
        if ("POST".equals(method) && "/api/integrations/google-calendar/oauth/init".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            String origin = ex.getRequestHeaders().getFirst("Origin");
            sendOk(ex, 200, googleCalendarService.initOAuthJson(me, origin));
            return;
        }
        if ("GET".equals(method) && "/api/integrations/google-calendar/oauth/callback".equals(path)) {
            String redirectUrl = googleCalendarService.handleOAuthCallbackRedirect(
                    JsonUtil.getField(query, "code"),
                    JsonUtil.getField(query, "state"),
                    JsonUtil.getField(query, "error")
            );
            ex.getResponseHeaders().set("Location", redirectUrl);
            ex.sendResponseHeaders(302, -1);
            ex.close();
            return;
        }
        if ("POST".equals(method) && "/api/integrations/google-calendar/sync".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            KeyValuePair[] body = readJsonBody(ex);
            int reminder = parseIntOrDefault(JsonUtil.getField(body, "reminderMinutes"), 60, 5, 1440);
            sendOk(ex, 200, googleCalendarService.syncRegistrationsJson(me, reminder));
            return;
        }
        if ("POST".equals(method) && "/api/integrations/google-calendar/disconnect".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            sendOk(ex, 200, googleCalendarService.disconnectJson(me));
            return;
        }

        // --- Optional Verified Organiser Applications & Endorsement Upload ---
        if ("POST".equals(method) && "/api/organiser-applications/upload".equals(path)) {
            User uploader = app.requireAuthenticatedUser(token);
            handleEndorsementUpload(ex, uploader);
            return;
        }
        if ("GET".equals(method) && path.startsWith("/api/uploads/")) {
            String effectiveToken = firstNonEmpty(token, JsonUtil.getField(query, "token"));
            User actor = app.requireAuthenticatedUser(effectiveToken);
            String filename = path.substring("/api/uploads/".length());
            handleServeUploadFile(ex, actor, filename, null);
            return;
        }
        if ("POST".equals(method) && "/api/organiser-applications".equals(path)) {
            User applicant = app.requireAuthenticatedUser(token);
            KeyValuePair[] body = readJsonBody(ex);
            OrganiserApplication created = createApplicationFromFlexibleBody(applicant, body);
            sendOk(ex, 201, FrontendDtoMapper.toApplicationJson(created, app));
            return;
        }
        if ("GET".equals(method) && "/api/organiser-applications/me".equals(path)) {
            User me = app.requireAuthenticatedUser(token);
            OrganiserApplication[] mine = app.getApplicationManager().getApplicationsByUser(me.getId());
            sendOk(ex, 200, applicationsToJsonArray(mine));
            return;
        }

        // --- Admin Endpoints (React Admin Console + Stage-2 Moderation) ---
        if ("GET".equals(method) && "/api/admin/dashboard".equals(path)) {
            requireAdmin(token);
            sendOk(ex, 200, FrontendDtoMapper.buildAdminDashboardJson(app));
            return;
        }
        if ("GET".equals(method) && "/api/admin/activity".equals(path)) {
            requireAdmin(token);
            sendOk(ex, 200, FrontendDtoMapper.toActivityLogsJson(app.getActivityLogManager().getRecent(50)));
            return;
        }
        if ("GET".equals(method) && "/api/admin/organiser-applications".equals(path)) {
            requireAdmin(token);
            OrganiserApplication[] apps = app.getApplicationManager().getApplications(JsonUtil.getField(query, "status"));
            sendOk(ex, 200, applicationsToJsonArray(apps));
            return;
        }
        if (path.startsWith("/api/admin/organiser-applications/")) {
            String remainder = path.substring("/api/admin/organiser-applications/".length());
            String[] parts = splitPath(remainder);
            if (parts.length == 2 && "GET".equals(method) && "document".equals(parts[1])) {
                String effectiveToken = firstNonEmpty(token, JsonUtil.getField(query, "token"));
                User actor = app.requireAuthenticatedUser(effectiveToken);
                OrganiserApplication targetApp = app.getApplicationManager().requireById(parts[0]);
                if (!actor.canReviewApplications() && !targetApp.getUserId().equals(actor.getId())) {
                    throw new UnauthorizedActionException("Only administrators or the submitting student may access this endorsement document.");
                }
                String docUrl = targetApp.getProofLink();
                if (docUrl == null || !docUrl.startsWith("/api/uploads/")) {
                    throw new EntityNotFoundException("No uploaded endorsement document is stored on disk for this application.");
                }
                String filename = docUrl.substring("/api/uploads/".length());
                handleServeUploadFile(ex, actor, filename, targetApp.getVerificationCodeRef());
                return;
            }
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
                if ("approve".equals(action)) {
                    OrganiserApplication reviewed = app.reviewOrganiserApplication(admin, appId, true, "Approved by administrator.");
                    sendOk(ex, 200, FrontendDtoMapper.toApplicationJson(reviewed, app));
                    return;
                }
                if ("reject".equals(action)) {
                    KeyValuePair[] body = readJsonBody(ex);
                    String reason = firstNonEmpty(JsonUtil.getField(body, "rejectionReason"), JsonUtil.getField(body, "adminNotes"));
                    OrganiserApplication reviewed = app.reviewOrganiserApplication(admin, appId, false, reason);
                    sendOk(ex, 200, FrontendDtoMapper.toApplicationJson(reviewed, app));
                    return;
                }
                if ("review".equals(action)) {
                    KeyValuePair[] body = readJsonBody(ex);
                    String approveRaw = JsonUtil.getField(body, "approve");
                    if (approveRaw == null) throw new InvalidInputException("Field 'approve' (true or false) is required.");
                    String reason = firstNonEmpty(JsonUtil.getField(body, "rejectionReason"), JsonUtil.getField(body, "adminNotes"));
                    OrganiserApplication reviewed = app.reviewOrganiserApplication(
                            admin, appId, Boolean.parseBoolean(approveRaw), reason);
                    sendOk(ex, 200, FrontendDtoMapper.toApplicationJson(reviewed, app));
                    return;
                }
            }
        }
        if ("GET".equals(method) && "/api/admin/events".equals(path)) {
            requireAdmin(token);
            Event[] all = app.getEventManager().getAllEvents();
            sendOk(ex, 200, eventsToJsonArray(all));
            return;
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
                    if (restoreRaw == null) throw new InvalidInputException("Field 'restorePublished' is required.");
                    Event resolved = app.resolveEventFlags(
                            admin, eventId, Boolean.parseBoolean(restoreRaw), JsonUtil.getField(body, "adminNote"));
                    sendOk(ex, 200, FrontendDtoMapper.toEventJson(resolved));
                    return;
                }
                if ("visibility".equals(action) && "PATCH".equals(method)) {
                    KeyValuePair[] body = readJsonBody(ex);
                    boolean hidden = Boolean.parseBoolean(JsonUtil.getField(body, "hidden"));
                    Event updated = app.updateEvent(admin, eventId, null, null, null, null, null, null, null,
                            null, null, null, null, null, hidden ? Event.STATUS_UNDER_REVIEW : Event.STATUS_PUBLISHED);
                    sendOk(ex, 200, FrontendDtoMapper.toEventJson(updated));
                    return;
                }
                if ("cancel".equals(action) && "POST".equals(method)) {
                    Event updated = app.updateEvent(admin, eventId, null, null, null, null, null, null, null,
                            null, null, null, null, null, Event.STATUS_CANCELLED);
                    sendOk(ex, 200, FrontendDtoMapper.toEventJson(updated));
                    return;
                }
            }
        }
        if ("GET".equals(method) && "/api/admin/users".equals(path)) {
            requireAdmin(token);
            User[] all = app.getUserManager().getAllUsers();
            sendOk(ex, 200, usersToJsonArray(all));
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
                    sendOk(ex, 200, FrontendDtoMapper.toUserJson(downgraded));
                    return;
                }
                if ("suspend".equals(action) && "POST".equals(method)) {
                    User updated = app.setUserActive(admin, targetUserId, false);
                    sendOk(ex, 200, FrontendDtoMapper.toUserJson(updated));
                    return;
                }
                if ("reactivate".equals(action) && "POST".equals(method)) {
                    User updated = app.setUserActive(admin, targetUserId, true);
                    sendOk(ex, 200, FrontendDtoMapper.toUserJson(updated));
                    return;
                }
                if ("role".equals(action) && "PATCH".equals(method)) {
                    KeyValuePair[] body = readJsonBody(ex);
                    String nextRole = JsonUtil.getField(body, "role");
                    if ("STUDENT".equalsIgnoreCase(nextRole)) {
                        StudentUser downgraded = app.revokeUserVerification(admin, targetUserId);
                        sendOk(ex, 200, FrontendDtoMapper.toUserJson(downgraded));
                        return;
                    }
                    throw new InvalidInputException("Organiser roles must be granted by approving an organiser application.");
                }
                if ("status".equals(action) && ("PATCH".equals(method) || "PUT".equals(method))) {
                    KeyValuePair[] body = readJsonBody(ex);
                    String activeRaw = JsonUtil.getField(body, "active");
                    if (activeRaw == null) throw new InvalidInputException("Field 'active' is required.");
                    User updated = app.setUserActive(admin, targetUserId, Boolean.parseBoolean(activeRaw));
                    sendOk(ex, 200, FrontendDtoMapper.toUserJson(updated));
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

    // --- Flexible Payload Adapters (Accept both React ISO fields & Stage-2 fields) ---

    private Event createEventFromFlexibleBody(User host, KeyValuePair[] body) throws Exception {
        String eventDate = extractDatePart(JsonUtil.getField(body, "eventDate"), JsonUtil.getField(body, "startDateTime"));
        String startTime = extractTimePart(JsonUtil.getField(body, "startTime"), JsonUtil.getField(body, "startDateTime"), "09:00");
        String endTime = extractTimePart(JsonUtil.getField(body, "endTime"), JsonUtil.getField(body, "endDateTime"), "11:00");
        String deadline = extractDatePart(JsonUtil.getField(body, "registrationDeadline"), eventDate);
        int capacity = ValidationUtil.parsePositiveInt(JsonUtil.getField(body, "capacity"), "Capacity", 1, 10000);

        Event created = app.createEvent(
                host,
                JsonUtil.getField(body, "title"),
                JsonUtil.getField(body, "description"),
                JsonUtil.getField(body, "category"),
                JsonUtil.getField(body, "communityIntent"),
                JsonUtil.getField(body, "eventTier"),
                eventDate, startTime, endTime,
                JsonUtil.getField(body, "venue"),
                JsonUtil.getField(body, "targetAudience"),
                deadline,
                JsonUtil.getField(body, "registrationInfo"),
                capacity
        );
        String img = JsonUtil.getField(body, "imageUrl");
        boolean dirty = false;
        if (img != null && !img.trim().isEmpty()) {
            created.setImageUrl(img);
            dirty = true;
        }
        String latRaw = JsonUtil.getField(body, "latitude");
        String lngRaw = JsonUtil.getField(body, "longitude");
        if (latRaw != null && !latRaw.trim().isEmpty() && lngRaw != null && !lngRaw.trim().isEmpty()) {
            try {
                double lat = Double.parseDouble(latRaw.trim());
                double lng = Double.parseDouble(lngRaw.trim());
                if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
                    created.setCoordinates(lat, lng, JsonUtil.getField(body, "coordinateSource"));
                    dirty = true;
                }
            } catch (NumberFormatException ignored) {
                // Keep auto-resolved UM landmark coordinates
            }
        }
        if (dirty) {
            app.getFileManager().saveEvents(app.getEventManager().getAllEvents());
        }
        return created;
    }

    private Event updateEventFromFlexibleBody(User actor, String eventId, KeyValuePair[] body) throws Exception {
        String capRaw = JsonUtil.getField(body, "capacity");
        Integer capObj = (capRaw == null || capRaw.trim().isEmpty())
                ? null : Integer.valueOf(ValidationUtil.parsePositiveInt(capRaw, "Capacity", 1, 10000));
        String eventDate = extractDatePart(JsonUtil.getField(body, "eventDate"), JsonUtil.getField(body, "startDateTime"));
        String startTime = extractTimePart(JsonUtil.getField(body, "startTime"), JsonUtil.getField(body, "startDateTime"), null);
        String endTime = extractTimePart(JsonUtil.getField(body, "endTime"), JsonUtil.getField(body, "endDateTime"), null);
        String deadline = extractDatePart(JsonUtil.getField(body, "registrationDeadline"), null);
        String venue = JsonUtil.getField(body, "venue");

        Event updated = app.updateEvent(
                actor, eventId,
                JsonUtil.getField(body, "title"),
                JsonUtil.getField(body, "description"),
                JsonUtil.getField(body, "category"),
                JsonUtil.getField(body, "communityIntent"),
                eventDate, startTime, endTime,
                venue,
                JsonUtil.getField(body, "targetAudience"),
                deadline,
                JsonUtil.getField(body, "registrationInfo"),
                capObj,
                JsonUtil.getField(body, "status")
        );
        boolean dirty = false;
        String img = JsonUtil.getField(body, "imageUrl");
        if (img != null && !img.trim().isEmpty()) {
            updated.setImageUrl(img);
            dirty = true;
        }
        String latRaw = JsonUtil.getField(body, "latitude");
        String lngRaw = JsonUtil.getField(body, "longitude");
        if (latRaw != null && !latRaw.trim().isEmpty() && lngRaw != null && !lngRaw.trim().isEmpty()) {
            try {
                double lat = Double.parseDouble(latRaw.trim());
                double lng = Double.parseDouble(lngRaw.trim());
                if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
                    updated.setCoordinates(lat, lng, JsonUtil.getField(body, "coordinateSource"));
                    dirty = true;
                }
            } catch (NumberFormatException ignored) {
                // Ignore invalid coordinates
            }
        } else if (venue != null && !venue.trim().isEmpty()) {
            updated.assignCampusCoordinatesFromVenue(venue);
            dirty = true;
        }
        if (dirty) {
            app.getFileManager().saveEvents(app.getEventManager().getAllEvents());
        }
        return updated;
    }

    private OrganiserApplication createApplicationFromFlexibleBody(User applicant, KeyValuePair[] body) throws Exception {
        String orgName = JsonUtil.getField(body, "organisationName");
        String role = firstNonEmpty(
                JsonUtil.getField(body, "roleInOrganisation"),
                firstNonEmpty(JsonUtil.getField(body, "positionTitle"), JsonUtil.getField(body, "position"))
        );
        if (role == null || role.isEmpty()) role = "Committee Member";
        String ref = firstNonEmpty(JsonUtil.getField(body, "verificationCodeRef"), JsonUtil.getField(body, "documentName"));
        String track = firstNonEmpty(JsonUtil.getField(body, "pastTrackRecord"), JsonUtil.getField(body, "supportingInfo"));
        String proof = firstNonEmpty(JsonUtil.getField(body, "proofLink"), JsonUtil.getField(body, "supportingDocumentUrl"));
        String stmt = firstNonEmpty(
                JsonUtil.getField(body, "statement"),
                firstNonEmpty(JsonUtil.getField(body, "reason"), JsonUtil.getField(body, "purpose"))
        );
        OrganiserApplication created = app.applyForVerification(applicant, orgName, role, ref, track, proof, stmt);
        String sizeRaw = JsonUtil.getField(body, "supportingDocumentSize");
        String typeRaw = JsonUtil.getField(body, "supportingDocumentType");
        boolean dirty = false;
        if (sizeRaw != null && !sizeRaw.trim().isEmpty()) {
            try {
                created.setSupportingDocumentSize(Long.parseLong(sizeRaw.trim()));
                dirty = true;
            } catch (NumberFormatException ignored) {
                // Ignore malformed size
            }
        }
        if (typeRaw != null && !typeRaw.trim().isEmpty()) {
            created.setSupportingDocumentType(typeRaw.trim());
            dirty = true;
        }
        if (dirty) {
            app.getFileManager().saveApplications(app.getApplicationManager().getAllApplications());
        }
        return created;
    }

    private User requireAdmin(String token) throws Exception {
        User user = app.requireAuthenticatedUser(token);
        if (!user.canReviewApplications()) {
            throw new UnauthorizedActionException("Administrator privileges are required for this endpoint.");
        }
        return user;
    }

    // --- JSON Array Serializers ---

    private String eventsToJsonArray(Event[] list) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(FrontendDtoMapper.toEventJson(list[i]));
        }
        sb.append(']');
        return sb.toString();
    }

    private String usersToJsonArray(User[] list) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(FrontendDtoMapper.toUserJson(list[i]));
        }
        sb.append(']');
        return sb.toString();
    }

    private String registrationsToJsonArray(Registration[] list) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(FrontendDtoMapper.toRegistrationJson(list[i], app));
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
            sb.append("{\"registration\":").append(FrontendDtoMapper.toRegistrationJson(regs[i], app))
              .append(",\"event\":").append(ev == null ? "null" : FrontendDtoMapper.toEventJson(ev))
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
              .append(",\"event\":").append(ev == null ? "null" : FrontendDtoMapper.toEventJson(ev))
              .append('}');
        }
        sb.append(']');
        return sb.toString();
    }

    private Event[] resolveEventsFromFavourites(Favourite[] favs) {
        Event[] temp = new Event[favs.length];
        int count = 0;
        for (int i = 0; i < favs.length; i++) {
            Event ev = app.getEventManager().findById(favs[i].getEventId());
            if (ev != null) temp[count++] = ev;
        }
        Event[] exact = new Event[count];
        for (int i = 0; i < count; i++) exact[i] = temp[i];
        return exact;
    }

    private String favouriteIdsJson(String userId) {
        Favourite[] favs = app.getFavouriteManager().getFavouritesByUser(userId);
        String[] ids = new String[favs.length];
        for (int i = 0; i < favs.length; i++) ids[i] = favs[i].getEventId();
        return JsonUtil.toJsonStringArray(ids);
    }

    private String enrichedWaitlistJson(WaitlistEntry[] entries) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < entries.length; i++) {
            if (i > 0) sb.append(',');
            int pos = app.getWaitlistManager().getPosition(entries[i].getUserId(), entries[i].getEventId());
            Event ev = app.getEventManager().findById(entries[i].getEventId());
            sb.append("{\"waitlist\":").append(entries[i].toJson(pos))
              .append(",\"event\":").append(ev == null ? "null" : FrontendDtoMapper.toEventJson(ev))
              .append('}');
        }
        sb.append(']');
        return sb.toString();
    }

    private String applicationsToJsonArray(OrganiserApplication[] apps) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < apps.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(FrontendDtoMapper.toApplicationJson(apps[i], app));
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

    private String buildGuestRecItemsJson(Event[] top) {
        StringBuilder sb = new StringBuilder("[");
        int limit = Math.min(3, top.length);
        for (int i = 0; i < limit; i++) {
            if (i > 0) sb.append(',');
            sb.append("{\"event\":").append(FrontendDtoMapper.toEventJson(top[i]))
              .append(",\"reason\":").append(JsonUtil.quote("Featured Universiti Malaya campus activity."))
              .append(",\"isAiPick\":false}");
        }
        sb.append(']');
        return sb.toString();
    }

    // --- HTTP, Envelope & Parsing Helpers ---

    private void addSecurityHeaders(HttpExchange ex) {
        ex.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        ex.getResponseHeaders().set("X-Frame-Options", "DENY");
        ex.getResponseHeaders().set("Referrer-Policy", "strict-origin-when-cross-origin");
        ex.getResponseHeaders().set("Cache-Control", "no-store");
    }

    private void addCorsAndSecurityHeaders(HttpExchange ex) {
        addSecurityHeaders(ex);
        String origin = ex.getRequestHeaders().getFirst("Origin");
        if (origin != null && (origin.equals("http://localhost:5173")
                || origin.equals("http://localhost:4173")
                || origin.startsWith("http://localhost:")
                || origin.startsWith("http://127.0.0.1:"))) {
            ex.getResponseHeaders().set("Access-Control-Allow-Origin", origin);
            ex.getResponseHeaders().set("Vary", "Origin");
        } else {
            ex.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
        }
        ex.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
        ex.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type, Authorization");
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
    }

    // --- Pure-Java Multipart/Form-Data Endorsement Upload & Download (Zero External Libraries) ---

    private void handleEndorsementUpload(HttpExchange ex, User uploader) throws Exception {
        String contentType = ex.getRequestHeaders().getFirst("Content-Type");
        if (contentType == null || !contentType.toLowerCase().contains("multipart/form-data")) {
            throw new InvalidInputException("Expected multipart/form-data upload.");
        }
        String boundary = extractBoundary(contentType);
        if (boundary == null || boundary.isEmpty()) {
            throw new InvalidInputException("Missing multipart boundary in Content-Type header.");
        }

        byte[] raw = readRawBytesCapped(ex.getRequestBody(), MAX_MULTIPART_BODY_BYTES);
        byte[] boundaryBytes = ("--" + boundary).getBytes(StandardCharsets.ISO_8859_1);
        byte[] headerSep = "\r\n\r\n".getBytes(StandardCharsets.ISO_8859_1);

        int partStart = indexOfBytes(raw, boundaryBytes, 0);
        if (partStart < 0) {
            throw new InvalidInputException("Malformed multipart request: boundary not found.");
        }

        String uploadedFileName = null;
        String partMime = null;
        byte[] fileBytes = null;

        while (partStart >= 0) {
            int afterBoundary = partStart + boundaryBytes.length;
            if (afterBoundary + 1 < raw.length && raw[afterBoundary] == '-' && raw[afterBoundary + 1] == '-') {
                break; // Closing boundary
            }
            if (afterBoundary + 1 < raw.length && raw[afterBoundary] == '\r' && raw[afterBoundary + 1] == '\n') {
                afterBoundary += 2;
            }
            int headerEnd = indexOfBytes(raw, headerSep, afterBoundary);
            if (headerEnd < 0) break;

            String headersStr = new String(raw, afterBoundary, headerEnd - afterBoundary, StandardCharsets.UTF_8);
            int dataStart = headerEnd + 4;
            int nextBoundary = indexOfBytes(raw, boundaryBytes, dataStart);
            if (nextBoundary < 0) break;

            int dataEnd = nextBoundary;
            if (dataEnd >= 2 && raw[dataEnd - 2] == '\r' && raw[dataEnd - 1] == '\n') {
                dataEnd -= 2;
            }

            if (headersStr.contains("filename=\"")) {
                uploadedFileName = extractHeaderParam(headersStr, "filename");
                partMime = extractPartContentType(headersStr);
                int len = Math.max(0, dataEnd - dataStart);
                fileBytes = new byte[len];
                System.arraycopy(raw, dataStart, fileBytes, 0, len);
                break;
            }
            partStart = nextBoundary;
        }

        if (fileBytes == null || uploadedFileName == null || uploadedFileName.trim().isEmpty()) {
            throw new InvalidInputException("No endorsement file found in upload request.");
        }
        if (fileBytes.length == 0) {
            throw new InvalidInputException("Uploaded endorsement file is empty.");
        }
        if (fileBytes.length > MAX_UPLOAD_FILE_BYTES) {
            throw new InvalidInputException("Endorsement file exceeds the 10 MB maximum size limit.");
        }

        String baseName = sanitizeOriginalFilename(uploadedFileName);
        String ext = extractAllowedExtension(baseName);
        if (ext == null) {
            throw new InvalidInputException("Only .pdf, .jpg, .jpeg, and .png endorsement files are accepted.");
        }
        if (!matchesAllowedMagicBytes(ext, fileBytes)) {
            throw new InvalidInputException("File content does not match the declared " + ext + " format.");
        }

        String resolvedMime = resolveUploadMime(ext, partMime);
        String safeStoredName = "endorsement_" + uploader.getId() + "_" + System.currentTimeMillis() + ext;
        app.getFileManager().saveUploadBytes(safeStoredName, fileBytes);

        String docUrl = "/api/uploads/" + safeStoredName;
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"documentName\":").append(JsonUtil.quote(baseName));
        sb.append(",\"supportingDocumentName\":").append(JsonUtil.quote(baseName));
        sb.append(",\"supportingDocumentUrl\":").append(JsonUtil.quote(docUrl));
        sb.append(",\"supportingDocumentSize\":").append(fileBytes.length);
        sb.append(",\"supportingDocumentType\":").append(JsonUtil.quote(resolvedMime));
        sb.append(",\"isSessionOnly\":false");
        sb.append('}');
        sendOk(ex, 201, sb.toString());
    }

    private void handleServeUploadFile(HttpExchange ex, User actor, String filename, String displayName) throws Exception {
        if (filename == null || filename.isEmpty() || filename.contains("..")
                || filename.contains("/") || filename.contains("\\")) {
            throw new InvalidInputException("Invalid document filename.");
        }
        String ownerPrefix = "endorsement_" + actor.getId() + "_";
        if (!actor.canReviewApplications() && !filename.startsWith(ownerPrefix)) {
            throw new UnauthorizedActionException("You are not authorized to access this endorsement document.");
        }
        File file = app.getFileManager().resolveUploadFile(filename);
        if (file == null) {
            throw new EntityNotFoundException("Uploaded endorsement document not found: " + filename);
        }
        String safeDisplay = (displayName != null && !displayName.trim().isEmpty())
                ? sanitizeOriginalFilename(displayName) : filename;
        String mime = guessContentType(file.getName());
        byte[] bytes = Files.readAllBytes(file.toPath());
        ex.getResponseHeaders().set("Content-Type", mime);
        ex.getResponseHeaders().set("Content-Disposition", "inline; filename=\"" + safeDisplay.replace("\"", "") + "\"");
        ex.sendResponseHeaders(200, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    private byte[] readRawBytesCapped(InputStream in, int maxBytes) throws IOException, InvalidInputException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int total = 0, read;
        while ((read = in.read(buf)) != -1) {
            total += read;
            if (total > maxBytes) {
                throw new InvalidInputException("Upload payload exceeds the 10 MB limit.");
            }
            out.write(buf, 0, read);
        }
        return out.toByteArray();
    }

    private int indexOfBytes(byte[] haystack, byte[] needle, int fromIndex) {
        if (needle.length == 0 || haystack.length < needle.length) return -1;
        int limit = haystack.length - needle.length;
        for (int i = Math.max(0, fromIndex); i <= limit; i++) {
            boolean match = true;
            for (int j = 0; j < needle.length; j++) {
                if (haystack[i + j] != needle[j]) {
                    match = false;
                    break;
                }
            }
            if (match) return i;
        }
        return -1;
    }

    private String extractBoundary(String contentType) {
        int idx = contentType.toLowerCase().indexOf("boundary=");
        if (idx < 0) return null;
        String rest = contentType.substring(idx + 9).trim();
        int semi = rest.indexOf(';');
        if (semi >= 0) rest = rest.substring(0, semi).trim();
        if (rest.startsWith("\"") && rest.endsWith("\"") && rest.length() >= 2) {
            rest = rest.substring(1, rest.length() - 1);
        }
        return rest;
    }

    private String extractHeaderParam(String headers, String paramName) {
        String key = paramName + "=\"";
        int idx = headers.indexOf(key);
        if (idx < 0) return null;
        int start = idx + key.length();
        int end = headers.indexOf('"', start);
        return end < 0 ? null : headers.substring(start, end);
    }

    private String extractPartContentType(String headers) {
        int idx = headers.toLowerCase().indexOf("content-type:");
        if (idx < 0) return null;
        int start = idx + "content-type:".length();
        int end = headers.indexOf('\r', start);
        if (end < 0) end = headers.indexOf('\n', start);
        if (end < 0) end = headers.length();
        return headers.substring(start, end).trim();
    }

    private String sanitizeOriginalFilename(String name) {
        String trimmed = name.trim();
        int slash = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'));
        if (slash >= 0) trimmed = trimmed.substring(slash + 1);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < trimmed.length() && sb.length() < 120; i++) {
            char c = trimmed.charAt(i);
            if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')
                    || c == '.' || c == '-' || c == '_' || c == ' ') {
                sb.append(c);
            }
        }
        return sb.toString().trim();
    }

    private String extractAllowedExtension(String filename) {
        String lower = filename.toLowerCase();
        if (lower.endsWith(".pdf")) return ".pdf";
        if (lower.endsWith(".jpg")) return ".jpg";
        if (lower.endsWith(".jpeg")) return ".jpeg";
        if (lower.endsWith(".png")) return ".png";
        return null;
    }

    private boolean matchesAllowedMagicBytes(String ext, byte[] bytes) {
        if (".pdf".equals(ext)) {
            return bytes.length >= 4 && bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F';
        }
        if (".jpg".equals(ext) || ".jpeg".equals(ext)) {
            return bytes.length >= 3 && (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF;
        }
        if (".png".equals(ext)) {
            return bytes.length >= 4 && (bytes[0] & 0xFF) == 0x89 && bytes[1] == 'P' && bytes[2] == 'N' && bytes[3] == 'G';
        }
        return false;
    }

    private String resolveUploadMime(String ext, String partMime) {
        if (".pdf".equals(ext)) return "application/pdf";
        if (".png".equals(ext)) return "image/png";
        if (".jpg".equals(ext) || ".jpeg".equals(ext)) return "image/jpeg";
        return partMime == null ? "application/octet-stream" : partMime;
    }

    /**
     * Dual-compatible success envelope: satisfies React apiClient.ts (`success: true`)
     * AND Stage-2 playground/tests (`ok: true`).
     */
    private void sendOk(HttpExchange ex, int status, String dataJson) throws IOException {
        writeJson(ex, status, "{\"success\":true,\"ok\":true,\"data\":" + dataJson + "}");
    }

    /**
     * Dual-compatible error envelope: satisfies React ApiErrorPayload (`success: false, errorCode, message`)
     * AND Stage-2 clients (`ok: false, error: { code, message }`).
     */
    private void sendError(HttpExchange ex, int status, String code, String message) throws IOException {
        writeJson(ex, status, "{\"success\":false,\"ok\":false,\"errorCode\":" + JsonUtil.quote(code)
                + ",\"message\":" + JsonUtil.quote(message)
                + ",\"error\":{\"code\":" + JsonUtil.quote(code)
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

    private File resolveExistingDir(String primary, String fallback) {
        File d1 = new File(primary);
        if (d1.exists() && d1.isDirectory()) return d1;
        File d2 = new File(fallback);
        if (d2.exists() && d2.isDirectory()) return d2;
        return null;
    }

    private String guessContentType(String fileName) {
        String lower = fileName.toLowerCase();
        if (lower.endsWith(".html")) return "text/html; charset=UTF-8";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript; charset=UTF-8";
        if (lower.endsWith(".css")) return "text/css; charset=UTF-8";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".pdf")) return "application/pdf";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".json")) return "application/json; charset=UTF-8";
        if (lower.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }

    private KeyValuePair[] readJsonBody(HttpExchange ex) throws IOException, InvalidInputException {
        InputStream in = ex.getRequestBody();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        int total = 0, read;
        while ((read = in.read(buf)) != -1) {
            total += read;
            if (total > MAX_BODY_BYTES) {
                throw new InvalidInputException("Request body exceeds maximum allowed size (64 KB).");
            }
            out.write(buf, 0, read);
        }
        return JsonUtil.parseFlatObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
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
        for (int i = 0; i < segment.length(); i++) if (segment.charAt(i) == '/') count++;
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
        for (int i = 0; i < rawQuery.length(); i++) if (rawQuery.charAt(i) == '&') count++;
        KeyValuePair[] temp = new KeyValuePair[count];
        int outCount = 0, start = 0;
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

    private String mapSortParam(String sortBy) {
        if (sortBy == null) return "priority";
        if ("soonest".equalsIgnoreCase(sortBy)) return "date";
        if ("recently-added".equalsIgnoreCase(sortBy)) return "recent";
        if ("most-popular".equalsIgnoreCase(sortBy)) return "popular";
        if ("recommended".equalsIgnoreCase(sortBy)) return "priority";
        return sortBy;
    }

    private String extractDatePart(String explicitDate, String isoDateTime) {
        String raw = firstNonEmpty(explicitDate, isoDateTime);
        if (raw == null || raw.length() < 10) return raw;
        return raw.substring(0, 10);
    }

    private String extractTimePart(String explicitTime, String isoDateTime, String fallback) {
        if (explicitTime != null && !explicitTime.trim().isEmpty()) return explicitTime.trim();
        if (isoDateTime != null) {
            int tIdx = isoDateTime.indexOf('T');
            if (tIdx >= 0 && isoDateTime.length() >= tIdx + 6) {
                return isoDateTime.substring(tIdx + 1, tIdx + 6);
            }
        }
        return fallback;
    }

    private String normalizeInterestsField(String raw) {
        if (raw == null) return "";
        String t = raw.trim();
        if (t.startsWith("[") && t.endsWith("]")) {
            t = t.substring(1, t.length() - 1).replace("\"", "");
        }
        return t;
    }

    private boolean bodyHasField(KeyValuePair[] body, String key) {
        for (int i = 0; i < body.length; i++) {
            if (body[i] != null && key.equals(body[i].getKey())) return true;
        }
        return false;
    }

    private String firstNonEmpty(String a, String b) {
        if (a != null && !a.trim().isEmpty()) return a.trim();
        if (b != null && !b.trim().isEmpty()) return b.trim();
        return null;
    }

    private int parseIntOrDefault(String raw, int def, int min, int max) {
        if (raw == null || raw.trim().isEmpty()) return def;
        try {
            int v = Integer.parseInt(raw.trim());
            return v < min ? min : (v > max ? max : v);
        } catch (NumberFormatException e) {
            return def;
        }
    }

    private String urlDecode(String s) {
        try { return URLDecoder.decode(s, "UTF-8"); } catch (Exception e) { return s; }
    }
}
