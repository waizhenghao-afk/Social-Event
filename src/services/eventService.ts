import { FEATURED_HERO_EVENTS } from '../data/featuredHeroEvents';
import { MOCK_EVENT_DETAILS_MAP } from '../data/mockEventDetails';
import { MOCK_EVENTS } from '../data/mockEvents';
import { EventAtAGlanceSummary, EventSummaryResponse, RecommendationResponse } from '../types/ai';
import { apiRequest, USE_MOCK_API } from './apiClient';
import {
  DiscoverBrowseState,
  Event,
  EventDateFilter,
  EventFilterParams,
  EventSortOption,
  EventStatus,
  FeaturedHeroEvent,
} from '../types/event';

const FAVOURITES_STORAGE_KEY = 'happenu_favourite_event_ids';
const DISCOVER_BROWSE_STATE_KEY = 'happenu_discover_browse_state';
const EVENT_REG_DELTAS_STORAGE_KEY = 'happenu_event_registration_deltas';
const ORGANISER_EVENTS_STORAGE_KEY = 'happenu_organiser_events_v1';
const HIDDEN_EVENT_IDS_STORAGE_KEY = 'happenu_admin_hidden_event_ids_v1';

const PRIMARY_VENUES = new Set([
  'UM Arena',
  'Dewan Tunku Canselor',
  'FSKTM',
  'Kompleks Perdanasiswa',
  'UM Main Library',
]);

export function isEventPubliclyDiscoverable(status: EventStatus, eventId?: string): boolean {
  if (status === 'DRAFT' || status === 'PENDING') return false;
  if (eventId && getHiddenEventIdsSet().has(eventId)) return false;
  return true;
}

function getHiddenEventIdsSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(HIDDEN_EVENT_IDS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is string => typeof id === 'string'));
  } catch {
    return new Set();
  }
}

function saveHiddenEventIdsSet(ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HIDDEN_EVENT_IDS_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage quota errors
  }
}

function getStoredOrganiserEvents(): Event[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ORGANISER_EVENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Event[]) : [];
  } catch {
    return [];
  }
}

function saveStoredOrganiserEvents(events: Event[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ORGANISER_EVENTS_STORAGE_KEY, JSON.stringify(events));
  } catch {
    // Ignore storage quota errors
  }
}

function getMergedBaseEvents(): Event[] {
  const stored = getStoredOrganiserEvents();
  const byId = new Map<string, Event>();

  for (const base of MOCK_EVENTS) {
    byId.set(base.id, base);
  }
  for (const custom of stored) {
    byId.set(custom.id, custom);
  }

  return Array.from(byId.values());
}

function getRegistrationDeltas(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(EVENT_REG_DELTAS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const sanitized: Record<string, number> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (typeof val === 'number' && Number.isFinite(val)) {
        sanitized[key] = val;
      }
    }
    return sanitized;
  } catch {
    return {};
  }
}

function hydrateEventWithDetails(base: Event): Event {
  const enrichment = MOCK_EVENT_DETAILS_MAP[base.id];
  const deltas = getRegistrationDeltas();
  const delta = deltas[base.id] ?? 0;
  const effectiveRegisteredCount = Math.min(
    base.capacity,
    Math.max(0, base.registeredCount + delta)
  );
  const isOpenStatus = base.status === 'UPCOMING' || base.status === 'PUBLISHED';
  const effectiveStatus =
    isOpenStatus && base.capacity > 0 && effectiveRegisteredCount >= base.capacity
      ? 'FULL'
      : base.status;

  if (!enrichment) {
    return {
      ...base,
      registeredCount: effectiveRegisteredCount,
      status: effectiveStatus,
    };
  }

  return {
    ...base,
    registeredCount: effectiveRegisteredCount,
    status: effectiveStatus,
    shortDescription: base.shortDescription ?? enrichment.shortDescription,
    fullDescription: base.fullDescription ?? enrichment.fullDescription,
    venueLocationDetail: base.venueLocationDetail ?? enrichment.venueLocationDetail,
    organiserDescription: base.organiserDescription ?? enrichment.organiserDescription,
    organiserContactEmail: base.organiserContactEmail ?? enrichment.organiserContactEmail,
    registrationDeadline: base.registrationDeadline ?? enrichment.registrationDeadline,
    agenda: base.agenda ?? enrichment.agenda,
  };
}

