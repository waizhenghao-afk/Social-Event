export type EventStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'PUBLISHED'
  | 'UPCOMING'
  | 'ONGOING'
  | 'FULL'
  | 'COMPLETED'
  | 'CANCELLED';

export type EventDateFilter =
  | 'all'
  | 'today'
  | 'this-week'
  | 'this-month'
  | 'upcoming';

export type EventSortOption =
  | 'recommended'
  | 'soonest'
  | 'recently-added'
  | 'most-popular';

export type EventCoordinateSource =
  | 'EVENT_EXPLICIT'
  | 'VERIFIED_CAMPUS_LANDMARK'
  | 'DEMO_CAMPUS_APPROXIMATE';

export interface EventAgendaItem {
  time: string;
  title: string;
  speakerOrNote?: string;
}

export interface Event {
  id: string;
  title: string;
  description: string;
  shortDescription?: string;
  fullDescription?: string[];
  category: string;
  imageUrl: string;
  isPoster?: boolean;
  meritProvided?: boolean;
  featuredOnGlobe?: boolean;
  registrationEnabled?: boolean;
  cancellationPolicy?: string;
  startDateTime: string;
  endDateTime: string;
  venue: string;
  venueLocationDetail?: string;
  latitude?: number;
  longitude?: number;
  coordinateSource?: EventCoordinateSource;
  organiserId?: string;
  organiserName: string;
  societyName?: string;
  organiserDescription?: string;
  organiserContactEmail?: string;
  capacity: number;
  registeredCount: number;
  registrationDeadline?: string;
  cancellationDeadline?: string;
  status: EventStatus;
  popularityScore: number;
  createdAt: string;
  isRecommended?: boolean;
  isFeatured?: boolean;
  tags?: string[];
  agenda?: EventAgendaItem[];
  moderationReason?: string;
  moderatedBy?: string;
  moderatedAt?: string;
}

export interface FeaturedHeroEvent {
  id: string;
  title: string;
  shortDescription: string;
  category: string;
  imageUrl: string;
  startDateTime: string;
  venue: string;
  organiserName: string;
  popularityScore: number;
  registeredCount: number;
  capacity: number;
  status: EventStatus;
  isFeatured: boolean;
  displayPriority: number;
}

export interface EventFilterParams {
  searchQuery?: string;
  category?: string;
  dateFilter?: EventDateFilter;
  venue?: string;
  sortBy?: EventSortOption;
}

export interface DiscoverBrowseState {
  scrollY: number;
  searchQuery: string;
  selectedCategory: string;
  selectedDate: EventDateFilter;
  selectedVenue: string;
  selectedSort: EventSortOption;
}

export interface PaginatedEventsResponse {
  content: Event[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
}

export interface CreateOrUpdateEventRequest {
  title: string;
  description: string;
  shortDescription?: string;
  fullDescription?: string[];
  category: Event['category'];
  venue: string;
  venueLocationDetail?: string;
  latitude?: number;
  longitude?: number;
  startDateTime: string;
  endDateTime: string;
  capacity: number;
  registrationEnabled?: boolean;
  cancellationPolicy?: string;
  imageUrl: string;
  isPoster?: boolean;
  meritProvided?: boolean;
  featuredOnGlobe?: boolean;
  organiserName?: string;
  organiserId?: string;
  societyName?: string;
  tags?: string[];
  status?: EventStatus;
  isFeatured?: boolean;
  isPopular?: boolean;
  registrationDeadline?: string;
  cancellationDeadline?: string;
}
