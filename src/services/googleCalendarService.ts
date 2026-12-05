import {
  GoogleCalendarErrorCategory,
  GoogleCalendarEventSyncRecord,
  GoogleCalendarIntegrationStatus,
} from '../types/calendar';
import { Registration } from '../types/registration';
import { apiRequest, USE_MOCK_API } from './apiClient';

const GOOGLE_CALENDAR_STATE_KEY = 'happenu_google_calendar_mock_v1';

const DEFAULT_STATUS: GoogleCalendarIntegrationStatus = {
  connectionState: 'DISCONNECTED',
  backendConfigured: false,
  reminderMinutes: 60,
  syncedRecords: {},
  lastError: null,
};

function getStorageKey(userId: string): string {
  return GOOGLE_CALENDAR_STATE_KEY + '_' + userId;
}

function readMockCalendarStatus(userId: string): GoogleCalendarIntegrationStatus {
  if (typeof window === 'undefined') return { ...DEFAULT_STATUS };
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return { ...DEFAULT_STATUS };
    const parsed = JSON.parse(raw) as Partial<GoogleCalendarIntegrationStatus>;
    return {
      connectionState: parsed.connectionState ?? 'DISCONNECTED',
      backendConfigured: false,
      connectedEmail: parsed.connectedEmail,
      reminderMinutes:
        typeof parsed.reminderMinutes === 'number' ? parsed.reminderMinutes : 60,
      lastSyncedAt: parsed.lastSyncedAt,
      syncedRecords: parsed.syncedRecords ?? {},
      lastError: parsed.lastError ?? null,
    };
  } catch {
    return { ...DEFAULT_STATUS };
  }
}

function writeMockCalendarStatus(
  userId: string,
  status: GoogleCalendarIntegrationStatus
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(userId), JSON.stringify(status));
  } catch {
    // Ignore storage quota errors in mock mode
  }
}

function formatIcsUtcTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  }
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function buildIcsEventBlock(reg: Registration, reminderMinutes = 60): string | null {
  const evt = reg.event;
  if (!evt) return null;

  const isCancelled = reg.status === 'CANCELLED' || evt.status === 'CANCELLED';
  const summaryPrefix = isCancelled ? '[CANCELLED] ' : '';
  const descriptionParts = [
    evt.description,
    'Organiser: ' + evt.organiserName,
    'Registration Ref: ' + reg.id + ' (' + reg.status + ')',
  ];

  const lines = [
    'BEGIN:VEVENT',
    'UID:happenu-' + reg.id + '-' + evt.id + '@um.edu.my',
    'DTSTAMP:' + formatIcsUtcTimestamp(new Date().toISOString()),
    'DTSTART:' + formatIcsUtcTimestamp(evt.startDateTime),
    'DTEND:' + formatIcsUtcTimestamp(evt.endDateTime || evt.startDateTime),
    'SUMMARY:' + escapeIcsText(summaryPrefix + evt.title),
    'LOCATION:' + escapeIcsText(evt.venue + ', Universiti Malaya'),
    'DESCRIPTION:' + escapeIcsText(descriptionParts.join('\n')),
    'STATUS:' + (isCancelled ? 'CANCELLED' : 'CONFIRMED'),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:' + escapeIcsText('Reminder: ' + evt.title + ' at ' + evt.venue),
    'TRIGGER:-PT' + Math.max(5, reminderMinutes) + 'M',
    'END:VALARM',
    'END:VEVENT',
  ];

  return lines.join('\r\n');
}

