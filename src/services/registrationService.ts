import { User } from '../types/auth';
import { Registration } from '../types/registration';
import {
  ApiClientError,
  apiRequest,
  getMockUserIdFromToken,
  USE_MOCK_API,
} from './apiClient';
import { eventService } from './eventService';
import { mockBackend } from '../data/mockBackendStore';

const MOCK_REGISTRATIONS_STORAGE_KEY = 'happenu_mock_registrations';
const MOCK_REGISTRATIONS_SEEDED_KEY = 'happenu_mock_registrations_seeded_v2';

const INITIAL_DEMO_REGISTRATIONS: Registration[] = [
  {
    id: 'reg_101',
    eventId: 'evt_04',
    userId: 'usr_01',
    userName: 'Ho Kang Wei',
    userEmail: 'kangwei@siswa.um.edu.my',
    matricNumber: '24001892',
    userFaculty: 'Faculty of Computer Science & Information Technology (FSKTM)',
    status: 'CONFIRMED',
    registeredAt: '2026-12-01T11:20:00+08:00',
  },
  {
    id: 'reg_102',
    eventId: 'evt_01',
    userId: 'usr_04',
    userName: 'Nurul Aina Binti Zulkifli',
    userEmail: 'aina.zulkifli@siswa.um.edu.my',
    matricNumber: '23004119',
    userFaculty: 'Faculty of Computer Science & Information Technology (FSKTM)',
    status: 'ATTENDED',
    registeredAt: '2026-11-29T10:05:00+08:00',
    checkedInAt: '2026-12-05T13:42:00+08:00',
  },
  {
    id: 'reg_103',
    eventId: 'evt_01',
    userId: 'usr_05',
    userName: 'Marcus Lim Wei Jie',
    userEmail: 'marcus.lim@siswa.um.edu.my',
    matricNumber: '22007340',
    userFaculty: 'Faculty of Engineering',
    status: 'CONFIRMED',
    registeredAt: '2026-11-30T15:40:00+08:00',
  },
  {
    id: 'reg_104',
    eventId: 'evt_01',
    userId: 'usr_06',
    userName: 'Priya Darshini Nair',
    userEmail: 'priya.nair@siswa.um.edu.my',
    matricNumber: '23008914',
    userFaculty: 'Faculty of Science',
    status: 'ATTENDED',
    registeredAt: '2026-12-01T08:50:00+08:00',
    checkedInAt: '2026-12-05T13:55:00+08:00',
  },
  {
    id: 'reg_105',
    eventId: 'evt_01',
    userId: 'usr_07',
    userName: 'Ahmad Syafiq Bin Roslan',
    userEmail: 'syafiq.roslan@siswa.um.edu.my',
    matricNumber: '24003210',
    userFaculty: 'Faculty of Business & Economics',
    status: 'CANCELLED',
    registeredAt: '2026-11-29T19:12:00+08:00',
    cancelledAt: '2026-12-02T14:20:00+08:00',
  },
  {
    id: 'reg_106',
    eventId: 'evt_04',
    userId: 'usr_08',
    userName: 'Chong Jia Yi',
    userEmail: 'jiayi.chong@siswa.um.edu.my',
    matricNumber: '23005571',
    userFaculty: 'Faculty of Computer Science & Information Technology (FSKTM)',
    status: 'CONFIRMED',
    registeredAt: '2026-12-03T16:10:00+08:00',
  },
  {
    id: 'reg_107',
    eventId: 'evt_07',
    userId: 'usr_09',
    userName: 'Hafizah Binti Osman',
    userEmail: 'hafizah.osman@siswa.um.edu.my',
    matricNumber: '22004883',
    userFaculty: 'Faculty of Business & Economics',
    status: 'CONFIRMED',
    registeredAt: '2026-12-04T12:30:00+08:00',
  },
  {
    id: 'reg_098',
    eventId: 'evt_past_01',
    userId: 'usr_01',
    userName: 'Ho Kang Wei',
    userEmail: 'kangwei@siswa.um.edu.my',
    matricNumber: '24001892',
    userFaculty: 'Faculty of Computer Science & Information Technology (FSKTM)',
    status: 'ATTENDED',
    registeredAt: '2026-10-12T09:15:00+08:00',
    checkedInAt: '2026-10-18T08:50:00+08:00',
    event: {
      id: 'evt_past_01',
      title: 'UM Freshmen Tech & Innovation Orientation 2026',
      description:
        'Welcome briefing introducing incoming Universiti Malaya computing and engineering students to campus developer clubs, labs, and hackathon mentorship.',
      category: 'Academic',
      imageUrl:
        'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1200&q=80',
      startDateTime: '2026-10-18T09:00:00+08:00',
      endDateTime: '2026-10-18T13:00:00+08:00',
      venue: 'Dewan Tunku Canselor',
      organiserName: 'PEKOM UM & Student Affairs Division (HEP)',
      capacity: 400,
      registeredCount: 372,
      status: 'COMPLETED',
      popularityScore: 90,
      createdAt: '2026-10-05T08:00:00+08:00',
    },
  },
];

