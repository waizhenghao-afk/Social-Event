import { Event } from './event';

export type RegistrationStatus = 'CONFIRMED' | 'CANCELLED' | 'ATTENDED' | 'WAITLISTED';

export interface Registration {
  id: string;
  eventId: string;
  event?: Event;
  eventTitle?: string;
  eventDate?: string;
  eventVenue?: string;
  eventCategory?: string;
  eventImageUrl?: string;
  userId: string;
  userName: string;
  userEmail: string;
  matricNumber?: string;
  userMatricNumber?: string;
  userFaculty?: string;
  status: RegistrationStatus;
  registeredAt: string;
  checkedInAt?: string;
  cancelledAt?: string;
  meritEligible?: boolean;
}
