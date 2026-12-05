package com.happenu.manager;

import com.happenu.exception.EntityNotFoundException;
import com.happenu.model.Notification;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Manages in-app notifications using a plain Notification[] array and int counter.
 */
public class NotificationManager {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    private Notification[] notifications;
    private int notificationCount;
    private int nextSequence;

    public NotificationManager() {
        this.notifications = new Notification[128];
        this.notificationCount = 0;
        this.nextSequence = 1;
    }

    public void addLoadedNotification(Notification n) {
        ensureCapacity();
        notifications[notificationCount++] = n;
        updateSequenceFromId(n.getId());
    }

    public Notification notifyUser(String userId, String type, String title, String message) {
        if (userId == null || userId.trim().isEmpty()) {
            return null;
        }
        String id = generateId();
        String now = LocalDateTime.now().format(ISO_FMT);
        Notification n = new Notification(id, userId, type, title, message, false, now);
        ensureCapacity();
        notifications[notificationCount++] = n;
        return n;
    }

    /**
     * Returns notifications for userId ordered newest-first.
     */
    public Notification[] getByUser(String userId) {
        Notification[] temp = new Notification[notificationCount];
        int count = 0;
        for (int i = notificationCount - 1; i >= 0; i--) {
            if (notifications[i].getUserId().equals(userId)) {
                temp[count++] = notifications[i];
            }
        }
        Notification[] exact = new Notification[count];
        for (int i = 0; i < count; i++) {
            exact[i] = temp[i];
        }
        return exact;
    }

    public int countUnread(String userId) {
        int unread = 0;
        for (int i = 0; i < notificationCount; i++) {
            if (notifications[i].getUserId().equals(userId) && !notifications[i].isRead()) {
                unread++;
            }
        }
        return unread;
    }

    public Notification markRead(String userId, String notificationId) throws EntityNotFoundException {
        for (int i = 0; i < notificationCount; i++) {
            Notification n = notifications[i];
            if (n.getId().equals(notificationId) && n.getUserId().equals(userId)) {
                n.setRead(true);
                return n;
            }
        }
        throw new EntityNotFoundException("Notification not found: " + notificationId);
    }

    public Notification[] getAllNotifications() {
        Notification[] copy = new Notification[notificationCount];
        for (int i = 0; i < notificationCount; i++) {
            copy[i] = notifications[i];
        }
        return copy;
    }

    private void ensureCapacity() {
        if (notificationCount == notifications.length) {
            Notification[] bigger = new Notification[notifications.length * 2];
            for (int i = 0; i < notificationCount; i++) {
                bigger[i] = notifications[i];
            }
            notifications = bigger;
        }
    }

    private String generateId() {
        return String.format("N%04d", nextSequence++);
    }

    private void updateSequenceFromId(String id) {
        if (id != null && id.startsWith("N") && id.length() > 1) {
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
