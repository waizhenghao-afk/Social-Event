import { User } from '../types/auth';
import { Event, CreateOrUpdateEventRequest } from '../types/event';
import { ApplyOrganiserRequest, OrganiserApplication } from '../types/organiser';
import { Registration } from '../types/registration';
import {
  ApiClientError,
  apiRequest,
  getMockUserIdFromToken,
  USE_MOCK_API,
} from './apiClient';
import { mockBackend } from '../data/mockBackendStore';
import { adminService } from './adminService';
import { eventService } from './eventService';
import { registrationService } from './registrationService';

/**
 * Session-scoped in-memory registry holding temporary object URLs for uploaded endorsement files.
 * Keeps large binary files out of localStorage while allowing same-session preview & admin inspection
 * until the Java backend exposes a permanent multipart file storage endpoint.
 */
const sessionEndorsementFiles = new Map<
  string,
  {
    file: File;
    objectUrl: string;
  }
>();

function registerSessionEndorsementFile(applicationKey: string, file: File): string {
  const existing = sessionEndorsementFiles.get(applicationKey);
  if (existing) {
    URL.revokeObjectURL(existing.objectUrl);
  }
  const objectUrl = URL.createObjectURL(file);
  sessionEndorsementFiles.set(applicationKey, { file, objectUrl });
  return objectUrl;
}

async function resolveCurrentOrganiser(passedUser?: User | null): Promise<User> {
  if (passedUser) {
    if (passedUser.role !== 'ORGANISER' || passedUser.organiserStatus !== 'APPROVED') {
      throw new ApiClientError(
        'Approved organiser privileges are required to manage events.',
        403,
        'ORGANISER_NOT_APPROVED'
      );
    }
    return passedUser;
  }

  const userId = getMockUserIdFromToken();
  if (!userId) {
    throw new ApiClientError('Authentication required.', 401, 'UNAUTHENTICATED');
  }

  const resolved = await mockBackend.getCurrentUser(userId);
  if (resolved.role !== 'ORGANISER' || resolved.organiserStatus !== 'APPROVED') {
    throw new ApiClientError(
      'Approved organiser privileges are required to manage events.',
      403,
      'ORGANISER_NOT_APPROVED'
    );
  }
  return resolved;
}

async function isEventOwnedByOrganiser(
  event: Event,
  organiser: User
): Promise<boolean> {
  if (event.organiserId && event.organiserId === organiser.id) {
    return true;
  }

  const application =
    adminService.getLatestApplicationForUser(organiser.id) ??
    (await mockBackend.getMyOrganiserApplication(organiser.id));

  if (application && application.status === 'APPROVED') {
    const orgName = application.organisationName.trim().toLowerCase();
    if (orgName) {
      if (
        event.organiserName.toLowerCase().includes(orgName) ||
        orgName.includes(event.organiserName.toLowerCase())
      ) {
        return true;
      }
      if (event.societyName && event.societyName.toLowerCase().includes(orgName)) {
        return true;
      }
    }
  }

  const userNameLower = organiser.name.trim().toLowerCase();
  if (userNameLower && event.organiserName.toLowerCase() === userNameLower) {
    return true;
  }

  return false;
}

