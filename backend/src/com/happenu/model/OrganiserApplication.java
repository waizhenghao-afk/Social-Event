package com.happenu.model;

import com.happenu.util.JsonUtil;
import com.happenu.util.TextCodec;

/**
 * Optional certification application submitted by a normal user who wants
 * Verified Organiser authority (badge, feed priority, higher quotas, OFFICIAL tier).
 * Reviewed manually by an Admin with optional AI-assisted credibility assessment.
 */
public class OrganiserApplication {
    public static final String STATUS_PENDING = "PENDING";
    public static final String STATUS_APPROVED = "APPROVED";
    public static final String STATUS_REJECTED = "REJECTED";

    private final String id;
    private final String userId;
    private final String applicantName;
    private String organisationName;
    private String roleInOrganisation;
    private String verificationCodeRef; // e.g. UM club registration ref / HEPA ref
    private String pastTrackRecord;
    private String proofLink;
    private String statement;
    private String status;              // PENDING, APPROVED, REJECTED
    private String aiAssessment;        // AI-assisted summary for admin (human still decides)
    private String adminNotes;
    private String submittedAt;
    private String reviewedAt;
    private String reviewedByAdminId;
    private long supportingDocumentSize;
    private String supportingDocumentType;

    public OrganiserApplication(String id, String userId, String applicantName,
                                String organisationName, String roleInOrganisation,
                                String verificationCodeRef, String pastTrackRecord,
                                String proofLink, String statement, String status,
                                String aiAssessment, String adminNotes,
                                String submittedAt, String reviewedAt, String reviewedByAdminId) {
        this.id = id;
        this.userId = userId;
        this.applicantName = applicantName;
        this.organisationName = organisationName;
        this.roleInOrganisation = roleInOrganisation;
        this.verificationCodeRef = verificationCodeRef == null ? "" : verificationCodeRef;
        this.pastTrackRecord = pastTrackRecord == null ? "" : pastTrackRecord;
        this.proofLink = proofLink == null ? "" : proofLink;
        this.statement = statement;
        this.status = status;
        this.aiAssessment = aiAssessment == null ? "" : aiAssessment;
        this.adminNotes = adminNotes == null ? "" : adminNotes;
        this.submittedAt = submittedAt;
        this.reviewedAt = reviewedAt == null ? "" : reviewedAt;
        this.reviewedByAdminId = reviewedByAdminId == null ? "" : reviewedByAdminId;
        this.supportingDocumentSize = 0L;
        this.supportingDocumentType = "";
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getApplicantName() { return applicantName; }
    public String getOrganisationName() { return organisationName; }
    public String getRoleInOrganisation() { return roleInOrganisation; }
    public String getVerificationCodeRef() { return verificationCodeRef; }
    public String getPastTrackRecord() { return pastTrackRecord; }
    public String getProofLink() { return proofLink; }
    public String getStatement() { return statement; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getAiAssessment() { return aiAssessment; }
    public void setAiAssessment(String aiAssessment) { this.aiAssessment = aiAssessment == null ? "" : aiAssessment; }
    public String getAdminNotes() { return adminNotes; }
    public void setAdminNotes(String adminNotes) { this.adminNotes = adminNotes == null ? "" : adminNotes; }
    public String getSubmittedAt() { return submittedAt; }
    public String getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(String reviewedAt) { this.reviewedAt = reviewedAt == null ? "" : reviewedAt; }
    public String getReviewedByAdminId() { return reviewedByAdminId; }
    public void setReviewedByAdminId(String reviewedByAdminId) { this.reviewedByAdminId = reviewedByAdminId == null ? "" : reviewedByAdminId; }
    public long getSupportingDocumentSize() { return supportingDocumentSize; }
    public void setSupportingDocumentSize(long size) { this.supportingDocumentSize = size < 0 ? 0L : size; }
    public String getSupportingDocumentType() { return supportingDocumentType == null ? "" : supportingDocumentType; }
    public void setSupportingDocumentType(String type) { this.supportingDocumentType = type == null ? "" : type.trim(); }

    public String toFileLine() {
        String[] fields = {
            id, userId, applicantName, organisationName, roleInOrganisation,
            verificationCodeRef, pastTrackRecord, proofLink, statement, status,
            aiAssessment, adminNotes, submittedAt, reviewedAt, reviewedByAdminId,
            String.valueOf(supportingDocumentSize), getSupportingDocumentType()
        };
        return TextCodec.joinFields(fields);
    }

    public String toJson() {
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"id\":").append(JsonUtil.quote(id));
        sb.append(",\"userId\":").append(JsonUtil.quote(userId));
        sb.append(",\"applicantName\":").append(JsonUtil.quote(applicantName));
        sb.append(",\"organisationName\":").append(JsonUtil.quote(organisationName));
        sb.append(",\"roleInOrganisation\":").append(JsonUtil.quote(roleInOrganisation));
        sb.append(",\"verificationCodeRef\":").append(JsonUtil.quote(verificationCodeRef));
        sb.append(",\"pastTrackRecord\":").append(JsonUtil.quote(pastTrackRecord));
        sb.append(",\"proofLink\":").append(JsonUtil.quote(proofLink));
        sb.append(",\"statement\":").append(JsonUtil.quote(statement));
        sb.append(",\"status\":").append(JsonUtil.quote(status));
        sb.append(",\"aiAssessment\":").append(JsonUtil.quote(aiAssessment));
        sb.append(",\"adminNotes\":").append(JsonUtil.quote(adminNotes));
        sb.append(",\"submittedAt\":").append(JsonUtil.quote(submittedAt));
        sb.append(",\"reviewedAt\":").append(JsonUtil.quote(reviewedAt));
        sb.append(",\"reviewedByAdminId\":").append(JsonUtil.quote(reviewedByAdminId));
        sb.append('}');
        return sb.toString();
    }
}
