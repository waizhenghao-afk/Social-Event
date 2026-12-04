package com.happenu.model;

/**
 * Certified / Verified Organiser in HappenU (e.g., official UM clubs, societies,
 * residential colleges, or major student committees).
 * Retains ALL normal StudentUser privileges (registering, favouriting, AI recommendations)
 * while unlocking Verified badge, Discover feed priority boost, OFFICIAL event tier,
 * higher publishing quotas, and AI Community Impact Report export.
 */
public class VerifiedOrganiserUser extends User {
    public static final String ROLE = "VERIFIED_ORGANISER";
    public static final int VERIFIED_MAX_ACTIVE_EVENTS = 50;
    public static final int VERIFIED_MAX_CAPACITY = 5000;
    public static final int VERIFIED_PRIORITY_BOOST = 100;

    private String organisationName;
    private String certificationCode;
    private String verifiedAt;

    public VerifiedOrganiserUser(String id, String fullName, String email, String passwordHash,
                                 String faculty, String interestsCsv, boolean active,
                                 String createdAt, String organisationName,
                                 String certificationCode, String verifiedAt) {
        super(id, fullName, email, passwordHash, faculty, interestsCsv,
              APP_STATUS_APPROVED, active, createdAt);
        this.organisationName = organisationName == null ? "" : organisationName;
        this.certificationCode = certificationCode == null ? "" : certificationCode;
        this.verifiedAt = verifiedAt == null ? "" : verifiedAt;
    }

    @Override
    public String getRole() {
        return ROLE;
    }

    @Override
    public String getBadgeLabel() {
        return organisationName.isEmpty()
                ? "Verified UM Organiser"
                : "Verified Organiser - " + organisationName;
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
        return false;
    }

    @Override
    public boolean canModerateAllEvents() {
        return false;
    }

    @Override
    public boolean canExportImpactReports() {
        return true;
    }

    @Override
    public int getMaxActiveEvents() {
        return VERIFIED_MAX_ACTIVE_EVENTS;
    }

    @Override
    public int getMaxEventCapacity() {
        return VERIFIED_MAX_CAPACITY;
    }

    @Override
    public int getFeedPriorityBoost() {
        return VERIFIED_PRIORITY_BOOST;
    }

    @Override
    public String getOrganisationName() {
        return organisationName;
    }

    public void setOrganisationName(String organisationName) {
        this.organisationName = organisationName == null ? "" : organisationName;
    }

    @Override
    public String getCertificationCode() {
        return certificationCode;
    }

    @Override
    public String getVerifiedAt() {
        return verifiedAt;
    }

    @Override
    public String getDashboardSummary() {
        return "Full student features PLUS Verified Organiser badge (" + organisationName
                + "), Discover priority boost (+" + VERIFIED_PRIORITY_BOOST
                + "), OFFICIAL event tier (up to " + VERIFIED_MAX_ACTIVE_EVENTS
                + " active, max " + VERIFIED_MAX_CAPACITY + " seats), and AI Impact Report export.";
    }
}
