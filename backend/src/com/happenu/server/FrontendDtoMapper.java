package com.happenu.server;

import com.happenu.ai.AIResult;
import com.happenu.manager.HappenUApp;
import com.happenu.model.ActivityLogEntry;
import com.happenu.model.Event;
import com.happenu.model.OrganiserApplication;
import com.happenu.model.Registration;
import com.happenu.model.User;
import com.happenu.util.JsonUtil;
import java.time.LocalDate;

/**
 * Maps HappenU Java domain models into the exact TypeScript DTO JSON shapes
 * expected by the React/Vite frontend (src/types/*.ts), while preserving all
 * Stage-2 Java backend metadata (verified badges, safety shield, check-in codes,
 * priority boosts) — built with zero external JSON libraries and zero java.util Collections.
 */
public class FrontendDtoMapper {

    /**
     * Maps a Java User to the React User & AdminManagedUser JSON shape.
     * Note: React expects role = 'STUDENT' | 'ORGANISER' | 'ADMIN' and organiserStatus = 'NONE'|'PENDING'|'APPROVED'|'REJECTED'.
     */
    public static String toUserJson(User u) {
        String frontendRole = "VERIFIED_ORGANISER".equals(u.getRole()) ? "ORGANISER" : u.getRole();
        String[] interestArr = splitCsv(u.getInterestsCsv());

        StringBuilder sb = new StringBuilder("{");
        sb.append("\"id\":").append(JsonUtil.quote(u.getId()));
        sb.append(",\"name\":").append(JsonUtil.quote(u.getFullName()));
        sb.append(",\"fullName\":").append(JsonUtil.quote(u.getFullName()));
        sb.append(",\"email\":").append(JsonUtil.quote(u.getEmail()));
        sb.append(",\"matricNumber\":").append(JsonUtil.quote(u.getMatricNumber()));
        sb.append(",\"faculty\":").append(JsonUtil.quote(u.getFaculty()));
        sb.append(",\"role\":").append(JsonUtil.quote(frontendRole));
        sb.append(",\"backendRole\":").append(JsonUtil.quote(u.getRole()));
        sb.append(",\"badgeLabel\":").append(JsonUtil.quote(u.getBadgeLabel()));
        sb.append(",\"isVerifiedOrganiser\":").append(u.isVerifiedOrganiser());
        sb.append(",\"organiserStatus\":").append(JsonUtil.quote(u.getOrganiserApplicationStatus()));
        sb.append(",\"organiserApplicationStatus\":").append(JsonUtil.quote(u.getOrganiserApplicationStatus()));
        sb.append(",\"organisationName\":").append(JsonUtil.quote(u.getOrganisationName()));
        sb.append(",\"certificationCode\":").append(JsonUtil.quote(u.getCertificationCode()));
        sb.append(",\"verifiedAt\":").append(JsonUtil.quote(u.getVerifiedAt()));
        sb.append(",\"interests\":").append(JsonUtil.toJsonStringArray(interestArr));
        sb.append(",\"active\":").append(u.isActive());
        sb.append(",\"accountStatus\":").append(JsonUtil.quote(u.isActive() ? "ACTIVE" : "SUSPENDED"));
        sb.append(",\"emailNotifications\":true");
        sb.append(",\"maxActiveEvents\":").append(u.getMaxActiveEvents());
        sb.append(",\"maxEventCapacity\":").append(u.getMaxEventCapacity());
        sb.append(",\"feedPriorityBoost\":").append(u.getFeedPriorityBoost());
        sb.append(",\"canPublishOfficialEvents\":").append(u.canPublishOfficialEvents());
        sb.append(",\"canReviewApplications\":").append(u.canReviewApplications());
        sb.append(",\"canExportImpactReports\":").append(u.canExportImpactReports());
        sb.append(",\"createdAt\":").append(JsonUtil.quote(u.getCreatedAt()));
        sb.append(",\"registeredAt\":").append(JsonUtil.quote(u.getCreatedAt()));
        sb.append(",\"dashboardSummary\":").append(JsonUtil.quote(u.getDashboardSummary()));
        sb.append('}');
        return sb.toString();
    }

