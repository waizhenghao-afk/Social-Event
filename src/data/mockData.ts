import { User } from '../types/auth';
import { Event } from '../types/event';
import { Registration } from '../types/registration';
import { OrganiserApplication } from '../types/organiser';

export const DEFAULT_MOCK_PASSWORD = 'Password123!';

export const UM_VENUES = [
  'All UM Venues',
  'FSKTM Auditorium',
  'Dewan Tunku Canselor (DTC)',
  'Kompleks Perdanasiswa',
  'Dewan Kuliah A',
  'UM Sports Complex',
  'Panggung Eksperimen',
  'Kolej Kediaman Ke-8 (KK8)',
] as const;

export const MOCK_USERS: User[] = [
  {
    id: 'usr_01',
    name: 'Ho Kang Wei',
    email: 'kangwei@siswa.um.edu.my',
    matricNumber: 'U2401882',
    faculty: 'Faculty of Computer Science & Information Technology (FSKTM)',
    role: 'STUDENT',
    active: true,
    organiserStatus: 'NONE',
    interests: ['Technology', 'Career', 'Academic'],
    emailNotifications: true,
    createdAt: '2026-10-01T08:00:00Z',
  },
  {
    id: 'usr_02',
    name: 'PEKOM UM Events Desk',
    email: 'pekom@siswa.um.edu.my',
    matricNumber: 'U2304419',
    faculty: 'Faculty of Computer Science & Information Technology (FSKTM)',
    role: 'ORGANISER',
    active: true,
    organiserStatus: 'APPROVED',
    interests: ['Technology', 'Community'],
    emailNotifications: true,
    createdAt: '2026-09-15T09:30:00Z',
  },
  {
    id: 'usr_03',
    name: 'Dr. Lim Wei Ming',
    email: 'admin.hep@um.edu.my',
    faculty: 'Student Affairs Division (HEP)',
    role: 'ADMIN',
    active: true,
    organiserStatus: 'APPROVED',
    interests: ['Academic', 'Cultural', 'Community'],
    emailNotifications: true,
    createdAt: '2026-08-01T08:00:00Z',
  },
];

export const MOCK_EVENTS: Event[] = [
  {
    id: 'evt_01',
    title: 'UM Hackathon 2026: Smart Campus Innovation',
    description:
      'A 24-hour flagship software engineering sprint hosted at FSKTM. Form teams of up to four students to build practical digital solutions for Universiti Malaya campus life, mentored by engineering leads and faculty advisors.',
    category: 'Technology',
    societyName: 'PEKOM (Computer Science Society)',
    organiserName: 'PEKOM (Computer Science Society)',
    startDateTime: '2026-12-14T14:00:00+08:00',
    endDateTime: '2026-12-14T17:00:00+08:00',
    organiserId: 'usr_02',
    venue: 'FSKTM Auditorium',
    registrationDeadline: '2026-12-12T23:59:00+08:00',
    cancellationDeadline: '2026-12-13T12:00:00+08:00',
    capacity: 60,
    registeredCount: 48,
    status: 'PUBLISHED',
    imageUrl:
      'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
    isPoster: false,
    meritProvided: true,
    featuredOnGlobe: true,
    popularityScore: 98,
    createdAt: '2026-11-20T10:00:00+08:00',
  },
  {
    id: 'evt_02',
    title: 'UM Cultural Night: Harmoni Kampus',
    description:
      'An evening celebrating Universiti Malayaâ€™s multicultural heritage through traditional dance, acoustic ensembles, and theatrical performances curated by student cultural troupes at Dewan Tunku Canselor.',
    category: 'Cultural',
    societyName: 'UM Student Union (UMSU)',
    organiserName: 'UM Student Union (UMSU)',
    startDateTime: '2026-12-20T20:00:00+08:00',
    endDateTime: '2026-12-20T23:00:00+08:00',
    organiserId: 'usr_02',
    venue: 'Dewan Tunku Canselor (DTC)',
    registrationDeadline: '2026-12-19T18:00:00+08:00',
    cancellationDeadline: '2026-12-19T12:00:00+08:00',
    capacity: 150,
    registeredCount: 126,
    status: 'PUBLISHED',
    imageUrl:
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80',
    isPoster: false,
    meritProvided: true,
    featuredOnGlobe: true,
    popularityScore: 95,
    createdAt: '2026-11-22T14:00:00+08:00',
  },
  {
    id: 'evt_03',
    title: 'Tech Career Clinic & Resume Review',
    description:
      'One-on-one portfolio critiques, technical interview preparation, and internship Q&A sessions with alumni engineers and campus recruiters at Kompleks Perdanasiswa.',
    category: 'Career',
    societyName: 'UM Career & Alumni Club',
    organiserName: 'UM Career & Alumni Club',
    startDateTime: '2026-12-17T10:00:00+08:00',
    endDateTime: '2026-12-17T16:00:00+08:00',
    organiserId: 'usr_02',
    venue: 'Kompleks Perdanasiswa',
    registrationDeadline: '2026-12-16T17:00:00+08:00',
    cancellationDeadline: '2026-12-16T12:00:00+08:00',
    capacity: 80,
    registeredCount: 56,
    status: 'PUBLISHED',
    imageUrl:
      'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1200&q=80',
    isPoster: false,
    meritProvided: true,
    featuredOnGlobe: true,
    popularityScore: 90,
    createdAt: '2026-11-25T09:00:00+08:00',
  },
  {
    id: 'evt_04',
    title: 'AI & Data Science Applied Bootcamp',
    description:
      'Hands-on workshop covering data pipelines, feature engineering, and model evaluation using real public datasets.',
    category: 'Technology',
    societyName: 'UM Data Analytics Society',
    organiserName: 'UM Data Analytics Society',
    startDateTime: '2026-12-12T09:30:00+08:00',
    endDateTime: '2026-12-12T16:30:00+08:00',
    organiserId: 'usr_02',
    venue: 'FSKTM Auditorium',
    registrationDeadline: '2026-12-11T20:00:00+08:00',
    cancellationDeadline: '2026-12-11T12:00:00+08:00',
    capacity: 50,
    registeredCount: 36,
    status: 'PUBLISHED',
    imageUrl:
      'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1200&q=80',
    isPoster: false,
    meritProvided: true,
    popularityScore: 88,
    createdAt: '2026-11-26T11:00:00+08:00',
  },
];

export const MOCK_REGISTRATIONS: Registration[] = [
  {
    id: 'reg_101',
    eventId: 'evt_04',
    userId: 'usr_01',
    userName: 'Ho Kang Wei',
    userEmail: 'kangwei@siswa.um.edu.my',
    userFaculty: 'Faculty of Computer Science & Information Technology (FSKTM)',
    status: 'CONFIRMED',
    registeredAt: '2026-12-01T11:20:00+08:00',
  },
];

export const MOCK_APPLICATIONS: OrganiserApplication[] = [
  {
    id: 'app_201',
    userId: 'usr_04',
    applicantName: 'Daniel Tan',
    applicantEmail: 'danieltan@siswa.um.edu.my',
    applicantFaculty: 'Faculty of Engineering',
    organisationName: 'UM Robotics & Automation Club',
    position: 'Vice President',
    organisationType: 'Student Club',
    purpose: 'Publish weekly hardware workshops, maker clinics, and inter-varsity competition briefings.',
    supportingInfo: 'Registered under HEP student society directory (Ref: HEP/CLUB/2026-089).',
    documentName: 'UM_Robotics_HEP_Endorsement_2026.pdf',
    status: 'PENDING',
    submittedAt: '2026-12-03T14:15:00+08:00',
  },
];



