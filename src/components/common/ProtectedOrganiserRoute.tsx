import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Clock, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Navbar } from './Navbar';
import { Footer } from './Footer';

interface ProtectedOrganiserRouteProps {
  children: React.ReactNode;
}

export const ProtectedOrganiserRoute: React.FC<ProtectedOrganiserRouteProps> = ({
  children,
}) => {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [secondsRemaining, setSecondsRemaining] = useState(4);

  const isApprovedOrganiser =
    Boolean(isAuthenticated && user) &&
    user?.role === 'ORGANISER' &&
    user?.organiserStatus === 'APPROVED';

  const targetRedirect = user?.role === 'ADMIN' ? '/admin' : '/become-organiser';

  useEffect(() => {
    if (!isAuthenticated || !user || isApprovedOrganiser) return;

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
  }, [isAuthenticated, user, isApprovedOrganiser, navigate, targetRedirect]);

  if (!isAuthenticated || !user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
          reason:
            'Please sign in with an approved Universiti Malaya organiser account to access the Organiser Portal.',
        }}
      />
    );
  }

  if (isApprovedOrganiser) {
    return <>{children}</>;
  }

  let title = 'Organiser Portal Access Restricted';
  let explanation =
    'Only Universiti Malaya student clubs, societies, and residential colleges with an approved organiser application can access organiser management pages.';
  let primaryCtaLabel = 'Apply as an Organiser';

  if (user.role === 'ADMIN') {
    title = 'Separate Administrator Privileges';
    explanation =
      'Your account is signed in with Administrator privileges. Platform administrators review organiser applications and manage platform access in the Administration Console rather than creating club events.';
    primaryCtaLabel = 'Go to Administration Console';
  } else if (user.organiserStatus === 'PENDING') {
    title = 'Organiser Application Pending Review';
    explanation =
      'Your organiser application is currently awaiting manual verification by a HappenU administrator. Organiser dashboard and event creation tools remain locked until your application status is APPROVED.';
    primaryCtaLabel = 'View Application Status';
  } else if (user.organiserStatus === 'REJECTED') {
    title = 'Organiser Application Not Approved';
    explanation =
      'Your previous organiser application was not approved, so organiser management features are currently unavailable. Review the feedback on your application page before submitting an updated request.';
    primaryCtaLabel = 'Review Application Feedback';
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7]">
      <Navbar revealOnScroll={false} />
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-16 sm:px-6">
        <div className="surface-matte w-full rounded-[28px] p-8 sm:p-10">
          <div className="surface-titanium-well inline-flex h-12 w-12 items-center justify-center rounded-2xl text-amber-600 dark:text-amber-400">
            {user.organiserStatus === 'PENDING' ? (
              <Clock className="h-5 w-5" />
            ) : user.role === 'ADMIN' ? (
              <ShieldAlert className="h-5 w-5" />
            ) : (
              <AlertCircle className="h-5 w-5" />
            )}
          </div>

          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
            Access Control
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
            {title}
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
            {explanation}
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
              <span>{primaryCtaLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/discover"
              className="surface-titanium inline-flex items-center justify-center rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 dark:text-[#F5F5F7]"
            >
              Back to Discover
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};
