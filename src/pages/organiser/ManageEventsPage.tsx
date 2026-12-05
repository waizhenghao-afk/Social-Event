import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpDown,
  Award,
  Ban,
  Calendar,
  CheckCircle2,
  Edit3,
  Eye,
  MapPin,
  PlusCircle,
  Search,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { organiserService } from '../../services/organiserService';
import { Event, EventStatus } from '../../types/event';

type StatusFilterOption = 'ALL' | EventStatus;
type SortOption = 'soonest' | 'recently-created' | 'most-registrations';

const STATUS_FILTERS: { value: StatusFilterOption; label: string }[] = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'UPCOMING', label: 'Upcoming' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'FULL', label: 'Full' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'COMPLETED', label: 'Completed' },
];

function getStatusBadgeClasses(status: EventStatus): string {
  switch (status) {
    case 'PUBLISHED':
    case 'UPCOMING':
    case 'ONGOING':
      return 'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]';
    case 'FULL':
      return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300';
    case 'DRAFT':
    case 'PENDING':
      return 'border-[#D4DAE3] bg-[#F0F1F0] text-[#6E6E73] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#9CA3AF]';
    case 'CANCELLED':
      return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300';
    case 'COMPLETED':
    default:
      return 'border-[#D4DAE3] bg-[#F0F1F0] text-[#1D1D1F] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#F5F5F7]';
  }
}

function formatEventDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Date TBA';
  return date.toLocaleDateString('en-MY', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const ManageEventsPage: React.FC = () => {
  const { user } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('recently-created');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [pendingCancelEvent, setPendingCancelEvent] = useState<Event | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await organiserService.getMyEvents(user);
      setEvents(list);
    } catch (err) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to load your organisation events.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = events.filter((evt) => {
      if (statusFilter !== 'ALL' && evt.status !== statusFilter) return false;
      if (q) {
        const hay = `${evt.title} ${evt.venue} ${evt.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const copy = [...filtered];
    if (sortBy === 'soonest') {
      return copy.sort(
        (a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime()
      );
    }
    if (sortBy === 'most-registrations') {
      return copy.sort((a, b) => b.registeredCount - a.registeredCount);
    }
    return copy.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [events, searchQuery, statusFilter, sortBy]);

  const handleConfirmCancelEvent = async () => {
    if (!pendingCancelEvent || isCancelling) return;
    setIsCancelling(true);
    setBanner(null);

    try {
      const cancelled = await organiserService.cancelEvent(pendingCancelEvent.id, user);
      setPendingCancelEvent(null);
      await loadEvents();
      setBanner({
        type: 'success',
        message: `"${cancelled.title}" has been marked as CANCELLED. New student registrations are closed while existing registration records remain preserved.`,
      });
    } catch (err) {
      setPendingCancelEvent(null);
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to cancel this event right now.',
      });
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
            Organiser Inventory
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-3xl">
            Manage Events
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
            Search, filter, update, and monitor registrations for events created by your organisation.
          </p>
        </div>

        <Link
          to="/organiser/events/create"
          className="inline-flex w-fit items-center gap-2 rounded-full bg-[#15803D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Create Event</span>
        </Link>
      </div>

      {banner && (
        <div
          role={banner.type === 'error' ? 'alert' : 'status'}
          className={[
            'flex items-start gap-3 rounded-2xl border p-4 text-xs leading-relaxed',
            banner.type === 'success'
              ? 'border-[#15803D]/30 bg-[#E3ECE6]/90 text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#F5F5F7]'
              : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
          ].join(' ')}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#34D399]" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{banner.message}</span>
        </div>
      )}

      <div className="surface-matte rounded-[24px] p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E73] dark:text-[#9CA3AF]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your events by title or venue..."
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 py-2.5 pl-10 pr-4 text-xs text-[#1D1D1F] placeholder-[#6E6E73]/70 focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:placeholder-[#9CA3AF]/60 dark:focus:border-[#34D399]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by event status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilterOption)}
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 px-3.5 py-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:focus:border-[#34D399]"
            >
              {STATUS_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="relative md:col-span-3">
            <ArrowUpDown className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6E73] dark:text-[#9CA3AF]" />
            <select
              aria-label="Sort events"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 py-2.5 pl-9 pr-3.5 text-xs font-medium text-[#1D1D1F] focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:focus:border-[#34D399]"
            >
              <option value="recently-created">Sort: Recently Created</option>
              <option value="soonest">Sort: Event Date (Soonest)</option>
              <option value="most-registrations">Sort: Most Registrations</option>
            </select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-[24px] bg-[#E5E5EA] dark:bg-[#151921]"
            />
          ))}
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="surface-matte rounded-[28px] p-10 text-center">
          <h2 className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
            No matching events found
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
            {events.length === 0
              ? 'You have not created any Universiti Malaya events yet.'
              : 'Adjust your search query or status filter to view other events.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEvents.map((evt) => {
            const fillPct =
              evt.capacity > 0
                ? Math.min(100, Math.round((evt.registeredCount / evt.capacity) * 100))
                : 0;
            const canCancel = evt.status !== 'CANCELLED' && evt.status !== 'COMPLETED';

            return (
              <article
                key={evt.id}
                className="surface-matte rounded-[24px] p-4 transition hover:border-[#C7CDD6] dark:hover:border-[#3A4354] sm:p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
                    <img
                      src={evt.imageUrl}
                      alt={evt.title}
                      className="h-24 w-full shrink-0 rounded-2xl object-cover sm:w-36"
                    />

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(evt.status)}`}
                        >
                          {evt.status}
                        </span>
                        <span className="rounded-full border border-[#E5E5EA] bg-[#FAF9F6] px-2.5 py-0.5 text-[11px] font-medium text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#1C222D] dark:text-[#9CA3AF]">
                          {evt.category}
                        </span>
                        {evt.meritProvided && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#15803D]/20 bg-[#E3ECE6]/70 px-2.5 py-0.5 text-[11px] font-medium text-[#1B4332] dark:border-[#34D399]/25 dark:bg-[#10B981]/10 dark:text-[#34D399]">
                            <Award className="h-3 w-3" />
                            <span>Merit</span>
                          </span>
                        )}
                      </div>

                      <h2 className="mt-2 font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {evt.title}
                      </h2>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                          <span>{formatEventDate(evt.startDateTime)}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                          <span>{evt.venue}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                          <Users className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                          <span className="tabular-nums">
                            {evt.registeredCount}/{evt.capacity} ({fillPct}%)
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-[#E5E5EA] pt-3 dark:border-[#272E3B] lg:border-t-0 lg:pt-0">
                    <Link
                      to={`/events/${evt.id}`}
                      className="surface-titanium inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Details</span>
                    </Link>

                    <Link
                      to={`/organiser/events/${evt.id}/participants`}
                      className="surface-titanium inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>Participants</span>
                    </Link>

                    <Link
                      to={`/organiser/events/${evt.id}/edit`}
                      className="surface-titanium inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </Link>

                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => setPendingCancelEvent(evt)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50/80 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        <span>Cancel Event</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {pendingCancelEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-event-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-2xl dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029]">
            <div className="liquid-glass-popover rounded-[27px] border-0 p-6 sm:p-7">
              <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <h2
                  id="cancel-event-modal-title"
                  className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Cancel Campus Event?
                </h2>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                Are you sure you want to cancel{' '}
                <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {pendingCancelEvent.title}
                </span>
                ? Student registrations will close immediately, while existing participant records ({pendingCancelEvent.registeredCount} registered) remain preserved.
              </p>

              <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={() => setPendingCancelEvent(null)}
                  className="surface-titanium rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#9CA3AF] dark:text-[#F5F5F7]"
                >
                  Keep Event
                </button>
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={handleConfirmCancelEvent}
                  className="rounded-full bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
                >
                  {isCancelling ? 'Cancelling Event...' : 'Confirm Event Cancellation'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
