import {
  MOCK_ADMIN_USERS,
  MOCK_EVENT_CREATION_SERIES,
  MOCK_ORGANISER_APPLICATIONS,
  MOCK_REGISTRATION_TREND_SERIES,
  MOCK_SEED_ACTIVITY_LOGS,
  MOCK_USER_GROWTH_SERIES,
} from '../data/mockAdminData';
import { mockBackend } from '../data/mockBackendStore';
import {
  AdminActivityActionType,
  AdminActivityLogItem,
  AdminDashboardStats,
  AdminEventModerationItem,
  AdminManagedUser,
  AdminOrganiserApplication,
  CategoryDistributionItem,
  ManagedUserRole,
} from '../types/admin';
import { User } from '../types/auth';
import { Event } from '../types/event';
import { OrganiserApplication } from '../types/organiser';
import {
  ApiClientError,
  apiRequest,
  getMockUserIdFromToken,
  USE_MOCK_API,
} from './apiClient';
import { eventService } from './eventService';
import { registrationService } from './registrationService';

const ADMIN_USERS_STORAGE_KEY = 'happenu_admin_users_v1';
const ADMIN_APPLICATIONS_STORAGE_KEY = 'happenu_admin_organiser_applications_v1';
const ADMIN_RECORDED_LOGS_STORAGE_KEY = 'happenu_admin_recorded_logs_v1';
const EVENT_MODERATION_NOTES_STORAGE_KEY = 'happenu_admin_event_moderation_v1';

interface EventModerationMetadata {
  moderationNote?: string;
  moderatedAt?: string;
  moderatedBy?: string;
}

function readJsonArray<T>(key: string, fallback: T[]): T[] {
  if (typeof window === 'undefined') return [...fallback];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      window.localStorage.setItem(key, JSON.stringify(fallback));
      return [...fallback];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [...fallback];
  } catch {
    return [...fallback];
  }
}

function writeJsonArray<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function getEventModerationMap(): Record<string, EventModerationMetadata> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(EVENT_MODERATION_NOTES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, EventModerationMetadata>)
      : {};
  } catch {
    return {};
  }
}

function setEventModerationMetadata(eventId: string, meta: EventModerationMetadata): void {
  if (typeof window === 'undefined') return;
  try {
    const current = getEventModerationMap();
    current[eventId] = meta;
    window.localStorage.setItem(EVENT_MODERATION_NOTES_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

function getRecordedLogs(): AdminActivityLogItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ADMIN_RECORDED_LOGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AdminActivityLogItem[]) : [];
  } catch {
    return [];
  }
}

