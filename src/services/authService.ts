import {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  User,
} from '../types/auth';
import {
  apiRequest,
  getMockUserIdFromToken,
  setAuthToken,
  USE_MOCK_API,
} from './apiClient';
import { mockBackend } from '../data/mockBackendStore';

export const authService = {
  /** Proposed Java Contract: POST /api/auth/login */
  async login(payload: LoginRequest): Promise<AuthResponse> {
    const result = USE_MOCK_API
      ? await mockBackend.login(payload)
      : await apiRequest<AuthResponse>('/auth/login', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
    setAuthToken(result.token);
    return result;
  },

  /** Proposed Java Contract: POST /api/auth/register */
  async register(payload: RegisterRequest): Promise<AuthResponse> {
    const result = USE_MOCK_API
      ? await mockBackend.register(payload)
      : await apiRequest<AuthResponse>('/auth/register', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
    setAuthToken(result.token);
    return result;
  },

  /** Proposed Java Contract: GET /api/auth/me */
  async getCurrentUser(): Promise<User> {
    if (USE_MOCK_API) {
      const userId = getMockUserIdFromToken() ?? '';
      return mockBackend.getCurrentUser(userId);
    }
    return apiRequest<User>('/auth/me');
  },

  /** Proposed Java Contract: PUT /api/users/profile */
  async updateProfile(payload: UpdateProfileRequest): Promise<User> {
    if (USE_MOCK_API) {
      const userId = getMockUserIdFromToken() ?? '';
      return mockBackend.updateProfile(userId, payload);
    }
    return apiRequest<User>('/users/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  logout(): void {
    setAuthToken(null);
  },
};
