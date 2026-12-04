package com.happenu.model;

/**
 * Platform Administrator in HappenU.
 * Reviews Verified Organiser applications (with AI-assisted assessment),
 * grants or revokes verification badges, moderates events, and exports
 * platform-wide community impact reports.
 */
public class AdminUser extends User {
    public static final String ROLE = "ADMIN";

    public AdminUser(String id, String fullName, String email, String passwordHash,
                     String faculty, String interestsCsv, boolean active, String createdAt) {
        super(id, fullName, email, passwordHash, faculty, interestsCsv,
              APP_STATUS_APPROVED, active, createdAt);
    }

    @Override
    public String getRole() {
        return ROLE;
    }

    @Override
    public String getBadgeLabel() {
        return "HappenU Platform Admin";
    }

    @Override
    public boolean isVerifiedOrganiser() {
        return true;
    }

    @Override
    public boolean canPublishEvents() {
        return true;
    }

    @Override
    public boolean canPublishOfficialEvents() {
        return true;
    }

    @Override
    public boolean canReviewApplications() {
        return true;
    }

    @Override
    public boolean canModerateAllEvents() {
        return true;
    }

    @Override
    public boolean canExportImpactReports() {
        return true;
    }

    @Override
    public int getMaxActiveEvents() {
        return 100;
    }

    @Override
    public int getMaxEventCapacity() {
        return 10000;
    }

    @Override
    public int getFeedPriorityBoost() {
        return 120;
    }

    @Override
    public String getOrganisationName() {
        return "HappenU UM Administration";
    }

    @Override
    public String getCertificationCode() {
        return "UM-ADMIN";
    }

    @Override
    public String getVerifiedAt() {
        return createdAt;
    }

    @Override
    public String getDashboardSummary() {
        return "Review organiser verification applications with AI assistance, manage user badges, moderate events, and export platform-wide SDG impact reports.";
    }
}
