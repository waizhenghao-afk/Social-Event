export type UserRole = 'GUEST' | 'STUDENT' | 'ORGANISER' | 'ADMIN';

export type OrganiserApplicationStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';

export interface User {
  id: string;
  name: string;
  email: string;
  matricNumber?: string;
  faculty?: string;
  role: UserRole;
  organiserStatus?: OrganiserApplicationStatus;
  active?: boolean;
  emailNotifications?: boolean;
  interests?: string[];
  avatarUrl?: string;
  createdAt?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  matricNumber?: string;
  faculty?: string;
  interests?: string[];
}

export interface UpdateProfileRequest {
  name?: string;
  faculty?: string;
  matricNumber?: string;
  interests?: string[];
  emailNotifications?: boolean;
  avatarUrl?: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}
