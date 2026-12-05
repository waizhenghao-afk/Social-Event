import { FeaturedHeroEvent } from '../types/event';

/**
 * Curated Universiti Malaya featured hero items for the Discover showcase.
 * Structured to mirror a future Java REST API featured-events payload.
 */
export const FEATURED_HERO_EVENTS: FeaturedHeroEvent[] = [
  {
    id: 'evt_01',
    title: 'UM Hackathon 2026: Smart Campus Edition',
    shortDescription:
      '24-hour software & AI prototyping sprint at FSKTM solving Pantai Valley mobility and campus life challenges.',
    category: 'Technology',
    imageUrl:
      'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1200&q=80',
    startDateTime: '2026-12-05T14:00:00+08:00',
    venue: 'FSKTM',
    organiserName: 'PEKOM UM (Computer Science Society)',
    popularityScore: 98,
    registeredCount: 108,
    capacity: 120,
    status: 'UPCOMING',
    isFeatured: true,
    displayPriority: 1,
  },
  {
    id: 'evt_02',
    title: 'UM Cultural Night: Harmoni Pantai Valley',
    shortDescription:
      'Traditional gamelan, contemporary dance, and theatrical performances curated across UM residential colleges.',
    category: 'Arts & Culture',
    imageUrl:
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80',
    startDateTime: '2026-12-05T20:00:00+08:00',
    venue: 'Dewan Tunku Canselor',
    organiserName: 'UM Cultural Centre & KESUM',
    popularityScore: 94,
    registeredCount: 445,
    capacity: 600,
    status: 'UPCOMING',
    isFeatured: true,
    displayPriority: 2,
  },
  {
    id: 'evt_03',
    title: 'Tech & Graduate Career Clinic 2026',
    shortDescription:
      '1-on-1 CV reviews, mock technical interviews, and graduate networking with engineering & data leads.',
    category: 'Career',
    imageUrl:
      'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1200&q=80',
    startDateTime: '2026-12-08T10:00:00+08:00',
    venue: 'Kompleks Perdanasiswa',
    organiserName: 'UM Career & Counselling Centre',
    popularityScore: 91,
    registeredCount: 126,
    capacity: 150,
    status: 'UPCOMING',
    isFeatured: true,
    displayPriority: 3,
  },
  {
    id: 'evt_04',
    title: 'Applied AI & Data Analytics Bootcamp',
    shortDescription:
      'Hands-on Python data pipelines, visual analytics, and reproducible research workflows at UM Main Library.',
    category: 'Workshop',
    imageUrl:
      'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80',
    startDateTime: '2026-12-07T09:30:00+08:00',
    venue: 'UM Main Library',
    organiserName: 'UM Data Science Club',
    popularityScore: 95,
    registeredCount: 66,
    capacity: 80,
    status: 'UPCOMING',
    isFeatured: true,
    displayPriority: 4,
  },
  {
    id: 'evt_06',
    title: 'UM Inter-College Athletics & Futsal Championship',
    shortDescription:
      'SUKMUM preliminaries uniting all 12 residential colleges for track relays, futsal, and badminton qualifiers.',
    category: 'Sports',
    imageUrl:
      'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80',
    startDateTime: '2026-12-06T08:00:00+08:00',
    venue: 'UM Arena',
    organiserName: 'UM Sports Centre & Majlis Sukan Kolej',
    popularityScore: 93,
    registeredCount: 260,
    capacity: 300,
    status: 'UPCOMING',
    isFeatured: true,
    displayPriority: 5,
  },
];