function appendRecordedActivity(
  entry: Omit<AdminActivityLogItem, 'id' | 'timestamp' | 'isMockSeed'>
): void {
  const existing = getRecordedLogs();
  const nextItem: AdminActivityLogItem = {
    ...entry,
    id: `act_live_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    isMockSeed: false,
  };
  writeJsonArray(ADMIN_RECORDED_LOGS_STORAGE_KEY, [nextItem, ...existing]);
}

async function resolveVerifiedAdmin(passedUser?: User | null): Promise<User> {
  if (passedUser) {
    if (passedUser.role !== 'ADMIN') {
      throw new ApiClientError(
        'Platform Administrator privileges are required for this action.',
        403,
        'ADMIN_REQUIRED'
      );
    }
    return passedUser;
  }

  const tokenUserId = getMockUserIdFromToken();
  if (!tokenUserId) {
    throw new ApiClientError('Authentication required.', 401, 'UNAUTHENTICATED');
  }

  const resolved = await mockBackend.getCurrentUser(tokenUserId);
  if (resolved.role !== 'ADMIN') {
    throw new ApiClientError(
      'Platform Administrator privileges are required for this action.',
      403,
      'ADMIN_REQUIRED'
    );
  }
  return resolved;
}

function syncUserToMockBackendStorage(updatedUser: AdminManagedUser): void {
  if (typeof window === 'undefined') return;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const storageKey = window.localStorage.key(i);
      if (!storageKey || (!storageKey.toLowerCase().includes('happenu') && storageKey !== 'happenu_mock_users_state' && storageKey !== 'happenu_mock_applications_state')) continue;
      if (
        storageKey === ADMIN_USERS_STORAGE_KEY ||
        storageKey === ADMIN_APPLICATIONS_STORAGE_KEY ||
        storageKey === ADMIN_RECORDED_LOGS_STORAGE_KEY
      ) {
        continue;
      }
      const raw = window.localStorage.getItem(storageKey);
      if (!raw || !raw.includes(updatedUser.id)) continue;

      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const mapped = parsed.map((item) =>
          item && typeof item === 'object' && (item as { id?: string }).id === updatedUser.id
            ? {
                ...item,
                role: updatedUser.role,
                organiserStatus: updatedUser.organiserStatus,
                accountStatus: updatedUser.accountStatus,
                active: updatedUser.accountStatus === 'ACTIVE',
              }
            : item
        );
        window.localStorage.setItem(storageKey, JSON.stringify(mapped));
      } else if (
        parsed &&
        typeof parsed === 'object' &&
        (parsed as { id?: string }).id === updatedUser.id
      ) {
        window.localStorage.setItem(
          storageKey,
          JSON.stringify({
            ...parsed,
            role: updatedUser.role,
            organiserStatus: updatedUser.organiserStatus,
            accountStatus: updatedUser.accountStatus,
            active: updatedUser.accountStatus === 'ACTIVE',
          })
        );
      }
    }
  } catch {
    // Keep admin state authoritative if mockBackend uses in-memory store
  }
}

function syncApplicationToMockBackendStorage(updatedApp: AdminOrganiserApplication): void {
  if (typeof window === 'undefined') return;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const storageKey = window.localStorage.key(i);
      if (!storageKey || (!storageKey.toLowerCase().includes('happenu') && storageKey !== 'happenu_mock_users_state' && storageKey !== 'happenu_mock_applications_state')) continue;
      if (storageKey === ADMIN_APPLICATIONS_STORAGE_KEY) continue;
      const raw = window.localStorage.getItem(storageKey);
      if (!raw || (!raw.includes(updatedApp.id) && !raw.includes(updatedApp.userId))) continue;

      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const mapped = parsed.map((item) => {
          if (!item || typeof item !== 'object') return item;
          const rec = item as { id?: string; userId?: string };
          if (rec.id === updatedApp.id || rec.userId === updatedApp.userId) {
            return {
              ...item,
              status: updatedApp.status,
              reviewedAt: updatedApp.reviewedAt,
              reviewedBy: updatedApp.reviewedBy,
              rejectionReason: updatedApp.rejectionReason,
            };
          }
          return item;
        });
        window.localStorage.setItem(storageKey, JSON.stringify(mapped));
      }
    }
  } catch {
    // Ignore optional sync errors
  }
}

function getMergedApplications(): AdminOrganiserApplication[] {
  return readJsonArray<AdminOrganiserApplication>(
    ADMIN_APPLICATIONS_STORAGE_KEY,
    MOCK_ORGANISER_APPLICATIONS
  );
}

function getMergedUsers(): AdminManagedUser[] {
  return readJsonArray<AdminManagedUser>(ADMIN_USERS_STORAGE_KEY, MOCK_ADMIN_USERS);
}

export const adminService = {
  getLatestApplicationForUser(userId: string): AdminOrganiserApplication | null {
    const apps = getMergedApplications()
      .filter((a) => a.userId === userId)
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
    return apps[0] ?? null;
  },

  recordSubmittedApplication(app: OrganiserApplication, currentUser?: User | null): void {
    const existing = getMergedApplications();
    const mapped: AdminOrganiserApplication = {
      id: app.id,
      userId: app.userId,
      applicantName: app.applicantName || currentUser?.name || 'Student Applicant',
      matricNumber: app.matricNumber ?? currentUser?.matricNumber,
      applicantEmail: app.applicantEmail || currentUser?.email || '',
      faculty: app.applicantFaculty ?? currentUser?.faculty,
      organisationName: app.organisationName,
      organisationType: app.organisationType,
      reason: app.purpose ?? app.reason ?? 'Submitted organiser verification application.',
      supportingInfo: app.supportingInfo,
      supportingDocumentName: app.documentName,
      supportingDocumentUrl: app.supportingDocumentUrl,
      supportingDocumentSize: app.supportingDocumentSize,
      supportingDocumentType: app.supportingDocumentType,
      status: app.status,
      submittedAt: app.submittedAt || new Date().toISOString(),
      rejectionReason: app.rejectionReason,
    };

    const filtered = existing.filter((item) => item.id !== mapped.id);
    writeJsonArray(ADMIN_APPLICATIONS_STORAGE_KEY, [mapped, ...filtered]);

    appendRecordedActivity({
      actionType: 'ORGANISER_APPLICATION_SUBMITTED',
      targetType: 'APPLICATION',
      targetId: mapped.id,
      targetLabel: `${mapped.organisationName} (${mapped.applicantName})`,
      description: `Submitted organiser verification application for ${mapped.organisationName}.`,
    });
  },

  recordOrganiserEventAudit(
    actionType: 'EVENT_CREATED' | 'EVENT_UPDATED' | 'EVENT_CANCELLED',
    event: Event,
    organiserName?: string
  ): void {
    const labelMap: Record<'EVENT_CREATED' | 'EVENT_UPDATED' | 'EVENT_CANCELLED', string> = {
      EVENT_CREATED: `Created event "${event.title}" (${event.status}).`,
      EVENT_UPDATED: `Updated event "${event.title}" (${event.status}).`,
      EVENT_CANCELLED: `Cancelled event "${event.title}" via organiser portal.`,
    };

    appendRecordedActivity({
      actionType,
      targetType: 'EVENT',
      targetId: event.id,
      targetLabel: event.title,
      adminName: organiserName ?? event.organiserName,
      description: labelMap[actionType],
    });
  },

  async getDashboardStats(adminUser?: User | null): Promise<AdminDashboardStats> {
    if (USE_MOCK_API) {
      await resolveVerifiedAdmin(adminUser);
      const [users, applications, events, allLogs] = await Promise.all([
        this.getUsers(adminUser),
        this.getOrganiserApplications(adminUser),
        this.getAllEvents(adminUser),
        this.getActivityLogs(adminUser),
      ]);

      const totalUsers = users.length;
      const totalStudents = users.filter((u) => u.role === 'STUDENT').length;
      const totalApprovedOrganisers = users.filter(
        (u) => u.role === 'ORGANISER' && u.organiserStatus === 'APPROVED'
      ).length;
      const pendingOrganiserApplications = applications.filter(
        (a) => a.status === 'PENDING'
      ).length;

      const totalEvents = events.length;
      const publishedUpcomingEvents = events.filter(
        (e) => e.status === 'PUBLISHED' || e.status === 'UPCOMING' || e.status === 'ONGOING'
      ).length;
      const cancelledEvents = events.filter((e) => e.status === 'CANCELLED').length;
      const totalRegistrations = events.reduce((sum, e) => sum + e.registeredCount, 0);

      const categoryCounts = new Map<string, number>();
      for (const evt of events) {
        categoryCounts.set(evt.category, (categoryCounts.get(evt.category) ?? 0) + 1);
      }
      const categoryDistribution: CategoryDistributionItem[] = Array.from(categoryCounts.entries())
        .map(([category, count]) => ({
          category,
          count,
          percentage: totalEvents > 0 ? Math.round((count / totalEvents) * 100) : 0,
        }))
        .sort((a, b) => b.count - a.count);

      return {
        totalUsers,
        totalStudents,
        totalApprovedOrganisers,
        pendingOrganiserApplications,
        totalEvents,
        publishedUpcomingEvents,
        cancelledEvents,
        totalRegistrations,
        userGrowthTrend: MOCK_USER_GROWTH_SERIES,
        eventCreationTrend: MOCK_EVENT_CREATION_SERIES,
        registrationTrend: MOCK_REGISTRATION_TREND_SERIES,
        categoryDistribution,
        recentActivities: allLogs.slice(0, 6),
        isMockDataDisclaimer:
          'Prototype demonstration dataset: counts and trend series are computed from shared local frontend mock repositories until connected to the Java REST API.',
      };
    }

    return apiRequest<AdminDashboardStats>('/admin/dashboard');
  },

  async getOrganiserApplications(adminUser?: User | null): Promise<AdminOrganiserApplication[]> {
    if (USE_MOCK_API) {
      await resolveVerifiedAdmin(adminUser);
      return getMergedApplications();
    }
    return apiRequest<AdminOrganiserApplication[]>('/admin/organiser-applications');
  },

  async approveOrganiserApplication(
    applicationId: string,
    adminUser?: User | null
  ): Promise<AdminOrganiserApplication> {
    if (USE_MOCK_API) {
      const admin = await resolveVerifiedAdmin(adminUser);
      const apps = await this.getOrganiserApplications(admin);
      const idx = apps.findIndex((a) => a.id === applicationId);

      if (idx === -1) {
        throw new ApiClientError('Organiser application could not be found.', 404, 'NOT_FOUND');
      }

      const target = apps[idx];
      if (target.status === 'APPROVED') {
        throw new ApiClientError(
          'This application has already been approved.',
          409,
          'DUPLICATE_APPROVAL'
        );
      }
      if (target.status === 'REJECTED') {
        throw new ApiClientError(
          'Rejected applications cannot be directly approved without applicant resubmission.',
          400,
          'INVALID_STATE_TRANSITION'
        );
      }

      await new Promise((resolve) => setTimeout(resolve, 200));

      const updatedApp: AdminOrganiserApplication = {
        ...target,
        status: 'APPROVED',
        reviewedAt: new Date().toISOString(),
        reviewedBy: admin.name,
        rejectionReason: undefined,
      };

      const nextApps = [...apps];
      nextApps[idx] = updatedApp;
      writeJsonArray(ADMIN_APPLICATIONS_STORAGE_KEY, nextApps);
      syncApplicationToMockBackendStorage(updatedApp);

      const users = getMergedUsers();
      const userIdx = users.findIndex((u) => u.id === target.userId);
      if (userIdx !== -1) {
        const updatedUser: AdminManagedUser = {
          ...users[userIdx],
          role: users[userIdx].role === 'ADMIN' ? 'ADMIN' : 'ORGANISER',
          organiserStatus: 'APPROVED',
        };
        const nextUsers = [...users];
        nextUsers[userIdx] = updatedUser;
        writeJsonArray(ADMIN_USERS_STORAGE_KEY, nextUsers);
        syncUserToMockBackendStorage(updatedUser);
      }

      appendRecordedActivity({
        actionType: 'ORGANISER_APPLICATION_APPROVED',
        targetType: 'APPLICATION',
        targetId: updatedApp.id,
        targetLabel: `${updatedApp.organisationName} (${updatedApp.applicantName})`,
        adminName: admin.name,
        description: `Approved organiser application for ${updatedApp.organisationName} and granted organiser privileges.`,
      });

      return updatedApp;
    }

    return apiRequest<AdminOrganiserApplication>(
      `/admin/organiser-applications/${applicationId}/approve`,
      { method: 'POST', body: JSON.stringify({}) }
    );
  },

  async rejectOrganiserApplication(
    applicationId: string,
    rejectionReason: string,
    adminUser?: User | null
  ): Promise<AdminOrganiserApplication> {
    if (USE_MOCK_API) {
      const admin = await resolveVerifiedAdmin(adminUser);
      const cleanReason = rejectionReason.trim();
      if (!cleanReason || cleanReason.length < 10) {
        throw new ApiClientError(
          'Please provide a clear rejection reason (at least 10 characters) so the student can address it.',
          400,
          'REJECTION_REASON_REQUIRED'
        );
      }

      const apps = await this.getOrganiserApplications(admin);
      const idx = apps.findIndex((a) => a.id === applicationId);

      if (idx === -1) {
        throw new ApiClientError('Organiser application could not be found.', 404, 'NOT_FOUND');
      }

      const target = apps[idx];
      if (target.status === 'REJECTED') {
        throw new ApiClientError(
          'This application has already been rejected.',
          409,
          'DUPLICATE_REJECTION'
        );
      }
      if (target.status === 'APPROVED') {
        throw new ApiClientError(
          'Approved applications cannot be rejected retroactively.',
          400,
          'INVALID_STATE_TRANSITION'
        );
      }

      await new Promise((resolve) => setTimeout(resolve, 200));

      const updatedApp: AdminOrganiserApplication = {
        ...target,
        status: 'REJECTED',
        reviewedAt: new Date().toISOString(),
        reviewedBy: admin.name,
        rejectionReason: cleanReason,
      };

      const nextApps = [...apps];
      nextApps[idx] = updatedApp;
      writeJsonArray(ADMIN_APPLICATIONS_STORAGE_KEY, nextApps);
      syncApplicationToMockBackendStorage(updatedApp);

      const users = getMergedUsers();
      const userIdx = users.findIndex((u) => u.id === target.userId);
      if (userIdx !== -1) {
        const updatedUser: AdminManagedUser = {
          ...users[userIdx],
          role: users[userIdx].role === 'ADMIN' ? 'ADMIN' : 'STUDENT',
          organiserStatus: 'REJECTED',
        };
        const nextUsers = [...users];
        nextUsers[userIdx] = updatedUser;
        writeJsonArray(ADMIN_USERS_STORAGE_KEY, nextUsers);
        syncUserToMockBackendStorage(updatedUser);
      }

      appendRecordedActivity({
        actionType: 'ORGANISER_APPLICATION_REJECTED',
        targetType: 'APPLICATION',
        targetId: updatedApp.id,
        targetLabel: `${updatedApp.organisationName} (${updatedApp.applicantName})`,
        adminName: admin.name,
        description: `Rejected organiser application for ${updatedApp.organisationName}. Reason: ${cleanReason}`,
      });

      return updatedApp;
    }

    return apiRequest<AdminOrganiserApplication>(
      `/admin/organiser-applications/${applicationId}/reject`,
      { method: 'POST', body: JSON.stringify({ rejectionReason }) }
    );
  },

  async getUsers(adminUser?: User | null): Promise<AdminManagedUser[]> {
    if (USE_MOCK_API) {
      await resolveVerifiedAdmin(adminUser);
      return getMergedUsers();
    }
    return apiRequest<AdminManagedUser[]>('/admin/users');
  },

  async suspendUser(
    targetUserId: string,
    reason: string,
    adminUser?: User | null
  ): Promise<AdminManagedUser> {
    if (USE_MOCK_API) {
      const admin = await resolveVerifiedAdmin(adminUser);
      if (admin.id === targetUserId) {
        throw new ApiClientError(
          'You cannot suspend your own administrator account.',
          400,
          'SELF_SUSPENSION_FORBIDDEN'
        );
      }

      const users = getMergedUsers();
      const idx = users.findIndex((u) => u.id === targetUserId);
      if (idx === -1) {
        throw new ApiClientError('User account not found.', 404, 'USER_NOT_FOUND');
      }

      const target = users[idx];
      if (target.role === 'ADMIN') {
        throw new ApiClientError(
          'Administrator accounts cannot be suspended from the frontend console.',
          403,
          'ADMIN_ACCOUNT_PROTECTED'
        );
      }
      if (target.accountStatus === 'SUSPENDED') {
        throw new ApiClientError('This account is already suspended.', 400, 'ALREADY_SUSPENDED');
      }

      const cleanReason =
        reason.trim() || 'Suspended by HappenU platform administrator pending policy review.';

      await new Promise((resolve) => setTimeout(resolve, 180));

      const updated: AdminManagedUser = {
        ...target,
        accountStatus: 'SUSPENDED',
        suspendedAt: new Date().toISOString(),
        suspensionReason: cleanReason,
      };

      const next = [...users];
      next[idx] = updated;
      writeJsonArray(ADMIN_USERS_STORAGE_KEY, next);
      syncUserToMockBackendStorage(updated);

      appendRecordedActivity({
        actionType: 'USER_SUSPENDED',
        targetType: 'USER',
        targetId: updated.id,
        targetLabel: `${updated.name} (${updated.email})`,
        adminName: admin.name,
        description: `Suspended user account. Reason: ${cleanReason}`,
      });

      return updated;
    }

    return apiRequest<AdminManagedUser>(`/admin/users/${targetUserId}/suspend`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  async reactivateUser(targetUserId: string, adminUser?: User | null): Promise<AdminManagedUser> {
    if (USE_MOCK_API) {
      const admin = await resolveVerifiedAdmin(adminUser);
      const users = getMergedUsers();
      const idx = users.findIndex((u) => u.id === targetUserId);
      if (idx === -1) {
        throw new ApiClientError('User account not found.', 404, 'USER_NOT_FOUND');
      }

      const target = users[idx];
      if (target.accountStatus === 'ACTIVE') {
        throw new ApiClientError('This account is already active.', 400, 'ALREADY_ACTIVE');
      }

      await new Promise((resolve) => setTimeout(resolve, 180));

      const updated: AdminManagedUser = {
        ...target,
        accountStatus: 'ACTIVE',
        suspendedAt: undefined,
        suspensionReason: undefined,
      };

      const next = [...users];
      next[idx] = updated;
      writeJsonArray(ADMIN_USERS_STORAGE_KEY, next);
      syncUserToMockBackendStorage(updated);

      appendRecordedActivity({
        actionType: 'USER_REACTIVATED',
        targetType: 'USER',
        targetId: updated.id,
        targetLabel: `${updated.name} (${updated.email})`,
        adminName: admin.name,
        description: `Reactivated suspended user account for ${updated.name}.`,
      });

      return updated;
    }

    return apiRequest<AdminManagedUser>(`/admin/users/${targetUserId}/reactivate`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  async updateUserRole(
    targetUserId: string,
    nextRole: ManagedUserRole,
    adminUser?: User | null
  ): Promise<AdminManagedUser> {
    if (USE_MOCK_API) {
      const admin = await resolveVerifiedAdmin(adminUser);

      if (admin.id === targetUserId) {
        throw new ApiClientError(
          'You cannot modify or remove your own administrator role.',
          400,
          'SELF_ROLE_CHANGE_FORBIDDEN'
        );
      }

      if (nextRole === 'ADMIN') {
        throw new ApiClientError(
          'Promoting users to ADMIN is disabled in frontend role management for security governance.',
          403,
          'ADMIN_PROMOTION_FORBIDDEN'
        );
      }

      const users = getMergedUsers();
      const idx = users.findIndex((u) => u.id === targetUserId);
      if (idx === -1) {
        throw new ApiClientError('User account not found.', 404, 'USER_NOT_FOUND');
      }

      const target = users[idx];
      if (target.role === 'ADMIN') {
        throw new ApiClientError(
          'Existing administrator privileges cannot be downgraded here.',
          403,
          'ADMIN_DEMOTION_FORBIDDEN'
        );
      }

      if (nextRole === 'ORGANISER' && target.organiserStatus !== 'APPROVED') {
        throw new ApiClientError(
          'Organiser privileges must be granted by approving an organiser application.',
          400,
          'ORGANISER_APPLICATION_REQUIRED'
        );
      }

      await new Promise((resolve) => setTimeout(resolve, 180));

      const updated: AdminManagedUser = {
        ...target,
        role: nextRole,
        organiserStatus: nextRole === 'STUDENT' ? 'NONE' : target.organiserStatus,
      };

      const next = [...users];
      next[idx] = updated;
      writeJsonArray(ADMIN_USERS_STORAGE_KEY, next);
      syncUserToMockBackendStorage(updated);

      appendRecordedActivity({
        actionType: 'USER_ROLE_UPDATED',
        targetType: 'USER',
        targetId: updated.id,
        targetLabel: `${updated.name} (${updated.email})`,
        adminName: admin.name,
        description: `Changed account role from ${target.role} to ${nextRole}.`,
      });

      return updated;
    }

    return apiRequest<AdminManagedUser>(`/admin/users/${targetUserId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role: nextRole }),
    });
  },

  async getAllEvents(adminUser?: User | null): Promise<AdminEventModerationItem[]> {
    if (USE_MOCK_API) {
      await resolveVerifiedAdmin(adminUser);
      const events = await eventService.getAllEventsIncludingUnpublished();
      const modMap = getEventModerationMap();
      const favIds = new Set(eventService.getFavouriteIds());

      return events.map((evt) => {
        const meta = modMap[evt.id];
        return {
          ...evt,
          hiddenFromDiscover: eventService.isEventHiddenFromDiscover(evt.id),
          moderationNote: meta?.moderationNote,
          moderatedAt: meta?.moderatedAt,
          moderatedBy: meta?.moderatedBy,
          favouriteCount: favIds.has(evt.id) ? 1 : 0,
        };
      });
    }

    return apiRequest<AdminEventModerationItem[]>('/admin/events');
  },

  async setEventDiscoverVisibility(
    eventId: string,
    hidden: boolean,
    reason: string,
    adminUser?: User | null
  ): Promise<AdminEventModerationItem> {
    if (USE_MOCK_API) {
      const admin = await resolveVerifiedAdmin(adminUser);
      const event = await eventService.getEventById(eventId);
      if (!event) {
        throw new ApiClientError('Event could not be found.', 404, 'EVENT_NOT_FOUND');
      }

      const cleanReason =
        reason.trim() ||
        (hidden
          ? 'Hidden from public Discover listing by administrator.'
          : 'Public Discover visibility restored by administrator.');

      await new Promise((resolve) => setTimeout(resolve, 180));

      eventService.setEventHiddenFromDiscover(eventId, hidden);
      const nowIso = new Date().toISOString();
      setEventModerationMetadata(eventId, {
        moderationNote: cleanReason,
        moderatedAt: nowIso,
        moderatedBy: admin.name,
      });

      const actionType: AdminActivityActionType = hidden
        ? 'EVENT_VISIBILITY_HIDDEN'
        : 'EVENT_VISIBILITY_RESTORED';

      appendRecordedActivity({
        actionType,
        targetType: 'EVENT',
        targetId: event.id,
        targetLabel: event.title,
        adminName: admin.name,
        description: `${
          hidden ? 'Hid event from public Discover' : 'Restored event visibility on Discover'
        } while preserving registrations & favourites. Reason: ${cleanReason}`,
      });

      return {
        ...event,
        hiddenFromDiscover: hidden,
        moderationNote: cleanReason,
        moderatedAt: nowIso,
        moderatedBy: admin.name,
      };
    }

    return apiRequest<AdminEventModerationItem>(`/admin/events/${eventId}/visibility`, {
      method: 'PATCH',
      body: JSON.stringify({ hidden, reason }),
    });
  },

  async cancelEventAsAdmin(
    eventId: string,
    reason: string,
    adminUser?: User | null
  ): Promise<AdminEventModerationItem> {
    if (USE_MOCK_API) {
      const admin = await resolveVerifiedAdmin(adminUser);
      const event = await eventService.getEventById(eventId);
      if (!event) {
        throw new ApiClientError('Event could not be found.', 404, 'EVENT_NOT_FOUND');
      }
      if (event.status === 'CANCELLED') {
        throw new ApiClientError('This event is already cancelled.', 400, 'ALREADY_CANCELLED');
      }
      if (event.status === 'COMPLETED') {
        throw new ApiClientError(
          'Completed events cannot be cancelled.',
          400,
          'EVENT_ALREADY_COMPLETED'
        );
      }

      const cleanReason = reason.trim();
      if (!cleanReason || cleanReason.length < 8) {
        throw new ApiClientError(
          'Provide a clear administrative reason before cancelling an event.',
          400,
          'MODERATION_REASON_REQUIRED'
        );
      }

      await new Promise((resolve) => setTimeout(resolve, 200));

      const updated = eventService.upsertOrganiserEvent({
        ...event,
        status: 'CANCELLED',
        registrationEnabled: false,
      });

      const nowIso = new Date().toISOString();
      setEventModerationMetadata(eventId, {
        moderationNote: cleanReason,
        moderatedAt: nowIso,
        moderatedBy: admin.name,
      });

      const preservedRegs = await registrationService.getRegistrationsByEventId(eventId);

      appendRecordedActivity({
        actionType: 'EVENT_CANCELLED',
        targetType: 'EVENT',
        targetId: updated.id,
        targetLabel: updated.title,
        adminName: admin.name,
        description: `Cancelled event (${preservedRegs.length} registration record(s) & favourites preserved). Reason: ${cleanReason}`,
      });

      return {
        ...updated,
        hiddenFromDiscover: eventService.isEventHiddenFromDiscover(eventId),
        moderationNote: cleanReason,
        moderatedAt: nowIso,
        moderatedBy: admin.name,
      };
    }

    return apiRequest<AdminEventModerationItem>(`/admin/events/${eventId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  async getActivityLogs(adminUser?: User | null): Promise<AdminActivityLogItem[]> {
    if (USE_MOCK_API) {
      await resolveVerifiedAdmin(adminUser);
      const recorded = getRecordedLogs();
      return [...recorded, ...MOCK_SEED_ACTIVITY_LOGS].sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
    }

    return apiRequest<AdminActivityLogItem[]>('/admin/activity');
  },
};


