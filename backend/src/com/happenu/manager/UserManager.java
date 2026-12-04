package com.happenu.manager;

import com.happenu.exception.AuthenticationException;
import com.happenu.exception.EntityNotFoundException;
import com.happenu.exception.InvalidInputException;
import com.happenu.exception.UnauthorizedActionException;
import com.happenu.model.AdminUser;
import com.happenu.model.StudentUser;
import com.happenu.model.User;
import com.happenu.model.VerifiedOrganiserUser;
import com.happenu.util.SecurityUtil;
import com.happenu.util.ValidationUtil;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Manages all HappenU user accounts using a plain User[] array and int counter.
 * Handles registration, authentication, profile updates, and polymorphic role
 * upgrades (StudentUser <-> VerifiedOrganiserUser).
 */
public class UserManager {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    private User[] users;
    private int userCount;
    private int nextSequence;

    public UserManager() {
        this.users = new User[32];
        this.userCount = 0;
        this.nextSequence = 1;
    }

    public int getUserCount() {
        return userCount;
    }

    /**
     * Adds a user loaded from file or seed data, expanding the plain array when full.
     */
    public void addLoadedUser(User user) {
        ensureCapacity();
        users[userCount++] = user;
        updateSequenceFromId(user.getId());
    }

    /**
     * Registers a new normal StudentUser account (can immediately browse, register,
     * favourite, and publish open COMMUNITY events).
     */
    public StudentUser registerStudent(String fullName, String email, String plainPassword,
                                       String faculty, String interestsCsv) throws InvalidInputException {
        String cleanName = ValidationUtil.requireMaxLength(fullName, "Full name", 100);
        String cleanEmail = ValidationUtil.requireValidEmail(email);
        ValidationUtil.requireValidPassword(plainPassword);
        String cleanFaculty = (faculty == null || faculty.trim().isEmpty())
                ? "Universiti Malaya" : faculty.trim();
        String cleanInterests = interestsCsv == null ? "" : interestsCsv.trim();

        if (findByEmail(cleanEmail) != null) {
            throw new InvalidInputException("An account with email " + cleanEmail + " already exists.");
        }

        String id = generateId();
        String hash = SecurityUtil.hashPassword(plainPassword);
        String now = LocalDateTime.now().format(ISO_FMT);

        StudentUser student = new StudentUser(
                id, cleanName, cleanEmail, hash, cleanFaculty,
                cleanInterests, User.APP_STATUS_NONE, true, now
        );
        ensureCapacity();
        users[userCount++] = student;
        return student;
    }

    /**
     * Verifies email and password, returning the matching active User.
     */
    public User authenticate(String email, String plainPassword)
            throws AuthenticationException, InvalidInputException {
        String cleanEmail = ValidationUtil.requireValidEmail(email);
        if (plainPassword == null || plainPassword.isEmpty()) {
            throw new InvalidInputException("Password is required.");
        }
        User user = findByEmail(cleanEmail);
        if (user == null || !SecurityUtil.verifyPassword(plainPassword, user.getPasswordHash())) {
            throw new AuthenticationException("Invalid email or password.");
        }
        if (!user.isActive()) {
            throw new AuthenticationException("This account has been suspended by an administrator.");
        }
        return user;
    }

    public User findById(String userId) {
        if (userId == null) {
            return null;
        }
        for (int i = 0; i < userCount; i++) {
            if (users[i].getId().equals(userId)) {
                return users[i];
            }
        }
        return null;
    }

    public User requireById(String userId) throws EntityNotFoundException {
        User user = findById(userId);
        if (user == null) {
            throw new EntityNotFoundException("User not found: " + userId);
        }
        return user;
    }

    public User findByEmail(String email) {
        if (email == null) {
            return null;
        }
        String target = email.trim().toLowerCase();
        for (int i = 0; i < userCount; i++) {
            if (users[i].getEmail().equalsIgnoreCase(target)) {
                return users[i];
            }
        }
        return null;
    }

    public User updateProfile(User actor, String fullName, String faculty, String interestsCsv)
            throws InvalidInputException {
        if (fullName != null && !fullName.trim().isEmpty()) {
            actor.setFullName(ValidationUtil.requireMaxLength(fullName, "Full name", 100));
        }
        if (faculty != null) {
            actor.setFaculty(faculty.trim());
        }
        if (interestsCsv != null) {
            actor.setInterestsCsv(interestsCsv.trim());
        }
        return actor;
    }

