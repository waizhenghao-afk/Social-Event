import {
  User,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  AuthResponse,
} from '../types/auth';
import { Event, EventFilterParams, CreateOrUpdateEventRequest } from '../types/event';
import { Registration } from '../types/registration';
import {
  OrganiserApplication,
  ApplyOrganiserRequest,
  ReviewApplicationRequest,
} from '../types/organiser';
import { RecommendationResponse, EventSummaryResponse } from '../types/ai';
import { PlatformStats } from '../types/api';
import {
  MOCK_USERS,
  MOCK_EVENTS,
  MOCK_REGISTRATIONS,
  MOCK_APPLICATIONS,
  DEFAULT_MOCK_PASSWORD,
} from './mockData';
import { ApiClientError } from '../services/apiClient';

const delay = (ms = 160) => new Promise((resolve) => setTimeout(resolve, ms));

const MOCK_USERS_STORAGE_KEY = 'happenu_mock_users_state';
const MOCK_APPLICATIONS_STORAGE_KEY = 'happenu_mock_applications_state';

function loadPersistedUsers(): User[] {
  if (typeof window === 'undefined') return structuredClone(MOCK_USERS);
  try {
    const raw = window.localStorage.getItem(MOCK_USERS_STORAGE_KEY);
    if (!raw) return structuredClone(MOCK_USERS);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as User[])
      : structuredClone(MOCK_USERS);
  } catch {
    return structuredClone(MOCK_USERS);
  }
}

function savePersistedUsers(users: User[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MOCK_USERS_STORAGE_KEY, JSON.stringify(users));
  } catch {
    // Ignore storage quota errors in mock mode
  }
}

function loadPersistedApplications(): OrganiserApplication[] {
  if (typeof window === 'undefined') return structuredClone(MOCK_APPLICATIONS);
  try {
    const raw = window.localStorage.getItem(MOCK_APPLICATIONS_STORAGE_KEY);
    if (!raw) return structuredClone(MOCK_APPLICATIONS);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as OrganiserApplication[])
      : structuredClone(MOCK_APPLICATIONS);
  } catch {
    return structuredClone(MOCK_APPLICATIONS);
  }
}

function savePersistedApplications(applications: OrganiserApplication[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MOCK_APPLICATIONS_STORAGE_KEY, JSON.stringify(applications));
  } catch {
    // Ignore storage quota errors in mock mode
  }
}

class MockBackendStore {
  private users: User[] = loadPersistedUsers();
  private events: Event[] = structuredClone(MOCK_EVENTS);
  private registrations: Registration[] = structuredClone(MOCK_REGISTRATIONS);
  private applications: OrganiserApplication[] = loadPersistedApplications();
  private favouritesByUser: Record<string, string[]> = {
    usr_01: ['evt_01', 'evt_02'],
  };

  private resolveUser(userId?: string): User | null {
    if (!userId) return null;
    this.users = loadPersistedUsers();
    return this.users.find((u) => u.id === userId) ?? null;
  }

  async login(payload: LoginRequest): Promise<AuthResponse> {
    await delay();
    this.users = loadPersistedUsers();
    const user = this.users.find(
      (u) => u.email.toLowerCase() === payload.email.trim().toLowerCase()
    );
    if (!user || !payload.password) {
      throw new ApiClientError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }
    if (!user.active) {
      throw new ApiClientError(
        'This account has been deactivated by an administrator.',
        403,
        'ACCOUNT_INACTIVE'
      );
    }
    return { token: `mock_token_${user.id}`, user: structuredClone(user) };
  }

