package com.happenu.model;

import com.happenu.util.JsonUtil;
import com.happenu.util.TextCodec;

/**
 * Abstract parent class representing any authenticated user in HappenU.
 * Demonstrates OOP inheritance and polymorphism: concrete subclasses
 * (StudentUser, VerifiedOrganiserUser, AdminUser) override role permissions,
 * publishing quotas, verification badges, and feed priority boosts.
 */
public abstract class User {
    public static final String APP_STATUS_NONE = "NONE";
    public static final String APP_STATUS_PENDING = "PENDING";
    public static final String APP_STATUS_APPROVED = "APPROVED";
    public static final String APP_STATUS_REJECTED = "REJECTED";

    protected final String id;
    protected String fullName;
    protected String email;
    protected String passwordHash;
    protected String matricNumber;
    protected String faculty;
    protected String interestsCsv; // Comma-separated student interests (e.g. "Technology,Volunteering")
    protected String organiserApplicationStatus; // NONE, PENDING, APPROVED, REJECTED
    protected boolean active;
    protected final String createdAt;

    public User(String id, String fullName, String email, String passwordHash,
                String faculty, String interestsCsv, String organiserApplicationStatus,
                boolean active, String createdAt) {
        this.id = id;
        this.fullName = fullName;
        this.email = email;
        this.passwordHash = passwordHash;
        this.matricNumber = "";
        this.faculty = faculty == null ? "" : faculty;
        this.interestsCsv = interestsCsv == null ? "" : interestsCsv;
        this.organiserApplicationStatus = (organiserApplicationStatus == null || organiserApplicationStatus.isEmpty())
                ? APP_STATUS_NONE : organiserApplicationStatus;
        this.active = active;
        this.createdAt = createdAt;
    }

    // --- Polymorphic behaviour overridden by each subclass ---

    public abstract String getRole();

    public abstract String getBadgeLabel();

    public abstract boolean isVerifiedOrganiser();

    public abstract boolean canPublishEvents();

    public abstract boolean canPublishOfficialEvents();

    public abstract boolean canReviewApplications();

    public abstract boolean canModerateAllEvents();

    public abstract boolean canExportImpactReports();

    public abstract int getMaxActiveEvents();

    public abstract int getMaxEventCapacity();

    public abstract int getFeedPriorityBoost();

    public abstract String getOrganisationName();

    public abstract String getCertificationCode();

    public abstract String getVerifiedAt();

    /**
     * Returns a human-readable summary of what this user's dashboard supports.
     */
    public abstract String getDashboardSummary();

    // --- Standard getters & setters ---

    public String getId() { return id; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public String getMatricNumber() { return matricNumber == null ? "" : matricNumber; }
    public void setMatricNumber(String matricNumber) { this.matricNumber = matricNumber == null ? "" : matricNumber.trim(); }
    public String getFaculty() { return faculty; }
    public void setFaculty(String faculty) { this.faculty = faculty == null ? "" : faculty; }
    public String getInterestsCsv() { return interestsCsv; }
    public void setInterestsCsv(String interestsCsv) { this.interestsCsv = interestsCsv == null ? "" : interestsCsv; }
    public String getOrganiserApplicationStatus() { return organiserApplicationStatus; }
    public void setOrganiserApplicationStatus(String status) { this.organiserApplicationStatus = status; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public String getCreatedAt() { return createdAt; }

    /**
     * Serializes this user to one pipe-delimited line for users.txt.
     * Format: ROLE|ID|FULL_NAME|EMAIL|PASSWORD_HASH|FACULTY|INTERESTS|APP_STATUS|ACTIVE|CREATED_AT|ORG_NAME|CERT_CODE|VERIFIED_AT
     */
    public String toFileLine() {
        String[] fields = {
            getRole(),
            id,
            fullName,
            email,
            passwordHash,
            faculty,
            interestsCsv,
            organiserApplicationStatus,
            String.valueOf(active),
            createdAt,
            getOrganisationName(),
            getCertificationCode(),
            getVerifiedAt(),
            getMatricNumber()
        };
        return TextCodec.joinFields(fields);
    }

    /**
     * Serializes safe public/profile JSON (never exposes passwordHash).
     */
    public String toJson() {
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"id\":").append(JsonUtil.quote(id));
        sb.append(",\"fullName\":").append(JsonUtil.quote(fullName));
        sb.append(",\"email\":").append(JsonUtil.quote(email));
        sb.append(",\"role\":").append(JsonUtil.quote(getRole()));
        sb.append(",\"badgeLabel\":").append(JsonUtil.quote(getBadgeLabel()));
        sb.append(",\"isVerifiedOrganiser\":").append(isVerifiedOrganiser());
        sb.append(",\"faculty\":").append(JsonUtil.quote(faculty));
        sb.append(",\"interests\":").append(JsonUtil.quote(interestsCsv));
        sb.append(",\"organiserApplicationStatus\":").append(JsonUtil.quote(organiserApplicationStatus));
        sb.append(",\"organisationName\":").append(JsonUtil.quote(getOrganisationName()));
        sb.append(",\"certificationCode\":").append(JsonUtil.quote(getCertificationCode()));
        sb.append(",\"verifiedAt\":").append(JsonUtil.quote(getVerifiedAt()));
        sb.append(",\"maxActiveEvents\":").append(getMaxActiveEvents());
        sb.append(",\"maxEventCapacity\":").append(getMaxEventCapacity());
        sb.append(",\"feedPriorityBoost\":").append(getFeedPriorityBoost());
        sb.append(",\"canPublishOfficialEvents\":").append(canPublishOfficialEvents());
        sb.append(",\"canReviewApplications\":").append(canReviewApplications());
        sb.append(",\"canExportImpactReports\":").append(canExportImpactReports());
        sb.append(",\"active\":").append(active);
        sb.append(",\"createdAt\":").append(JsonUtil.quote(createdAt));
        sb.append(",\"dashboardSummary\":").append(JsonUtil.quote(getDashboardSummary()));
        sb.append('}');
        return sb.toString();
    }
}