function ensureSeededMockRegistrations(): Registration[] {
  if (typeof window === 'undefined') return [...INITIAL_DEMO_REGISTRATIONS];
  try {
    const alreadySeeded = window.localStorage.getItem(MOCK_REGISTRATIONS_SEEDED_KEY) === 'true';
    const raw = window.localStorage.getItem(MOCK_REGISTRATIONS_STORAGE_KEY);
    const existing: Registration[] = raw ? (JSON.parse(raw) as Registration[]) : [];

    if (!alreadySeeded) {
      const existingIds = new Set(existing.map((r) => r.id));
      const merged = [
        ...existing,
        ...INITIAL_DEMO_REGISTRATIONS.filter((seed) => !existingIds.has(seed.id)),
      ];
      window.localStorage.setItem(MOCK_REGISTRATIONS_STORAGE_KEY, JSON.stringify(merged));
      window.localStorage.setItem(MOCK_REGISTRATIONS_SEEDED_KEY, 'true');
      return merged;
    }

    return Array.isArray(existing) ? existing : [];
  } catch {
    return [...INITIAL_DEMO_REGISTRATIONS];
  }
}

function writeStoredMockRegistrations(items: Registration[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MOCK_REGISTRATIONS_STORAGE_KEY, JSON.stringify(items));
    window.localStorage.setItem(MOCK_REGISTRATIONS_SEEDED_KEY, 'true');
  } catch {
    // Ignore storage quota errors
  }
}

async function hydrateRegistrationWithEvent(reg: Registration): Promise<Registration> {
  const liveEvent = await eventService.getEventById(reg.eventId);
  if (liveEvent) {
    return { ...reg, event: liveEvent };
  }
  return reg;
}