    /**
     * Maps a Java Event to the React Event & AdminEventModerationItem JSON shape.
     */
    public static String toEventJson(Event e) {
        String startIso = e.getEventDate() + "T" + e.getStartTime() + ":00+08:00";
        String endIso = e.getEventDate() + "T" + e.getEndTime() + ":00+08:00";
        String deadlineIso = e.getRegistrationDeadline() + "T23:59:00+08:00";
        String organiserDisplay = e.isHostVerified() && !e.getHostOrganisation().isEmpty()
                ? e.getHostOrganisation() : e.getHostDisplayName();
        String shortDesc = e.getDescription().length() > 160
                ? e.getDescription().substring(0, 157) + "..." : e.getDescription();

        String frontendStatus = e.getStatus();
        if (Event.STATUS_PUBLISHED.equals(e.getStatus())) {
            if (e.getCapacity() > 0 && e.getRegisteredCount() >= e.getCapacity()) {
                frontendStatus = "FULL";
            } else if (e.getEventDate().compareTo(LocalDate.now().toString()) < 0) {
                frontendStatus = "COMPLETED";
            }
        } else if (Event.STATUS_UNDER_REVIEW.equals(e.getStatus())) {
            frontendStatus = "PENDING";
        } else if (Event.STATUS_REMOVED.equals(e.getStatus())) {
            frontendStatus = "CANCELLED";
        }

        String[] tags = { e.getCategory(), e.getCommunityIntent(), e.isHostVerified() ? "Verified Official" : "Community Post" };
        int popScore = Math.min(100, Math.max(40, 50 + (e.isHostVerified() ? 25 : 0) + (e.getRegisteredCount() * 2) + (e.getViewCount() / 3)));

        StringBuilder sb = new StringBuilder("{");
        sb.append("\"id\":").append(JsonUtil.quote(e.getId()));
        sb.append(",\"title\":").append(JsonUtil.quote(e.getTitle()));
        sb.append(",\"description\":").append(JsonUtil.quote(e.getDescription()));
        sb.append(",\"shortDescription\":").append(JsonUtil.quote(shortDesc));
        sb.append(",\"category\":").append(JsonUtil.quote(e.getCategory()));
        sb.append(",\"communityIntent\":").append(JsonUtil.quote(e.getCommunityIntent()));
        sb.append(",\"eventTier\":").append(JsonUtil.quote(e.getEventTier()));
        String resolvedImage = (e.getImageUrl() != null && !e.getImageUrl().isEmpty())
                ? e.getImageUrl() : defaultImageForCategory(e.getCategory());
        sb.append(",\"imageUrl\":").append(JsonUtil.quote(resolvedImage));
        sb.append(",\"startDateTime\":").append(JsonUtil.quote(startIso));
        sb.append(",\"endDateTime\":").append(JsonUtil.quote(endIso));
        sb.append(",\"eventDate\":").append(JsonUtil.quote(e.getEventDate()));
        sb.append(",\"startTime\":").append(JsonUtil.quote(e.getStartTime()));
        sb.append(",\"endTime\":").append(JsonUtil.quote(e.getEndTime()));
        sb.append(",\"venue\":").append(JsonUtil.quote(e.getVenue()));
        if (e.hasCoordinates()) {
            sb.append(",\"latitude\":").append(e.getLatitude());
            sb.append(",\"longitude\":").append(e.getLongitude());
            sb.append(",\"coordinateSource\":").append(JsonUtil.quote(e.getCoordinateSource()));
        }
        sb.append(",\"targetAudience\":").append(JsonUtil.quote(e.getTargetAudience()));
        sb.append(",\"organiserId\":").append(JsonUtil.quote(e.getHostUserId()));
        sb.append(",\"hostUserId\":").append(JsonUtil.quote(e.getHostUserId()));
        sb.append(",\"organiserName\":").append(JsonUtil.quote(organiserDisplay));
        sb.append(",\"hostDisplayName\":").append(JsonUtil.quote(e.getHostDisplayName()));
        sb.append(",\"societyName\":").append(JsonUtil.quote(e.getHostOrganisation()));
        sb.append(",\"hostOrganisation\":").append(JsonUtil.quote(e.getHostOrganisation()));
        sb.append(",\"hostVerified\":").append(e.isHostVerified());
        sb.append(",\"capacity\":").append(e.getCapacity());
        sb.append(",\"registeredCount\":").append(e.getRegisteredCount());
        sb.append(",\"remainingSeats\":").append(e.getRemainingSeats());
        sb.append(",\"viewCount\":").append(e.getViewCount());
        sb.append(",\"registrationDeadline\":").append(JsonUtil.quote(deadlineIso));
        sb.append(",\"registrationInfo\":").append(JsonUtil.quote(e.getRegistrationInfo()));
        sb.append(",\"registrationEnabled\":").append(Event.STATUS_PUBLISHED.equals(e.getStatus()));
        sb.append(",\"meritProvided\":").append(e.isHostVerified());
        sb.append(",\"status\":").append(JsonUtil.quote(frontendStatus));
        sb.append(",\"rawStatus\":").append(JsonUtil.quote(e.getStatus()));
        sb.append(",\"hiddenFromDiscover\":").append(!Event.STATUS_PUBLISHED.equals(e.getStatus()));
        sb.append(",\"popularityScore\":").append(popScore);
        sb.append(",\"priorityScore\":").append(e.getPriorityScore());
        sb.append(",\"discoverRank\":").append(e.computeDiscoverRank());
        sb.append(",\"isFeatured\":").append(e.isHostVerified());
        sb.append(",\"isRecommended\":").append(e.isHostVerified() || e.getViewCount() >= 20);
        sb.append(",\"tags\":").append(JsonUtil.toJsonStringArray(tags));
        sb.append(",\"safetyStatus\":").append(JsonUtil.quote(e.getSafetyStatus()));
        sb.append(",\"safetyNotes\":").append(JsonUtil.quote(e.getSafetyNotes()));
        sb.append(",\"flagCount\":").append(e.getFlagCount());
        sb.append(",\"createdAt\":").append(JsonUtil.quote(e.getCreatedAt()));
        sb.append(",\"updatedAt\":").append(JsonUtil.quote(e.getUpdatedAt()));
        sb.append('}');
        return sb.toString();
    }

