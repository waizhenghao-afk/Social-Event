package com.happenu.storage;

import com.happenu.exception.DataPersistenceException;
import com.happenu.manager.ActivityLogManager;
import com.happenu.manager.EventManager;
import com.happenu.manager.FavouriteManager;
import com.happenu.manager.FlagManager;
import com.happenu.manager.InteractionManager;
import com.happenu.manager.NotificationManager;
import com.happenu.manager.OrganiserApplicationManager;
import com.happenu.manager.RegistrationManager;
import com.happenu.manager.UserManager;
import com.happenu.manager.WaitlistManager;
import com.happenu.model.AILogEntry;
import com.happenu.model.ActivityLogEntry;
import com.happenu.model.AdminUser;
import com.happenu.model.Event;
import com.happenu.model.EventFlag;
import com.happenu.model.Favourite;
import com.happenu.model.Notification;
import com.happenu.model.OrganiserApplication;
import com.happenu.model.Registration;
import com.happenu.model.StudentUser;
import com.happenu.model.User;
import com.happenu.model.UserInteraction;
import com.happenu.model.VerifiedOrganiserUser;
import com.happenu.model.WaitlistEntry;
import com.happenu.util.TextCodec;
import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

/**
 * Handles crash-safe atomic text-file persistence (.txt) for all HappenU entities:
 * users.txt, events.txt, registrations.txt, favourites.txt, organiser_applications.txt,
 * interactions.txt, waitlist.txt, notifications.txt, flags.txt, ai_log.txt, and exported reports.
 */
public class FileManager {
    private final File dataDir;
    private final File reportsDir;
    private final File uploadsDir;

    public FileManager(String dataDirPath, String reportsDirPath) {
        this.dataDir = new File(dataDirPath);
        this.reportsDir = new File(reportsDirPath);
        File parent = this.dataDir.getParentFile();
        this.uploadsDir = new File(parent == null ? "uploads" : new File(parent, "uploads").getPath());
        ensureDirectories();
        if (!this.uploadsDir.exists()) {
            this.uploadsDir.mkdirs();
        }
    }

    public File getDataDir() { return dataDir; }
    public File getReportsDir() { return reportsDir; }
    public File getUploadsDir() { return uploadsDir; }

