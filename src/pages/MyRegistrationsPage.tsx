import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  Ban,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  History,
  MapPin,
  Ticket,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { registrationService } from '../services/registrationService';
import { calculateStudentParticipationProfile } from '../services/walletService';
import { Event } from '../types/event';
import { Registration } from '../types/registration';
import { StudentPassWallet } from '../components/registrations/StudentPassWallet';
import { EventCalendarSection } from '../components/registrations/EventCalendarSection';

type RegistrationTab = 'upcoming' | 'past' | 'cancelled';

function formatEventDateTime(isoString?: string): { dateLabel: string; timeLabel: string } {
  if (!isoString) return { dateLabel: 'Date TBA', timeLabel: 'Time TBA' };
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return { dateLabel: 'Date TBA', timeLabel: 'Time TBA' };

  return {
    dateLabel: date.toLocaleDateString('en-MY', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
    timeLabel: date.toLocaleTimeString('en-MY', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }),
  };
}

function classifyRegistration(reg: Registration): RegistrationTab {
  const evt = reg.event;
  if (reg.status === 'CANCELLED' || evt?.status === 'CANCELLED') {
    return 'cancelled';
  }

  if (reg.status === 'ATTENDED' || evt?.status === 'COMPLETED') {
    return 'past';
  }

  const endOrStart = evt?.endDateTime ?? evt?.startDateTime;
  if (endOrStart) {
    const endMs = new Date(endOrStart).getTime();
    if (!Number.isNaN(endMs) && endMs < Date.now()) {
      return 'past';
    }
  }

  return 'upcoming';
}

function isPastCancellationDeadline(evt?: Event): boolean {
  if (!evt?.cancellationDeadline) return false;
  const deadlineMs = new Date(evt.cancellationDeadline).getTime();
  return !Number.isNaN(deadlineMs) && Date.now() > deadlineMs;
}

function canCancelRegistration(reg: Registration): boolean {
  if (reg.status !== 'CONFIRMED') return false;
  if (classifyRegistration(reg) !== 'upcoming') return false;

  const evt = reg.event;
  if (!evt) return false;
  if (evt.status === 'CANCELLED' || evt.status === 'COMPLETED') return false;

  if (isPastCancellationDeadline(evt)) return false;

  const startMs = new Date(evt.startDateTime).getTime();
  if (!Number.isNaN(startMs) && Date.now() >= startMs) return false;

  return true;
}

