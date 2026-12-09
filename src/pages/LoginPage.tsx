import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Info,
  Lock,
  Mail,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_MOCK_PASSWORD } from '../data/mockData';

interface AuthLocationState {
  from?: string;
  reason?: string;
}

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = (location.state as AuthLocationState | null) ?? null;
  const redirectTo = locationState?.from ?? '/discover';
  const authReason = locationState?.reason;

  const [email, setEmail] = useState('kangwei@siswa.um.edu.my');
  const [password, setPassword] = useState(DEFAULT_MOCK_PASSWORD);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSignIn = async (targetEmail: string, targetPassword: string) => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await login({ email: targetEmail, password: targetPassword });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please check your credentials.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSignIn(email, password);
  };

  return (
    <div className="min-h-[82vh] bg-[#FAF9F6] px-4 py-12 text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md">
        <div className="mb-4 flex items-center justify-between">
          <Link
            to="/discover"
            className="surface-titanium inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Discover</span>
          </Link>
        </div>

        <div className="rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-[0_18px_44px_rgba(15,23,42,0.07)] dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029] dark:shadow-[0_24px_54px_rgba(0,0,0,0.55)]">
          <div className="liquid-glass rounded-[27px] border-0 p-7 sm:p-9">
            <div className="mb-4">
              <img
                src="/branding/happenu-logo-light.svg"
                alt="HappenU"
                className="h-7 w-auto select-none dark:hidden"
              />
              <img
                src="/branding/happenu-logo-dark.svg"
                alt="HappenU"
                className="hidden h-7 w-auto select-none dark:block"
              />
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4DAE3] bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:border-[#2C3444] dark:bg-[#151921] dark:text-[#34D399]">
              <span>Universiti Malaya</span>
            </div>

            <h1 className="mt-4 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-3xl">
              Sign in to HappenU
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF] sm:text-sm">
              Access your student event registrations, saved favourites, and organiser portal.
            </p>

            {authReason && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#15803D]/25 bg-[#E3ECE6]/85 p-3.5 text-xs leading-relaxed text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#F5F5F7]"
              >
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#34D399]" />
                <span>{authReason}</span>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Universiti Malaya Email
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#6E6E73]" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="matric@siswa.um.edu.my"
                    className="input-titanium w-full rounded-xl py-2.5 pl-10 pr-3.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#6E6E73]" />
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-titanium w-full rounded-xl py-2.5 pl-10 pr-3.5 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#15803D] px-5 py-3 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
              >
                <span>{isSubmitting ? 'Signing In...' : 'Sign In'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </form>

            {/* Quick Demo Account Switcher for Mock Mode */}
            <div className="mt-6 border-t border-[#E5E5EA] pt-5 dark:border-[#272E3B]">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                <Sparkles className="h-3 w-3 text-[#15803D] dark:text-[#34D399]" />
                <span>Quick Demo Sign-In (Mock Mode)</span>
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    void handleSignIn('kangwei@siswa.um.edu.my', DEFAULT_MOCK_PASSWORD)
                  }
                  className="surface-titanium rounded-xl px-3 py-2 text-left text-xs transition hover:border-[#15803D]/45 dark:hover:border-[#34D399]/45"
                >
                  <span className="block font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Ho Kang Wei
                  </span>
                  <span className="text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                    Student Role
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    void handleSignIn('pekom@siswa.um.edu.my', DEFAULT_MOCK_PASSWORD)
                  }
                  className="surface-titanium rounded-xl px-3 py-2 text-left text-xs transition hover:border-[#15803D]/45 dark:hover:border-[#34D399]/45"
                >
                  <span className="block font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    PEKOM UM Events Desk
                  </span>
                  <span className="text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                    Approved Organiser
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    void handleSignIn('admin.hep@um.edu.my', DEFAULT_MOCK_PASSWORD)
                  }
                  className="surface-titanium rounded-xl px-3 py-2 text-left text-xs transition hover:border-[#15803D]/45 dark:hover:border-[#34D399]/45"
                >
                  <span className="block font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Dr. Lim Wei Ming
                  </span>
                  <span className="text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                    Platform Admin
                  </span>
                </button>
              </div>
            </div>

            <p className="mt-6 text-center text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
              New to HappenU?{' '}
              <Link
                to="/register"
                state={{ from: redirectTo, reason: authReason }}
                className="font-semibold text-[#15803D] hover:underline dark:text-[#34D399]"
              >
                Create a UM student account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