    public File saveUploadBytes(String safeFilename, byte[] bytes) throws DataPersistenceException {
        if (safeFilename == null || safeFilename.isEmpty() || safeFilename.contains("..")
                || safeFilename.contains("/") || safeFilename.contains("\\")) {
            throw new DataPersistenceException("Invalid upload filename.", null);
        }
        if (!uploadsDir.exists()) {
            uploadsDir.mkdirs();
        }
        File target = new File(uploadsDir, safeFilename);
        File tmp = new File(uploadsDir, safeFilename + ".tmp");
        try {
            String canonicalDir = uploadsDir.getCanonicalPath();
            String canonicalTarget = target.getCanonicalPath();
            if (!canonicalTarget.startsWith(canonicalDir)) {
                throw new DataPersistenceException("Upload path escapes uploads directory.", null);
            }
            Files.write(tmp.toPath(), bytes);
            try {
                Files.move(tmp.toPath(), target.toPath(),
                        StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            } catch (IOException atomicFallback) {
                Files.move(tmp.toPath(), target.toPath(), StandardCopyOption.REPLACE_EXISTING);
            }
            return target;
        } catch (IOException e) {
            throw new DataPersistenceException("Failed to save uploaded file: " + safeFilename, e);
        }
    }

    public File resolveUploadFile(String safeFilename) {
        if (safeFilename == null || safeFilename.isEmpty() || safeFilename.contains("..")
                || safeFilename.contains("/") || safeFilename.contains("\\")) {
            return null;
        }
        try {
            File target = new File(uploadsDir, safeFilename);
            String canonicalDir = uploadsDir.getCanonicalPath();
            String canonicalTarget = target.getCanonicalPath();
            if (canonicalTarget.startsWith(canonicalDir) && target.exists() && target.isFile()) {
                return target;
            }
        } catch (IOException ignored) {
            return null;
        }
        return null;
    }

    public boolean hasExistingData() {
        File usersFile = new File(dataDir, "users.txt");
        return usersFile.exists() && usersFile.length() > 0;
    }

    private void ensureDirectories() {
        if (!dataDir.exists()) dataDir.mkdirs();
        if (!reportsDir.exists()) reportsDir.mkdirs();
    }

    // --- USERS ---

    public void saveUsers(User[] users) throws DataPersistenceException {
        String[] lines = new String[users.length];
        for (int i = 0; i < users.length; i++) lines[i] = users[i].toFileLine();
        writeLinesAtomic(new File(dataDir, "users.txt"),
                "# ROLE|ID|FULL_NAME|EMAIL|PASSWORD_HASH|FACULTY|INTERESTS|APP_STATUS|ACTIVE|CREATED_AT|ORG_NAME|CERT_CODE|VERIFIED_AT",
                lines);
    }

    public void loadUsers(UserManager userManager) throws DataPersistenceException {
        File file = new File(dataDir, "users.txt");
        if (!file.exists()) return;
        String[] lines = readDataLines(file);
        for (int i = 0; i < lines.length; i++) {
            String[] f = TextCodec.splitFields(lines[i]);
            if (f.length < 13) continue;
            User user;
            if (AdminUser.ROLE.equals(f[0])) {
                user = new AdminUser(f[1], f[2], f[3], f[4], f[5], f[6], Boolean.parseBoolean(f[8]), f[9]);
            } else if (VerifiedOrganiserUser.ROLE.equals(f[0])) {
                user = new VerifiedOrganiserUser(f[1], f[2], f[3], f[4], f[5], f[6],
                        Boolean.parseBoolean(f[8]), f[9], f[10], f[11], f[12]);
            } else {
                user = new StudentUser(f[1], f[2], f[3], f[4], f[5], f[6], f[7], Boolean.parseBoolean(f[8]), f[9]);
            }
            if (f.length >= 14) {
                user.setMatricNumber(f[13]);
            }
            userManager.addLoadedUser(user);
        }
    }

    // --- EVENTS ---

    public void saveEvents(Event[] events) throws DataPersistenceException {
        String[] lines = new String[events.length];
        for (int i = 0; i < events.length; i++) lines[i] = events[i].toFileLine();
        writeLinesAtomic(new File(dataDir, "events.txt"),
                "# ID|TITLE|DESC|CATEGORY|INTENT|TIER|DATE|START|END|VENUE|AUDIENCE|DEADLINE|REG_INFO|CAPACITY|REG_COUNT|VIEWS|HOST_ID|HOST_NAME|HOST_VERIFIED|HOST_ORG|PRIORITY|STATUS|CREATED|UPDATED|SAFETY_STATUS|SAFETY_NOTES|FLAG_COUNT",
                lines);
    }

    public void loadEvents(EventManager eventManager) throws DataPersistenceException {
        File file = new File(dataDir, "events.txt");
        if (!file.exists()) return;
        String[] lines = readDataLines(file);
        for (int i = 0; i < lines.length; i++) {
            String[] f = TextCodec.splitFields(lines[i]);
            if (f.length < 24) continue;
            String safetyStatus = f.length >= 27 ? f[24] : Event.SAFETY_SAFE;
            String safetyNotes = f.length >= 27 ? f[25] : "";
            int flagCount = f.length >= 27 ? parseIntSafe(f[26], 0) : 0;
            Event event = new Event(
                    f[0], f[1], f[2], f[3], f[4], f[5], f[6], f[7], f[8], f[9], f[10], f[11], f[12],
                    parseIntSafe(f[13], 10), parseIntSafe(f[14], 0), parseIntSafe(f[15], 0),
                    f[16], f[17], Boolean.parseBoolean(f[18]), f[19],
                    parseIntSafe(f[20], 0), f[21], safetyStatus, safetyNotes, flagCount, f[22], f[23]
            );
            if (f.length >= 28) {
                event.setImageUrl(f[27]);
            }
            if (f.length >= 31) {
                double lat = parseDoubleSafe(f[28], 0.0);
                double lng = parseDoubleSafe(f[29], 0.0);
                if (lat != 0.0 || lng != 0.0) {
                    event.setCoordinates(lat, lng, f[30]);
                }
            }
            eventManager.addLoadedEvent(event);
        }
    }

    // --- REGISTRATIONS ---

    public void saveRegistrations(Registration[] regs) throws DataPersistenceException {
        String[] lines = new String[regs.length];
        for (int i = 0; i < regs.length; i++) lines[i] = regs[i].toFileLine();
        writeLinesAtomic(new File(dataDir, "registrations.txt"),
                "# ID|EVENT_ID|USER_ID|ATTENDEE_NAME|ATTENDEE_FACULTY|STATUS|NOTE|CHECKIN_CODE|CHECKED_IN|CHECKED_IN_AT|REGISTERED_AT|UPDATED_AT",
                lines);
    }

    public void loadRegistrations(RegistrationManager regManager) throws DataPersistenceException {
        File file = new File(dataDir, "registrations.txt");
        if (!file.exists()) return;
        String[] lines = readDataLines(file);
        for (int i = 0; i < lines.length; i++) {
            String[] f = TextCodec.splitFields(lines[i]);
            if (f.length >= 12) {
                regManager.addLoadedRegistration(new Registration(
                        f[0], f[1], f[2], f[3], f[4], f[5], f[6],
                        f[7], Boolean.parseBoolean(f[8]), f[9], f[10], f[11]
                ));
            } else if (f.length >= 9) {
                regManager.addLoadedRegistration(new Registration(
                        f[0], f[1], f[2], f[3], f[4], f[5], f[6],
                        "HU-LEGACY", false, "", f[7], f[8]
                ));
            }
        }
    }

    // --- FAVOURITES ---

    public void saveFavourites(Favourite[] favs) throws DataPersistenceException {
        String[] lines = new String[favs.length];
        for (int i = 0; i < favs.length; i++) lines[i] = favs[i].toFileLine();
        writeLinesAtomic(new File(dataDir, "favourites.txt"), "# ID|USER_ID|EVENT_ID|SAVED_AT", lines);
    }

    public void loadFavourites(FavouriteManager favManager) throws DataPersistenceException {
        File file = new File(dataDir, "favourites.txt");
        if (!file.exists()) return;
        String[] lines = readDataLines(file);
        for (int i = 0; i < lines.length; i++) {
            String[] f = TextCodec.splitFields(lines[i]);
            if (f.length < 4) continue;
            favManager.addLoadedFavourite(new Favourite(f[0], f[1], f[2], f[3]));
        }
    }

    // --- ORGANISER APPLICATIONS ---

    public void saveApplications(OrganiserApplication[] apps) throws DataPersistenceException {
        String[] lines = new String[apps.length];
        for (int i = 0; i < apps.length; i++) lines[i] = apps[i].toFileLine();
        writeLinesAtomic(new File(dataDir, "organiser_applications.txt"),
                "# ID|USER_ID|APPLICANT|ORG_NAME|ROLE|REF|TRACK_RECORD|PROOF_LINK|STATEMENT|STATUS|AI_ASSESSMENT|ADMIN_NOTES|SUBMITTED_AT|REVIEWED_AT|REVIEWED_BY",
                lines);
    }

    public void loadApplications(OrganiserApplicationManager appManager) throws DataPersistenceException {
        File file = new File(dataDir, "organiser_applications.txt");
        if (!file.exists()) return;
        String[] lines = readDataLines(file);
        for (int i = 0; i < lines.length; i++) {
            String[] f = TextCodec.splitFields(lines[i]);
            if (f.length < 15) continue;
            OrganiserApplication oa = new OrganiserApplication(
                    f[0], f[1], f[2], f[3], f[4], f[5], f[6], f[7], f[8],
                    f[9], f[10], f[11], f[12], f[13], f[14]
            );
            if (f.length >= 17) {
                oa.setSupportingDocumentSize(parseLongSafe(f[15], 0L));
                oa.setSupportingDocumentType(f[16]);
            }
            appManager.addLoadedApplication(oa);
        }
    }

    // --- INTERACTIONS ---

    public void saveInteractions(UserInteraction[] interactions) throws DataPersistenceException {
        String[] lines = new String[interactions.length];
        for (int i = 0; i < interactions.length; i++) lines[i] = interactions[i].toFileLine();
        writeLinesAtomic(new File(dataDir, "interactions.txt"),
                "# ID|USER_ID|TYPE|EVENT_ID|CATEGORY|DETAIL|TIMESTAMP",
                lines);
    }

    public void loadInteractions(InteractionManager interactionManager) throws DataPersistenceException {
        File file = new File(dataDir, "interactions.txt");
        if (!file.exists()) return;
        String[] lines = readDataLines(file);
        for (int i = 0; i < lines.length; i++) {
            String[] f = TextCodec.splitFields(lines[i]);
            if (f.length < 7) continue;
            interactionManager.addLoadedInteraction(
                    new UserInteraction(f[0], f[1], f[2], f[3], f[4], f[5], f[6]));
        }
    }

    // --- WAITLIST ---

    public void saveWaitlist(WaitlistEntry[] entries) throws DataPersistenceException {
        String[] lines = new String[entries.length];
        for (int i = 0; i < entries.length; i++) lines[i] = entries[i].toFileLine();
        writeLinesAtomic(new File(dataDir, "waitlist.txt"),
                "# ID|EVENT_ID|USER_ID|USER_NAME|USER_FACULTY|NOTE|JOINED_AT",
                lines);
    }

    public void loadWaitlist(WaitlistManager waitlistManager) throws DataPersistenceException {
        File file = new File(dataDir, "waitlist.txt");
        if (!file.exists()) return;
        String[] lines = readDataLines(file);
        for (int i = 0; i < lines.length; i++) {
            String[] f = TextCodec.splitFields(lines[i]);
            if (f.length < 7) continue;
            waitlistManager.addLoadedEntry(new WaitlistEntry(f[0], f[1], f[2], f[3], f[4], f[5], f[6]));
        }
    }

    // --- NOTIFICATIONS ---

    public void saveNotifications(Notification[] list) throws DataPersistenceException {
        String[] lines = new String[list.length];
        for (int i = 0; i < list.length; i++) lines[i] = list[i].toFileLine();
        writeLinesAtomic(new File(dataDir, "notifications.txt"),
                "# ID|USER_ID|TYPE|TITLE|MESSAGE|READ|CREATED_AT",
                lines);
    }

    public void loadNotifications(NotificationManager notificationManager) throws DataPersistenceException {
        File file = new File(dataDir, "notifications.txt");
        if (!file.exists()) return;
        String[] lines = readDataLines(file);
        for (int i = 0; i < lines.length; i++) {
            String[] f = TextCodec.splitFields(lines[i]);
            if (f.length < 7) continue;
            notificationManager.addLoadedNotification(
                    new Notification(f[0], f[1], f[2], f[3], f[4], Boolean.parseBoolean(f[5]), f[6]));
        }
    }

    // --- FLAGS ---

    public void saveFlags(EventFlag[] flags) throws DataPersistenceException {
        String[] lines = new String[flags.length];
        for (int i = 0; i < flags.length; i++) lines[i] = flags[i].toFileLine();
        writeLinesAtomic(new File(dataDir, "flags.txt"),
                "# ID|EVENT_ID|REPORTER_USER_ID|REASON|CREATED_AT",
                lines);
    }

    public void loadFlags(FlagManager flagManager) throws DataPersistenceException {
        File file = new File(dataDir, "flags.txt");
        if (!file.exists()) return;
        String[] lines = readDataLines(file);
        for (int i = 0; i < lines.length; i++) {
            String[] f = TextCodec.splitFields(lines[i]);
            if (f.length < 5) continue;
            flagManager.addLoadedFlag(new EventFlag(f[0], f[1], f[2], f[3], f[4]));
        }
    }

    // --- ACTIVITY LOGS ---

    public void saveActivityLogs(ActivityLogEntry[] entries) throws DataPersistenceException {
        String[] lines = new String[entries.length];
        for (int i = 0; i < entries.length; i++) lines[i] = entries[i].toFileLine();
        writeLinesAtomic(new File(dataDir, "activity_log.txt"),
                "# ID|ACTION_TYPE|TARGET_TYPE|TARGET_ID|TARGET_LABEL|TIMESTAMP|ACTOR_NAME|DESCRIPTION",
                lines);
    }

    public void loadActivityLogs(ActivityLogManager logManager) throws DataPersistenceException {
        File file = new File(dataDir, "activity_log.txt");
        if (!file.exists()) return;
        String[] lines = readDataLines(file);
        for (int i = 0; i < lines.length; i++) {
            String[] f = TextCodec.splitFields(lines[i]);
            if (f.length < 8) continue;
            logManager.addLoadedEntry(new ActivityLogEntry(f[0], f[1], f[2], f[3], f[4], f[5], f[6], f[7]));
        }
    }

    // --- AI LOG (append-only audit trail) ---

    public synchronized void appendAiLog(AILogEntry entry) throws DataPersistenceException {
        ensureDirectories();
        File file = new File(dataDir, "ai_log.txt");
        boolean writeHeader = !file.exists() || file.length() == 0;
        try (BufferedWriter writer = new BufferedWriter(
                new OutputStreamWriter(new FileOutputStream(file, true), StandardCharsets.UTF_8))) {
            if (writeHeader) {
                writer.write("# TIMESTAMP|USER_ID|FEATURE|STATUS|PROMPT_SUMMARY|RESPONSE");
                writer.newLine();
            }
            writer.write(entry.toFileLine());
            writer.newLine();
        } catch (IOException e) {
            throw new DataPersistenceException("Failed to append to ai_log.txt", e);
        }
    }

    public synchronized AILogEntry[] loadAiLogs() throws DataPersistenceException {
        File file = new File(dataDir, "ai_log.txt");
        if (!file.exists()) return new AILogEntry[0];
        String[] lines = readDataLines(file);
        AILogEntry[] temp = new AILogEntry[lines.length];
        int count = 0;
        for (int i = 0; i < lines.length; i++) {
            String[] f = TextCodec.splitFields(lines[i]);
            if (f.length < 6) continue;
            temp[count++] = new AILogEntry(f[0], f[1], f[2], f[3], f[4], f[5]);
        }
        AILogEntry[] exact = new AILogEntry[count];
        for (int i = 0; i < count; i++) exact[i] = temp[i];
        return exact;
    }

    // --- REPORT EXPORT ---

    public File saveReportToFile(String baseFileName, String reportText) throws DataPersistenceException {
        ensureDirectories();
        String safeName = sanitizeFilename(baseFileName);
        if (!safeName.endsWith(".txt")) safeName = safeName + ".txt";
        File outFile = new File(reportsDir, safeName);
        File tmpFile = new File(reportsDir, safeName + ".tmp");
        try (BufferedWriter writer = new BufferedWriter(
                new OutputStreamWriter(new FileOutputStream(tmpFile, false), StandardCharsets.UTF_8))) {
            writer.write(reportText);
            writer.newLine();
        } catch (IOException e) {
            throw new DataPersistenceException("Failed to write report file " + outFile.getName(), e);
        }
        replaceAtomically(tmpFile, outFile);
        return outFile;
    }

    // --- CRASH-SAFE ATOMIC FILE HELPERS ---

    private void writeLinesAtomic(File file, String headerComment, String[] lines) throws DataPersistenceException {
        ensureDirectories();
        File tmpFile = new File(file.getParentFile(), file.getName() + ".tmp");
        try (BufferedWriter writer = new BufferedWriter(
                new OutputStreamWriter(new FileOutputStream(tmpFile, false), StandardCharsets.UTF_8))) {
            writer.write(headerComment);
            writer.newLine();
            for (int i = 0; i < lines.length; i++) {
                writer.write(lines[i]);
                writer.newLine();
            }
        } catch (IOException e) {
            throw new DataPersistenceException("Failed to write temp file for " + file.getName(), e);
        }
        replaceAtomically(tmpFile, file);
    }

    private void replaceAtomically(File tmpFile, File targetFile) throws DataPersistenceException {
        try {
            Files.move(tmpFile.toPath(), targetFile.toPath(), StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new DataPersistenceException("Failed to finalize write for " + targetFile.getName(), e);
        }
    }

    private String[] readDataLines(File file) throws DataPersistenceException {
        String[] lines = new String[64];
        int count = 0;
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(new FileInputStream(file), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.trim().isEmpty() || line.startsWith("#")) continue;
                if (count == lines.length) {
                    String[] bigger = new String[lines.length * 2];
                    for (int i = 0; i < count; i++) bigger[i] = lines[i];
                    lines = bigger;
                }
                lines[count++] = line;
            }
        } catch (IOException e) {
            throw new DataPersistenceException("Failed to read file: " + file.getName(), e);
        }
        String[] exact = new String[count];
        for (int i = 0; i < count; i++) exact[i] = lines[i];
        return exact;
    }

    private int parseIntSafe(String raw, int fallback) {
        try {
            return Integer.parseInt(raw.trim());
        } catch (Exception e) {
            return fallback;
        }
    }

    private double parseDoubleSafe(String raw, double fallback) {
        try {
            return Double.parseDouble(raw.trim());
        } catch (Exception e) {
            return fallback;
        }
    }

    private long parseLongSafe(String raw, long fallback) {
        try {
            return Long.parseLong(raw.trim());
        } catch (Exception e) {
            return fallback;
        }
    }

    private String sanitizeFilename(String name) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < name.length(); i++) {
            char c = name.charAt(i);
            if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')
                    || (c >= '0' && c <= '9') || c == '_' || c == '-' || c == '.') {
                sb.append(c);
            } else {
                sb.append('_');
            }
        }
        return sb.length() == 0 ? "report.txt" : sb.toString();
    }
}