  async register(payload: RegisterRequest): Promise<AuthResponse> {
    await delay();
    this.users = loadPersistedUsers();
    const email = payload.email.trim().toLowerCase();
    if (!email.endsWith('um.edu.my')) {
      throw new ApiClientError(
        'Please register with a valid Universiti Malaya email address.',
        400,
        'INVALID_UM_EMAIL'
      );
    }
    if (this.users.some((u) => u.email.toLowerCase() === email)) {
      throw new ApiClientError(
        'An account with this UM email already exists.',
        409,
        'DUPLICATE_EMAIL'
      );
    }
    if (payload.password.length < 6 && payload.password !== DEFAULT_MOCK_PASSWORD) {
      throw new ApiClientError(
        'Password must be at least 6 characters long.',
        400,
        'WEAK_PASSWORD'
      );
    }
    const newUser: User = {
      id: `usr_${Date.now()}`,
      name: payload.name.trim(),
      email,
      faculty: payload.faculty,
      role: 'STUDENT',
      active: true,
      organiserStatus: 'NONE',
      interests: ['Technology', 'Arts & Culture'],
      emailNotifications: true,
      createdAt: new Date().toISOString(),
    };
    this.users.push(newUser);
    savePersistedUsers(this.users);
    return { token: `mock_token_${newUser.id}`, user: structuredClone(newUser) };
  }

  async getCurrentUser(userId: string): Promise<User> {
    await delay(80);
    const user = this.resolveUser(userId);
    if (!user) {
      throw new ApiClientError('Session expired. Please sign in again.', 401, 'UNAUTHENTICATED');
    }
    return structuredClone(user);
  }

  async updateProfile(userId: string, payload: UpdateProfileRequest): Promise<User> {
    await delay();
    this.users = loadPersistedUsers();
    const user = this.users.find((u) => u.id === userId);
    if (!user) throw new ApiClientError('Authentication required.', 401, 'UNAUTHENTICATED');
    if (typeof payload.name === 'string' && payload.name.trim()) { user.name = payload.name.trim(); }
    user.faculty = payload.faculty;
    user.interests = payload.interests;
    user.emailNotifications = payload.emailNotifications;
    savePersistedUsers(this.users);
    return structuredClone(user);
  }

  async getPublishedEvents(filters?: EventFilterParams): Promise<Event[]> {
    await delay();
    let list = [...this.events];

    if (filters?.searchQuery && filters.searchQuery.trim()) {
      const q = filters.searchQuery.trim().toLowerCase();
      list = list.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          e.organiserName.toLowerCase().includes(q) ||
          e.venue.toLowerCase().includes(q)
      );
    }

    if (filters?.category && filters.category !== 'All Categories') {
      list = list.filter((e) => e.category === filters.category);
    }

    if (filters?.venue && filters.venue !== 'All Venues') {
      list = list.filter((e) => e.venue === filters.venue);
    }

    if (filters?.sortBy === 'soonest') {
      list = [...list].sort(
        (a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime()
      );
    } else {
      list = [...list].sort((a, b) => b.popularityScore - a.popularityScore);
    }

    return structuredClone(list);
  }

  async getEventDetails(eventId: string): Promise<{ event: Event; relatedEvents: Event[] }> {
    await delay();
    const event = this.events.find((e) => e.id === eventId);
    if (!event) {
      throw new ApiClientError('Event not found.', 404, 'EVENT_NOT_FOUND');
    }
    const relatedEvents = this.events
      .filter((e) => e.id !== event.id && e.status !== 'CANCELLED')
      .slice(0, 3);
    return {
      event: structuredClone(event),
      relatedEvents: structuredClone(relatedEvents),
    };
  }

  async getRecommendations(userId?: string): Promise<RecommendationResponse> {
    await delay();
    const active = this.events.filter((e) => e.status !== 'CANCELLED');
    const user = this.resolveUser(userId);

    if (!user) {
      return {
        source: 'GUEST_FEATURED',
        items: active.slice(0, 3).map((event) => ({
          event: structuredClone(event),
          reason: 'Popular across Universiti Malaya this week',
          isAiPick: false,
        })),
      };
    }

    const reasonTemplates = [
      'Matches your interest in technology',
      'Popular among students in your faculty',
      'Similar to events you previously registered for',
    ];

    const matched = active
      .filter((e) => (user.interests ?? []).includes(e.category))
      .concat(active.filter((e) => !(user.interests ?? []).includes(e.category)))
      .slice(0, 3);

    return {
      source: 'AI',
      items: matched.map((event, idx) => ({
        event: structuredClone(event),
        reason: reasonTemplates[idx % reasonTemplates.length],
        isAiPick: true,
      })),
    };
  }