function triggerIcsDownload(filename: string, veventBlocks: string[]): void {
  if (typeof window === 'undefined' || veventBlocks.length === 0) return;

  const calendarContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HappenU Universiti Malaya//Student Event Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...veventBlocks,
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([calendarContent], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function downloadSingleRegistrationIcs(
  registration: Registration,
  reminderMinutes = 60
): boolean {
  const block = buildIcsEventBlock(registration, reminderMinutes);
  if (!block) return false;
  const safeSlug = (registration.event?.title ?? registration.eventId)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  triggerIcsDownload('happenu-' + (safeSlug || registration.id) + '.ics', [block]);
  return true;
}

export function downloadAllRegistrationsIcs(
  registrations: Registration[],
  reminderMinutes = 60
): number {
  const blocks = registrations
    .map((reg) => buildIcsEventBlock(reg, reminderMinutes))
    .filter((block): block is string => Boolean(block));

  if (blocks.length === 0) return 0;
  triggerIcsDownload('happenu-um-registrations.ics', blocks);
  return blocks.length;
}

export const googleCalendarService = {
  /** Proposed Java Contract: GET /api/integrations/google-calendar/status */
  async getStatus(userId: string): Promise<GoogleCalendarIntegrationStatus> {
    if (USE_MOCK_API) {
      return readMockCalendarStatus(userId);
    }
    return apiRequest<GoogleCalendarIntegrationStatus>(
      '/integrations/google-calendar/status'
    );
  },

  /**
   * Proposed Java Contract: POST /api/integrations/google-calendar/oauth/init
   * Note: OAuth client secrets and refresh tokens MUST reside strictly on the Java backend.
   */
  async connectAccount(
    userId: string,
    userEmail: string,
    simulateFailureCategory?: GoogleCalendarErrorCategory
  ): Promise<GoogleCalendarIntegrationStatus> {
    if (USE_MOCK_API) {
      await new Promise((resolve) => setTimeout(resolve, 260));
      const current = readMockCalendarStatus(userId);

      if (simulateFailureCategory) {
        const messageByCategory: Record<GoogleCalendarErrorCategory, string> = {
          AUTHORISATION:
            'Google OAuth consent was cancelled or expired before authorisation completed.',
          CONNECTIVITY:
            'Unable to reach the HappenU Google Calendar sync bridge. Check your network and retry.',
          PERMISSIONS:
            'Calendar write scope (calendar.events) was not granted during Google consent.',
          SYNCHRONISATION:
            'Connected account could not initialise a primary calendar target.',
        };

        const errored: GoogleCalendarIntegrationStatus = {
          ...current,
          connectionState: 'ERROR',
          backendConfigured: false,
          lastError: {
            category: simulateFailureCategory,
            message: messageByCategory[simulateFailureCategory],
            occurredAt: new Date().toISOString(),
          },
        };
        writeMockCalendarStatus(userId, errored);
        return errored;
      }

      const connected: GoogleCalendarIntegrationStatus = {
        ...current,
        connectionState: 'CONNECTED_MOCK',
        backendConfigured: false,
        connectedEmail: userEmail,
        lastError: null,
      };
      writeMockCalendarStatus(userId, connected);
      return connected;
    }

    return apiRequest<GoogleCalendarIntegrationStatus>(
      '/integrations/google-calendar/oauth/init',
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    );
  },

  /** Proposed Java Contract: POST /api/integrations/google-calendar/disconnect */
  async disconnectAccount(userId: string): Promise<GoogleCalendarIntegrationStatus> {
    if (USE_MOCK_API) {
      await new Promise((resolve) => setTimeout(resolve, 160));
      const disconnected: GoogleCalendarIntegrationStatus = {
        connectionState: 'DISCONNECTED',
        backendConfigured: false,
        reminderMinutes: 60,
        syncedRecords: {},
        lastError: null,
      };
      writeMockCalendarStatus(userId, disconnected);
      return disconnected;
    }

    return apiRequest<GoogleCalendarIntegrationStatus>(
      '/integrations/google-calendar/disconnect',
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    );
  },

  /** Proposed Java Contract: POST /api/integrations/google-calendar/sync */
  async syncRegistrations(
    userId: string,
    registrations: Registration[],
    options?: {
      reminderMinutes?: number;
      targetRegistrationIds?: string[];
      simulateFailureCategory?: GoogleCalendarErrorCategory;
    }
  ): Promise<GoogleCalendarIntegrationStatus> {
    if (USE_MOCK_API) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const current = readMockCalendarStatus(userId);
      const reminderMinutes = options?.reminderMinutes ?? current.reminderMinutes ?? 60;

      if (current.connectionState !== 'CONNECTED_MOCK') {
        const authErr: GoogleCalendarIntegrationStatus = {
          ...current,
          lastError: {
            category: 'AUTHORISATION',
            message:
              'Connect your Google Calendar account first before synchronising events.',
            occurredAt: new Date().toISOString(),
          },
        };
        writeMockCalendarStatus(userId, authErr);
        return authErr;
      }

      const targetIds = options?.targetRegistrationIds
        ? new Set(options.targetRegistrationIds)
        : null;

      const selected = registrations.filter((reg) =>
        targetIds ? targetIds.has(reg.id) : true
      );

      if (options?.simulateFailureCategory) {
        const failedTitles = selected
          .map((r) => r.event?.title ?? r.eventId)
          .slice(0, 3);
        const failedIds = selected.map((r) => r.id);

        const messageMap: Record<GoogleCalendarErrorCategory, string> = {
          AUTHORISATION:
            'Your Google Calendar authorisation session needs to be re-approved.',
          CONNECTIVITY:
            'Network interruption prevented syncing events to Google Calendar.',
          PERMISSIONS:
            'HappenU lacks permission to create or update events on your selected Google Calendar.',
          SYNCHRONISATION:
            'One or more registered events could not be synchronised due to incomplete event schedule data.',
        };

        const updatedRecords = { ...current.syncedRecords };
        for (const reg of selected) {
          updatedRecords[reg.id] = {
            registrationId: reg.id,
            eventId: reg.eventId,
            eventTitle: reg.event?.title ?? reg.eventId,
            syncStatus: 'FAILED',
            reminderMinutes,
            errorDetail: messageMap[options.simulateFailureCategory],
          };
        }

        const errored: GoogleCalendarIntegrationStatus = {
          ...current,
          reminderMinutes,
          syncedRecords: updatedRecords,
          lastError: {
            category: options.simulateFailureCategory,
            message: messageMap[options.simulateFailureCategory],
            failedEventIds: failedIds,
            failedEventTitles: failedTitles,
            occurredAt: new Date().toISOString(),
          },
        };
        writeMockCalendarStatus(userId, errored);
        return errored;
      }

      const nextRecords: Record<string, GoogleCalendarEventSyncRecord> = {
        ...current.syncedRecords,
      };
      const nowIso = new Date().toISOString();

      const seenEventIds = new Set<string>();
      for (const reg of selected) {
        if (seenEventIds.has(reg.eventId)) continue;
        seenEventIds.add(reg.eventId);

        const isCancelled =
          reg.status === 'CANCELLED' || reg.event?.status === 'CANCELLED';

        nextRecords[reg.id] = {
          registrationId: reg.id,
          eventId: reg.eventId,
          eventTitle: reg.event?.title ?? reg.eventId,
          syncStatus: isCancelled ? 'CANCELLED_UPDATED' : 'SYNCED',
          lastSyncedAt: nowIso,
          reminderMinutes,
        };
      }

      const synced: GoogleCalendarIntegrationStatus = {
        ...current,
        reminderMinutes,
        lastSyncedAt: nowIso,
        syncedRecords: nextRecords,
        lastError: null,
      };
      writeMockCalendarStatus(userId, synced);
      return synced;
    }

    return apiRequest<GoogleCalendarIntegrationStatus>(
      '/integrations/google-calendar/sync',
      {
        method: 'POST',
        body: JSON.stringify({
          reminderMinutes: options?.reminderMinutes,
          registrationIds: options?.targetRegistrationIds,
        }),
      }
    );
  },
};
