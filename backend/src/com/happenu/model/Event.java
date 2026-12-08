package com.happenu.model;

import com.happenu.util.JsonUtil;
import com.happenu.util.TextCodec;

/**
 * Represents a campus event or community posting in HappenU.
 * Supports BOTH:
 *  - Open COMMUNITY posts from any logged-in student (RECRUITMENT, SEEKING_HELP, SHARING, STUDY_GROUP, etc.)
 *  - Certified OFFICIAL events from Verified Organisers (with verified badge & Discover priority boost)
 * Also tracks AI Safety Shield status (SAFE / CAUTION / HIGH_RISK) and community flags.
 */
public class Event {
    public static final String TIER_COMMUNITY = "COMMUNITY";
    public static final String TIER_OFFICIAL = "OFFICIAL";

    public static final String STATUS_PUBLISHED = "PUBLISHED";
    public static final String STATUS_UNDER_REVIEW = "UNDER_REVIEW";
    public static final String STATUS_CANCELLED = "CANCELLED";
    public static final String STATUS_REMOVED = "REMOVED";

    public static final String SAFETY_UNSCANNED = "UNSCANNED";
    public static final String SAFETY_SAFE = "SAFE";
    public static final String SAFETY_CAUTION = "CAUTION";
    public static final String SAFETY_HIGH_RISK = "HIGH_RISK";

    public static final String COORD_EVENT_EXPLICIT = "EVENT_EXPLICIT";
    public static final String COORD_VERIFIED_LANDMARK = "VERIFIED_CAMPUS_LANDMARK";
    public static final String COORD_DEMO_APPROXIMATE = "DEMO_CAMPUS_APPROXIMATE";

    // Plain parallel arrays for verified Universiti Malaya Pantai Valley landmarks (zero Collections)
    private static final String[] UM_VENUE_KEYS = {
        "fsktm", "computer science", "dewan tunku canselor", "dtc",
        "perdanasiswa", "kps", "um arena", "sports centre",
        "main library", "library", "chancellery", "canseleri",
        "engineering", "fk ", "science", "law", "medicine", "ppum",
        "kolej", "kk1", "kk2", "kk3", "kk4", "kk5", "kk6", "kk7", "kk8", "kk9", "kk10", "kk11", "kk12"
    };
    private static final double[] UM_VENUE_LATS = {
        3.1282, 3.1282, 3.1213, 3.1213,
        3.1219, 3.1219, 3.1147, 3.1147,
        3.1206, 3.1206, 3.1209, 3.1209,
        3.1180, 3.1180, 3.1228, 3.1239, 3.1137, 3.1137,
        3.1246, 3.1246, 3.1251, 3.1254, 3.1242, 3.1235, 3.1260, 3.1266, 3.1271, 3.1231, 3.1276, 3.1285, 3.1292
    };
    private static final double[] UM_VENUE_LNGS = {
        101.6505, 101.6505, 101.6562, 101.6562,
        101.6552, 101.6552, 101.6584, 101.6584,
        101.6536, 101.6536, 101.6538, 101.6538,
        101.6565, 101.6565, 101.6530, 101.6512, 101.6534, 101.6534,
        101.6525, 101.6525, 101.6520, 101.6518, 101.6528, 101.6532, 101.6510, 101.6508, 101.6502, 101.6540, 101.6498, 101.6494, 101.6489
    };

    private final String id;
    private String title;
    private String description;
    private String category;
    private String communityIntent;
    private String eventTier;
    private String eventDate;
    private String startTime;
    private String endTime;
    private String venue;
    private String targetAudience;
    private String registrationDeadline;
    private String registrationInfo;
    private int capacity;
    private int registeredCount;
    private int viewCount;
    private final String hostUserId;
    private String hostDisplayName;
    private boolean hostVerified;
    private String hostOrganisation;
    private int priorityScore;
    private String status;
    private String safetyStatus;
    private String safetyNotes;
    private int flagCount;
    private String imageUrl;
    private double latitude;
    private double longitude;
    private String coordinateSource;
    private final String createdAt;
    private String updatedAt;

    public Event(String id, String title, String description, String category,
                 String communityIntent, String eventTier, String eventDate,
                 String startTime, String endTime, String venue, String targetAudience,
                 String registrationDeadline, String registrationInfo, int capacity,
                 int registeredCount, int viewCount, String hostUserId,
                 String hostDisplayName, boolean hostVerified, String hostOrganisation,
                 int priorityScore, String status, String createdAt, String updatedAt) {
        this(id, title, description, category, communityIntent, eventTier, eventDate,
             startTime, endTime, venue, targetAudience, registrationDeadline, registrationInfo,
             capacity, registeredCount, viewCount, hostUserId, hostDisplayName, hostVerified,
             hostOrganisation, priorityScore, status, SAFETY_SAFE, "", 0, createdAt, updatedAt);
    }