  async getEventSummary(eventId: string): Promise<EventSummaryResponse> {
    await delay(200);
    const event = this.events.find((e) => e.id === eventId);
    if (!event) {
      throw new ApiClientError('Event not found.', 404, 'EVENT_NOT_FOUND');
    }
    return {
      eventId: event.id,
      available: true,
      bullets: [
        `Hosted by ${event.organiserName} at ${event.venue}.`,
        'Open to Universiti Malaya students while capacity lasts.',
        `${Math.max(0, event.capacity - event.registeredCount)} of ${event.capacity} registration spots currently remaining.`,
      ],
    };
  }

  async registerForEvent(userId: string, eventId: string): Promise<Registration> {
    await delay();
    const user = this.resolveUser(userId);
    if (!user) {
      throw new ApiClientError('Please sign in to register for events.', 401, 'UNAUTHENTICATED');
    }
    const event = this.events.find((e) => e.id === eventId);
    if (!event) throw new ApiClientError('Event does not exist.', 404, 'EVENT_NOT_FOUND');
    if (event.status === 'CANCELLED' || event.status === 'COMPLETED') {
      throw new ApiClientError(
        'Registration is closed for this event.',
        400,
        'EVENT_CLOSED'
      );
    }
    if (event.registeredCount >= event.capacity) {
      throw new ApiClientError('This event has reached full capacity.', 409, 'EVENT_FULL');
    }
    const existing = this.registrations.find(
      (r) => r.userId === user.id && r.eventId === event.id && r.status === 'CONFIRMED'
    );
    if (existing) {
      throw new ApiClientError(
        'You are already registered for this event.',
        409,
        'DUPLICATE_REGISTRATION'
      );
    }

    event.registeredCount += 1;
    const reg: Registration = {
      id: `reg_${Date.now()}`,
      eventId: event.id,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      userFaculty: user.faculty,
      status: 'CONFIRMED',
      registeredAt: new Date().toISOString(),
      event: structuredClone(event),
    };
    this.registrations.unshift(reg);
    return structuredClone(reg);
  }

  async getMyRegistrations(userId: string): Promise<Registration[]> {
    await delay();
    return this.registrations
      .filter((r) => r.userId === userId)
      .map((r) => ({
        ...structuredClone(r),
        event: structuredClone(this.events.find((e) => e.id === r.eventId)),
      }));
  }

  async cancelRegistration(userId: string, registrationId: string): Promise<Registration> {
    await delay();
    const reg = this.registrations.find((r) => r.id === registrationId && r.userId === userId);
    if (!reg) {
      throw new ApiClientError('Registration record not found.', 404, 'REGISTRATION_NOT_FOUND');
    }
    if (reg.status === 'CANCELLED') {
      throw new ApiClientError(
        'This registration has already been cancelled.',
        400,
        'ALREADY_CANCELLED'
      );
    }

    reg.status = 'CANCELLED';
    reg.cancelledAt = new Date().toISOString();

    const event = this.events.find((e) => e.id === reg.eventId);
    if (event && event.registeredCount > 0) {
      event.registeredCount -= 1;
    }

    return { ...structuredClone(reg), event: structuredClone(event) };
  }

  async getFavourites(userId: string): Promise<Event[]> {
    await delay();
    const ids = this.favouritesByUser[userId] ?? [];
    return structuredClone(this.events.filter((e) => ids.includes(e.id)));
  }

  async toggleFavourite(
    userId: string,
    eventId: string,
    shouldFavourite: boolean
  ): Promise<boolean> {
    await delay(100);
    if (!this.resolveUser(userId)) {
      throw new ApiClientError('Please sign in to save favourites.', 401, 'UNAUTHENTICATED');
    }
    const current = new Set(this.favouritesByUser[userId] ?? []);
    if (shouldFavourite) current.add(eventId);
    else current.delete(eventId);
    this.favouritesByUser[userId] = Array.from(current);
    return shouldFavourite;
  }

