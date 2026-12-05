import React, { createContext, useContext, useEffect, useState } from 'react';
import { LoginRequest, RegisterRequest, UpdateProfileRequest, User } from '../types/auth';
import { authService } from '../services/authService';
import { getAuthToken } from '../services/apiClient';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isOrganiser: boolean;
  isAdmin: boolean;
  login: (payload: LoginRequest) => Promise<User>;
  register: (payload: RegisterRequest) => Promise<User>;
  updateProfile: (payload: UpdateProfileRequest) => Promise<User>;
  refreshUser: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(getAuthToken()));

  const refreshUser = async () => {
    if (!getAuthToken()) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const current = await authService.getCurrentUser();
      setUser(current);
    } catch {
      authService.logout();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void refreshUser();
  }, []);

  const login = async (payload: LoginRequest) => {
    const res = await authService.login(payload);
    setUser(res.user);
    return res.user;
  };

  const register = async (payload: RegisterRequest) => {
    const res = await authService.register(payload);
    setUser(res.user);
    return res.user;
  };

  const updateProfile = async (payload: UpdateProfileRequest) => {
    const updated = await authService.updateProfile(payload);
    setUser(updated);
    return updated;
  };

  const logout = () => {
    authService.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        isOrganiser: user?.role === 'ORGANISER' || user?.role === 'ADMIN',
        isAdmin: user?.role === 'ADMIN',
        login,
        register,
        updateProfile,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
