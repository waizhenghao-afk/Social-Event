package com.happenu.model;

/**
 * Normal logged-in student / community member in HappenU.
 * Can discover, register, favourite, get AI recommendations, publish open
 * COMMUNITY events (for recruitment, seeking help, study groups, sharing),
 * and optionally apply to become a Verified Organiser.
 */
public class StudentUser extends User {
    public static final String ROLE = "STUDENT";
    public static final int STUDENT_MAX_ACTIVE_EVENTS = 5;
    public static final int STUDENT_MAX_CAPACITY = 100;

    public StudentUser(String id, String fullName, String email, String passwordHash,
                       String faculty, String interestsCsv, String organiserApplicationStatus,
                       boolean active, String createdAt) {
        super(id, fullName, email, passwordHash, faculty, interestsCsv,
              organiserApplicationStatus, active, createdAt);
    }

    @Override
    public String getRole() {
        return ROLE;
    }

    @Override
    public String getBadgeLabel() {
        return "UM Community Member";
    }

    @Override
    public boolean isVerifiedOrganiser() {
        return false;
    }

    @Override
    public boolean canPublishEvents() {
        return true;
    }

    @Override
    public boolean canPublishOfficialEvents() {
        return false;
    }

    @Override
    public boolean canReviewApplications() {
        return false;
    }

    @Override
    public boolean canModerateAllEvents() {
        return false;
    }

    @Override
    public boolean canExportImpactReports() {
        return false;
    }

    @Override
    public int getMaxActiveEvents() {
        return STUDENT_MAX_ACTIVE_EVENTS;
    }

    @Override
    public int getMaxEventCapacity() {
        return STUDENT_MAX_CAPACITY;
    }

    @Override
    public int getFeedPriorityBoost() {
        return 0;
    }

    @Override
    public String getOrganisationName() {
        return "";
    }

    @Override
    public String getCertificationCode() {
        return "";
    }

    @Override
    public String getVerifiedAt() {
        return "";
    }

    @Override
    public String getDashboardSummary() {
        return "Discover & register for events, save favourites, post community events (up to "
                + STUDENT_MAX_ACTIVE_EVENTS + " active, max " + STUDENT_MAX_CAPACITY
                + " seats), and optionally apply for Verified Organiser certification.";
    }
}
