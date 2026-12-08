export type CalendarViewMode = 'month' | 'week' | 'upcoming' | 'past';

export type GoogleCalendarConnectionState =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'CONNECTED_MOCK'
  | 'ERROR';

export type GoogleCalendarErrorCategory =
  | 'AUTHORISATION'
  | 'CONNECTIVITY'
  | 'PERMISSIONS'
  | 'SYNCHRONISATION';

export interface GoogleCalendarSyncError {
  category: GoogleCalendarErrorCategory;
  message: string;
  failedEventIds?: string[];
  failedEventTitles?: string[];
  occurredAt: string;
}

export interface GoogleCalendarEventSyncRecord {
  registrationId: string;
  eventId: string;
  eventTitle: string;
  googleEventId?: string;
  syncStatus: 'SYNCED' | 'CANCELLED_UPDATED' | 'FAILED' | 'PENDING';
  lastSyncedAt?: string;
  reminderMinutes: number;
  errorDetail?: string;
}

export interface GoogleCalendarIntegrationStatus {
  connectionState: GoogleCalendarConnectionState;
  backendConfigured: boolean;
  authorizationUrl?: string;
  connectedEmail?: string;
  reminderMinutes: number;
  lastSyncedAt?: string;
  syncedRecords: Record<string, GoogleCalendarEventSyncRecord>;
  lastError?: GoogleCalendarSyncError | null;
}

export type ParticipationTierName =
  | 'Newcomer'
  | 'Explorer'
  | 'Engaged'
  | 'Campus Enthusiast'
  | 'HappenU Elite';

export interface ParticipationTierRule {
  tier: ParticipationTierName;
  minAttended: number;
  maxAttended: number | null;
  summary: string;
}

export interface StudentParticipationProfile {
  currentTier: ParticipationTierName;
  tierIndex: number;
  totalTiers: number;
  description: string;
  attendedCount: number;
  upcomingRegisteredCount: number;
  completedUnverifiedCount: number;
  cancelledCount: number;
  nextTier: ParticipationTierName | null;
  eventsNeededForNextTier: number;
  progressPercentage: number;
  tierRules: ParticipationTierRule[];
}
