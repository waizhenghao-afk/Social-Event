import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CalendarRange,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Loader2,
  PlusCircle,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { organiserService } from '../../services/organiserService';
import { aiService, AIResultResponse } from '../../services/aiService';
import { Event } from '../../types/event';
import { OrganiserApplication } from '../../types/organiser';
import { Registration } from '../../types/registration';

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Date TBA';
  return date.toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const OrganiserDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [application, setApplication] = useState<OrganiserApplication | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [impactReport, setImpactReport] = useState<AIResultResponse | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [copiedReport, setCopiedReport] = useState(false);

  const handleGenerateImpactReport = async () => {
    setIsGeneratingReport(true);
    setReportError(null);
    setCopiedReport(false);
    try {
      const res = await aiService.generateImpactReport();
      setImpactReport(res);
    } catch (err) {
      setReportError(
        err instanceof Error
          ? err.message
          : 'Unable to generate SDG Impact Report right now.'
      );
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleDownloadImpactReport = () => {
    if (!impactReport?.content) return;
    const blob = new Blob([impactReport.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `HappenU_SDG_Impact_Report_${dateStamp}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyImpactReport = async () => {
    if (!impactReport?.content) return;
    try {
      await navigator.clipboard.writeText(impactReport.content);
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);

    void Promise.all([
      organiserService.getMyEvents(user),
      organiserService.getAllMyParticipants(user),
      organiserService.getMyApplication(),
    ])
      .then(([myEvents, myParticipants, myApp]) => {
        if (!active) return;
        setEvents(myEvents);
        setRegistrations(myParticipants);
        setApplication(myApp);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Unable to load organiser dashboard metrics.'
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const metrics = useMemo(() => {
    const nowMs = Date.now();
    const totalEvents = events.length;
    const upcomingEvents = events.filter((evt) => {
      if (evt.status === 'CANCELLED' || evt.status === 'COMPLETED' || evt.status === 'DRAFT') {
        return false;
      }
      const startMs = new Date(evt.startDateTime).getTime();
      return Number.isNaN(startMs) || startMs >= nowMs;
    }).length;

    const totalRegistrations = events.reduce((sum, evt) => sum + evt.registeredCount, 0);
    const confirmedOrAttended = registrations.filter(
      (r) => r.status === 'CONFIRMED' || r.status === 'ATTENDED'
    ).length;
    const verifiedAttendance = registrations.filter((r) => r.status === 'ATTENDED').length;

    return {
      totalEvents,
      upcomingEvents,
      totalRegistrations,
      confirmedOrAttended,
      verifiedAttendance,
    };
  }, [events, registrations]);

  const organisationLabel =
    application?.organisationName ??
    events[0]?.organiserName ??
    'Verified Universiti Malaya Organiser';

  return (
    <div className="space-y-7">
      <section className="surface-matte rounded-[28px] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#15803D]/25 bg-[#E3ECE6] px-3 py-1 text-[11px] font-semibold text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]">
              <Sparkles className="h-3 w-3" />
              <span>Approved Organiser Portal</span>
            </div>

            <h1 className="mt-3 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-3xl">
              Welcome back, {user?.name ?? 'Organiser'}
            </h1>
            <p className="mt-1.5 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
              <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {organisationLabel}
              </span>
              {user?.faculty ? ` • ${user.faculty}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/organiser/events/new"
              className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Create Event</span>
            </Link>

            <Link
              to="/organiser/events"
              className="surface-titanium inline-flex items-center gap-2 whitespace-nowrap rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
            >
              <CalendarRange className="h-4 w-4 shrink-0 text-[#15803D] dark:text-[#34D399]" />
              <span>Manage Events</span>
            </Link>

            <button
              type="button"
              disabled={isGeneratingReport}
              onClick={() => void handleGenerateImpactReport()}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#15803D]/35 bg-[#E3ECE6]/85 px-5 py-2.5 text-xs font-semibold text-[#1B4332] shadow-sm transition hover:border-[#15803D] hover:bg-[#D5E6DB] disabled:opacity-60 dark:border-[#34D399]/35 dark:bg-[#10B981]/15 dark:text-[#34D399] dark:hover:bg-[#10B981]/25"
            >
              {isGeneratingReport ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              ) : (
                <FileText className="h-4 w-4 shrink-0" />
              )}
              <span>{isGeneratingReport ? 'Generating Report...' : 'Export SDG Impact Report'}</span>
            </button>
          </div>
        </div>
      </section>

      {reportError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{reportError}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-[24px] bg-[#E5E5EA] dark:bg-[#151921]"
            />
          ))}
        </div>
      ) : (
        <section
          aria-label="Organiser Key Statistics"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <div className="surface-matte rounded-[24px] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                Total Events Created
              </span>
              <CalendarRange className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
              {metrics.totalEvents}
            </p>
            <p className="mt-1 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
              Across all statuses
            </p>
          </div>

          <div className="surface-matte rounded-[24px] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                Upcoming Events
              </span>
              <Calendar className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
              {metrics.upcomingEvents}
            </p>
            <p className="mt-1 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
              Scheduled & open on campus
            </p>
          </div>

          <div className="surface-matte rounded-[24px] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                Total Registrations
              </span>
              <Users className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
              {metrics.totalRegistrations}
            </p>
            <p className="mt-1 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
              Reserved seats across your events
            </p>
          </div>

          <div className="surface-matte rounded-[24px] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                Confirmed & Checked In
              </span>
              <CheckCircle2 className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
              {metrics.confirmedOrAttended}
            </p>
            <p className="mt-1 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
              {metrics.verifiedAttendance > 0
                ? `${metrics.verifiedAttendance} verified check-ins recorded`
                : 'Tracked from participant records'}
            </p>
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="surface-matte rounded-[28px] p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
              <h2 className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Event Performance Overview
              </h2>
            </div>
            <Link
              to="/organiser/events"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:underline dark:text-[#34D399]"
            >
              <span>All Events</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
            Live capacity fill rate, remaining spots, and verified check-in counts per event.
          </p>

          {isLoading ? (
            <div className="mt-5 space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-20 animate-pulse rounded-2xl bg-[#E5E5EA] dark:bg-[#151921]"
                />
              ))}
            </div>
          ) : events.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6] p-6 text-center dark:border-[#272E3B] dark:bg-[#151921]">
              <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                No events created yet
              </p>
              <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                Create your first Universiti Malaya campus event to start tracking capacity and registrations.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-3.5">
              {events.map((evt) => {
                const fillPct =
                  evt.capacity > 0
                    ? Math.min(100, Math.round((evt.registeredCount / evt.capacity) * 100))
                    : 0;
                const remaining = Math.max(0, evt.capacity - evt.registeredCount);
                const eventAttendedCount = registrations.filter(
                  (r) => r.eventId === evt.id && r.status === 'ATTENDED'
                ).length;

                return (
                  <div
                    key={evt.id}
                    className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 dark:border-[#272E3B] dark:bg-[#151921]/75"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <Link
                          to={`/organiser/events/${evt.id}/participants`}
                          className="text-sm font-semibold text-[#1D1D1F] transition hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:text-[#34D399]"
                        >
                          {evt.title}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                          {formatShortDate(evt.startDateTime)} • {evt.venue} • Status:{' '}
                          <span className="font-semibold">{evt.status}</span>
                        </p>
                      </div>

                      <span className="font-mono text-xs font-semibold tabular-nums text-[#15803D] dark:text-[#34D399]">
                        {evt.registeredCount}/{evt.capacity} ({fillPct}%)
                      </span>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E5E5EA] dark:bg-[#252C39]">
                      <div
                        className="h-full rounded-full bg-[#15803D] transition-all duration-300 dark:bg-[#10B981]"
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                      <span>{remaining} spots remaining</span>
                      {eventAttendedCount > 0 && (
                        <span className="font-medium text-[#15803D] dark:text-[#34D399]">
                          {eventAttendedCount} verified check-in
                          {eventAttendedCount === 1 ? '' : 's'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="surface-matte rounded-[28px] p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
              Recent Registration Activity
            </h2>
            <Link
              to="/organiser/registrations"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:underline dark:text-[#34D399]"
            >
              <span>Participants</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
            Latest student registration and check-in updates across your events.
          </p>

          {isLoading ? (
            <div className="mt-5 space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-16 animate-pulse rounded-2xl bg-[#E5E5EA] dark:bg-[#151921]"
                />
              ))}
            </div>
          ) : registrations.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6] p-6 text-center dark:border-[#272E3B] dark:bg-[#151921]">
              <p className="text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                No student registration records recorded for your events yet.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {registrations.slice(0, 6).map((reg) => {
                const statusBadge =
                  reg.status === 'ATTENDED'
                    ? 'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]'
                    : reg.status === 'CANCELLED'
                      ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                      : 'border-[#D4DAE3] bg-[#F0F1F0] text-[#1D1D1F] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#F5F5F7]';

                return (
                  <div
                    key={reg.id}
                    className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-3.5 dark:border-[#272E3B] dark:bg-[#151921]/75"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {reg.userName}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                          {reg.event?.title ?? reg.eventId}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${statusBadge}`}
                      >
                        {reg.status === 'ATTENDED'
                          ? 'Checked In'
                          : reg.status === 'CANCELLED'
                            ? 'Cancelled'
                            : 'Registered'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[10px] text-[#6E6E73] dark:text-[#9CA3AF]">
                      {formatRelativeTime(reg.checkedInAt ?? reg.cancelledAt ?? reg.registeredAt)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {impactReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sdg-impact-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
        >
          <div className="surface-matte flex max-h-[85vh] w-full max-w-2xl flex-col rounded-[28px] border border-[#E5E5EA] p-6 shadow-2xl dark:border-[#272E3B]">
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E5EA] pb-4 dark:border-[#272E3B]">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#15803D]/25 bg-[#E3ECE6] px-2.5 py-0.5 text-[11px] font-semibold text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]">
                  <Sparkles className="h-3 w-3" />
                  <span>
                    {impactReport.aiGenerated
                      ? 'Generated with ILMU AI'
                      : 'HappenU Offline Fallback Report'}
                  </span>
                </div>
                <h2
                  id="sdg-impact-modal-title"
                  className="mt-2 font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  UN SDG Community Impact Report
                </h2>
                {impactReport.notice && (
                  <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                    {impactReport.notice}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setImpactReport(null)}
                aria-label="Close impact report modal"
                className="rounded-full p-1.5 text-[#6E6E73] transition hover:bg-[#E5E5EA]/70 hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:bg-[#272E3B] dark:hover:text-[#F5F5F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <pre className="mt-4 flex-1 overflow-auto whitespace-pre-wrap rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6] p-4 font-mono text-xs leading-relaxed text-[#1D1D1F] dark:border-[#272E3B] dark:bg-[#0F131A] dark:text-[#E5E7EB]">
              {impactReport.content}
            </pre>

            <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E5E5EA] pt-4 dark:border-[#272E3B]">
              <button
                type="button"
                onClick={() => void handleCopyImpactReport()}
                className="surface-titanium inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:text-[#34D399]"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{copiedReport ? 'Copied!' : 'Copy Text'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadImpactReport}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#15803D] px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download .txt</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