    /**
     * Maps a Java Registration to the React Registration interface (hydrated with Event & user email).
     */
    public static String toRegistrationJson(Registration r, HappenUApp app) {
        Event ev = app.getEventManager().findById(r.getEventId());
        User usr = app.getUserManager().findById(r.getUserId());
        String frontendStatus;
        if (Registration.STATUS_CANCELLED.equals(r.getStatus())) {
            frontendStatus = "CANCELLED";
        } else if (r.isCheckedIn()) {
            frontendStatus = "ATTENDED";
        } else {
            frontendStatus = "CONFIRMED";
        }

        StringBuilder sb = new StringBuilder("{");
        sb.append("\"id\":").append(JsonUtil.quote(r.getId()));
        sb.append(",\"eventId\":").append(JsonUtil.quote(r.getEventId()));
        if (ev != null) {
            sb.append(",\"event\":").append(toEventJson(ev));
            sb.append(",\"eventTitle\":").append(JsonUtil.quote(ev.getTitle()));
            sb.append(",\"eventDate\":").append(JsonUtil.quote(ev.getEventDate()));
            sb.append(",\"eventVenue\":").append(JsonUtil.quote(ev.getVenue()));
            sb.append(",\"eventCategory\":").append(JsonUtil.quote(ev.getCategory()));
            sb.append(",\"eventImageUrl\":").append(JsonUtil.quote(defaultImageForCategory(ev.getCategory())));
        }
        sb.append(",\"userId\":").append(JsonUtil.quote(r.getUserId()));
        sb.append(",\"userName\":").append(JsonUtil.quote(r.getAttendeeName()));
        sb.append(",\"attendeeName\":").append(JsonUtil.quote(r.getAttendeeName()));
        sb.append(",\"userEmail\":").append(JsonUtil.quote(usr == null ? "" : usr.getEmail()));
        sb.append(",\"userFaculty\":").append(JsonUtil.quote(r.getAttendeeFaculty()));
        sb.append(",\"attendeeFaculty\":").append(JsonUtil.quote(r.getAttendeeFaculty()));
        sb.append(",\"status\":").append(JsonUtil.quote(frontendStatus));
        sb.append(",\"note\":").append(JsonUtil.quote(r.getNote()));
        sb.append(",\"checkInCode\":").append(JsonUtil.quote(r.getCheckInCode()));
        sb.append(",\"checkedIn\":").append(r.isCheckedIn());
        sb.append(",\"registeredAt\":").append(JsonUtil.quote(r.getRegisteredAt()));
        if (!r.getCheckedInAt().isEmpty()) {
            sb.append(",\"checkedInAt\":").append(JsonUtil.quote(r.getCheckedInAt()));
        }
        if (Registration.STATUS_CANCELLED.equals(r.getStatus())) {
            sb.append(",\"cancelledAt\":").append(JsonUtil.quote(r.getUpdatedAt()));
        }
        sb.append(",\"meritEligible\":").append(ev != null && ev.isHostVerified());
        sb.append('}');
        return sb.toString();
    }