function getHydratedPublicEvents(): Event[] {
  return getMergedBaseEvents()
    .filter((evt) => isEventPubliclyDiscoverable(evt.status, evt.id))
    .map(hydrateEventWithDetails);
}

function matchesDateFilter(startDateTime: string, dateFilter: EventDateFilter): boolean {
  if (dateFilter === 'all') return true;

  const eventDate = new Date(startDateTime);
  if (Number.isNaN(eventDate.getTime())) return true;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (dateFilter === 'today') {
    return eventDate >= startOfToday && eventDate <= endOfToday;
  }

  if (dateFilter === 'this-week') {
    const endOfWeek = new Date(startOfToday);
    endOfWeek.setDate(startOfToday.getDate() + 7);
    endOfWeek.setHours(23, 59, 59, 999);
    return eventDate >= startOfToday && eventDate <= endOfWeek;
  }

  if (dateFilter === 'this-month') {
    return (
      eventDate >= startOfToday &&
      eventDate.getFullYear() === now.getFullYear() &&
      eventDate.getMonth() === now.getMonth()
    );
  }

  if (dateFilter === 'upcoming') {
    return eventDate >= startOfToday;
  }

  return true;
}

function matchesVenueFilter(eventVenue: string, selectedVenue: string): boolean {
  if (!selectedVenue || selectedVenue === 'All Venues') return true;
  if (selectedVenue === 'Other UM venues') {
    return !PRIMARY_VENUES.has(eventVenue);
  }
  return eventVenue.toLowerCase() === selectedVenue.toLowerCase();
}

