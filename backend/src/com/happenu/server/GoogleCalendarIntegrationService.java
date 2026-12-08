package com.happenu.server;

import com.happenu.manager.HappenUApp;
import com.happenu.model.Event;
import com.happenu.model.Registration;
import com.happenu.model.User;
import com.happenu.util.JsonUtil;
import com.happenu.util.KeyValuePair;
import com.happenu.util.SecurityUtil;
import com.happenu.util.TextCodec;
import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;

/**
 * Pure-Java Google Calendar OAuth 2.0 & Calendar API v3 integration service.
 * Complies strictly with WIX1002 constraints:
 *  - Zero external libraries (uses JDK HttpURLConnection, URI, Files, SecureRandom via SecurityUtil).
 *  - Zero java.util Collections (plain arrays + int counters only).
 *  - Atomic .txt persistence in data/google_calendar_tokens.txt.
 *  - Secrets loaded from config.txt with System.getenv fallback; GOOGLE_CLIENT_SECRET is never returned to clients.
 */
public class GoogleCalendarIntegrationService {
    private static final String DEFAULT_REDIRECT_URI = "http://localhost:8080/api/integrations/google-calendar/oauth/callback";
    private static final String DEFAULT_FRONTEND_URL = "http://localhost:5173";
    private static final long STATE_TTL_MS = 10L * 60L * 1000L; // 10 minutes
    private static final DateTimeFormatter ISO_UTC = DateTimeFormatter.ISO_INSTANT.withZone(ZoneOffset.UTC);

    private static final String OAUTH_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
    private static final String OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
    private static final String OAUTH_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
    private static final String USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo";
    private static final String CALENDAR_EVENTS_BASE = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

    private final HappenUApp app;
    private final File tokenFile;

    // Plain-array in-memory CSRF state store (zero Collections)
    private String[] stateTokens = new String[32];
    private String[] stateUserIds = new String[32];
    private String[] stateReturnUrls = new String[32];
    private long[] stateExpiresAt = new long[32];
    private int stateCount = 0;

    // Plain-array persisted Google token store (zero Collections)
    private TokenRecord[] records = new TokenRecord[32];
    private int recordCount = 0;

    private static class TokenRecord {
        String userId;
        String connectedEmail;
        String accessToken;
        String refreshToken;
        long expiresAtEpochMs;
        int reminderMinutes;
        String lastSyncedAt;
        // Parallel arrays for synced registration -> Google event mapping
        String[] regIds;
        String[] eventIds;
        String[] eventTitles;
        String[] googleEventIds;
        String[] syncStatuses;
        String[] syncTimestamps;
        int[] syncReminders;
        String[] errorDetails;
        int syncCount;

        TokenRecord(String userId, String connectedEmail, String accessToken, String refreshToken,
                    long expiresAtEpochMs, int reminderMinutes, String lastSyncedAt) {
            this.userId = userId;
            this.connectedEmail = connectedEmail == null ? "" : connectedEmail;
            this.accessToken = accessToken == null ? "" : accessToken;
            this.refreshToken = refreshToken == null ? "" : refreshToken;
            this.expiresAtEpochMs = expiresAtEpochMs;
            this.reminderMinutes = reminderMinutes <= 0 ? 60 : reminderMinutes;
            this.lastSyncedAt = lastSyncedAt == null ? "" : lastSyncedAt;
            this.regIds = new String[16];
            this.eventIds = new String[16];
            this.eventTitles = new String[16];
            this.googleEventIds = new String[16];
            this.syncStatuses = new String[16];
            this.syncTimestamps = new String[16];
            this.syncReminders = new int[16];
            this.errorDetails = new String[16];
            this.syncCount = 0;
        }

        int findSyncIndex(String regId) {
            for (int i = 0; i < syncCount; i++) {
                if (regIds[i] != null && regIds[i].equals(regId)) return i;
            }
            return -1;
        }

        void putSyncRecord(String regId, String eventId, String eventTitle, String googleEventId,
                           String syncStatus, String timestamp, int reminder, String errorDetail) {
            int idx = findSyncIndex(regId);
            if (idx < 0) {
                ensureSyncCapacity();
                idx = syncCount++;
            }
            regIds[idx] = regId;
            eventIds[idx] = eventId == null ? "" : eventId;
            eventTitles[idx] = eventTitle == null ? "" : eventTitle;
            googleEventIds[idx] = googleEventId == null ? "" : googleEventId;
            syncStatuses[idx] = syncStatus == null ? "PENDING" : syncStatus;
            syncTimestamps[idx] = timestamp == null ? "" : timestamp;
            syncReminders[idx] = reminder <= 0 ? 60 : reminder;
            errorDetails[idx] = errorDetail == null ? "" : errorDetail;
        }

