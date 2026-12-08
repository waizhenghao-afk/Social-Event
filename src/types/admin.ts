import { Event, EventStatus } from './event';

export type AccountStatus = 'ACTIVE' | 'SUSPENDED';

export type ManagedUserRole = 'STUDENT' | 'ORGANISER' | 'ADMIN';

export type OrganiserApplicationDecisionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface AdminManagedUser {
  id: string;
  name: string;
  email: string;
  matricNumber?: string;
  faculty?: string;
  role: ManagedUserRole;
  organiserStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
  accountStatus: AccountStatus;
  registeredAt: string;
  suspendedAt?: string;
  suspensionReason?: string;
}

export interface AdminOrganiserApplication {
  id: string;
  userId: string;
  applicantName: string;
  matricNumber?: string;
  applicantEmail: string;
  faculty?: string;
  organisationName: string;
  organisationType?: string;
  reason: string;
  supportingInfo?: string;
  supportingDocumentName?: string;
  supportingDocumentUrl?: string;
  supportingDocumentSize?: number;
  supportingDocumentType?: string;
  status: OrganiserApplicationDecisionStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
  resubmissionCount?: number;
}

export interface AdminEventModerationItem extends Event {
  hiddenFromDiscover?: boolean;
  moderationNote?: string;
  moderatedAt?: string;
  moderatedBy?: string;
  favouriteCount?: number;
}

export type AdminActivityActionType =
  | 'ORGANISER_APPLICATION_SUBMITTED'
  | 'ORGANISER_APPLICATION_APPROVED'
  | 'ORGANISER_APPLICATION_REJECTED'
  | 'USER_SUSPENDED'
  | 'USER_REACTIVATED'
  | 'USER_ROLE_UPDATED'
  | 'EVENT_CREATED'
  | 'EVENT_UPDATED'
  | 'EVENT_CANCELLED'
  | 'EVENT_VISIBILITY_HIDDEN'
  | 'EVENT_VISIBILITY_RESTORED';

export interface AdminActivityLogItem {
  id: string;
  actionType: AdminActivityActionType;
  targetType: 'USER' | 'APPLICATION' | 'EVENT';
  targetId: string;
  targetLabel: string;
  timestamp: string;
  adminName?: string;
  description: string;
  isMockSeed: boolean;
}

export interface TrendPoint {
  label: string;
  value: number;
}

export interface CategoryDistributionItem {
  category: string;
  count: number;
  percentage: number;
}

export interface AdminDashboardStats {
  totalUsers: number;
  totalStudents: number;
  totalApprovedOrganisers: number;
  pendingOrganiserApplications: number;
  totalEvents: number;
  publishedUpcomingEvents: number;
  cancelledEvents: number;
  totalRegistrations: number;
  userGrowthTrend: TrendPoint[];
  eventCreationTrend: TrendPoint[];
  registrationTrend: TrendPoint[];
  categoryDistribution: CategoryDistributionItem[];
  recentActivities: AdminActivityLogItem[];
  isMockDataDisclaimer: string;
}

export interface EventStatusSummary {
  status: EventStatus;
  count: number;
}