export const organiserService = {
  /**
   * Prepared service abstraction for future Java REST API multipart/form-data document upload.
   * Currently retains the File in browser session memory when the Java endpoint is unavailable.
   */
  async prepareEndorsementDocument(
    file: File,
    ownerKey: string
  ): Promise<{
    documentName: string;
    supportingDocumentUrl: string;
    supportingDocumentSize: number;
    supportingDocumentType: string;
    isSessionOnly: boolean;
  }> {
    if (!USE_MOCK_API) {
      const formData = new FormData();
      formData.append('file', file);
      const uploaded = await apiRequest<{
        documentName: string;
        supportingDocumentName?: string;
        supportingDocumentUrl: string;
        supportingDocumentSize: number;
        supportingDocumentType: string;
        isSessionOnly?: boolean;
      }>('/organiser-applications/upload', {
        method: 'POST',
        body: formData,
      });
      return {
        documentName: uploaded.documentName || uploaded.supportingDocumentName || file.name,
        supportingDocumentUrl: uploaded.supportingDocumentUrl,
        supportingDocumentSize: uploaded.supportingDocumentSize ?? file.size,
        supportingDocumentType: uploaded.supportingDocumentType || file.type || 'application/octet-stream',
        isSessionOnly: false,
      };
    }

    const sessionUrl = registerSessionEndorsementFile(ownerKey, file);
    return {
      documentName: file.name,
      supportingDocumentUrl: sessionUrl,
      supportingDocumentSize: file.size,
      supportingDocumentType: file.type || 'application/octet-stream',
      isSessionOnly: true,
    };
  },

  async apply(
    payload: ApplyOrganiserRequest,
    currentUser?: User | null
  ): Promise<OrganiserApplication> {
    const userId = currentUser?.id ?? getMockUserIdFromToken() ?? `anon_${Date.now()}`;
    const uploadedMeta = payload.endorsementFile
      ? await this.prepareEndorsementDocument(payload.endorsementFile, userId)
      : null;

    const resolvedDocName =
      uploadedMeta?.documentName ?? payload.documentName?.trim() ?? undefined;
    const resolvedDocUrl =
      uploadedMeta?.supportingDocumentUrl ?? payload.supportingDocumentUrl?.trim() ?? undefined;
    const resolvedDocSize =
      uploadedMeta?.supportingDocumentSize ?? payload.supportingDocumentSize;
    const resolvedDocType =
      uploadedMeta?.supportingDocumentType ?? payload.supportingDocumentType;

    if (USE_MOCK_API) {
      let createdApp: OrganiserApplication;
      try {
        createdApp = await mockBackend.applyAsOrganiser(userId, {
          ...payload,
          documentName: resolvedDocName,
          supportingDocumentUrl: resolvedDocUrl,
        });
      } catch {
        createdApp = {
          id: `app_${Date.now()}`,
          userId,
          applicantName: currentUser?.name ?? 'Student Applicant',
          applicantEmail: currentUser?.email ?? '',
          matricNumber: currentUser?.matricNumber,
          applicantFaculty: currentUser?.faculty,
          organisationName: payload.organisationName.trim(),
          organisationType: payload.organisationType,
          positionTitle: payload.positionTitle,
          advisorName: payload.advisorName,
          advisorEmail: payload.advisorEmail,
          reason: (payload.reason ?? payload.purpose ?? '').trim(),
          supportingInfo: payload.supportingInfo?.trim(),
          supportingDocumentUrl: resolvedDocUrl,
          supportingDocumentSize: resolvedDocSize,
          supportingDocumentType: resolvedDocType,
          documentName: resolvedDocName,
          status: 'PENDING',
          submittedAt: new Date().toISOString(),
        };
      }

      const normalized: OrganiserApplication = {
        ...createdApp,
        organisationName: payload.organisationName.trim(),
        organisationType: payload.organisationType ?? createdApp.organisationType,
        position: payload.position ?? createdApp.position,
        positionTitle: payload.positionTitle ?? createdApp.positionTitle,
        advisorName: payload.advisorName ?? createdApp.advisorName,
        advisorEmail: payload.advisorEmail ?? createdApp.advisorEmail,
        purpose: (payload.purpose ?? payload.reason ?? '').trim(),
        reason: (payload.reason ?? payload.purpose ?? '').trim(),
        supportingInfo: payload.supportingInfo?.trim() ?? createdApp.supportingInfo,
        contactInfo: payload.contactInfo?.trim() ?? createdApp.contactInfo,
        documentName: resolvedDocName ?? createdApp.documentName,
        supportingDocumentUrl: resolvedDocUrl ?? createdApp.supportingDocumentUrl,
        supportingDocumentSize: resolvedDocSize ?? createdApp.supportingDocumentSize,
        supportingDocumentType: resolvedDocType ?? createdApp.supportingDocumentType,
        status: 'PENDING',
        submittedAt: new Date().toISOString(),
        rejectionReason: undefined,
      };

      adminService.recordSubmittedApplication(normalized, currentUser);
      return normalized;
    }

    // Compatible with existing Java JSON /organiser/apply endpoint while sending document metadata
    const { endorsementFile: _unusedFile, ...jsonSafePayload } = payload;
    return apiRequest<OrganiserApplication>('/organiser/apply', {
      method: 'POST',
      body: JSON.stringify({
        ...jsonSafePayload,
        documentName: resolvedDocName,
        supportingDocumentUrl: resolvedDocUrl,
        supportingDocumentSize: resolvedDocSize,
        supportingDocumentType: resolvedDocType,
      }),
    });
  },

  async getMyApplication(userIdOverride?: string): Promise<OrganiserApplication | null> {
    if (USE_MOCK_API) {
      const userId = userIdOverride ?? getMockUserIdFromToken() ?? '';
      const adminRecord = userId ? adminService.getLatestApplicationForUser(userId) : null;
      if (adminRecord) {
        return {
          ...adminRecord,
          purpose: adminRecord.reason,
          documentName: adminRecord.supportingDocumentName,
          supportingDocumentUrl: adminRecord.supportingDocumentUrl,
          supportingDocumentSize: adminRecord.supportingDocumentSize,
          supportingDocumentType: adminRecord.supportingDocumentType,
        };
      }
      return mockBackend.getMyOrganiserApplication(userId);
    }
    return apiRequest<OrganiserApplication | null>('/organiser/application/me');
  },

  async getMyEvents(organiserUser?: User | null): Promise<Event[]> {
    if (USE_MOCK_API) {
      const organiser = await resolveCurrentOrganiser(organiserUser);
      const allEvents = await eventService.getAllEventsIncludingUnpublished();
      const owned: Event[] = [];
      for (const evt of allEvents) {
        if (await isEventOwnedByOrganiser(evt, organiser)) {
          owned.push(evt);
        }
      }
      return owned.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    return apiRequest<Event[]>('/organiser/events');
  },

  async getOrganiserEventById(
    eventId: string,
    organiserUser?: User | null
  ): Promise<Event> {
    if (USE_MOCK_API) {
      const organiser = await resolveCurrentOrganiser(organiserUser);
      const event = await eventService.getEventById(eventId);
      if (!event) {
        throw new ApiClientError('The requested event could not be found.', 404, 'EVENT_NOT_FOUND');
      }
      const owned = await isEventOwnedByOrganiser(event, organiser);
      if (!owned) {
        throw new ApiClientError(
          'You can only view or manage events created by your organisation.',
          403,
          'FORBIDDEN_EVENT_ACCESS'
        );
      }
      return event;
    }
    return apiRequest<Event>(`/organiser/events/${eventId}`);
  },

  async createEvent(
    payload: CreateOrUpdateEventRequest,
    organiserUser?: User | null
  ): Promise<Event> {
    if (USE_MOCK_API) {
      const organiser = await resolveCurrentOrganiser(organiserUser);
      const application =
        adminService.getLatestApplicationForUser(organiser.id) ??
        (await mockBackend.getMyOrganiserApplication(organiser.id));
      const resolvedOrganiserName =
        payload.organiserName?.trim() ||
        application?.organisationName ||
        organiser.name;

      await new Promise((resolve) => setTimeout(resolve, 200));

      const created: Event = {
        id: `evt_${Date.now()}`,
        title: payload.title.trim(),
        description: payload.description.trim(),
        shortDescription:
          payload.shortDescription?.trim() || payload.description.trim().slice(0, 160),
        fullDescription: payload.fullDescription,
        category: payload.category,
        imageUrl: payload.imageUrl,
        isPoster: payload.isPoster ?? false,
        meritProvided: payload.meritProvided ?? false,
        featuredOnGlobe: payload.featuredOnGlobe ?? false,
        registrationEnabled: payload.registrationEnabled ?? true,
        cancellationPolicy: payload.cancellationPolicy?.trim() || undefined,
        startDateTime: payload.startDateTime,
        endDateTime: payload.endDateTime,
        venue: payload.venue.trim(),
        venueLocationDetail: payload.venueLocationDetail?.trim() || undefined,
        organiserId: organiser.id,
        organiserName: resolvedOrganiserName,
        societyName: payload.societyName?.trim() || resolvedOrganiserName,
        organiserContactEmail: organiser.email,
        capacity: payload.capacity,
        registeredCount: 0,
        registrationDeadline: payload.registrationDeadline || undefined,
        cancellationDeadline: payload.cancellationDeadline || undefined,
        status: payload.status ?? 'PUBLISHED',
        popularityScore: 76,
        createdAt: new Date().toISOString(),
        isRecommended: false,
        isFeatured: payload.isFeatured ?? false,
        tags: payload.tags ?? [payload.category],
      };

      const saved = eventService.upsertOrganiserEvent(created);
      adminService.recordOrganiserEventAudit('EVENT_CREATED', saved, resolvedOrganiserName);
      return saved;
    }

    return apiRequest<Event>('/organiser/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateEvent(
    eventId: string,
    payload: CreateOrUpdateEventRequest,
    organiserUser?: User | null
  ): Promise<Event> {
    if (USE_MOCK_API) {
      const existing = await this.getOrganiserEventById(eventId, organiserUser);

      if (payload.capacity < existing.registeredCount) {
        throw new ApiClientError(
          `Capacity cannot be reduced below the ${existing.registeredCount} existing registrations.`,
          400,
          'CAPACITY_BELOW_REGISTERED'
        );
      }

      await new Promise((resolve) => setTimeout(resolve, 200));

      const nextStatus =
        payload.status === 'PUBLISHED' &&
        payload.capacity > 0 &&
        existing.registeredCount >= payload.capacity
          ? 'FULL'
          : (payload.status ?? existing.status);

      const updated: Event = {
        ...existing,
        title: payload.title.trim(),
        description: payload.description.trim(),
        shortDescription:
          payload.shortDescription?.trim() || payload.description.trim().slice(0, 160),
        fullDescription: payload.fullDescription ?? existing.fullDescription,
        category: payload.category,
        imageUrl: payload.imageUrl || existing.imageUrl,
        isPoster: payload.isPoster ?? existing.isPoster,
        meritProvided: payload.meritProvided ?? existing.meritProvided,
        registrationEnabled: payload.registrationEnabled ?? existing.registrationEnabled ?? true,
        cancellationPolicy: payload.cancellationPolicy?.trim() || undefined,
        startDateTime: payload.startDateTime,
        endDateTime: payload.endDateTime,
        venue: payload.venue.trim(),
        venueLocationDetail: payload.venueLocationDetail?.trim() || undefined,
        capacity: payload.capacity,
        registrationDeadline: payload.registrationDeadline || undefined,
        cancellationDeadline: payload.cancellationDeadline || undefined,
        status: nextStatus,
        tags: payload.tags ?? existing.tags,
      };

      const saved = eventService.upsertOrganiserEvent(updated);
      adminService.recordOrganiserEventAudit(
        'EVENT_UPDATED',
        saved,
        organiserUser?.name ?? existing.organiserName
      );
      return saved;
    }

    return apiRequest<Event>(`/organiser/events/${eventId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async cancelEvent(eventId: string, organiserUser?: User | null): Promise<Event> {
    if (USE_MOCK_API) {
      const existing = await this.getOrganiserEventById(eventId, organiserUser);
      if (existing.status === 'CANCELLED') {
        throw new ApiClientError('This event is already cancelled.', 400, 'ALREADY_CANCELLED');
      }
      if (existing.status === 'COMPLETED') {
        throw new ApiClientError(
          'Completed events cannot be cancelled.',
          400,
          'EVENT_ALREADY_COMPLETED'
        );
      }

      await new Promise((resolve) => setTimeout(resolve, 180));

      const cancelled: Event = {
        ...existing,
        status: 'CANCELLED',
        registrationEnabled: false,
      };

      const saved = eventService.upsertOrganiserEvent(cancelled);
      adminService.recordOrganiserEventAudit(
        'EVENT_CANCELLED',
        saved,
        organiserUser?.name ?? existing.organiserName
      );
      return saved;
    }

    return apiRequest<Event>(`/organiser/events/${eventId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  async getEventParticipants(
    eventId: string,
    organiserUser?: User | null
  ): Promise<Registration[]> {
    if (USE_MOCK_API) {
      await this.getOrganiserEventById(eventId, organiserUser);
      return registrationService.getRegistrationsByEventId(eventId);
    }
    return apiRequest<Registration[]>(`/organiser/events/${eventId}/registrations`);
  },

  async getAllMyParticipants(organiserUser?: User | null): Promise<Registration[]> {
    const myEvents = await this.getMyEvents(organiserUser);
    if (myEvents.length === 0) return [];
    return registrationService.getRegistrationsForEvents(myEvents.map((e) => e.id));
  },
};
