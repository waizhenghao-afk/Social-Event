import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Navbar } from './Navbar';
import { Footer } from './Footer';

interface ProtectedAdminRouteProps {
  children: React.ReactNode;
}

export const ProtectedAdminRoute: React.FC<ProtectedAdminRouteProps> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [secondsRemaining, setSecondsRemaining] = useState(4);

  const isVerifiedAdmin = Boolean(isAuthenticated && user) && user?.role === 'ADMIN';
  const targetRedirect =
    user?.role === 'ORGANISER' && user?.organiserStatus === 'APPROVED'
      ? '/organiser/dashboard'
      : '/discover';

  useEffect(() => {
    if (!isAuthenticated || !user || isVerifiedAdmin) return;

    const timer = window.setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          navigate(targetRedirect, { replace: true });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isAuthenticated, user, isVerifiedAdmin, navigate, targetRedirect]);

  if (!isAuthenticated || !user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
          reason:
            'Please sign in with an authorised HappenU Administrator account to access the Administration Console.',
        }}
      />
    );
  }

  if (isVerifiedAdmin) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7]">
      <Navbar revealOnScroll={false} />
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-16 sm:px-6">
        <div className="surface-matte w-full rounded-[28px] p-8 sm:p-10">
          <div className="surface-titanium-well inline-flex h-12 w-12 items-center justify-center rounded-2xl text-rose-600 dark:text-rose-400">
            <ShieldAlert className="h-5 w-5" />
          </div>

          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
            Administrator Access Required
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
            Administration Console Restricted
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
            Your account (<span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">{user.role}</span>) does not hold platform administrator privileges. Only verified Universiti Malaya HappenU administrators can review organiser applications, manage user accounts, or moderate platform events.
          </p>

          <div className="mt-5 rounded-2xl border border-[#E5E5EA] bg-[#F2F4F7]/80 px-4 py-3 text-xs text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#9CA3AF]">
            Redirecting you automatically in{' '}
            <span className="font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
              {secondsRemaining}s
            </span>
            ...
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to={targetRedirect}
              className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
            >
              <span>
                {targetRedirect === '/organiser/dashboard'
                  ? 'Go to Organiser Portal'
                  : 'Back to Discover'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/"
              className="surface-titanium inline-flex items-center justify-center rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 dark:text-[#F5F5F7]"
            >
              Return Home
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};
