import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LoadingState } from './LoadingState';

interface ProtectedStudentRouteProps {
  children: React.ReactNode;
  pageDescription?: string;
}

export const ProtectedStudentRoute: React.FC<ProtectedStudentRouteProps> = ({
  children,
  pageDescription = 'Please sign in with your Universiti Malaya account to access student features.',
}) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <LoadingState label="Verifying your session..." />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
          reason: pageDescription,
        }}
      />
    );
  }

  return <>{children}</>;
};
