package com.happenu.manager;

import com.happenu.exception.EntityNotFoundException;
import com.happenu.model.Favourite;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Manages bookmarked/favourited events using a plain Favourite[] array and int counter.
 */
public class FavouriteManager {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    private Favourite[] favourites;
    private int favouriteCount;
    private int nextSequence;

    public FavouriteManager() {
        this.favourites = new Favourite[128];
        this.favouriteCount = 0;
        this.nextSequence = 1;
    }

    public int getFavouriteCount() {
        return favouriteCount;
    }

    public void addLoadedFavourite(Favourite fav) {
        ensureCapacity();
        favourites[favouriteCount++] = fav;
        updateSequenceFromId(fav.getId());
    }

    /**
     * Adds an event to the user's favourites (idempotent: returns existing record if already saved).
     */
    public Favourite addFavourite(String userId, String eventId) {
        Favourite existing = find(userId, eventId);
        if (existing != null) {
            return existing;
        }
        String id = generateId();
        String now = LocalDateTime.now().format(ISO_FMT);
        Favourite fav = new Favourite(id, userId, eventId, now);
        ensureCapacity();
        favourites[favouriteCount++] = fav;
        return fav;
    }

    /**
     * Removes a favourite using an array shift-left loop.
     */
    public void removeFavourite(String userId, String eventId) throws EntityNotFoundException {
        for (int i = 0; i < favouriteCount; i++) {
            if (favourites[i].getUserId().equals(userId) && favourites[i].getEventId().equals(eventId)) {
                for (int j = i; j < favouriteCount - 1; j++) {
                    favourites[j] = favourites[j + 1];
                }
                favourites[--favouriteCount] = null;
                return;
            }
        }
        throw new EntityNotFoundException("Event " + eventId + " is not in your favourites.");
    }

    public boolean isFavourited(String userId, String eventId) {
        return find(userId, eventId) != null;
    }

    public Favourite find(String userId, String eventId) {
        for (int i = 0; i < favouriteCount; i++) {
            if (favourites[i].getUserId().equals(userId) && favourites[i].getEventId().equals(eventId)) {
                return favourites[i];
            }
        }
        return null;
    }

    public Favourite[] getFavouritesByUser(String userId) {
        Favourite[] temp = new Favourite[favouriteCount];
        int count = 0;
        for (int i = 0; i < favouriteCount; i++) {
            if (favourites[i].getUserId().equals(userId)) {
                temp[count++] = favourites[i];
            }
        }
        Favourite[] exact = new Favourite[count];
        for (int i = 0; i < count; i++) {
            exact[i] = temp[i];
        }
        return exact;
    }

    public Favourite[] getAllFavourites() {
        Favourite[] copy = new Favourite[favouriteCount];
        for (int i = 0; i < favouriteCount; i++) {
            copy[i] = favourites[i];
        }
        return copy;
    }

    private void ensureCapacity() {
        if (favouriteCount == favourites.length) {
            Favourite[] bigger = new Favourite[favourites.length * 2];
            for (int i = 0; i < favouriteCount; i++) {
                bigger[i] = favourites[i];
            }
            favourites = bigger;
        }
    }

    private String generateId() {
        return String.format("F%04d", nextSequence++);
    }

    private void updateSequenceFromId(String id) {
        if (id != null && id.startsWith("F") && id.length() > 1) {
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
