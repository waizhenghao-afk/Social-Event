export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface ApiErrorPayload {
  success: false;
  errorCode?: string;
  message: string;
}

export interface PlatformActivity {
  id: string;
  actorName: string;
  action: string;
  targetTitle: string;
  timestamp: string;
}

export interface PlatformStats {
  totalUsers: number;
  totalEvents: number;
  publishedEvents: number;
  totalOrganisers: number;
  pendingApplications: number;
  totalRegistrations: number;
  recentActivities: PlatformActivity[];
}
