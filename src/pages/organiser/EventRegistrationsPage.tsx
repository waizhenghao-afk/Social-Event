import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Info,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { organiserService } from '../../services/organiserService';
import { Event } from '../../types/event';
import { Registration, RegistrationStatus } from '../../types/registration';

type ParticipantStatusFilter = 'ALL' | RegistrationStatus;

function maskStudentEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return 'Protected UM Email';
  return `${local.slice(0, 2)}***@${domain}`;
}

function formatTimestamp(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const EventRegistrationsPage: React.FC = () => {
  const { eventId } = useParams<{ eventId?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [myEvents, setMyEvents] = useState<Event[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>(eventId ?? 'ALL');
  const [participants, setParticipants] = useState<Registration[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ParticipantStatusFilter>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedEventId(eventId ?? 'ALL');
  }, [eventId]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);

    void organiserService
      .getMyEvents(user)
      .then(async (ownedEvents) => {
        if (!active) return;
        setMyEvents(ownedEvents);

        if (selectedEventId !== 'ALL') {
          const list = await organiserService.getEventParticipants(selectedEventId, user);
          if (active) setParticipants(list);
        } else {
          const allList = await organiserService.getAllMyParticipants(user);
          if (active) setParticipants(allList);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load participant records for your events.'
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedEventId, user]);

  const activeEvent = useMemo(
    () => myEvents.find((e) => e.id === selectedEventId) ?? null,
    [myEvents, selectedEventId]
  );

  const filteredParticipants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return participants.filter((reg) => {
      if (statusFilter !== 'ALL' && reg.status !== statusFilter) return false;
      if (q) {
        const hay = `${reg.userName} ${reg.matricNumber ?? ''} ${reg.userFaculty} ${reg.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [participants, searchQuery, statusFilter]);

  const summary = useMemo(() => {
    const confirmedOnly = participants.filter((p) => p.status === 'CONFIRMED').length;
    const attended = participants.filter((p) => p.status === 'ATTENDED').length;
    const cancelled = participants.filter((p) => p.status === 'CANCELLED').length;
    const meritEligible = participants.filter(
      (p) => p.status === 'ATTENDED' && Boolean(p.event?.meritProvided ?? activeEvent?.meritProvided)
    ).length;

    return { confirmedOnly, attended, cancelled, meritEligible };
  }, [participants, activeEvent]);

  const handleEventScopeChange = (nextEventId: string) => {
    setSelectedEventId(nextEventId);
    if (nextEventId === 'ALL') {
      navigate('/organiser/registrations');
    } else {
      navigate(`/organiser/events/${nextEventId}/participants`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/organiser/events"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E6E73] transition hover:text-[#15803D] dark:text-[#9CA3AF] dark:hover:text-[#34D399]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Manage Events</span>
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-3xl">
          {activeEvent ? `${activeEvent.title} — Participants` : 'Participant Management'}
        </h1>
        <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
          Inspect student registration records, check-in verification, and merit eligibility across your events.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-[#E5E5EA] bg-[#F2F4F7]/85 px-4 py-3.5 text-xs leading-relaxed text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#9CA3AF]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#34D399]" />
        <span>
          <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Attendance & Merit Policy:
          </strong>{' '}
          Holding a <span className="font-medium">Registered</span> pass does not automatically count as attended. Merit points are only recorded for participants with confirmed check-in (<span className="font-medium">Checked In</span>) on merit-eligible events.
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-matte rounded-[22px] p-4">
          <div className="flex items-center justify-between text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
            <span>Registered (Pending Check-In)</span>
            <Clock className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
            {summary.confirmedOnly}
          </p>
        </div>

        <div className="surface-matte rounded-[22px] p-4">
          <div className="flex items-center justify-between text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
            <span>Verified Check-Ins (Attended)</span>
            <CheckCircle2 className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
            {summary.attended}
          </p>
        </div>

        <div className="surface-matte rounded-[22px] p-4">
          <div className="flex items-center justify-between text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
            <span>Merit Recorded (Verified)</span>
            <Award className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
            {summary.meritEligible}
          </p>
        </div>

        <div className="surface-matte rounded-[22px] p-4">
          <div className="flex items-center justify-between text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
            <span>Cancelled Passes</span>
            <XCircle className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
            {summary.cancelled}
          </p>
        </div>
      </div>

      <div className="surface-matte rounded-[24px] p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <select
              aria-label="Select event"
              value={selectedEventId}
              onChange={(e) => handleEventScopeChange(e.target.value)}
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 px-3.5 py-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:focus:border-[#34D399]"
            >
              <option value="ALL">All My Events ({myEvents.length})</option>
              {myEvents.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.title}
                </option>
              ))}
            </select>
          </div>

          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E73] dark:text-[#9CA3AF]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by participant name, matric ID, or faculty..."
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 py-2.5 pl-10 pr-4 text-xs text-[#1D1D1F] placeholder-[#6E6E73]/70 focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:placeholder-[#9CA3AF]/60 dark:focus:border-[#34D399]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by registration status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ParticipantStatusFilter)}
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 px-3.5 py-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:focus:border-[#34D399]"
            >
              <option value="ALL">All Registration Statuses</option>
              <option value="CONFIRMED">Registered (Confirmed)</option>
              <option value="ATTENDED">Attended (Checked In)</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-[28px] bg-[#E5E5EA] dark:bg-[#151921]" />
      ) : filteredParticipants.length === 0 ? (
        <div className="surface-matte rounded-[28px] p-10 text-center">
          <div className="surface-titanium-well mx-auto flex h-11 w-11 items-center justify-center rounded-2xl text-[#15803D] dark:text-[#34D399]">
            <Users className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
            No matching participant records
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
            {participants.length === 0
              ? 'No students have registered for this selection yet.'
              : 'Try clearing your search query or switching the registration status filter.'}
          </p>
        </div>
      ) : (
        <div className="surface-matte overflow-hidden rounded-[28px]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E5EA] bg-[#F2F4F7]/75 text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#9CA3AF]">
                  <th className="px-5 py-3.5">Participant</th>
                  {selectedEventId === 'ALL' && <th className="px-4 py-3.5">Event</th>}
                  <th className="px-4 py-3.5">Registered On</th>
                  <th className="px-4 py-3.5">Registration</th>
                  <th className="px-4 py-3.5">Attendance / Check-In</th>
                  <th className="px-5 py-3.5">Merit Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5EA] dark:divide-[#272E3B]">
                {filteredParticipants.map((reg) => {
                  const hasMeritFlag = Boolean(
                    reg.event?.meritProvided ?? activeEvent?.meritProvided
                  );

                  const regBadgeClass =
                    reg.status === 'CANCELLED'
                      ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                      : 'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]';

                  return (
                    <tr
                      key={reg.id}
                      className="transition hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {reg.userName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                          {reg.matricNumber ? `ID: ${reg.matricNumber} • ` : ''}
                          {maskStudentEmail(reg.userEmail)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                          {reg.userFaculty}
                        </p>
                      </td>

                      {selectedEventId === 'ALL' && (
                        <td className="px-4 py-4 font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {reg.event?.title ?? reg.eventId}
                        </td>
                      )}

                      <td className="px-4 py-4 whitespace-nowrap text-[#6E6E73] dark:text-[#9CA3AF]">
                        {formatTimestamp(reg.registeredAt)}
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${regBadgeClass}`}
                        >
                          {reg.status === 'CANCELLED' ? 'Cancelled' : 'Registered'}
                        </span>
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        {reg.status === 'ATTENDED' ? (
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#15803D]/25 bg-[#E3ECE6] px-2.5 py-0.5 text-[11px] font-semibold text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]">
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Checked In</span>
                            </span>
                            {reg.checkedInAt && (
                              <p className="mt-1 text-[10px] text-[#6E6E73] dark:text-[#9CA3AF]">
                                {formatTimestamp(reg.checkedInAt)}
                              </p>
                            )}
                          </div>
                        ) : reg.status === 'CANCELLED' ? (
                          <span className="text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                            Cancelled
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full border border-[#D4DAE3] bg-[#F0F1F0] px-2.5 py-0.5 text-[11px] font-medium text-[#6E6E73] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#9CA3AF]">
                            Not Checked In
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap">
                        {!hasMeritFlag ? (
                          <span className="text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                            Non-merit event
                          </span>
                        ) : reg.status === 'ATTENDED' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#15803D] dark:text-[#34D399]">
                            <Award className="h-3.5 w-3.5" />
                            <span>Merit Eligible</span>
                          </span>
                        ) : reg.status === 'CANCELLED' ? (
                          <span className="text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                            Not eligible
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                            Awaiting check-in
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
