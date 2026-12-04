package com.happenu.ai;

import com.happenu.exception.AIServiceException;
import com.happenu.exception.DataPersistenceException;
import com.happenu.model.AILogEntry;
import com.happenu.model.OrganiserApplication;
import com.happenu.storage.FileManager;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * AI Feature 4: Admin Organiser Verification Assessor.
 * Assists Administrators reviewing optional Verified Organiser certification applications.
 * Complies with ILMU ToS: sends zero personal PII (only org details) and explicitly
 * preserves human-in-the-loop decision making.
 */
public class OrganiserAssessor {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");
    private final FileManager fileManager;

    public OrganiserAssessor(FileManager fileManager) {
        this.fileManager = fileManager;
    }

    public AIResult assess(OrganiserApplication app, String adminUserId, boolean strictMode)
            throws AIServiceException, DataPersistenceException {
        String now = LocalDateTime.now().format(ISO_FMT);
        // Zero PII: do not include applicant email, matric no, or personal name
        String prompt = "You are assisting a Universiti Malaya HappenU platform administrator reviewing an optional "
                + "Verified Organiser certification application.\n"
                + "Provide a brief 4-point review checklist:\n"
                + "1. Completeness Score (Low / Medium / High) based on whether club name, role, registration ref, track record, and proof link are provided.\n"
                + "2. Credibility Signals Observed.\n"
                + "3. Missing Information or Risks to Verify Manually.\n"
                + "4. Recommended Verification Question for the Admin to confirm.\n"
                + "Note: You are only assisting; the human admin makes the final decision.\n\n"
                + "Organisation Name: " + app.getOrganisationName() + "\n"
                + "Applicant Role in Organisation: " + app.getRoleInOrganisation() + "\n"
                + "Club / HEPA Reference Code: " + (app.getVerificationCodeRef().isEmpty() ? "(Not provided)" : app.getVerificationCodeRef()) + "\n"
                + "Past Track Record: " + (app.getPastTrackRecord().isEmpty() ? "(Not provided)" : app.getPastTrackRecord()) + "\n"
                + "Supporting Proof Link: " + (app.getProofLink().isEmpty() ? "(Not provided)" : app.getProofLink()) + "\n"
                + "Statement: " + app.getStatement();

        try {
            String reply = AIHelper.ask(prompt);
            app.setAiAssessment(reply);
            fileManager.appendAiLog(new AILogEntry(
                    now, adminUserId, "ORGANISER_ASSESSOR", "SUCCESS",
                    "Application " + app.getId() + " (" + app.getOrganisationName() + ")", reply
            ));
            return new AIResult(
                    "ORGANISER_ASSESSOR", reply, true, false,
                    "AI-assisted verification brief. Final approve/reject decision remains strictly with the human administrator.", ""
            );
        } catch (AIServiceException e) {
            if (strictMode) {
                throw e;
            }
            String fallback = buildOfflineAssessment(app);
            app.setAiAssessment(fallback);
            fileManager.appendAiLog(new AILogEntry(
                    now, adminUserId, "ORGANISER_ASSESSOR", "FALLBACK",
                    "Offline assessment for " + app.getId(), fallback
            ));
            return new AIResult(
                    "ORGANISER_ASSESSOR", fallback, false, true,
                    "AI service is currently unavailable. Showing deterministic verification checklist instead.", ""
            );
        }
    }

    private String buildOfflineAssessment(OrganiserApplication app) {
        int checks = 0;
        StringBuilder missing = new StringBuilder();
        if (!app.getOrganisationName().isEmpty()) checks++;
        if (!app.getRoleInOrganisation().isEmpty()) checks++;
        if (!app.getVerificationCodeRef().isEmpty()) checks++;
        else missing.append("club/HEPA registration code; ");
        if (!app.getPastTrackRecord().isEmpty()) checks++;
        else missing.append("past event track record; ");
        if (!app.getProofLink().isEmpty()) checks++;
        else missing.append("supporting proof link; ");

        String level = (checks >= 5) ? "High (5/5 verification fields complete)"
                : (checks >= 3 ? "Medium (" + checks + "/5 fields complete)" : "Low (" + checks + "/5 fields complete)");

        return "1. Completeness Score: " + level + "\n"
             + "2. Organisation & Role: " + app.getOrganisationName() + " (" + app.getRoleInOrganisation() + ")\n"
             + "3. Missing Items to Verify: " + (missing.length() == 0 ? "None — all supporting fields provided." : missing.toString()) + "\n"
             + "4. Admin Action: Manually verify the club reference ("
             + (app.getVerificationCodeRef().isEmpty() ? "none supplied" : app.getVerificationCodeRef())
             + ") against official UM HEPA records before clicking Approve or Reject.";
    }
}
