import { Event } from '../types/event';
import { apiRequest, getMockUserIdFromToken, USE_MOCK_API } from './apiClient';
import { mockBackend } from '../data/mockBackendStore';

export const favouriteService = {
  /** Proposed Java Contract: GET /api/favourites */
  async getFavourites(): Promise<Event[]> {
    if (USE_MOCK_API) {
      return mockBackend.getFavourites(getMockUserIdFromToken() ?? '');
    }
    return apiRequest<Event[]>('/favourites');
  },

  /** Proposed Java Contract: POST /api/favourites/:eventId */
  async addFavourite(eventId: string): Promise<void> {
    if (USE_MOCK_API) {
      await mockBackend.toggleFavourite(getMockUserIdFromToken() ?? '', eventId, true);
      return;
    }
    await apiRequest(`/favourites/${eventId}`, { method: 'POST', body: JSON.stringify({}) });
  },

  /** Proposed Java Contract: DELETE /api/favourites/:eventId */
  async removeFavourite(eventId: string): Promise<void> {
    if (USE_MOCK_API) {
      await mockBackend.toggleFavourite(getMockUserIdFromToken() ?? '', eventId, false);
      return;
    }
    await apiRequest(`/favourites/${eventId}`, { method: 'DELETE' });
  },
};