    /**
     * Polymorphically upgrades a StudentUser to a VerifiedOrganiserUser in place,
     * preserving their user ID, password hash, registrations, favourites, and interactions.
     */
    public VerifiedOrganiserUser upgradeToVerifiedOrganiser(String userId, String organisationName,
                                                            String certificationCode)
            throws EntityNotFoundException, InvalidInputException {
        int index = findIndexById(userId);
        if (index < 0) {
            throw new EntityNotFoundException("User not found: " + userId);
        }
        User existing = users[index];
        if (existing instanceof AdminUser) {
            throw new InvalidInputException("Administrator accounts already hold top-level authority.");
        }
        String now = LocalDateTime.now().format(ISO_FMT);
        VerifiedOrganiserUser upgraded = new VerifiedOrganiserUser(
                existing.getId(),
                existing.getFullName(),
                existing.getEmail(),
                existing.getPasswordHash(),
                existing.getFaculty(),
                existing.getInterestsCsv(),
                existing.isActive(),
                existing.getCreatedAt(),
                organisationName,
                certificationCode,
                now
        );
        users[index] = upgraded;
        return upgraded;
    }

    /**
     * Admin action: revokes Verified Organiser status and returns user to StudentUser
     * (they still keep normal student & community posting privileges).
     */
    public StudentUser revokeVerification(User admin, String targetUserId)
            throws UnauthorizedActionException, EntityNotFoundException, InvalidInputException {
        if (!admin.canReviewApplications()) {
            throw new UnauthorizedActionException("Only administrators can revoke organiser verification.");
        }
        int index = findIndexById(targetUserId);
        if (index < 0) {
            throw new EntityNotFoundException("User not found: " + targetUserId);
        }
        User existing = users[index];
        if (!(existing instanceof VerifiedOrganiserUser)) {
            throw new InvalidInputException("User " + targetUserId + " is not currently a Verified Organiser.");
        }
        StudentUser downgraded = new StudentUser(
                existing.getId(),
                existing.getFullName(),
                existing.getEmail(),
                existing.getPasswordHash(),
                existing.getFaculty(),
                existing.getInterestsCsv(),
                User.APP_STATUS_NONE,
                existing.isActive(),
                existing.getCreatedAt()
        );
        users[index] = downgraded;
        return downgraded;
    }

    /**
     * Admin action: suspend or reactivate a user account.
     */
    public User setAccountActive(User admin, String targetUserId, boolean active)
            throws UnauthorizedActionException, EntityNotFoundException, InvalidInputException {
        if (!admin.canReviewApplications()) {
            throw new UnauthorizedActionException("Only administrators can change account status.");
        }
        User target = requireById(targetUserId);
        if (target.getId().equals(admin.getId())) {
            throw new InvalidInputException("Administrators cannot suspend their own account.");
        }
        target.setActive(active);
        return target;
    }

    /**
     * Returns an exact-size snapshot array of all users.
     */
    public User[] getAllUsers() {
        User[] copy = new User[userCount];
        for (int i = 0; i < userCount; i++) {
            copy[i] = users[i];
        }
        return copy;
    }

    public int countByRole(String role) {
        int total = 0;
        for (int i = 0; i < userCount; i++) {
            if (users[i].getRole().equals(role)) {
                total++;
            }
        }
        return total;
    }

    private int findIndexById(String userId) {
        for (int i = 0; i < userCount; i++) {
            if (users[i].getId().equals(userId)) {
                return i;
            }
        }
        return -1;
    }

    private void ensureCapacity() {
        if (userCount == users.length) {
            User[] bigger = new User[users.length * 2];
            for (int i = 0; i < userCount; i++) {
                bigger[i] = users[i];
            }
            users = bigger;
        }
    }

    private String generateId() {
        return String.format("U%04d", nextSequence++);
    }

    private void updateSequenceFromId(String id) {
        if (id != null && id.startsWith("U") && id.length() > 1) {
            try {
                int num = Integer.parseInt(id.substring(1));
                if (num >= nextSequence) {
                    nextSequence = num + 1;
                }
            } catch (NumberFormatException ignored) {
                // Non-numeric custom IDs do not advance sequence
            }
        }
    }
}
