import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  LogIn,
  Ticket,
  UserPlus,
  Users,
} from 'lucide-react';
import { Event } from '../../types/event';
import { Registration } from '../../types/registration';

export type DerivedRegistrationState =
  | 'NOT_REGISTERED'
  | 'JUST_REGISTERED'
  | 'ALREADY_REGISTERED'
  | 'REGISTRATION_FULL'
  | 'EVENT_CANCELLED'
  | 'REGISTRATION_CLOSED';

interface EventRegistrationCardProps {
  event: Event;
  isAuthenticated: boolean;
  userName?: string;
  registration: Registration | null;
  justRegistered: boolean;
  isSubmitting: boolean;
  errorMessage: string | null;
  onRegister: () => void;
}

function formatDeadline(isoString?: string): string | null {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function deriveRegistrationState(
  event: Event,
  registration: Registration | null,
  justRegistered: boolean
): DerivedRegistrationState {
  if (event.status === 'CANCELLED') {
    return 'EVENT_CANCELLED';
  }

  if (justRegistered && registration) {
    return 'JUST_REGISTERED';
  }

  if (registration && registration.status === 'CONFIRMED') {
    return 'ALREADY_REGISTERED';
  }

  if (event.status === 'COMPLETED') {
    return 'REGISTRATION_CLOSED';
  }

  if (event.registrationDeadline) {
    const deadlineMs = new Date(event.registrationDeadline).getTime();
    if (!Number.isNaN(deadlineMs) && Date.now() > deadlineMs) {
      return 'REGISTRATION_CLOSED';
    }
  }

  const spotsLeft = Math.max(0, event.capacity - event.registeredCount);
  if (event.status === 'FULL' || spotsLeft === 0) {
    return 'REGISTRATION_FULL';
  }

  return 'NOT_REGISTERED';
}

export const EventRegistrationCard: React.FC<EventRegistrationCardProps> = ({
  event,
  isAuthenticated,
  userName,
  registration,
  justRegistered,
  isSubmitting,
  errorMessage,
  onRegister,
}) => {
  const state = deriveRegistrationState(event, registration, justRegistered);
  const spotsLeft = Math.max(0, event.capacity - event.registeredCount);
  const fillPercentage =
    event.capacity > 0
      ? Math.min(100, Math.round((event.registeredCount / event.capacity) * 100))
      : 0;
  const formattedDeadline = formatDeadline(event.registrationDeadline);

  const statusBadge = (() => {
    switch (state) {
      case 'JUST_REGISTERED':
      case 'ALREADY_REGISTERED':
        return {
          label: 'Registered',
          classes:
            'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]',
        };
      case 'EVENT_CANCELLED':
        return {
          label: 'Event Cancelled',
          classes:
            'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
        };
      case 'REGISTRATION_FULL':
        return {
          label: 'Registration Full',
          classes:
            'border-[#D4DAE3] bg-neutral-100 text-[#1D1D1F] dark:border-white/15 dark:bg-white/10 dark:text-[#F5F5F7]',
        };
      case 'REGISTRATION_CLOSED':
        return {
          label: 'Registration Closed',
          classes:
            'border-[#D4DAE3] bg-[#F0F1F0] text-[#6E6E73] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#9CA3AF]',
        };
      case 'NOT_REGISTERED':
      default:
        return {
          label: 'Open for Registration',
          classes:
            'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]',
        };
    }
  })();

  return (
    <aside
      aria-labelledby="registration-card-heading"
      className="rounded-[26px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-[0_16px_40px_rgba(15,23,42,0.07),0_3px_8px_rgba(15,23,42,0.035)] dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029] dark:shadow-[0_20px_48px_rgba(0,0,0,0.55)]"
    >
      <div className="liquid-glass rounded-[25px] border-0 p-6">
        {/* Header & Status Pill */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
            <h2
              id="registration-card-heading"
              className="font-display text-lg font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]"
            >
              Registration
            </h2>
          </div>

          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge.classes}`}
          >
            {statusBadge.label}
          </span>
        </div>

        {/* Capacity & Available Slots */}
        {state !== 'EVENT_CANCELLED' && (
          <div className="mt-5 rounded-2xl border border-[#E5E5EA] bg-white/80 p-4 dark:border-[#272E3B] dark:bg-[#141820]/80">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                <Users className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                <span>Available Slots</span>
              </span>
              <span className="font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                {spotsLeft} of {event.capacity} left
              </span>
            </div>

            {/* Subtle Capacity Progress Track */}
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E5E5EA] dark:bg-[#272E3B]">
              <div
                style={{ width: `${fillPercentage}%` }}
                className={`h-full rounded-full transition-all duration-300 ${
                  state === 'REGISTRATION_FULL'
                    ? 'bg-[#6E6E73] dark:bg-[#9CA3AF]'
                    : 'bg-[#15803D] dark:bg-[#10B981]'
                }`}
              />
            </div>

            <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums text-[#6E6E73] dark:text-[#9CA3AF]">
              <span>{event.registeredCount} registered</span>
              <span>{fillPercentage}% filled</span>
            </div>
          </div>
        )}

        {/* Relevant Registration Deadline (Rendered when provided) */}
        {formattedDeadline && state !== 'EVENT_CANCELLED' && (
          <div className="mt-3.5 flex items-center gap-2.5 rounded-xl border border-[#E5E5EA] bg-[#FAF9F6]/85 px-3.5 py-2.5 text-xs text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#1C222D]/70 dark:text-[#9CA3AF]">
            <CalendarClock className="h-4 w-4 shrink-0 text-[#15803D] dark:text-[#34D399]" />
            <div>
              <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                Registration deadline:{' '}
              </span>
              <span>{formattedDeadline}</span>
            </div>
          </div>
        )}

        {/* Error Feedback */}
        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* State-Specific Action Area */}
        <div className="mt-5">
          {state === 'EVENT_CANCELLED' ? (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/85 p-3.5 text-xs leading-relaxed text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                <Ban className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  This event has been cancelled by the organiser. Registrations are no longer accepted.
                </span>
              </div>
              <button
                type="button"
                disabled
                className="w-full cursor-not-allowed rounded-full border border-[#E5E5EA] bg-[#F0F1F0] px-5 py-3 text-xs font-semibold text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#1C222D] dark:text-[#9CA3AF]"
              >
                Event Cancelled
              </button>
            </div>
          ) : state === 'JUST_REGISTERED' ? (
            <div className="space-y-3.5">
              <div
                role="status"
                className="rounded-2xl border border-[#15803D]/30 bg-[#E3ECE6]/90 p-4 text-xs leading-relaxed text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#F5F5F7]"
              >
                <div className="flex items-center gap-2 font-semibold text-[#15803D] dark:text-[#34D399]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Registration Confirmed!</span>
                </div>
                <p className="mt-1.5 text-[#1D1D1F]/85 dark:text-[#F5F5F7]/85">
                  Your seat is reserved{userName ? ` under ${userName}` : ''}. Reference ID:{' '}
                  <span className="font-mono font-semibold">{registration?.id}</span>
                </p>
              </div>

              <button
                type="button"
                disabled
                className="inline-flex w-full cursor-default items-center justify-center gap-2 rounded-full border border-[#15803D]/30 bg-[#E3ECE6] px-5 py-3 text-xs font-semibold text-[#15803D] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Registered for Event</span>
              </button>

              <Link
                to="/my-registrations"
                className="block text-center text-xs font-semibold text-[#15803D] underline-offset-4 hover:underline dark:text-[#34D399]"
              >
                View in My Registrations
              </Link>
            </div>
          ) : state === 'ALREADY_REGISTERED' ? (
            <div className="space-y-3.5">
              <div className="rounded-2xl border border-[#15803D]/25 bg-[#E3ECE6]/75 p-4 text-xs leading-relaxed text-[#1B4332] dark:border-[#34D399]/25 dark:bg-[#10B981]/12 dark:text-[#F5F5F7]">
                <div className="flex items-center gap-2 font-semibold text-[#15803D] dark:text-[#34D399]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>You Are Already Registered</span>
                </div>
                <p className="mt-1.5 text-[#1D1D1F]/80 dark:text-[#F5F5F7]/80">
                  Your confirmed pass is saved in My Registrations. Duplicate registration is prevented.
                </p>
              </div>

              <button
                type="button"
                disabled
                className="inline-flex w-full cursor-default items-center justify-center gap-2 rounded-full border border-[#15803D]/30 bg-[#E3ECE6] px-5 py-3 text-xs font-semibold text-[#15803D] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Already Registered</span>
              </button>

              <Link
                to="/my-registrations"
                className="block text-center text-xs font-semibold text-[#15803D] underline-offset-4 hover:underline dark:text-[#34D399]"
              >
                Manage in My Registrations
              </Link>
            </div>
          ) : state === 'REGISTRATION_FULL' ? (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                All {event.capacity} participant spots for this session have been claimed.
              </p>
              <button
                type="button"
                disabled
                className="w-full cursor-not-allowed rounded-full border border-[#E5E5EA] bg-[#F0F1F0] px-5 py-3 text-xs font-semibold text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#1C222D] dark:text-[#9CA3AF]"
              >
                Registration Full
              </button>
            </div>
          ) : state === 'REGISTRATION_CLOSED' ? (
            <div className="space-y-3">
              <div className="flex items-start gap-2 text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Registration for this event has closed and is no longer accepting new entries.
                </span>
              </div>
              <button
                type="button"
                disabled
                className="w-full cursor-not-allowed rounded-full border border-[#E5E5EA] bg-[#F0F1F0] px-5 py-3 text-xs font-semibold text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#1C222D] dark:text-[#9CA3AF]"
              >
                Registration Closed
              </button>
            </div>
          ) : !isAuthenticated ? (
            /* Guest Prompt: Direct to Sign In or Register before Event Registration */
            <div className="space-y-3">
              <div className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6] p-3.5 text-xs leading-relaxed text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#1C222D]/75 dark:text-[#9CA3AF]">
                Sign in with your Universiti Malaya student account to reserve your spot and track your registration pass.
              </div>

              <Link
                to="/login"
                state={{ from: `/events/${event.id}` }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#15803D] px-5 py-3 text-xs font-semibold text-white shadow-sm transition duration-200 hover:bg-[#166534] active:scale-[0.99] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In to Register</span>
              </Link>

              <Link
                to="/register"
                state={{ from: `/events/${event.id}` }}
                className="surface-titanium inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition duration-200 hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Create UM Student Account</span>
              </Link>
            </div>
          ) : (
            /* Logged-In Student: Eligible to Register */
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                Confirm your attendance to reserve 1 student slot and receive instant confirmation.
              </p>
              <button
                type="button"
                onClick={onRegister}
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#15803D] px-5 py-3 text-xs font-semibold text-white shadow-sm transition duration-200 hover:bg-[#166534] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
              >
                <span>{isSubmitting ? 'Confirming Spot...' : 'Register for Event'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