    public Event(String id, String title, String description, String category,
                 String communityIntent, String eventTier, String eventDate,
                 String startTime, String endTime, String venue, String targetAudience,
                 String registrationDeadline, String registrationInfo, int capacity,
                 int registeredCount, int viewCount, String hostUserId,
                 String hostDisplayName, boolean hostVerified, String hostOrganisation,
                 int priorityScore, String status, String safetyStatus, String safetyNotes,
                 int flagCount, String createdAt, String updatedAt) {
        this.id = id;
        this.title = title;
        this.description = description;
        this.category = category;
        this.communityIntent = communityIntent;
        this.eventTier = eventTier;
        this.eventDate = eventDate;
        this.startTime = startTime;
        this.endTime = endTime;
        this.venue = venue;
        this.targetAudience = targetAudience == null ? "All UM Students" : targetAudience;
        this.registrationDeadline = registrationDeadline;
        this.registrationInfo = registrationInfo == null ? "Register directly on HappenU." : registrationInfo;
        this.capacity = capacity;
        this.registeredCount = registeredCount;
        this.viewCount = viewCount;
        this.hostUserId = hostUserId;
        this.hostDisplayName = hostDisplayName;
        this.hostVerified = hostVerified;
        this.hostOrganisation = hostOrganisation == null ? "" : hostOrganisation;
        this.priorityScore = priorityScore;
        this.status = status;
        this.safetyStatus = (safetyStatus == null || safetyStatus.isEmpty()) ? SAFETY_UNSCANNED : safetyStatus;
        this.safetyNotes = safetyNotes == null ? "" : safetyNotes;
        this.flagCount = flagCount;
        this.imageUrl = "";
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
        assignCampusCoordinatesFromVenue(venue);
    }

