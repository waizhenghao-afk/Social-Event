import { Event } from './event';

export interface RecommendationItem {
  event: Event;
  reason: string;
  isAiPick: boolean;
}

export interface RecommendationResponse {
  source: 'AI' | 'FALLBACK' | 'GUEST_FEATURED';
  items: RecommendationItem[];
}

export interface EventSummaryResponse {
  eventId: string;
  bullets: string[];
  available: boolean;
  fallbackMessage?: string;
}

/**
- Structured JSON contract for the "Event at a Glance" summary section.
- Backed by curated mock data in Stage 3 and ready for future Java REST API responses.
 */
export interface EventAtAGlanceSummary {
  eventId: string;
  available: boolean;
  conciseSummary: string;
  highlights: string[];
  whoShouldAttend: string;
  keyTakeaways: string[];
  source?: 'MOCK_CURATED' | 'BACKEND_AI';
  fallbackMessage?: string;
}