        private void ensureSyncCapacity() {
            if (syncCount < regIds.length) return;
            int n = regIds.length * 2;
            regIds = growStr(regIds, n);
            eventIds = growStr(eventIds, n);
            eventTitles = growStr(eventTitles, n);
            googleEventIds = growStr(googleEventIds, n);
            syncStatuses = growStr(syncStatuses, n);
            syncTimestamps = growStr(syncTimestamps, n);
            errorDetails = growStr(errorDetails, n);
            int[] nextRem = new int[n];
            System.arraycopy(syncReminders, 0, nextRem, 0, syncCount);
            syncReminders = nextRem;
        }

        String syncedRecordsToJson() {
            StringBuilder sb = new StringBuilder("{");
            for (int i = 0; i < syncCount; i++) {
                if (i > 0) sb.append(',');
                sb.append(JsonUtil.quote(regIds[i])).append(":{");
                sb.append("\"registrationId\":").append(JsonUtil.quote(regIds[i]));
                sb.append(",\"eventId\":").append(JsonUtil.quote(eventIds[i]));
                sb.append(",\"eventTitle\":").append(JsonUtil.quote(eventTitles[i]));
                if (googleEventIds[i] != null && !googleEventIds[i].isEmpty()) {
                    sb.append(",\"googleEventId\":").append(JsonUtil.quote(googleEventIds[i]));
                }
                sb.append(",\"syncStatus\":").append(JsonUtil.quote(syncStatuses[i]));
                if (syncTimestamps[i] != null && !syncTimestamps[i].isEmpty()) {
                    sb.append(",\"lastSyncedAt\":").append(JsonUtil.quote(syncTimestamps[i]));
                }
                sb.append(",\"reminderMinutes\":").append(syncReminders[i]);
                if (errorDetails[i] != null && !errorDetails[i].isEmpty()) {
                    sb.append(",\"errorDetail\":").append(JsonUtil.quote(errorDetails[i]));
                }
                sb.append('}');
            }
            sb.append('}');
            return sb.toString();
        }

        String encodeSyncedRecordsForFile() {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < syncCount; i++) {
                if (i > 0) sb.append(';');
                sb.append(safeSubField(regIds[i])).append(',')
                  .append(safeSubField(eventIds[i])).append(',')
                  .append(safeSubField(eventTitles[i])).append(',')
                  .append(safeSubField(googleEventIds[i])).append(',')
                  .append(safeSubField(syncStatuses[i])).append(',')
                  .append(safeSubField(syncTimestamps[i])).append(',')
                  .append(syncReminders[i]).append(',')
                  .append(safeSubField(errorDetails[i]));
            }
            return sb.toString();
        }