  async applyAsOrganiser(
    userId: string,
    payload: ApplyOrganiserRequest
  ): Promise<OrganiserApplication> {
    await delay();
    this.users = loadPersistedUsers();
    this.applications = loadPersistedApplications();
    const user = this.users.find((u) => u.id === userId);
    if (!user) throw new ApiClientError('Authentication required.', 401, 'UNAUTHENTICATED');

    const hasPendingApp = this.applications.some(
      (a) => a.userId === user.id && a.status === 'PENDING'
    );
    if (user.organiserStatus === 'PENDING' || hasPendingApp) {
      throw new ApiClientError(
        'You already have a pending organiser application awaiting administrator review.',
        409,
        'APPLICATION_PENDING'
      );
    }

    if (user.organiserStatus === 'APPROVED' || user.role === 'ORGANISER' || user.role === 'ADMIN') {
      throw new ApiClientError(
        'Your account already holds approved organiser privileges.',
        409,
        'ALREADY_ORGANISER'
      );
    }

    const application: OrganiserApplication = {
      id: `app_${Date.now()}`,
      userId: user.id,
      applicantName: user.name,
      applicantEmail: user.email,
      applicantFaculty: user.faculty,
      organisationName: payload.organisationName.trim(),
      position: (payload.position ?? '').trim(),
      organisationType: payload.organisationType,
      purpose: (payload.purpose ?? payload.reason ?? '').trim(),
      supportingInfo: (payload.supportingInfo ?? '').trim(),
      contactInfo: payload.contactInfo?.trim() || user.email,
      documentName: (payload.documentName ?? payload.supportingDocumentUrl ?? '').trim() || 'Not attached',
      status: 'PENDING',
      submittedAt: new Date().toISOString(),
    };

    user.organiserStatus = 'PENDING';
    this.applications.unshift(application);
    savePersistedUsers(this.users);
    savePersistedApplications(this.applications);
    return structuredClone(application);
  }

  async getMyOrganiserApplication(userId: string): Promise<OrganiserApplication | null> {
    await delay(100);
    this.applications = loadPersistedApplications();
    const app = this.applications.find((a) => a.userId === userId) ?? null;
    return app ? structuredClone(app) : null;
  }

  async getOrganiserEvents(organiserId: string): Promise<Event[]> {
    await delay();
    return structuredClone(
      this.events.filter((e) => e.organiserName.toLowerCase().includes(organiserId.toLowerCase()))
    );
  }

  async createEvent(organiserId: string, payload: CreateOrUpdateEventRequest): Promise<Event> {
    await delay();
    const user = this.resolveUser(organiserId);
    if (!user || (user.role !== 'ORGANISER' && user.role !== 'ADMIN')) {
      throw new ApiClientError('Approved organiser privileges required.', 403, 'FORBIDDEN');
    }
    const created: Event = {
      id: `evt_${Date.now()}`,
      ...payload,
      organiserName: payload.organiserName ?? 'Universiti Malaya Organiser',
      status: payload.status ?? 'UPCOMING',
      tags: payload.tags ?? [],
      isFeatured: payload.isFeatured ?? false,
      registeredCount: 0,
      popularityScore: 75,
      createdAt: new Date().toISOString(),
    };
    this.events.unshift(created);
    return structuredClone(created);
  }

  async updateEvent(
    organiserId: string,
    eventId: string,
    payload: CreateOrUpdateEventRequest
  ): Promise<Event> {
    await delay();
    const user = this.resolveUser(organiserId);
    const event = this.events.find((e) => e.id === eventId);
    if (!event) throw new ApiClientError('Event not found.', 404, 'EVENT_NOT_FOUND');
    if (!user || (user.role !== 'ORGANISER' && user.role !== 'ADMIN')) {
      throw new ApiClientError('You do not have permission to edit this event.', 403, 'FORBIDDEN');
    }
    Object.assign(event, payload);
    return structuredClone(event);
  }