function sortEventsList(events: Event[], sortBy: EventSortOption): Event[] {
  const copy = [...events];
  switch (sortBy) {
    case 'soonest':
      return copy.sort(
        (a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime()
      );
    case 'recently-added':
      return copy.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    case 'most-popular':
      return copy.sort((a, b) => b.popularityScore - a.popularityScore);
    case 'recommended':
    default:
      return copy.sort((a, b) => {
        const recDiff = Number(Boolean(b.isRecommended)) - Number(Boolean(a.isRecommended));
        if (recDiff !== 0) return recDiff;
        return b.popularityScore - a.popularityScore;
      });
  }
}

export function selectRankedHeroEvents(
  items: FeaturedHeroEvent[],
  limit = 5
): FeaturedHeroEvent[] {
  const seenIds = new Set<string>();

  return items
    .filter((item) => {
      if (!isEventPubliclyDiscoverable(item.status, item.id)) return false;
      if (item.status === 'CANCELLED' || item.status === 'COMPLETED') return false;
      if (seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return true;
    })
    .sort((a, b) => {
      const featuredDiff = Number(b.isFeatured) - Number(a.isFeatured);
      if (featuredDiff !== 0) return featuredDiff;

      if (a.displayPriority !== b.displayPriority) {
        return a.displayPriority - b.displayPriority;
      }

      const aFillRatio = a.capacity > 0 ? a.registeredCount / a.capacity : 0;
      const bFillRatio = b.capacity > 0 ? b.registeredCount / b.capacity : 0;
      return b.popularityScore + bFillRatio * 10 - (a.popularityScore + aFillRatio * 10);
    })
    .slice(0, limit);
}

export const eventService = {
  async getAllEvents(): Promise<Event[]> {
    if (!USE_MOCK_API) {
      const res = await apiRequest<{ events: Event[] }>('/events?page=1&pageSize=100');
      return Array.isArray(res?.events) ? res.events : [];
    }
    return getHydratedPublicEvents();
  },

  async getAllEventsIncludingUnpublished(): Promise<Event[]> {
    if (!USE_MOCK_API) {
      return apiRequest<Event[]>('/admin/events');
    }
    return getMergedBaseEvents().map(hydrateEventWithDetails);
  },

  isEventHiddenFromDiscover(eventId: string): boolean {
    return getHiddenEventIdsSet().has(eventId);
  },

  setEventHiddenFromDiscover(eventId: string, hidden: boolean): void {
    const next = getHiddenEventIdsSet();
    if (hidden) {
      next.add(eventId);
    } else {
      next.delete(eventId);
    }
    saveHiddenEventIdsSet(next);
  },

  upsertOrganiserEvent(event: Event): Event {
    const existing = getStoredOrganiserEvents();
    const idx = existing.findIndex((item) => item.id === event.id);
    const next = [...existing];
    if (idx >= 0) {
      next[idx] = event;
    } else {
      next.unshift(event);
    }
    saveStoredOrganiserEvents(next);
    return hydrateEventWithDetails(event);
  },

  async getEvents(): Promise<Event[]> {
    return this.getAllEvents();
  },

  async getEventById(eventId: string): Promise<Event | undefined> {
    const trimmedId = eventId.trim();
    if (!trimmedId) return undefined;
    if (!USE_MOCK_API) {
      try {
        const res = await apiRequest<{ event: Event }>(`/events/${trimmedId}`);
        return res?.event;
      } catch {
        return undefined;
      }
    }
    const found = getMergedBaseEvents().find((evt) => evt.id === trimmedId);
    return found ? hydrateEventWithDetails(found) : undefined;
  },

  async getRelatedEvents(eventId: string, limit = 3): Promise<Event[]> {
    const all = USE_MOCK_API ? getHydratedPublicEvents() : await this.getAllEvents();
    const current = all.find((evt) => evt.id === eventId);
    const candidates = all.filter(
      (evt) => evt.id !== eventId && evt.status !== 'CANCELLED'
    );

    if (!current) {
      return candidates.slice(0, limit);
    }

    const currentTags = new Set((current.tags ?? []).map((t) => t.toLowerCase()));

    return candidates
      .sort((a, b) => {
        const aSameCat = a.category.toLowerCase() === current.category.toLowerCase() ? 1 : 0;
        const bSameCat = b.category.toLowerCase() === current.category.toLowerCase() ? 1 : 0;
        if (aSameCat !== bSameCat) return bSameCat - aSameCat;

        const aTagOverlap = (a.tags ?? []).filter((t) =>
          currentTags.has(t.toLowerCase())
        ).length;
        const bTagOverlap = (b.tags ?? []).filter((t) =>
          currentTags.has(t.toLowerCase())
        ).length;
        if (aTagOverlap !== bTagOverlap) return bTagOverlap - aTagOverlap;

        return b.popularityScore - a.popularityScore;
      })
      .slice(0, limit);
  },

  async getEventAtAGlance(eventId: string): Promise<EventAtAGlanceSummary> {
    const event = await this.getEventById(eventId);
    if (!event) {
      return {
        eventId,
        available: false,
        conciseSummary: '',
        highlights: [],
        whoShouldAttend: '',
        keyTakeaways: [],
        fallbackMessage: 'Event summary is unavailable for this event.',
      };
    }

    if (!USE_MOCK_API) {
      try {
        const summary = await apiRequest<EventSummaryResponse>(`/ai/events/${eventId}/summary`);
        return {
          eventId: event.id,
          available: summary.available,
          conciseSummary: event.shortDescription ?? event.description,
          highlights: summary.bullets.length > 0
            ? summary.bullets
            : [`Organised by ${event.organiserName} at ${event.venue}.`],
          whoShouldAttend: 'Open to Universiti Malaya students interested in this campus activity.',
          keyTakeaways: [
            summary.fallbackMessage || 'Generated by HappenU Java AIHelper.',
          ],
          source: 'BACKEND_AI',
          fallbackMessage: summary.fallbackMessage,
        };
      } catch {
        // Fall through to structured event fallback below
      }
    }

    const enrichment = MOCK_EVENT_DETAILS_MAP[event.id];
    if (enrichment?.atAGlance) {
      return {
        eventId: event.id,
        available: true,
        conciseSummary: enrichment.atAGlance.conciseSummary,
        highlights: enrichment.atAGlance.highlights,
        whoShouldAttend: enrichment.atAGlance.whoShouldAttend,
        keyTakeaways: enrichment.atAGlance.keyTakeaways,
        source: 'MOCK_CURATED',
      };
    }

    const spotsLeft = Math.max(0, event.capacity - event.registeredCount);
    return {
      eventId: event.id,
      available: true,
      conciseSummary: event.shortDescription ?? event.description,
      highlights: [
        `Organised by ${event.organiserName} at ${event.venue}.`,
        `Category: ${event.category}.`,
        `${spotsLeft} of ${event.capacity} registration slots currently available.`,
      ],
      whoShouldAttend:
        'Open to Universiti Malaya students interested in this campus activity.',
      keyTakeaways: [
        'Please bring your Universiti Malaya student ID for check-in at the venue.',
      ],
      source: 'MOCK_CURATED',
    };
  },

  incrementEventRegistrationCount(eventId: string, delta = 1): void {
    if (typeof window === 'undefined') return;
    try {
      const currentDeltas = getRegistrationDeltas();
      currentDeltas[eventId] = (currentDeltas[eventId] ?? 0) + delta;
      window.localStorage.setItem(
        EVENT_REG_DELTAS_STORAGE_KEY,
        JSON.stringify(currentDeltas)
      );
    } catch {
      // Ignore storage quota errors
    }
  },

  async getHeroFeaturedEvents(limit = 5): Promise<FeaturedHeroEvent[]> {
    if (!USE_MOCK_API) {
      const live = await this.getAllEvents();
      return live
        .filter((e) => e.status !== 'CANCELLED' && e.status !== 'COMPLETED')
        .slice(0, limit)
        .map((e, idx) => ({
          id: e.id,
          title: e.title,
          shortDescription: e.shortDescription ?? e.description,
          category: e.category,
          imageUrl: e.imageUrl,
          startDateTime: e.startDateTime,
          venue: e.venue,
          organiserName: e.organiserName,
          popularityScore: e.popularityScore,
          registeredCount: e.registeredCount,
          capacity: e.capacity,
          status: e.status,
          isFeatured: Boolean(e.isFeatured),
          displayPriority: idx + 1,
        }));
    }
    const liveById = new Map(getHydratedPublicEvents().map((evt) => [evt.id, evt]));
    const syncedHeroItems = FEATURED_HERO_EVENTS.map((hero) => {
      const live = liveById.get(hero.id);
      if (!live) return hero;
      return {
        ...hero,
        title: live.title,
        shortDescription: live.shortDescription ?? hero.shortDescription,
        category: live.category,
        imageUrl: live.imageUrl,
        startDateTime: live.startDateTime,
        venue: live.venue,
        organiserName: live.organiserName,
        popularityScore: live.popularityScore,
        registeredCount: live.registeredCount,
        capacity: live.capacity,
        status: live.status,
      };
    });
    return selectRankedHeroEvents(syncedHeroItems, limit);
  },

  async getRecommendedEvents(isAuthenticated: boolean, limit = 3): Promise<Event[]> {
    if (!USE_MOCK_API) {
      try {
        const rec = await apiRequest<RecommendationResponse>('/recommendations');
        if (Array.isArray(rec?.items) && rec.items.length > 0) {
          return rec.items.map((item) => item.event).slice(0, limit);
        }
      } catch {
        // Fallback to live events list
      }
      const live = await this.getAllEvents();
      return live.filter((e) => e.status !== 'CANCELLED').slice(0, limit);
    }
    const active = getHydratedPublicEvents().filter((evt) => evt.status !== 'CANCELLED');
    if (isAuthenticated) {
      const recommended = active
        .filter((evt) => evt.isRecommended)
        .sort((a, b) => b.popularityScore - a.popularityScore);
      return recommended.slice(0, limit);
    }

    const featured = active
      .filter((evt) => evt.isFeatured)
      .sort((a, b) => b.popularityScore - a.popularityScore);
    return featured.slice(0, limit);
  },

  async getPopularEvents(limit = 4): Promise<Event[]> {
    if (!USE_MOCK_API) {
      const res = await apiRequest<{ events: Event[] }>(`/events?sortBy=most-popular&page=1&pageSize=${limit}`);
      return Array.isArray(res?.events) ? res.events : [];
    }
    return getHydratedPublicEvents()
      .filter((evt) => evt.status !== 'CANCELLED')
      .sort((a, b) => b.popularityScore - a.popularityScore)
      .slice(0, limit);
  },

  async getRecentlyAddedEvents(limit = 4): Promise<Event[]> {
    if (!USE_MOCK_API) {
      const res = await apiRequest<{ events: Event[] }>(`/events?sortBy=recently-added&page=1&pageSize=${limit}`);
      return Array.isArray(res?.events) ? res.events : [];
    }
    return getHydratedPublicEvents()
      .filter((evt) => evt.status !== 'CANCELLED')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  },

  filterEventsSync(params: EventFilterParams): Event[] {
    const query = (params.searchQuery ?? '').trim().toLowerCase();
    const category = params.category ?? 'All Categories';
    const dateFilter = params.dateFilter ?? 'all';
    const venue = params.venue ?? 'All Venues';
    const sortBy = params.sortBy ?? 'recommended';

    const filtered = getHydratedPublicEvents().filter((evt) => {
      if (query) {
        const haystack = [
          evt.title,
          evt.description,
          evt.organiserName,
          evt.venue,
          evt.category,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      if (category && category !== 'All Categories') {
        if (evt.category.toLowerCase() !== category.toLowerCase()) return false;
      }

      if (!matchesDateFilter(evt.startDateTime, dateFilter)) {
        return false;
      }

      if (!matchesVenueFilter(evt.venue, venue)) {
        return false;
      }

      return true;
    });

    return sortEventsList(filtered, sortBy);
  },

  async searchAndFilterEvents(params: EventFilterParams): Promise<Event[]> {
    if (!USE_MOCK_API) {
      const qs = new URLSearchParams({ page: '1', pageSize: '100' });
      if (params.searchQuery?.trim()) qs.set('q', params.searchQuery.trim());
      if (params.category && params.category !== 'All Categories') qs.set('category', params.category);
      if (params.sortBy) qs.set('sortBy', params.sortBy);
      const res = await apiRequest<{ events: Event[] }>(`/events?${qs.toString()}`);
      const list = Array.isArray(res?.events) ? res.events : [];
      return list.filter(
        (evt) =>
          matchesDateFilter(evt.startDateTime, params.dateFilter ?? 'all') &&
          matchesVenueFilter(evt.venue, params.venue ?? 'All Venues')
      );
    }
    return this.filterEventsSync(params);
  },

  getFavouriteIds(): string[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(FAVOURITES_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === 'string')
        : [];
    } catch {
      return [];
    }
  },

  toggleFavouriteId(eventId: string): string[] {
    const current = this.getFavouriteIds();
    const exists = current.includes(eventId);
    const updated = exists
      ? current.filter((id) => id !== eventId)
      : [...current, eventId];

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(FAVOURITES_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage quota errors
      }
    }

    return updated;
  },

  saveDiscoverBrowseState(state: DiscoverBrowseState): void {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(DISCOVER_BROWSE_STATE_KEY, JSON.stringify(state));
    } catch {
      // Ignore sessionStorage errors
    }
  },

  loadDiscoverBrowseState(): DiscoverBrowseState | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.sessionStorage.getItem(DISCOVER_BROWSE_STATE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<DiscoverBrowseState>;
      return {
        scrollY: typeof parsed.scrollY === 'number' ? parsed.scrollY : 0,
        searchQuery: typeof parsed.searchQuery === 'string' ? parsed.searchQuery : '',
        selectedCategory:
          typeof parsed.selectedCategory === 'string'
            ? parsed.selectedCategory
            : 'All Categories',
        selectedDate: parsed.selectedDate ?? 'all',
        selectedVenue:
          typeof parsed.selectedVenue === 'string' ? parsed.selectedVenue : 'All Venues',
        selectedSort: parsed.selectedSort ?? 'recommended',
      };
    } catch {
      return null;
    }
  },

  clearDiscoverBrowseState(): void {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.removeItem(DISCOVER_BROWSE_STATE_KEY);
    } catch {
      // Ignore sessionStorage errors
    }
  },
};