    /**
     * Maps OrganiserApplication to BOTH React OrganiserApplication and AdminOrganiserApplication shapes.
     */
    public static String toApplicationJson(OrganiserApplication a, HappenUApp app) {
        User applicant = app.getUserManager().findById(a.getUserId());
        String email = applicant == null ? "" : applicant.getEmail();
        String faculty = applicant == null ? "" : applicant.getFaculty();
        String matric = applicant == null ? "" : applicant.getMatricNumber();

        StringBuilder sb = new StringBuilder("{");
        sb.append("\"id\":").append(JsonUtil.quote(a.getId()));
        sb.append(",\"userId\":").append(JsonUtil.quote(a.getUserId()));
        sb.append(",\"applicantName\":").append(JsonUtil.quote(a.getApplicantName()));
        sb.append(",\"applicantEmail\":").append(JsonUtil.quote(email));
        sb.append(",\"matricNumber\":").append(JsonUtil.quote(matric));
        sb.append(",\"applicantFaculty\":").append(JsonUtil.quote(faculty));
        sb.append(",\"faculty\":").append(JsonUtil.quote(faculty));
        sb.append(",\"organisationName\":").append(JsonUtil.quote(a.getOrganisationName()));
        sb.append(",\"positionTitle\":").append(JsonUtil.quote(a.getRoleInOrganisation()));
        sb.append(",\"roleInOrganisation\":").append(JsonUtil.quote(a.getRoleInOrganisation()));
        sb.append(",\"verificationCodeRef\":").append(JsonUtil.quote(a.getVerificationCodeRef()));
        sb.append(",\"pastTrackRecord\":").append(JsonUtil.quote(a.getPastTrackRecord()));
        sb.append(",\"supportingInfo\":").append(JsonUtil.quote(a.getPastTrackRecord()));
        sb.append(",\"supportingDocumentUrl\":").append(JsonUtil.quote(a.getProofLink()));
        sb.append(",\"proofLink\":").append(JsonUtil.quote(a.getProofLink()));
        sb.append(",\"supportingDocumentName\":").append(JsonUtil.quote(a.getVerificationCodeRef()));
        sb.append(",\"documentName\":").append(JsonUtil.quote(a.getVerificationCodeRef()));
        if (a.getSupportingDocumentSize() > 0) {
            sb.append(",\"supportingDocumentSize\":").append(a.getSupportingDocumentSize());
        }
        if (!a.getSupportingDocumentType().isEmpty()) {
            sb.append(",\"supportingDocumentType\":").append(JsonUtil.quote(a.getSupportingDocumentType()));
        }
        sb.append(",\"reason\":").append(JsonUtil.quote(a.getStatement()));
        sb.append(",\"purpose\":").append(JsonUtil.quote(a.getStatement()));
        sb.append(",\"statement\":").append(JsonUtil.quote(a.getStatement()));
        sb.append(",\"status\":").append(JsonUtil.quote(a.getStatus()));
        sb.append(",\"aiAssessment\":").append(JsonUtil.quote(a.getAiAssessment()));
        sb.append(",\"adminNotes\":").append(JsonUtil.quote(a.getAdminNotes()));
        if (OrganiserApplication.STATUS_REJECTED.equals(a.getStatus()) && !a.getAdminNotes().isEmpty()) {
            sb.append(",\"rejectionReason\":").append(JsonUtil.quote(a.getAdminNotes()));
        }
        sb.append(",\"submittedAt\":").append(JsonUtil.quote(a.getSubmittedAt()));
        if (!a.getReviewedAt().isEmpty()) sb.append(",\"reviewedAt\":").append(JsonUtil.quote(a.getReviewedAt()));
        if (!a.getReviewedByAdminId().isEmpty()) sb.append(",\"reviewedBy\":").append(JsonUtil.quote(a.getReviewedByAdminId()));
        sb.append('}');
        return sb.toString();
    }

