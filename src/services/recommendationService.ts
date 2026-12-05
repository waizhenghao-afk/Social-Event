import { RecommendationResponse } from '../types/ai';
import { apiRequest, getMockUserIdFromToken, USE_MOCK_API } from './apiClient';
import { mockBackend } from '../data/mockBackendStore';

export const recommendationService = {
  /** Proposed Java Contract: GET /api/recommendations (AI + Java fallback) */
  async getRecommendations(): Promise<RecommendationResponse> {
    if (USE_MOCK_API) {
      return mockBackend.getRecommendations(getMockUserIdFromToken());
    }
    return apiRequest<RecommendationResponse>('/recommendations');
  },
};