  async getEventParticipants(eventId: string): Promise<Registration[]> {
    await delay();
    return structuredClone(this.registrations.filter((r) => r.eventId === eventId));
  }

  async getAdminStats(): Promise<PlatformStats> {
    await delay();
    this.users = loadPersistedUsers();
    this.applications = loadPersistedApplications();
    return {
      totalUsers: this.users.length,
      totalEvents: this.events.length,
      publishedEvents: this.events.filter((e) => e.status === 'UPCOMING').length,
      totalOrganisers: this.users.filter((u) => u.role === 'ORGANISER').length,
      pendingApplications: this.applications.filter((a) => a.status === 'PENDING').length,
      totalRegistrations: this.registrations.filter((r) => r.status === 'CONFIRMED').length,
      recentActivities: [
        {
          id: 'act_1',
          actorName: 'Daniel Tan',
          action: 'submitted an organiser application for',
          targetTitle: 'UM Robotics & Automation Club',
          timestamp: '2026-12-03T14:15:00+08:00',
        },
        {
          id: 'act_2',
          actorName: 'Ho Kang Wei',
          action: 'registered for',
          targetTitle: 'Applied AI & Data Analytics Bootcamp',
          timestamp: '2026-12-01T11:20:00+08:00',
        },
      ],
    };
  }

  async getAllApplications(): Promise<OrganiserApplication[]> {
    await delay();
    this.applications = loadPersistedApplications();
    return structuredClone(this.applications);
  }

  async reviewApplication(
    adminId: string,
    applicationId: string,
    payload: ReviewApplicationRequest
  ): Promise<OrganiserApplication> {
    await delay();
    this.users = loadPersistedUsers();
    this.applications = loadPersistedApplications();
    const admin = this.users.find((u) => u.id === adminId);
    if (!admin || admin.role !== 'ADMIN') {
      throw new ApiClientError('Administrator privileges required.', 403, 'FORBIDDEN');
    }
    const app = this.applications.find((a) => a.id === applicationId);
    if (!app) throw new ApiClientError('Application not found.', 404, 'APPLICATION_NOT_FOUND');

    if (payload.decision === 'REJECTED' && !payload.rejectionReason?.trim()) {
      throw new ApiClientError(
        'Please provide a clear rejection reason.',
        400,
        'REJECTION_REASON_REQUIRED'
      );
    }

    app.status = payload.decision;
    app.rejectionReason =
      payload.decision === 'REJECTED' ? payload.rejectionReason?.trim() : undefined;
    app.reviewedAt = new Date().toISOString();
    app.reviewedBy = admin.name;

    const applicant = this.users.find((u) => u.id === app.userId);
    if (applicant) {
      applicant.organiserStatus = payload.decision;
      if (payload.decision === 'APPROVED') {
        applicant.role = 'ORGANISER';
      }
    }

    savePersistedUsers(this.users);
    savePersistedApplications(this.applications);
    return structuredClone(app);
  }

  async getAllUsers(): Promise<User[]> {
    await delay();
    this.users = loadPersistedUsers();
    return structuredClone(this.users);
  }

  async updateUserAccess(
    adminId: string,
    targetUserId: string,
    updates: { role?: User['role']; active?: boolean }
  ): Promise<User> {
    await delay();
    this.users = loadPersistedUsers();
    const admin = this.users.find((u) => u.id === adminId);
    if (!admin || admin.role !== 'ADMIN') {
      throw new ApiClientError('Administrator privileges required.', 403, 'FORBIDDEN');
    }
    const target = this.users.find((u) => u.id === targetUserId);
    if (!target) throw new ApiClientError('User not found.', 404, 'USER_NOT_FOUND');
    if (updates.role) target.role = updates.role;
    if (typeof updates.active === 'boolean') target.active = updates.active;
    savePersistedUsers(this.users);
    return structuredClone(target);
  }
}

export const mockBackend = new MockBackendStore();