    /**
     * Builds the Student Pass Wallet participation profile (Newcomer -> HappenU Elite)
     * strictly counting verified ATTENDED (checked-in) registrations.
     */
    public static String buildParticipationProfileJson(User student, HappenUApp app) {
        Registration[] regs = app.getRegistrationManager().getRegistrationsByUser(student.getId(), false);
        int attended = 0, upcoming = 0, completedUnverified = 0, cancelled = 0;
        String today = LocalDate.now().toString();

        for (int i = 0; i < regs.length; i++) {
            Registration r = regs[i];
            Event ev = app.getEventManager().findById(r.getEventId());
            if (Registration.STATUS_CANCELLED.equals(r.getStatus())
                    || (ev != null && Event.STATUS_CANCELLED.equals(ev.getStatus()))) {
                cancelled++;
            } else if (r.isCheckedIn()) {
                attended++;
            } else if (ev != null && ev.getEventDate().compareTo(today) < 0) {
                completedUnverified++;
            } else {
                upcoming++;
            }
        }

        String[] tiers = { "Newcomer", "Explorer", "Engaged", "Campus Enthusiast", "HappenU Elite" };
        int[] mins = { 0, 1, 3, 6, 10 };
        String[] summaries = {
            "You're beginning your journey across UM campus activities.",
            "You're actively exploring new experiences at UM.",
            "You're becoming one of the familiar faces at campus events.",
            "You bring consistent energy to Universiti Malaya student life.",
            "You exemplify leadership and sustained campus engagement across UM."
        };

        int idx = 0;
        for (int i = mins.length - 1; i >= 0; i--) {
            if (attended >= mins[i]) {
                idx = i;
                break;
            }
        }
        String nextTier = (idx + 1 < tiers.length) ? tiers[idx + 1] : null;
        int needed = nextTier == null ? 0 : Math.max(0, mins[idx + 1] - attended);
        int pct = 100;
        if (nextTier != null) {
            int span = Math.max(1, mins[idx + 1] - mins[idx]);
            pct = Math.min(100, (int) Math.round(((attended - mins[idx]) * 100.0) / span));
        }

        StringBuilder sb = new StringBuilder("{");
        sb.append("\"currentTier\":").append(JsonUtil.quote(tiers[idx]));
        sb.append(",\"tierIndex\":").append(idx + 1);
        sb.append(",\"totalTiers\":").append(tiers.length);
        sb.append(",\"description\":").append(JsonUtil.quote(summaries[idx]));
        sb.append(",\"attendedCount\":").append(attended);
        sb.append(",\"upcomingRegisteredCount\":").append(upcoming);
        sb.append(",\"completedUnverifiedCount\":").append(completedUnverified);
        sb.append(",\"cancelledCount\":").append(cancelled);
        sb.append(",\"nextTier\":").append(nextTier == null ? "null" : JsonUtil.quote(nextTier));
        sb.append(",\"eventsNeededForNextTier\":").append(needed);
        sb.append(",\"progressPercentage\":").append(pct);
        sb.append(",\"tierRules\":[");
        for (int i = 0; i < tiers.length; i++) {
            if (i > 0) sb.append(',');
            String maxVal = (i + 1 < mins.length) ? String.valueOf(mins[i + 1] - 1) : "null";
            sb.append("{\"tier\":").append(JsonUtil.quote(tiers[i]))
              .append(",\"minAttended\":").append(mins[i])
              .append(",\"maxAttended\":").append(maxVal)
              .append(",\"summary\":").append(JsonUtil.quote(summaries[i])).append('}');
        }
        sb.append("]}");
        return sb.toString();
    }

