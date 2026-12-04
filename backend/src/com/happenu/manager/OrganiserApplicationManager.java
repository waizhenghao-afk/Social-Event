package com.happenu.manager;

import com.happenu.exception.EntityNotFoundException;
import com.happenu.exception.InvalidInputException;
import com.happenu.exception.UnauthorizedActionException;
import com.happenu.model.OrganiserApplication;
import com.happenu.model.User;
import com.happenu.model.VerifiedOrganiserUser;
import com.happenu.util.ValidationUtil;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Manages optional Verified Organiser certification applications using a plain
 * OrganiserApplication[] array and int counter.
 * Normal users can already publish COMMUNITY events without applying; applying
 * lets clubs, societies, and major hosts earn a Certified Organiser badge and priority boost.
 */
public class OrganiserApplicationManager {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    private OrganiserApplication[] applications;
    private int applicationCount;
    private int nextSequence;

    public OrganiserApplicationManager() {
        this.applications = new OrganiserApplication[32];
        this.applicationCount = 0;
        this.nextSequence = 1;
    }

    public int getApplicationCount() {
        return applicationCount;
    }

    public void addLoadedApplication(OrganiserApplication app) {
        ensureCapacity();
        applications[applicationCount++] = app;
        updateSequenceFromId(app.getId());
    }

    /**
     * Submits a new Verified Organiser certification request.
     */
    public OrganiserApplication submitApplication(User applicant, String organisationName,
                                                  String roleInOrg, String verificationCodeRef,
                                                  String pastTrackRecord, String proofLink,
                                                  String statement) throws InvalidInputException {
        if (applicant.isVerifiedOrganiser()) {
            throw new InvalidInputException("Your account is already verified as an organiser.");
        }
        if (findPendingByUser(applicant.getId()) != null) {
            throw new InvalidInputException("You already have a PENDING Verified Organiser application awaiting admin review.");
        }

        String cleanOrg = ValidationUtil.requireMaxLength(organisationName, "Organisation name", 120);
        String cleanRole = ValidationUtil.requireMaxLength(roleInOrg, "Role in organisation", 80);
        String cleanRef = verificationCodeRef == null ? "" : verificationCodeRef.trim();
        String cleanTrack = pastTrackRecord == null ? "" : pastTrackRecord.trim();
        String cleanProof = proofLink == null ? "" : proofLink.trim();
        String cleanStatement = ValidationUtil.requireMaxLength(statement, "Verification statement", 1500);

        String id = generateId();
        String now = LocalDateTime.now().format(ISO_FMT);

        OrganiserApplication app = new OrganiserApplication(
                id, applicant.getId(), applicant.getFullName(),
                cleanOrg, cleanRole, cleanRef, cleanTrack, cleanProof, cleanStatement,
                OrganiserApplication.STATUS_PENDING, "", "", now, "", ""
        );

        ensureCapacity();
        applications[applicationCount++] = app;
        applicant.setOrganiserApplicationStatus(User.APP_STATUS_PENDING);
        return app;
    }

    /**
     * Manual administrator review (human-in-the-loop).
     * Approving upgrades the applicant to VerifiedOrganiserUser and boosts their events.
     * Rejecting leaves their normal StudentUser account and community publishing intact.
     */
    public OrganiserApplication reviewApplication(User admin, String applicationId, boolean approve,
                                                  String adminNotes, UserManager userManager,
                                                  EventManager eventManager)
            throws UnauthorizedActionException, EntityNotFoundException, InvalidInputException {
        if (!admin.canReviewApplications()) {
            throw new UnauthorizedActionException("Only administrators can approve or reject organiser applications.");
        }
        OrganiserApplication app = requireById(applicationId);
        if (!OrganiserApplication.STATUS_PENDING.equals(app.getStatus())) {
            throw new InvalidInputException("Application " + applicationId + " has already been reviewed ("
                    + app.getStatus() + ").");
        }

        String now = LocalDateTime.now().format(ISO_FMT);
        app.setAdminNotes(adminNotes == null ? "" : adminNotes.trim());
        app.setReviewedAt(now);
        app.setReviewedByAdminId(admin.getId());

        if (approve) {
            app.setStatus(OrganiserApplication.STATUS_APPROVED);
            String certCode = "UM-CERT-" + app.getId().substring(1);
            VerifiedOrganiserUser upgraded = userManager.upgradeToVerifiedOrganiser(
                    app.getUserId(), app.getOrganisationName(), certCode
            );
            eventManager.syncHostVerification(upgraded);
        } else {
            app.setStatus(OrganiserApplication.STATUS_REJECTED);
            User applicant = userManager.findById(app.getUserId());
            if (applicant != null) {
                applicant.setOrganiserApplicationStatus(User.APP_STATUS_REJECTED);
            }
        }
        return app;
    }

    public OrganiserApplication findById(String id) {
        if (id == null) {
            return null;
        }
        for (int i = 0; i < applicationCount; i++) {
            if (applications[i].getId().equals(id)) {
                return applications[i];
            }
        }
        return null;
    }

    public OrganiserApplication requireById(String id) throws EntityNotFoundException {
        OrganiserApplication app = findById(id);
        if (app == null) {
            throw new EntityNotFoundException("Organiser application not found: " + id);
        }
        return app;
    }

    public OrganiserApplication findPendingByUser(String userId) {
        for (int i = 0; i < applicationCount; i++) {
            if (applications[i].getUserId().equals(userId)
                    && OrganiserApplication.STATUS_PENDING.equals(applications[i].getStatus())) {
                return applications[i];
            }
        }
        return null;
    }

    public OrganiserApplication[] getApplicationsByUser(String userId) {
        OrganiserApplication[] temp = new OrganiserApplication[applicationCount];
        int count = 0;
        for (int i = 0; i < applicationCount; i++) {
            if (applications[i].getUserId().equals(userId)) {
                temp[count++] = applications[i];
            }
        }
        OrganiserApplication[] exact = new OrganiserApplication[count];
        for (int i = 0; i < count; i++) {
            exact[i] = temp[i];
        }
        return exact;
    }

    public OrganiserApplication[] getApplications(String statusFilter) {
        OrganiserApplication[] temp = new OrganiserApplication[applicationCount];
        int count = 0;
        for (int i = 0; i < applicationCount; i++) {
            OrganiserApplication a = applications[i];
            if (statusFilter == null || statusFilter.trim().isEmpty()
                    || a.getStatus().equalsIgnoreCase(statusFilter.trim())) {
                temp[count++] = a;
            }
        }
        OrganiserApplication[] exact = new OrganiserApplication[count];
        for (int i = 0; i < count; i++) {
            exact[i] = temp[i];
        }
        return exact;
    }

    public OrganiserApplication[] getAllApplications() {
        return getApplications(null);
    }

    private void ensureCapacity() {
        if (applicationCount == applications.length) {
            OrganiserApplication[] bigger = new OrganiserApplication[applications.length * 2];
            for (int i = 0; i < applicationCount; i++) {
                bigger[i] = applications[i];
            }
            applications = bigger;
        }
    }

    private String generateId() {
        return String.format("A%04d", nextSequence++);
    }

    private void updateSequenceFromId(String id) {
        if (id != null && id.startsWith("A") && id.length() > 1) {
            try {
                int num = Integer.parseInt(id.substring(1));
                if (num >= nextSequence) {
                    nextSequence = num + 1;
                }
            } catch (NumberFormatException ignored) {
                // ignore
            }
        }
    }
}
