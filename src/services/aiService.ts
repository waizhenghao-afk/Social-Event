import { EventSummaryResponse } from '../types/ai';
import { apiRequest, USE_MOCK_API } from './apiClient';
import { mockBackend } from '../data/mockBackendStore';

export interface ParsedAnnouncementResponse {
  feature: string;
  aiGenerated: boolean;
  fallbackUsed: boolean;
  notice: string;
  parsedEvent: {
    title: string;
    description: string;
    category: string;
    communityIntent: string;
    eventDate: string;
    startTime: string;
    endTime: string;
    venue: string;
    capacity: number;
    registrationDeadline: string;
    targetAudience: string;
    registrationInfo: string;
  };
}

export interface EventSafetyScanResponse {
  feature: string;
  eventId: string;
  riskLevel: 'SAFE' | 'CAUTION' | 'HIGH_RISK';
  explanation: string;
  aiGenerated: boolean;
  fallbackUsed: boolean;
  notice: string;
}

export interface AIResultResponse {
  feature: string;
  content: string;
  aiGenerated: boolean;
  fallbackUsed: boolean;
  notice: string;
}

export const aiService = {
  /** Java Contract: GET /api/ai/events/:id/summary */
  async getEventSummary(eventId: string): Promise<EventSummaryResponse> {
    try {
      if (USE_MOCK_API) {
        return await mockBackend.getEventSummary(eventId);
      }
      return await apiRequest<EventSummaryResponse>(`/ai/events/${eventId}/summary`);
    } catch {
      return {
        eventId,
        bullets: [],
        available: false,
        fallbackMessage: 'AI summary is temporarily unavailable. Full event details are shown below.',
      };
    }
  },

  /** Stage-2 Java Contract: POST /api/ai/parse-announcement (WhatsApp / BM / Manglish Magic Parser) */
  async parseAnnouncement(rawText: string): Promise<ParsedAnnouncementResponse> {
    return apiRequest<ParsedAnnouncementResponse>('/ai/parse-announcement', {
      method: 'POST',
      body: JSON.stringify({ rawText }),
    });
  },

  /** Stage-2 Java Contract: POST /api/events/:id/ai-safety (AI Scam & Safety Shield) */
  async scanEventSafety(eventId: string): Promise<EventSafetyScanResponse> {
    return apiRequest<EventSafetyScanResponse>(`/events/${eventId}/ai-safety`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  /** Stage-2 Java Contract: POST /api/ai/classify-event (ILMU AI Category Classifier) */
  async classifyEvent(title: string, description: string): Promise<AIResultResponse> {
    return apiRequest<AIResultResponse>('/ai/classify-event', {
      method: 'POST',
      body: JSON.stringify({ title, description }),
    });
  },

  /** Stage-2 Java Contract: POST /api/ai/impact-report (ILMU AI SDG 4/10/11 Impact Report) */
  async generateImpactReport(): Promise<AIResultResponse> {
    return apiRequest<AIResultResponse>('/ai/impact-report', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  /** Stage-2 Java Contract: POST /api/admin/organiser-applications/:id/ai-assess (ILMU AI Organiser Assessor) */
  async assessOrganiserApplication(applicationId: string): Promise<AIResultResponse> {
    return apiRequest<AIResultResponse>(
      `/admin/organiser-applications/${encodeURIComponent(applicationId)}/ai-assess`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    );
  },
};