export const MyRegistrationsPage: React.FC = () => {
  const { user } = useAuth();
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [activeTab, setActiveTab] = useState<RegistrationTab>('upcoming');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [pendingCancelReg, setPendingCancelReg] = useState<Registration | null>(null);
  const [isCancelling, setIsCancelling] = useState<boolean>(false);

  const loadRegistrations = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const items = await registrationService.getMyRegistrations(user.id);
      setRegistrations(items);
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to load your registrations right now.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadRegistrations();
  }, [loadRegistrations]);

  const participationProfile = useMemo(
    () => calculateStudentParticipationProfile(registrations),
    [registrations]
  );

  const grouped = useMemo(() => {
    const upcoming: Registration[] = [];
    const past: Registration[] = [];
    const cancelled: Registration[] = [];

    for (const reg of registrations) {
      const bucket = classifyRegistration(reg);
      if (bucket === 'upcoming') upcoming.push(reg);
      else if (bucket === 'past') past.push(reg);
      else cancelled.push(reg);
    }

    return { upcoming, past, cancelled };
  }, [registrations]);

  const activeList = grouped[activeTab];

  const handleConfirmCancel = async () => {
    if (!pendingCancelReg || isCancelling || !user) return;
    setIsCancelling(true);
    setFeedbackBanner(null);

    try {
      await registrationService.cancelRegistration(pendingCancelReg.id, user.id);
      const cancelledTitle = pendingCancelReg.event?.title ?? 'the event';
      setPendingCancelReg(null);
      await loadRegistrations();
      setFeedbackBanner({
        type: 'success',
        message:
          'Your registration for "' +
          cancelledTitle +
          '" has been cancelled and your slot has been released.',
      });
    } catch (err) {
      setPendingCancelReg(null);
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to cancel this registration. Please try again.',
      });
    } finally {
      setIsCancelling(false);
    }
  };

  const tabs: { id: RegistrationTab; label: string; count: number }[] = [
    { id: 'upcoming', label: 'Upcoming', count: grouped.upcoming.length },
    { id: 'past', label: 'Past', count: grouped.past.length },
    { id: 'cancelled', label: 'Cancelled', count: grouped.cancelled.length },
  ];

  const emptyStateCopy: Record<
    RegistrationTab,
    { title: string; description: string; showDiscoverCta: boolean }
  > = {
    upcoming: {
      title: 'No upcoming event registrations',
      description:
        'You have not reserved any upcoming Universiti Malaya events yet. Explore campus workshops, hackathons, and cultural nights on Discover.',
      showDiscoverCta: true,
    },
    past: {
      title: 'No past event records yet',
      description:
        'Completed campus events you have registered for will appear here as part of your Universiti Malaya activity history.',
      showDiscoverCta: true,
    },
    cancelled: {
      title: 'No cancelled registrations',
      description:
        'Any upcoming event registration you cancel will be logged here for your reference.',
      showDiscoverCta: false,
    },
  };

  const bannerClass = [
    'flex items-start justify-between gap-3 rounded-2xl border p-4 text-xs leading-relaxed',
    feedbackBanner?.type === 'success'
      ? 'border-[#15803D]/30 bg-[#E3ECE6]/90 text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#F5F5F7]'
      : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
  ].join(' ');

  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-20 text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7]">
      <section className="border-b border-[#D8DEE7] bg-gradient-to-b from-[#F2F4F7] via-[#F8F9FA] to-[#FAF9F6] pb-10 pt-10 dark:border-[#252C39] dark:bg-gradient-to-b dark:from-[#12161F] dark:via-[#0E1118] dark:to-[#0B0D10]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#15803D] dark:text-[#34D399]">
                Universiti Malaya Campus Passes
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-bold tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-4xl">
                My Registrations
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF] sm:text-base">
                Manage your reserved campus passes, track verified attendance progress, and view your registered schedule.
              </p>
            </div>

            <Link
              to="/discover"
              className="surface-titanium inline-flex h-10 w-fit items-center gap-2 rounded-full px-4 text-xs font-semibold text-[#1D1D1F] transition duration-200 hover:border-[#15803D]/45 hover:text-[#15803D] active:scale-[0.99] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
            >
              <Compass className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
              <span>Browse Events</span>
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-8 px-4 pt-8 sm:px-6 lg:px-8">
        {feedbackBanner && (
          <div
            role={feedbackBanner.type === 'error' ? 'alert' : 'status'}
            className={bannerClass}
          >
            <div className="flex items-start gap-2.5">
              {feedbackBanner.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#34D399]" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{feedbackBanner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackBanner(null)}
              aria-label="Dismiss notification"
              className="rounded-full p-1 opacity-70 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {user && !isLoading && (
          <StudentPassWallet
            studentName={user.name}
            matricNumber={user.matricNumber}
            faculty={user.faculty}
            profile={participationProfile}
          />
        )}

        {user && !isLoading && (
          <EventCalendarSection
            userId={user.id}
            userEmail={user.email}
            registrations={registrations}
          />
        )}

        <section aria-labelledby="registration-passes-heading" className="space-y-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2
                id="registration-passes-heading"
                className="font-display text-xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-2xl"
              >
                Registration Passes
              </h2>
              <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                Filter by upcoming, past, or cancelled registration status.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Registration status categories"
              className="inline-flex w-fit flex-wrap items-center gap-1.5 rounded-2xl border border-[#D4DAE3] bg-white/85 p-1.5 backdrop-blur-xl dark:border-[#272E3B] dark:bg-[#151921]/85"
            >
              {tabs.map((tab) => {
                const isSelected = activeTab === tab.id;
                const buttonClass = [
                  'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all duration-200',
                  isSelected
                    ? 'bg-[#15803D] text-white shadow-xs dark:bg-[#10B981] dark:text-[#051B11]'
                    : 'text-[#6E6E73] hover:bg-black/[0.04] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:bg-white/[0.05] dark:hover:text-[#F5F5F7]',
                ].join(' ');
                const countClass = [
                  'rounded-full px-2 py-0.5 text-[11px] tabular-nums',
                  isSelected
                    ? 'bg-white/20 text-white dark:bg-black/20 dark:text-[#051B11]'
                    : 'bg-[#F0F1F0] text-[#6E6E73] dark:bg-[#1C222D] dark:text-[#9CA3AF]',
                ].join(' ');

                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(tab.id)}
                    className={buttonClass}
                  >
                    <span>{tab.label}</span>
                    <span className={countClass}>{tab.count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-40 animate-pulse rounded-[24px] bg-[#E5E5EA] dark:bg-[#151921]"
                />
              ))}
            </div>
          ) : activeList.length === 0 ? (
            <div className="surface-matte rounded-[28px] p-10 text-center sm:p-12">
              <div className="surface-titanium-well mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-[#15803D] dark:text-[#34D399]">
                {activeTab === 'past' ? (
                  <History className="h-5 w-5" />
                ) : activeTab === 'cancelled' ? (
                  <Ban className="h-5 w-5" />
                ) : (
                  <Ticket className="h-5 w-5" />
                )}
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {emptyStateCopy[activeTab].title}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                {emptyStateCopy[activeTab].description}
              </p>
              {emptyStateCopy[activeTab].showDiscoverCta && (
                <div className="mt-6">
                  <Link
                    to="/discover"
                    className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
                  >
                    <span>Explore Campus Events</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {activeList.map((reg) => {
                const evt = reg.event;
                const { dateLabel, timeLabel } = formatEventDateTime(evt?.startDateTime);
                const cancellable = canCancelRegistration(reg);
                const deadlinePassed = isPastCancellationDeadline(evt);
                const cancelCutoff = evt?.cancellationDeadline
                  ? formatEventDateTime(evt.cancellationDeadline)
                  : null;
                const bucket = classifyRegistration(reg);

                const statusBadge =
                  bucket === 'cancelled'
                    ? {
                        label: reg.status === 'CANCELLED' ? 'Cancelled' : 'Event Cancelled',
                        classes:
                          'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
                      }
                    : bucket === 'past'
                      ? {
                          label: reg.status === 'ATTENDED' ? 'Attended' : 'Completed',
                          classes:
                            reg.status === 'ATTENDED'
                              ? 'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]'
                              : 'border-[#D4DAE3] bg-[#F0F1F0] text-[#6E6E73] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#9CA3AF]',
                        }
                      : {
                          label: 'Confirmed',
                          classes:
                            'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]',
                        };

                const eventPath = '/events/' + reg.eventId;

                return (
                  <article
                    key={reg.id}
                    className="surface-matte overflow-hidden rounded-[24px] p-4 transition-all duration-200 hover:border-[#C7CDD6] dark:hover:border-[#3A4354] sm:p-5"
                  >
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                      <Link
                        to={eventPath}
                        className="group relative aspect-video w-full shrink-0 overflow-hidden rounded-2xl bg-[#E3ECE6] dark:bg-[#1D2430] sm:h-32 sm:w-48 sm:aspect-auto"
                      >
                        {evt?.imageUrl ? (
                          <img
                            src={evt.imageUrl}
                            alt={evt.title}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs font-bold uppercase tracking-wider text-[#15803D] dark:text-[#34D399]">
                            Universiti Malaya
                          </div>
                        )}
                      </Link>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={
                              'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ' +
                              statusBadge.classes
                            }
                          >
                            {statusBadge.label}
                          </span>

                          {evt?.category && (
                            <span className="rounded-full border border-[#E5E5EA] bg-[#FAF9F6] px-2.5 py-0.5 text-[11px] font-medium text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#1C222D] dark:text-[#9CA3AF]">
                              {evt.category}
                            </span>
                          )}

                          <span className="font-mono text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                            Ref: {reg.id}
                          </span>
                        </div>

                        <h3 className="mt-2 font-display text-lg font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-xl">
                          <Link
                            to={eventPath}
                            className="transition-colors hover:text-[#15803D] dark:hover:text-[#34D399]"
                          >
                            {evt?.title ?? 'Campus Event (' + reg.eventId + ')'}
                          </Link>
                        </h3>

                        <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#1D1D1F]/85 dark:text-[#F5F5F7]/85">
                            <Calendar className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                            <span>{dateLabel}</span>
                          </span>

                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                            <span>{timeLabel}</span>
                          </span>

                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                            <span>{evt?.venue ?? 'Universiti Malaya'}</span>
                          </span>
                        </div>

                        {bucket === 'upcoming' && cancelCutoff && (
                          <p className="mt-2 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                            {deadlinePassed
                              ? 'Cancellation closed on ' +
                                cancelCutoff.dateLabel +
                                ' at ' +
                                cancelCutoff.timeLabel +
                                '.'
                              : 'Free cancellation available until ' +
                                cancelCutoff.dateLabel +
                                ', ' +
                                cancelCutoff.timeLabel +
                                '.'}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E5E5EA] pt-4 dark:border-[#272E3B] sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                        <Link
                          to={eventPath}
                          className="surface-titanium inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
                        >
                          <span>View Details</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>

                        {cancellable ? (
                          <button
                            type="button"
                            onClick={() => setPendingCancelReg(reg)}
                            className="inline-flex items-center justify-center rounded-full border border-rose-200 bg-rose-50/80 px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                          >
                            Cancel Registration
                          </button>
                        ) : (
                          bucket === 'upcoming' &&
                          deadlinePassed && (
                            <span className="inline-flex items-center justify-center rounded-full border border-[#E5E5EA] bg-[#F0F1F0] px-3.5 py-1.5 text-[11px] font-medium text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#1C222D] dark:text-[#9CA3AF]">
                              Cancellation Closed
                            </span>
                          )
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {pendingCancelReg && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-2xl dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029]">
            <div className="liquid-glass-popover rounded-[27px] border-0 p-6 sm:p-7">
              <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <h2
                  id="cancel-dialog-title"
                  className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Cancel Event Registration?
                </h2>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                Are you sure you want to cancel your registration for{' '}
                <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {pendingCancelReg.event?.title ?? 'this event'}
                </span>
                ? Your reserved slot will be released for other Universiti Malaya students.
              </p>

              <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={() => setPendingCancelReg(null)}
                  className="surface-titanium rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#9CA3AF] dark:text-[#F5F5F7]"
                >
                  Keep Registration
                </button>
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={handleConfirmCancel}
                  className="rounded-full bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
                >
                  {isCancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