        void loadSyncedRecordsFromFile(String encoded) {
            if (encoded == null || encoded.trim().isEmpty()) return;
            String[] items = splitSimple(encoded, ';');
            for (int i = 0; i < items.length; i++) {
                if (items[i].isEmpty()) continue;
                String[] p = splitSimple(items[i], ',');
                if (p.length < 7) continue;
                int rem = 60;
                try { rem = Integer.parseInt(p[6]); } catch (Exception ignored) {}
                String err = p.length >= 8 ? unescapeSubField(p[7]) : "";
                putSyncRecord(unescapeSubField(p[0]), unescapeSubField(p[1]), unescapeSubField(p[2]),
                        unescapeSubField(p[3]), unescapeSubField(p[4]), unescapeSubField(p[5]), rem, err);
            }
        }
    }

    public GoogleCalendarIntegrationService(HappenUApp app) {
        this.app = app;
        this.tokenFile = new File(app.getFileManager().getDataDir(), "google_calendar_tokens.txt");
        loadTokensFromDisk();
    }

    // --- Configuration Loading (config.txt first, System.getenv fallback) ---

    public boolean isConfigured() {
        String cid = getConfigValue("GOOGLE_CLIENT_ID", "");
        String secret = getConfigValue("GOOGLE_CLIENT_SECRET", "");
        return !cid.isEmpty() && !secret.isEmpty();
    }

    private String getClientId() {
        return getConfigValue("GOOGLE_CLIENT_ID", "");
    }

    private String getClientSecret() {
        return getConfigValue("GOOGLE_CLIENT_SECRET", "");
    }

    private String getRedirectUri() {
        return getConfigValue("GOOGLE_REDIRECT_URI", DEFAULT_REDIRECT_URI);
    }

    private String getFrontendBaseUrl() {
        String raw = getConfigValue("FRONTEND_BASE_URL", DEFAULT_FRONTEND_URL);
        if (raw.endsWith("/")) raw = raw.substring(0, raw.length() - 1);
        return raw;
    }

    private String getConfigValue(String key, String defaultVal) {
        File[] candidates = {
            new File("backend/config.txt"),
            new File("config.txt")
        };
        for (int c = 0; c < candidates.length; c++) {
            File f = candidates[c];
            if (f.exists() && f.isFile()) {
                try (BufferedReader br = new BufferedReader(
                        new InputStreamReader(new FileInputStream(f), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = br.readLine()) != null) {
                        String t = line.trim();
                        if (t.isEmpty() || t.startsWith("#")) continue;
                        int eq = t.indexOf('=');
                        if (eq > 0 && t.substring(0, eq).trim().equals(key)) {
                            String v = t.substring(eq + 1).trim();
                            if (!v.isEmpty()) return v;
                        }
                    }
                } catch (IOException ignored) {
                    // Fall through to env
                }
            }
        }
        String env = System.getenv(key);
        if (env != null && !env.trim().isEmpty()) {
            return env.trim();
        }
        return defaultVal;
    }

    // --- 1. GET /api/integrations/google-calendar/status ---

    public synchronized String getStatusJson(User me) {
        if (!isConfigured()) {
            return "{\"connectionState\":\"DISCONNECTED\",\"backendConfigured\":false,\"reminderMinutes\":60,\"syncedRecords\":{},\"lastError\":null}";
        }
        TokenRecord rec = findRecord(me.getId());
        if (rec == null || rec.accessToken.isEmpty()) {
            return "{\"connectionState\":\"DISCONNECTED\",\"backendConfigured\":true,\"reminderMinutes\":60,\"syncedRecords\":{},\"lastError\":null}";
        }
        return buildConnectedStatusJson(rec, null);
    }

    // --- 2. POST /api/integrations/google-calendar/oauth/init ---

    public synchronized String initOAuthJson(User me, String requestOrigin) {
        if (!isConfigured()) {
            return "{\"connectionState\":\"DISCONNECTED\",\"backendConfigured\":false,\"connectedEmail\":"
                    + JsonUtil.quote(me.getEmail())
                    + ",\"reminderMinutes\":60,\"syncedRecords\":{},\"lastError\":{\"category\":\"AUTHORISATION\","
                    + "\"message\":\"Google Calendar OAuth is not configured on this server (missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET). Use the built-in .ics Calendar Download button instead.\",\"occurredAt\":"
                    + JsonUtil.quote(nowIso()) + "}}";
        }
        pruneExpiredStates();
        String state = SecurityUtil.randomHex(24);
        String returnBase = (requestOrigin != null && !requestOrigin.trim().isEmpty()
                && (requestOrigin.startsWith("http://") || requestOrigin.startsWith("https://")))
                ? (requestOrigin.endsWith("/") ? requestOrigin.substring(0, requestOrigin.length() - 1) : requestOrigin)
                : getFrontendBaseUrl();
        storeState(state, me.getId(), returnBase, System.currentTimeMillis() + STATE_TTL_MS);

        String scope = "https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/userinfo.email";
        String authUrl = OAUTH_AUTH_URL
                + "?client_id=" + urlEncode(getClientId())
                + "&redirect_uri=" + urlEncode(getRedirectUri())
                + "&response_type=code"
                + "&scope=" + urlEncode(scope)
                + "&access_type=offline"
                + "&prompt=consent"
                + "&state=" + urlEncode(state);

        return "{\"connectionState\":\"CONNECTING\",\"backendConfigured\":true,\"authorizationUrl\":"
                + JsonUtil.quote(authUrl)
                + ",\"reminderMinutes\":60,\"syncedRecords\":{},\"lastError\":null}";
    }

    // --- 3. GET /api/integrations/google-calendar/oauth/callback ---

    public synchronized String handleOAuthCallbackRedirect(String code, String state, String error) {
        String fallbackBase = getFrontendBaseUrl();
        if (error != null && !error.trim().isEmpty()) {
            consumeState(state);
            return fallbackBase + "/my-registrations?gcal_error=authorisation_denied";
        }
        String[] stateData = consumeState(state);
        if (stateData == null || code == null || code.trim().isEmpty()) {
            return fallbackBase + "/my-registrations?gcal_error=authorisation_denied";
        }
        String userId = stateData[0];
        String returnBase = stateData[1] != null && !stateData[1].isEmpty() ? stateData[1] : fallbackBase;

        if (!isConfigured()) {
            return returnBase + "/my-registrations?gcal_error=authorisation_denied";
        }

        try {
            String form = "code=" + urlEncode(code.trim())
                    + "&client_id=" + urlEncode(getClientId())
                    + "&client_secret=" + urlEncode(getClientSecret())
                    + "&redirect_uri=" + urlEncode(getRedirectUri())
                    + "&grant_type=authorization_code";
            SimpleHttpResp tokenResp = httpCall("POST", OAUTH_TOKEN_URL,
                    "application/x-www-form-urlencoded", null, form);
            if (tokenResp.status < 200 || tokenResp.status >= 300) {
                return returnBase + "/my-registrations?gcal_error=authorisation_denied";
            }

            String accessToken = JsonUtil.extractStringValueAfterKey(tokenResp.body, "access_token", 0);
            String refreshToken = JsonUtil.extractStringValueAfterKey(tokenResp.body, "refresh_token", 0);
            long expiresInSec = extractLongNumberAfterKey(tokenResp.body, "expires_in", 3600L);
            if (accessToken == null || accessToken.isEmpty()) {
                return returnBase + "/my-registrations?gcal_error=authorisation_denied";
            }

            // Fetch connected Google email
            String googleEmail = "";
            SimpleHttpResp userResp = httpCall("GET", USERINFO_URL, null, accessToken, null);
            if (userResp.status >= 200 && userResp.status < 300) {
                String extractedEmail = JsonUtil.extractStringValueAfterKey(userResp.body, "email", 0);
                if (extractedEmail != null) googleEmail = extractedEmail;
            }
            if (googleEmail.isEmpty()) {
                User u = app.getUserManager().findById(userId);
                if (u != null) googleEmail = u.getEmail();
            }

            TokenRecord existing = findRecord(userId);
            String keptRefresh = (refreshToken != null && !refreshToken.isEmpty())
                    ? refreshToken : (existing != null ? existing.refreshToken : "");
            int keptReminder = existing != null ? existing.reminderMinutes : 60;
            String keptLastSynced = existing != null ? existing.lastSyncedAt : "";

            TokenRecord next = new TokenRecord(
                    userId, googleEmail, accessToken, keptRefresh,
                    System.currentTimeMillis() + (expiresInSec * 1000L),
                    keptReminder, keptLastSynced
            );
            if (existing != null) {
                for (int i = 0; i < existing.syncCount; i++) {
                    next.putSyncRecord(existing.regIds[i], existing.eventIds[i], existing.eventTitles[i],
                            existing.googleEventIds[i], existing.syncStatuses[i], existing.syncTimestamps[i],
                            existing.syncReminders[i], existing.errorDetails[i]);
                }
            }
            upsertRecord(next);
            saveTokensToDisk();
            return returnBase + "/my-registrations?gcal_connected=1";
        } catch (Exception e) {
            return returnBase + "/my-registrations?gcal_error=authorisation_denied";
        }
    }

    // --- 4. POST /api/integrations/google-calendar/sync ---

    public synchronized String syncRegistrationsJson(User me, int reminderMinutes) {
        if (!isConfigured()) {
            return "{\"connectionState\":\"DISCONNECTED\",\"backendConfigured\":false,\"reminderMinutes\":60,"
                    + "\"syncedRecords\":{},\"lastError\":{\"category\":\"AUTHORISATION\","
                    + "\"message\":\"Google Calendar OAuth is not configured on this server. Use the .ics Calendar Download button instead.\",\"occurredAt\":"
                    + JsonUtil.quote(nowIso()) + "}}";
        }
        TokenRecord rec = findRecord(me.getId());
        if (rec == null || rec.accessToken.isEmpty()) {
            return "{\"connectionState\":\"DISCONNECTED\",\"backendConfigured\":true,\"reminderMinutes\":60,"
                    + "\"syncedRecords\":{},\"lastError\":{\"category\":\"AUTHORISATION\","
                    + "\"message\":\"Connect your Google Calendar account first before synchronising events.\",\"occurredAt\":"
                    + JsonUtil.quote(nowIso()) + "}}";
        }

        // Auto-refresh token if expired or within 60 seconds of expiry
        if (System.currentTimeMillis() + 60000L >= rec.expiresAtEpochMs) {
            if (!refreshAccessToken(rec)) {
                return buildConnectedStatusJson(rec,
                        buildErrorJson("AUTHORISATION", "Your Google Calendar session expired. Please reconnect your Google account.", null, null));
            }
        }

        int effectiveReminder = reminderMinutes > 0 ? reminderMinutes : (rec.reminderMinutes > 0 ? rec.reminderMinutes : 60);
        rec.reminderMinutes = effectiveReminder;

        Registration[] regs = app.getRegistrationManager().getRegistrationsByUser(me.getId(), false);
        String syncNow = nowIso();
        String[] failedIds = new String[regs.length];
        String[] failedTitles = new String[regs.length];
        int failedCount = 0;

        for (int i = 0; i < regs.length; i++) {
            Registration reg = regs[i];
            Event ev = app.getEventManager().findById(reg.getEventId());
            if (ev == null) continue;

            boolean isCancelled = Registration.STATUS_CANCELLED.equals(reg.getStatus())
                    || Event.STATUS_CANCELLED.equals(ev.getStatus());
            int existingIdx = rec.findSyncIndex(reg.getId());
            String existingGoogleId = existingIdx >= 0 ? rec.googleEventIds[existingIdx] : "";

            try {
                if (isCancelled) {
                    if (existingGoogleId != null && !existingGoogleId.isEmpty()) {
                        SimpleHttpResp delResp = httpCall("DELETE",
                                CALENDAR_EVENTS_BASE + "/" + urlEncode(existingGoogleId),
                                null, rec.accessToken, null);
                        if (delResp.status == 200 || delResp.status == 204 || delResp.status == 404 || delResp.status == 410) {
                            rec.putSyncRecord(reg.getId(), ev.getId(), ev.getTitle(), existingGoogleId,
                                    "CANCELLED_UPDATED", syncNow, effectiveReminder, "");
                        } else {
                            rec.putSyncRecord(reg.getId(), ev.getId(), ev.getTitle(), existingGoogleId,
                                    "FAILED", syncNow, effectiveReminder, "Google Calendar returned HTTP " + delResp.status);
                            failedIds[failedCount] = reg.getId();
                            failedTitles[failedCount] = ev.getTitle();
                            failedCount++;
                        }
                    }
                } else {
                    String payload = buildGoogleEventPayload(ev, reg, effectiveReminder);
                    SimpleHttpResp resp;
                    if (existingGoogleId != null && !existingGoogleId.isEmpty()) {
                        resp = httpCall("PATCH", CALENDAR_EVENTS_BASE + "/" + urlEncode(existingGoogleId),
                                "application/json; charset=UTF-8", rec.accessToken, payload);
                    } else {
                        resp = httpCall("POST", CALENDAR_EVENTS_BASE,
                                "application/json; charset=UTF-8", rec.accessToken, payload);
                    }

                    if (resp.status >= 200 && resp.status < 300) {
                        String gId = JsonUtil.extractStringValueAfterKey(resp.body, "id", 0);
                        if (gId == null || gId.isEmpty()) gId = existingGoogleId;
                        rec.putSyncRecord(reg.getId(), ev.getId(), ev.getTitle(), gId,
                                "SYNCED", syncNow, effectiveReminder, "");
                    } else {
                        rec.putSyncRecord(reg.getId(), ev.getId(), ev.getTitle(), existingGoogleId,
                                "FAILED", syncNow, effectiveReminder, "Google Calendar returned HTTP " + resp.status);
                        failedIds[failedCount] = reg.getId();
                        failedTitles[failedCount] = ev.getTitle();
                        failedCount++;
                    }
                }
            } catch (Exception ex) {
                rec.putSyncRecord(reg.getId(), ev.getId(), ev.getTitle(), existingGoogleId,
                        "FAILED", syncNow, effectiveReminder, ex.getMessage());
                failedIds[failedCount] = reg.getId();
                failedTitles[failedCount] = ev.getTitle();
                failedCount++;
            }
        }

        rec.lastSyncedAt = syncNow;
        saveTokensToDisk();

        String errJson = null;
        if (failedCount > 0) {
            String[] exactIds = new String[failedCount];
            String[] exactTitles = new String[failedCount];
            System.arraycopy(failedIds, 0, exactIds, 0, failedCount);
            System.arraycopy(failedTitles, 0, exactTitles, 0, failedCount);
            errJson = buildErrorJson("SYNCHRONISATION",
                    failedCount + " event(s) could not be synchronised to Google Calendar.", exactIds, exactTitles);
        }
        return buildConnectedStatusJson(rec, errJson);
    }

    // --- 5. POST /api/integrations/google-calendar/disconnect ---

    public synchronized String disconnectJson(User me) {
        boolean configured = isConfigured();
        TokenRecord rec = findRecord(me.getId());
        if (rec != null) {
            String tokenToRevoke = !rec.refreshToken.isEmpty() ? rec.refreshToken : rec.accessToken;
            if (!tokenToRevoke.isEmpty()) {
                try {
                    httpCall("POST", OAUTH_REVOKE_URL + "?token=" + urlEncode(tokenToRevoke),
                            "application/x-www-form-urlencoded", null, "");
                } catch (Exception ignored) {
                    // Best-effort revoke
                }
            }
            removeRecord(me.getId());
            saveTokensToDisk();
        }
        return "{\"connectionState\":\"DISCONNECTED\",\"backendConfigured\":" + configured
                + ",\"reminderMinutes\":60,\"syncedRecords\":{},\"lastError\":null}";
    }

    // --- Internal Helpers ---

    private boolean refreshAccessToken(TokenRecord rec) {
        if (rec.refreshToken == null || rec.refreshToken.isEmpty()) return false;
        try {
            String form = "grant_type=refresh_token"
                    + "&client_id=" + urlEncode(getClientId())
                    + "&client_secret=" + urlEncode(getClientSecret())
                    + "&refresh_token=" + urlEncode(rec.refreshToken);
            SimpleHttpResp resp = httpCall("POST", OAUTH_TOKEN_URL,
                    "application/x-www-form-urlencoded", null, form);
            if (resp.status < 200 || resp.status >= 300) return false;
            String newAccess = JsonUtil.extractStringValueAfterKey(resp.body, "access_token", 0);
            long expiresInSec = extractLongNumberAfterKey(resp.body, "expires_in", 3600L);
            if (newAccess == null || newAccess.isEmpty()) return false;
            rec.accessToken = newAccess;
            rec.expiresAtEpochMs = System.currentTimeMillis() + (expiresInSec * 1000L);
            saveTokensToDisk();
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private String buildGoogleEventPayload(Event ev, Registration reg, int reminderMinutes) {
        String startIso = ev.getEventDate() + "T" + ev.getStartTime() + ":00+08:00";
        String endIso = ev.getEventDate() + "T" + ev.getEndTime() + ":00+08:00";
        String location = ev.getVenue() + ", Universiti Malaya";
        String desc = ev.getDescription() + "\n\nHappenU Check-In Pass: " + reg.getCheckInCode()
                + "\nOrganiser: " + (ev.getHostOrganisation().isEmpty() ? ev.getHostDisplayName() : ev.getHostOrganisation());

        StringBuilder sb = new StringBuilder("{");
        sb.append("\"summary\":").append(JsonUtil.quote(ev.getTitle()));
        sb.append(",\"location\":").append(JsonUtil.quote(location));
        sb.append(",\"description\":").append(JsonUtil.quote(desc));
        sb.append(",\"start\":{\"dateTime\":").append(JsonUtil.quote(startIso)).append(",\"timeZone\":\"Asia/Kuala_Lumpur\"}");
        sb.append(",\"end\":{\"dateTime\":").append(JsonUtil.quote(endIso)).append(",\"timeZone\":\"Asia/Kuala_Lumpur\"}");
        sb.append(",\"reminders\":{\"useDefault\":false,\"overrides\":[{\"method\":\"popup\",\"minutes\":")
          .append(reminderMinutes).append("}]}");
        sb.append('}');
        return sb.toString();
    }

    private String buildConnectedStatusJson(TokenRecord rec, String lastErrorJson) {
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"connectionState\":\"CONNECTED\"");
        sb.append(",\"backendConfigured\":true");
        sb.append(",\"connectedEmail\":").append(JsonUtil.quote(rec.connectedEmail));
        sb.append(",\"reminderMinutes\":").append(rec.reminderMinutes);
        sb.append(",\"lastSyncedAt\":").append(JsonUtil.quote(rec.lastSyncedAt));
        sb.append(",\"syncedRecords\":").append(rec.syncedRecordsToJson());
        sb.append(",\"lastError\":").append(lastErrorJson == null ? "null" : lastErrorJson);
        sb.append('}');
        return sb.toString();
    }

    private String buildErrorJson(String category, String message, String[] failedIds, String[] failedTitles) {
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"category\":").append(JsonUtil.quote(category));
        sb.append(",\"message\":").append(JsonUtil.quote(message));
        if (failedIds != null && failedIds.length > 0) {
            sb.append(",\"failedEventIds\":").append(JsonUtil.toJsonStringArray(failedIds));
        }
        if (failedTitles != null && failedTitles.length > 0) {
            sb.append(",\"failedEventTitles\":").append(JsonUtil.toJsonStringArray(failedTitles));
        }
        sb.append(",\"occurredAt\":").append(JsonUtil.quote(nowIso()));
        sb.append('}');
        return sb.toString();
    }

    // --- Plain-Array State & Token Store Operations ---

    private void storeState(String token, String userId, String returnUrl, long expiresAt) {
        if (stateCount >= stateTokens.length) {
            int n = stateTokens.length * 2;
            stateTokens = growStr(stateTokens, n);
            stateUserIds = growStr(stateUserIds, n);
            stateReturnUrls = growStr(stateReturnUrls, n);
            long[] nextExp = new long[n];
            System.arraycopy(stateExpiresAt, 0, nextExp, 0, stateCount);
            stateExpiresAt = nextExp;
        }
        stateTokens[stateCount] = token;
        stateUserIds[stateCount] = userId;
        stateReturnUrls[stateCount] = returnUrl;
        stateExpiresAt[stateCount] = expiresAt;
        stateCount++;
    }

    private String[] consumeState(String token) {
        if (token == null || token.trim().isEmpty()) return null;
        long now = System.currentTimeMillis();
        for (int i = 0; i < stateCount; i++) {
            if (token.equals(stateTokens[i])) {
                String uid = stateUserIds[i];
                String ret = stateReturnUrls[i];
                boolean valid = now <= stateExpiresAt[i];
                // Remove by shifting
                for (int j = i; j < stateCount - 1; j++) {
                    stateTokens[j] = stateTokens[j + 1];
                    stateUserIds[j] = stateUserIds[j + 1];
                    stateReturnUrls[j] = stateReturnUrls[j + 1];
                    stateExpiresAt[j] = stateExpiresAt[j + 1];
                }
                stateCount--;
                return valid ? new String[] { uid, ret } : null;
            }
        }
        return null;
    }

    private void pruneExpiredStates() {
        long now = System.currentTimeMillis();
        int i = 0;
        while (i < stateCount) {
            if (now > stateExpiresAt[i]) {
                for (int j = i; j < stateCount - 1; j++) {
                    stateTokens[j] = stateTokens[j + 1];
                    stateUserIds[j] = stateUserIds[j + 1];
                    stateReturnUrls[j] = stateReturnUrls[j + 1];
                    stateExpiresAt[j] = stateExpiresAt[j + 1];
                }
                stateCount--;
            } else {
                i++;
            }
        }
    }

    private TokenRecord findRecord(String userId) {
        for (int i = 0; i < recordCount; i++) {
            if (records[i] != null && records[i].userId.equals(userId)) {
                return records[i];
            }
        }
        return null;
    }

    private void upsertRecord(TokenRecord rec) {
        for (int i = 0; i < recordCount; i++) {
            if (records[i] != null && records[i].userId.equals(rec.userId)) {
                records[i] = rec;
                return;
            }
        }
        if (recordCount >= records.length) {
            TokenRecord[] grown = new TokenRecord[records.length * 2];
            System.arraycopy(records, 0, grown, 0, recordCount);
            records = grown;
        }
        records[recordCount++] = rec;
    }

    private void removeRecord(String userId) {
        for (int i = 0; i < recordCount; i++) {
            if (records[i] != null && records[i].userId.equals(userId)) {
                for (int j = i; j < recordCount - 1; j++) {
                    records[j] = records[j + 1];
                }
                records[--recordCount] = null;
                return;
            }
        }
    }

    private void loadTokensFromDisk() {
        if (!tokenFile.exists() || !tokenFile.isFile()) return;
        try (BufferedReader br = new BufferedReader(
                new InputStreamReader(new FileInputStream(tokenFile), StandardCharsets.UTF_8))) {
            String line;
            while ((line = br.readLine()) != null) {
                String t = line.trim();
                if (t.isEmpty() || t.startsWith("#")) continue;
                String[] f = TextCodec.splitFields(t);
                if (f.length < 7) continue;
                long exp = 0L;
                int rem = 60;
                try { exp = Long.parseLong(f[4]); } catch (Exception ignored) {}
                try { rem = Integer.parseInt(f[5]); } catch (Exception ignored) {}
                TokenRecord rec = new TokenRecord(f[0], f[1], f[2], f[3], exp, rem, f[6]);
                if (f.length >= 8) {
                    rec.loadSyncedRecordsFromFile(f[7]);
                }
                upsertRecord(rec);
            }
        } catch (IOException ignored) {
            // Start with empty token store if unreadable
        }
    }

    private void saveTokensToDisk() {
        File tmp = new File(tokenFile.getParentFile(), tokenFile.getName() + ".tmp");
        try {
            if (!tokenFile.getParentFile().exists()) tokenFile.getParentFile().mkdirs();
            try (BufferedWriter bw = new BufferedWriter(
                    new OutputStreamWriter(new FileOutputStream(tmp), StandardCharsets.UTF_8))) {
                bw.write("# USER_ID|EMAIL|ACCESS_TOKEN|REFRESH_TOKEN|EXPIRES_AT_MS|REMINDER_MIN|LAST_SYNCED_AT|SYNCED_RECORDS");
                bw.newLine();
                for (int i = 0; i < recordCount; i++) {
                    TokenRecord r = records[i];
                    String[] fields = {
                        r.userId, r.connectedEmail, r.accessToken, r.refreshToken,
                        String.valueOf(r.expiresAtEpochMs), String.valueOf(r.reminderMinutes),
                        r.lastSyncedAt, r.encodeSyncedRecordsForFile()
                    };
                    bw.write(TextCodec.joinFields(fields));
                    bw.newLine();
                }
            }
            try {
                Files.move(tmp.toPath(), tokenFile.toPath(),
                        StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            } catch (IOException fallback) {
                Files.move(tmp.toPath(), tokenFile.toPath(), StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException ignored) {
            // Keep running cleanly
        }
    }

    // --- Pure-JDK HTTP Helper (supports PATCH via X-HTTP-Method-Override fallback if needed) ---

    private static class SimpleHttpResp {
        final int status;
        final String body;
        SimpleHttpResp(int status, String body) {
            this.status = status;
            this.body = body == null ? "" : body;
        }
    }

    private SimpleHttpResp httpCall(String method, String urlStr, String contentType,
                                    String bearerToken, String body) throws IOException {
        HttpURLConnection conn = (HttpURLConnection) URI.create(urlStr).toURL().openConnection();
        if ("PATCH".equals(method)) {
            conn.setRequestMethod("POST");
            conn.setRequestProperty("X-HTTP-Method-Override", "PATCH");
        } else {
            conn.setRequestMethod(method);
        }
        conn.setConnectTimeout(10000);
        conn.setReadTimeout(15000);
        if (bearerToken != null && !bearerToken.isEmpty()) {
            conn.setRequestProperty("Authorization", "Bearer " + bearerToken);
        }
        if (contentType != null && !contentType.isEmpty()) {
            conn.setRequestProperty("Content-Type", contentType);
        }
        if (body != null) {
            conn.setDoOutput(true);
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(bytes);
            }
        }
        int status = conn.getResponseCode();
        InputStream stream = (status >= 200 && status < 400) ? conn.getInputStream() : conn.getErrorStream();
        StringBuilder sb = new StringBuilder();
        if (stream != null) {
            try (BufferedReader br = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
            }
        }
        conn.disconnect();
        return new SimpleHttpResp(status, sb.toString());
    }

    private static long extractLongNumberAfterKey(String json, String key, long fallback) {
        if (json == null) return fallback;
        String needle = "\"" + key + "\"";
        int idx = json.indexOf(needle);
        if (idx < 0) return fallback;
        int colon = json.indexOf(':', idx + needle.length());
        if (colon < 0) return fallback;
        int start = colon + 1;
        while (start < json.length() && (json.charAt(start) == ' ' || json.charAt(start) == '\t')) start++;
        int end = start;
        while (end < json.length() && json.charAt(end) >= '0' && json.charAt(end) <= '9') end++;
        if (end == start) return fallback;
        try {
            return Long.parseLong(json.substring(start, end));
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private static String urlEncode(String s) {
        try {
            return URLEncoder.encode(s == null ? "" : s, "UTF-8").replace("+", "%20");
        } catch (Exception e) {
            return s == null ? "" : s;
        }
    }

    private static String nowIso() {
        return ISO_UTC.format(Instant.now());
    }

    private static String[] growStr(String[] src, int newLen) {
        String[] dst = new String[newLen];
        System.arraycopy(src, 0, dst, 0, src.length);
        return dst;
    }

    private static String safeSubField(String s) {
        if (s == null) return "";
        return s.replace("%", "%25").replace(",", "%2C").replace(";", "%3B");
    }

    private static String unescapeSubField(String s) {
        if (s == null) return "";
        return s.replace("%3B", ";").replace("%2C", ",").replace("%25", "%");
    }

    private static String[] splitSimple(String s, char delim) {
        int count = 1;
        for (int i = 0; i < s.length(); i++) if (s.charAt(i) == delim) count++;
        String[] parts = new String[count];
        int idx = 0, start = 0;
        for (int i = 0; i < s.length(); i++) {
            if (s.charAt(i) == delim) {
                parts[idx++] = s.substring(start, i);
                start = i + 1;
            }
        }
        parts[idx] = s.substring(start);
        return parts;
    }
}
