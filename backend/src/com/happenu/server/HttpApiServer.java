package com.happenu.server;

import com.happenu.ai.AIHelper;
import com.happenu.ai.AIResult;
import com.happenu.exception.EntityNotFoundException;
import com.happenu.exception.HappenUException;
import com.happenu.exception.InvalidInputException;
import com.happenu.exception.UnauthorizedActionException;
import com.happenu.manager.HappenUApp;
import com.happenu.model.AILogEntry;
import com.happenu.model.Event;
import com.happenu.model.Favourite;
import com.happenu.model.OrganiserApplication;
import com.happenu.model.Registration;
import com.happenu.model.Session;
import com.happenu.model.StudentUser;
import com.happenu.model.User;
import com.happenu.util.JsonUtil;
import com.happenu.util.KeyValuePair;
import com.happenu.util.ValidationUtil;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

/**
 * Zero-dependency pure-Java HTTP REST API server built on JDK's com.sun.net.httpserver.
 * Connects any web GUI frontend (HTML/CSS/JS or React) directly to HappenUApp
 * using consistent JSON envelopes, Bearer token authentication, and CORS headers.
 */
public class HttpApiServer {
    private final HappenUApp app;
    private final int port;
    private HttpServer server;

    public HttpApiServer(HappenUApp app, int port) {
        this.app = app;
        this.port = port;
    }

    public void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/api", new ApiRouter());
        server.setExecutor(null); // default single-threaded executor (safe for array state)
        server.start();
    }

    public void stop() {
        if (server != null) {
            server.stop(0);
        }
    }

    public int getPort() {
        return server != null ? server.getAddress().getPort() : port;
    }

    private class ApiRouter implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            addCorsHeaders(exchange);
            String method = exchange.getRequestMethod().toUpperCase();
            if ("OPTIONS".equals(method)) {
                exchange.sendResponseHeaders(204, -1);
                exchange.close();
                return;
            }

            String rawPath = exchange.getRequestURI().getPath();
            String path = normalizePath(rawPath);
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
                    + ",\"roles\":[\"STUDENT\",\"VERIFIED_ORGANISER\",\"ADMIN\"]}";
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

        // --- Current User Profile & Personal Lists ---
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

        // --- Events Collection ---
        if ("GET".equals(method) && "/api/events".equals(path)) {
            User optional = app.findOptionalUser(token);
            boolean verifiedOnly = "true".equalsIgnoreCase(JsonUtil.getField(query, "verifiedOnly"));
            Event[] list = app.discoverEvents(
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
            sendOk(ex, 200, "{\"count\":" + list.length + ",\"events\":" + eventsToJsonArray(list) + "}");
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
                    boolean isRegistered = optional != null
                            && app.getRegistrationManager().findActiveRegistration(optional.getId(), eventId) != null;
                    boolean isFavourited = optional != null
                            && app.getFavouriteManager().isFavourited(optional.getId(), eventId);
                    String data = "{\"event\":" + event.toJson()
                            + ",\"isRegistered\":" + isRegistered
                            + ",\"isFavourited\":" + isFavourited + "}";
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
                    Registration cancelled = app.cancelRegistration(student, eventId);
                    sendOk(ex, 200, cancelled.toJson());
                    return;
                }
                if ("registrations".equals(action) && "GET".equals(method)) {
                    User actor = app.requireAuthenticatedUser(token);
                    Event event = app.getEventManager().requireById(eventId);
                    Registration[] roster = app.getRegistrationManager().getRegistrationsForEvent(actor, event);
                    sendOk(ex, 200, "{\"count\":" + roster.length + ",\"registrations\":" + registrationsToJsonArray(roster) + "}");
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
                if ("ai-summary".equals(action) && "POST".equals(method)) {
                    User optional = app.findOptionalUser(token);
                    boolean strict = "true".equalsIgnoreCase(JsonUtil.getField(query, "strict"));
                    AIResult result = app.summariseEvent(eventId, optional, strict);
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
            User admin = requireAdmin(token);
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

    // --- HTTP Utility Helpers (Zero java.util Collections) ---

    private void addCorsHeaders(HttpExchange ex) {
        ex.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
        ex.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
        ex.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type, Authorization");
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
    }

    private void sendOk(HttpExchange ex, int status, String dataJson) throws IOException {
        String body = "{\"ok\":true,\"data\":" + dataJson + "}";
        writeJson(ex, status, body);
    }

    private void sendError(HttpExchange ex, int status, String code, String message) throws IOException {
        String body = "{\"ok\":false,\"error\":{\"code\":" + JsonUtil.quote(code)
                + ",\"message\":" + JsonUtil.quote(message) + "}}";
        writeJson(ex, status, body);
    }

    private void writeJson(HttpExchange ex, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    private KeyValuePair[] readJsonBody(HttpExchange ex) throws IOException {
        InputStream in = ex.getRequestBody();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        int read;
        while ((read = in.read(buf)) != -1) {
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
        if (path.length() > 1 && path.endsWith("/")) {
            return path.substring(0, path.length() - 1);
        }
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
        for (int i = 0; i < outCount; i++) {
            exact[i] = temp[i];
        }
        return exact;
    }

    private String urlDecode(String s) {
        try {
            return URLDecoder.decode(s, "UTF-8");
        } catch (Exception e) {
            return s;
        }
    }
}