export const registrationService = {
  async registerForEvent(eventId: string, currentUser?: User | null): Promise<Registration> {
    if (USE_MOCK_API) {
      const resolvedUserId = currentUser?.id ?? getMockUserIdFromToken();
      if (!resolvedUserId) {
        throw new ApiClientError(
          'Please sign in with your Universiti Malaya account to register.',
          401,
          'UNAUTHENTICATED'
        );
      }

      const event = await eventService.getEventById(eventId);
      if (!event) {
        throw new ApiClientError('This event could not be found.', 404, 'EVENT_NOT_FOUND');
      }

      if (event.status === 'DRAFT' || event.status === 'PENDING') {
        throw new ApiClientError(
          'Registration is not open yet for this event.',
          400,
          'EVENT_NOT_PUBLISHED'
        );
      }

      if (event.registrationEnabled === false) {
        throw new ApiClientError(
          'Online registration is currently disabled for this event.',
          400,
          'REGISTRATION_DISABLED'
        );
      }

      if (event.status === 'CANCELLED') {
        throw new ApiClientError(
          'Registration is unavailable because this event has been cancelled.',
          400,
          'EVENT_CANCELLED'
        );
      }

      if (event.status === 'COMPLETED') {
        throw new ApiClientError(
          'Registration is closed because this event has already concluded.',
          400,
          'EVENT_COMPLETED'
        );
      }

      if (event.registrationDeadline) {
        const deadlineMs = new Date(event.registrationDeadline).getTime();
        if (!Number.isNaN(deadlineMs) && Date.now() > deadlineMs) {
          throw new ApiClientError(
            'The registration deadline for this event has passed.',
            400,
            'REGISTRATION_CLOSED'
          );
        }
      }

      if (event.status === 'FULL' || event.registeredCount >= event.capacity) {
        throw new ApiClientError('This event has reached full capacity.', 409, 'EVENT_FULL');
      }

      const existingList = ensureSeededMockRegistrations();
      const duplicate = existingList.find(
        (r) =>
          r.userId === resolvedUserId &&
          r.eventId === event.id &&
          r.status === 'CONFIRMED'
      );
      if (duplicate) {
        throw new ApiClientError(
          'You are already registered for this event.',
          409,
          'DUPLICATE_REGISTRATION'
        );
      }

      await new Promise((resolve) => setTimeout(resolve, 200));

      eventService.incrementEventRegistrationCount(event.id, 1);
      const updatedEvent = (await eventService.getEventById(event.id)) ?? {
        ...event,
        registeredCount: Math.min(event.capacity, event.registeredCount + 1),
      };

      const newRegistration: Registration = {
        id: `reg_${Date.now()}`,
        eventId: event.id,
        userId: resolvedUserId,
        userName: currentUser?.name ?? 'UM Student',
        userEmail: currentUser?.email ?? 'student@siswa.um.edu.my',
        matricNumber: currentUser?.matricNumber,
        userFaculty:
          currentUser?.faculty ?? 'Faculty of Computer Science & Information Technology',
        status: 'CONFIRMED',
        registeredAt: new Date().toISOString(),
        event: updatedEvent,
      };

      writeStoredMockRegistrations([newRegistration, ...existingList]);
      return newRegistration;
    }

    return apiRequest<Registration>(`/events/${eventId}/register`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  async getUserRegistrationForEvent(
    eventId: string,
    userId?: string
  ): Promise<Registration | null> {
    const resolvedUserId = userId ?? getMockUserIdFromToken();
    if (!resolvedUserId) return null;

    if (USE_MOCK_API) {
      const stored = ensureSeededMockRegistrations();
      const match = stored.find(
        (r) =>
          r.userId === resolvedUserId &&
          r.eventId === eventId &&
          r.status === 'CONFIRMED'
      );
      return match ? hydrateRegistrationWithEvent(match) : null;
    }

    const mine = await this.getMyRegistrations(resolvedUserId);
    return mine.find((r) => r.eventId === eventId && r.status === 'CONFIRMED') ?? null;
  },

  async getMyRegistrations(userId?: string): Promise<Registration[]> {
    if (USE_MOCK_API) {
      const resolvedUserId = userId ?? getMockUserIdFromToken() ?? '';
      if (!resolvedUserId) return [];

      const stored = ensureSeededMockRegistrations().filter(
        (r) => r.userId === resolvedUserId
      );
      return Promise.all(stored.map(hydrateRegistrationWithEvent));
    }
    return apiRequest<Registration[]>('/registrations/me');
  },

  async getRegistrationsByEventId(eventId: string): Promise<Registration[]> {
    if (!USE_MOCK_API) {
      return apiRequest<Registration[]>(`/organiser/events/${eventId}/registrations`);
    }
    const stored = ensureSeededMockRegistrations()
      .filter((r) => r.eventId === eventId)
      .sort(
        (a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime()
      );
    return Promise.all(stored.map(hydrateRegistrationWithEvent));
  },

  async getRegistrationsForEvents(eventIds: string[]): Promise<Registration[]> {
    if (!USE_MOCK_API) {
      const lists = await Promise.all(
        eventIds.map((id) =>
          apiRequest<Registration[]>(`/organiser/events/${id}/registrations`).catch(() => [])
        )
      );
      return lists
        .flat()
        .sort((a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime());
    }
    const idSet = new Set(eventIds);
    const stored = ensureSeededMockRegistrations()
      .filter((r) => idSet.has(r.eventId))
      .sort(
        (a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime()
      );
    return Promise.all(stored.map(hydrateRegistrationWithEvent));
  },

  async cancelRegistration(
    registrationId: string,
    userId?: string
  ): Promise<Registration> {
    if (USE_MOCK_API) {
      const resolvedUserId = userId ?? getMockUserIdFromToken() ?? '';
      const stored = ensureSeededMockRegistrations();
      const idx = stored.findIndex(
        (r) => r.id === registrationId && (!resolvedUserId || r.userId === resolvedUserId)
      );

      if (idx === -1) {
        return mockBackend.cancelRegistration(resolvedUserId, registrationId);
      }

      const target = stored[idx];
      if (target.status === 'CANCELLED') {
        throw new ApiClientError(
          'This registration has already been cancelled.',
          400,
          'ALREADY_CANCELLED'
        );
      }

      const liveEvent = await eventService.getEventById(target.eventId);
      const effectiveEvent = liveEvent ?? target.event;

      if (effectiveEvent) {
        if (effectiveEvent.status === 'CANCELLED' || effectiveEvent.status === 'COMPLETED') {
          throw new ApiClientError(
            'This registration can no longer be cancelled.',
            400,
            'CANCELLATION_NOT_PERMITTED'
          );
        }
        const eventStartMs = new Date(effectiveEvent.startDateTime).getTime();
        if (!Number.isNaN(eventStartMs) && Date.now() >= eventStartMs) {
          throw new ApiClientError(
            'Cancellation is no longer permitted after the event has started.',
            400,
            'EVENT_ALREADY_STARTED'
          );
        }
      }

      await new Promise((resolve) => setTimeout(resolve, 180));

      target.status = 'CANCELLED';
      target.cancelledAt = new Date().toISOString();

      if (effectiveEvent && effectiveEvent.registeredCount > 0) {
        eventService.incrementEventRegistrationCount(target.eventId, -1);
      }

      const hydrated = await hydrateRegistrationWithEvent(target);
      stored[idx] = hydrated;
      writeStoredMockRegistrations(stored);
      return hydrated;
    }

    return apiRequest<Registration>(`/registrations/${registrationId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
};
