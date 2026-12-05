import { EventSummaryResponse } from '../types/ai';
import { apiRequest, USE_MOCK_API } from './apiClient';
import { mockBackend } from '../data/mockBackendStore';

export const aiService = {
  /** Proposed Java Contract: GET /api/ai/events/:id/summary */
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
};