    public String getId() { return id; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getCommunityIntent() { return communityIntent; }
    public void setCommunityIntent(String communityIntent) { this.communityIntent = communityIntent; }
    public String getEventTier() { return eventTier; }
    public void setEventTier(String eventTier) { this.eventTier = eventTier; }
    public String getEventDate() { return eventDate; }
    public void setEventDate(String eventDate) { this.eventDate = eventDate; }
    public String getStartTime() { return startTime; }
    public void setStartTime(String startTime) { this.startTime = startTime; }
    public String getEndTime() { return endTime; }
    public void setEndTime(String endTime) { this.endTime = endTime; }
    public String getVenue() { return venue; }
    public void setVenue(String venue) { this.venue = venue; }
    public String getTargetAudience() { return targetAudience; }
    public void setTargetAudience(String targetAudience) { this.targetAudience = targetAudience; }
    public String getRegistrationDeadline() { return registrationDeadline; }
    public void setRegistrationDeadline(String registrationDeadline) { this.registrationDeadline = registrationDeadline; }
    public String getRegistrationInfo() { return registrationInfo; }
    public void setRegistrationInfo(String registrationInfo) { this.registrationInfo = registrationInfo; }
    public int getCapacity() { return capacity; }
    public void setCapacity(int capacity) { this.capacity = capacity; }
    public int getRegisteredCount() { return registeredCount; }
    public void setRegisteredCount(int registeredCount) { this.registeredCount = registeredCount; }
    public int getViewCount() { return viewCount; }
    public void incrementViewCount() { this.viewCount++; }
    public String getHostUserId() { return hostUserId; }
    public String getHostDisplayName() { return hostDisplayName; }
    public void setHostDisplayName(String hostDisplayName) { this.hostDisplayName = hostDisplayName; }
    public boolean isHostVerified() { return hostVerified; }
    public void setHostVerified(boolean hostVerified) { this.hostVerified = hostVerified; }
    public String getHostOrganisation() { return hostOrganisation; }
    public void setHostOrganisation(String hostOrganisation) { this.hostOrganisation = hostOrganisation == null ? "" : hostOrganisation; }
    public int getPriorityScore() { return priorityScore; }
    public void setPriorityScore(int priorityScore) { this.priorityScore = priorityScore; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getSafetyStatus() { return safetyStatus; }
    public void setSafetyStatus(String safetyStatus) { this.safetyStatus = safetyStatus; }
    public String getSafetyNotes() { return safetyNotes; }
    public void setSafetyNotes(String safetyNotes) { this.safetyNotes = safetyNotes == null ? "" : safetyNotes; }
    public int getFlagCount() { return flagCount; }
    public void setFlagCount(int flagCount) { this.flagCount = flagCount; }
    public String getImageUrl() { return imageUrl == null ? "" : imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl == null ? "" : imageUrl.trim(); }
    public double getLatitude() { return latitude; }
    public double getLongitude() { return longitude; }
    public String getCoordinateSource() { return coordinateSource == null ? "" : coordinateSource; }
    public boolean hasCoordinates() { return latitude != 0.0 || longitude != 0.0; }

    public void setCoordinates(double latitude, double longitude, String source) {
        this.latitude = latitude;
        this.longitude = longitude;
        this.coordinateSource = (source == null || source.trim().isEmpty()) ? COORD_EVENT_EXPLICIT : source.trim();
    }

    /**
     * Resolves verified Universiti Malaya Pantai Valley coordinates from the venue text
     * using plain parallel arrays (WIX1002 compliant — zero Collections).
     */
    public void assignCampusCoordinatesFromVenue(String venueText) {
        String lower = venueText == null ? "" : venueText.toLowerCase();
        for (int i = 0; i < UM_VENUE_KEYS.length; i++) {
            if (lower.contains(UM_VENUE_KEYS[i])) {
                this.latitude = UM_VENUE_LATS[i];
                this.longitude = UM_VENUE_LNGS[i];
                this.coordinateSource = COORD_VERIFIED_LANDMARK;
                return;
            }
        }
        // Fallback to central UM Pantai Valley campus coordinates
        this.latitude = 3.1209;
        this.longitude = 101.6538;
        this.coordinateSource = COORD_DEMO_APPROXIMATE;
    }

    public String getCreatedAt() { return createdAt; }
    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }

    public int getRemainingSeats() {
        int remaining = capacity - registeredCount;
        return remaining < 0 ? 0 : remaining;
    }

    /**
     * Computes composite Discover ranking score: verified authority boost + engagement - safety penalties.
     */
    public int computeDiscoverRank() {
        int penalty = SAFETY_HIGH_RISK.equals(safetyStatus) ? 80 : (SAFETY_CAUTION.equals(safetyStatus) ? 20 : 0);
        return priorityScore + (registeredCount * 3) + viewCount - penalty - (flagCount * 15);
    }

    public String toFileLine() {
        String[] fields = {
            id, title, description, category, communityIntent, eventTier,
            eventDate, startTime, endTime, venue, targetAudience,
            registrationDeadline, registrationInfo,
            String.valueOf(capacity), String.valueOf(registeredCount), String.valueOf(viewCount),
            hostUserId, hostDisplayName, String.valueOf(hostVerified), hostOrganisation,
            String.valueOf(priorityScore), status, createdAt, updatedAt,
            safetyStatus, safetyNotes, String.valueOf(flagCount), getImageUrl(),
            String.valueOf(latitude), String.valueOf(longitude), getCoordinateSource()
        };
        return TextCodec.joinFields(fields);
    }

    public String toJson() {
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"id\":").append(JsonUtil.quote(id));
        sb.append(",\"title\":").append(JsonUtil.quote(title));
        sb.append(",\"description\":").append(JsonUtil.quote(description));
        sb.append(",\"category\":").append(JsonUtil.quote(category));
        sb.append(",\"communityIntent\":").append(JsonUtil.quote(communityIntent));
        sb.append(",\"eventTier\":").append(JsonUtil.quote(eventTier));
        sb.append(",\"eventDate\":").append(JsonUtil.quote(eventDate));
        sb.append(",\"startTime\":").append(JsonUtil.quote(startTime));
        sb.append(",\"endTime\":").append(JsonUtil.quote(endTime));
        sb.append(",\"venue\":").append(JsonUtil.quote(venue));
        sb.append(",\"targetAudience\":").append(JsonUtil.quote(targetAudience));
        sb.append(",\"registrationDeadline\":").append(JsonUtil.quote(registrationDeadline));
        sb.append(",\"registrationInfo\":").append(JsonUtil.quote(registrationInfo));
        sb.append(",\"capacity\":").append(capacity);
        sb.append(",\"registeredCount\":").append(registeredCount);
        sb.append(",\"remainingSeats\":").append(getRemainingSeats());
        sb.append(",\"viewCount\":").append(viewCount);
        sb.append(",\"hostUserId\":").append(JsonUtil.quote(hostUserId));
        sb.append(",\"hostDisplayName\":").append(JsonUtil.quote(hostDisplayName));
        sb.append(",\"hostVerified\":").append(hostVerified);
        sb.append(",\"hostOrganisation\":").append(JsonUtil.quote(hostOrganisation));
        sb.append(",\"priorityScore\":").append(priorityScore);
        sb.append(",\"discoverRank\":").append(computeDiscoverRank());
        sb.append(",\"status\":").append(JsonUtil.quote(status));
        sb.append(",\"safetyStatus\":").append(JsonUtil.quote(safetyStatus));
        sb.append(",\"safetyNotes\":").append(JsonUtil.quote(safetyNotes));
        sb.append(",\"flagCount\":").append(flagCount);
        sb.append(",\"latitude\":").append(latitude);
        sb.append(",\"longitude\":").append(longitude);
        sb.append(",\"coordinateSource\":").append(JsonUtil.quote(getCoordinateSource()));
        sb.append(",\"createdAt\":").append(JsonUtil.quote(createdAt));
        sb.append(",\"updatedAt\":").append(JsonUtil.quote(updatedAt));
        sb.append('}');
        return sb.toString();
    }
}