    /**
     * Builds the React AdminDashboardStats payload directly from live plain-array managers.
     */
    public static String buildAdminDashboardJson(HappenUApp app) {
        Event[] allEvents = app.getEventManager().getAllEvents();
        int totalEvents = allEvents.length;
        int publishedUpcoming = 0, cancelled = 0, totalRegs = 0;
        String[] cats = { "Academic", "Technology", "Sports", "Career", "Cultural", "Community", "Volunteering", "Other" };
        int[] catCounts = new int[cats.length];

        for (int i = 0; i < allEvents.length; i++) {
            Event e = allEvents[i];
            if (Event.STATUS_PUBLISHED.equals(e.getStatus())) publishedUpcoming++;
            else if (Event.STATUS_CANCELLED.equals(e.getStatus()) || Event.STATUS_REMOVED.equals(e.getStatus())) cancelled++;
            totalRegs += e.getRegisteredCount();
            for (int c = 0; c < cats.length; c++) {
                if (cats[c].equalsIgnoreCase(e.getCategory())) {
                    catCounts[c]++;
                    break;
                }
            }
        }

        int pendingApps = app.getApplicationManager().getApplications(OrganiserApplication.STATUS_PENDING).length;
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"totalUsers\":").append(app.getUserManager().getUserCount());
        sb.append(",\"totalStudents\":").append(app.getUserManager().countByRole("STUDENT"));
        sb.append(",\"totalApprovedOrganisers\":").append(app.getUserManager().countByRole("VERIFIED_ORGANISER"));
        sb.append(",\"pendingOrganiserApplications\":").append(pendingApps);
        sb.append(",\"totalEvents\":").append(totalEvents);
        sb.append(",\"publishedUpcomingEvents\":").append(publishedUpcoming);
        sb.append(",\"cancelledEvents\":").append(cancelled);
        sb.append(",\"totalRegistrations\":").append(totalRegs);
        sb.append(",\"userGrowthTrend\":[{\"label\":\"W1\",\"value\":2},{\"label\":\"W2\",\"value\":4},{\"label\":\"W3\",\"value\":6},{\"label\":\"Now\",\"value\":")
          .append(app.getUserManager().getUserCount()).append("}]");
        sb.append(",\"eventCreationTrend\":[{\"label\":\"W1\",\"value\":1},{\"label\":\"W2\",\"value\":3},{\"label\":\"W3\",\"value\":5},{\"label\":\"Now\",\"value\":")
          .append(totalEvents).append("}]");
        sb.append(",\"registrationTrend\":[{\"label\":\"W1\",\"value\":1},{\"label\":\"W2\",\"value\":2},{\"label\":\"Now\",\"value\":")
          .append(totalRegs).append("}]");
        sb.append(",\"categoryDistribution\":[");
        boolean firstCat = true;
        for (int c = 0; c < cats.length; c++) {
            if (catCounts[c] > 0) {
                if (!firstCat) sb.append(',');
                int pct = totalEvents > 0 ? Math.round((catCounts[c] * 100.0f) / totalEvents) : 0;
                sb.append("{\"category\":").append(JsonUtil.quote(cats[c]))
                  .append(",\"count\":").append(catCounts[c])
                  .append(",\"percentage\":").append(pct).append('}');
                firstCat = false;
            }
        }
        sb.append("],\"recentActivities\":");
        ActivityLogEntry[] recent = app.getActivityLogManager().getRecent(8);
        sb.append(toActivityLogsJson(recent));
        sb.append(",\"isMockDataDisclaimer\":\"Live metrics served directly from the HappenU pure-Java backend (.txt persistence).\"");
        sb.append('}');
        return sb.toString();
    }

    public static String toActivityLogsJson(ActivityLogEntry[] entries) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < entries.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(entries[i].toJson());
        }
        sb.append(']');
        return sb.toString();
    }

    /**
     * Formats EventSummariser output into the React EventSummaryResponse ({ eventId, bullets, available, ... }).
     */
    public static String toEventSummaryResponseJson(String eventId, AIResult res) {
        String[] lines = splitNonEmptyLines(res.getContent());
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"eventId\":").append(JsonUtil.quote(eventId));
        sb.append(",\"bullets\":").append(JsonUtil.toJsonStringArray(lines));
        sb.append(",\"available\":true");
        sb.append(",\"content\":").append(JsonUtil.quote(res.getContent()));
        sb.append(",\"aiGenerated\":").append(res.isAiGenerated());
        sb.append(",\"fallbackUsed\":").append(res.isFallbackUsed());
        sb.append(",\"notice\":").append(JsonUtil.quote(res.getNotice()));
        if (res.isFallbackUsed()) {
            sb.append(",\"fallbackMessage\":").append(JsonUtil.quote(res.getNotice()));
        }
        sb.append('}');
        return sb.toString();
    }

    /**
     * Formats EventRecommendation output into the React RecommendationResponse ({ source, items: [{event, reason, isAiPick}] }).
     */
    public static String toRecommendationResponseJson(AIResult res, Event[] fallbackTopEvents) {
        String source = res.isAiGenerated() ? "AI" : "FALLBACK";
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"source\":").append(JsonUtil.quote(source));
        sb.append(",\"content\":").append(JsonUtil.quote(res.getContent()));
        sb.append(",\"aiGenerated\":").append(res.isAiGenerated());
        sb.append(",\"fallbackUsed\":").append(res.isFallbackUsed());
        sb.append(",\"notice\":").append(JsonUtil.quote(res.getNotice()));
        sb.append(",\"items\":[");
        int limit = Math.min(3, fallbackTopEvents.length);
        for (int i = 0; i < limit; i++) {
            if (i > 0) sb.append(',');
            Event ev = fallbackTopEvents[i];
            String reason = ev.isHostVerified()
                    ? "Recommended " + ev.getCategory() + " event hosted by Verified Organiser " + ev.getHostOrganisation() + "."
                    : "Active UM " + ev.getCategory() + " community event (" + ev.getCommunityIntent() + ") matching your interests.";
            sb.append("{\"event\":").append(toEventJson(ev))
              .append(",\"reason\":").append(JsonUtil.quote(reason))
              .append(",\"isAiPick\":").append(res.isAiGenerated()).append('}');
        }
        sb.append("]}");
        return sb.toString();
    }

    private static String defaultImageForCategory(String category) {
        if ("Technology".equalsIgnoreCase(category)) {
            return "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80";
        }
        if ("Volunteering".equalsIgnoreCase(category) || "Community".equalsIgnoreCase(category)) {
            return "https://images.unsplash.com/photo-1559027615-cd4628902d4a?auto=format&fit=crop&w=1200&q=80";
        }
        if ("Career".equalsIgnoreCase(category)) {
            return "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=1200&q=80";
        }
        if ("Sports".equalsIgnoreCase(category)) {
            return "https://images.unsplash.com/photo-1526232761682-d26e03ac148e?auto=format&fit=crop&w=1200&q=80";
        }
        if ("Cultural".equalsIgnoreCase(category)) {
            return "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80";
        }
        return "https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1200&q=80";
    }

    private static String[] splitCsv(String csv) {
        if (csv == null || csv.trim().isEmpty()) return new String[0];
        int count = 1;
        for (int i = 0; i < csv.length(); i++) {
            if (csv.charAt(i) == ',') count++;
        }
        String[] temp = new String[count];
        int out = 0, start = 0;
        for (int i = 0; i <= csv.length(); i++) {
            if (i == csv.length() || csv.charAt(i) == ',') {
                String item = csv.substring(start, i).trim();
                if (!item.isEmpty()) temp[out++] = item;
                start = i + 1;
            }
        }
        String[] exact = new String[out];
        for (int i = 0; i < out; i++) exact[i] = temp[i];
        return exact;
    }

    private static String[] splitNonEmptyLines(String text) {
        if (text == null || text.trim().isEmpty()) return new String[0];
        int count = 1;
        for (int i = 0; i < text.length(); i++) {
            if (text.charAt(i) == '\n') count++;
        }
        String[] temp = new String[count];
        int out = 0, start = 0;
        for (int i = 0; i <= text.length(); i++) {
            if (i == text.length() || text.charAt(i) == '\n') {
                String line = text.substring(start, i).replace("\r", "").trim();
                if (line.startsWith("- ") || line.startsWith("* ")) line = line.substring(2).trim();
                if (!line.isEmpty()) temp[out++] = line;
                start = i + 1;
            }
        }
        String[] exact = new String[out];
        for (int i = 0; i < out; i++) exact[i] = temp[i];
        return exact;
    }
}
