import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpDown,
  Calendar,
  CalendarRange,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  MapPin,
  Search,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminService } from '../../services/adminService';
import { AdminEventModerationItem } from '../../types/admin';
import { EventStatus } from '../../types/event';

type AdminEventStatusFilter =
  | 'ALL'
  | 'UPCOMING_ACTIVE'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'DRAFT'
  | 'HIDDEN';

type AdminEventSortOption = 'event-date-asc' | 'event-date-desc' | 'created-newest' | 'created-oldest';

function formatEventDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Date TBA';
  return date.toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getStatusBadge(status: EventStatus): string {
  switch (status) {
    case 'PUBLISHED':
    case 'UPCOMING':
    case 'ONGOING':
      return 'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]';
    case 'FULL':
      return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300';
    case 'COMPLETED':
      return 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300';
    case 'CANCELLED':
      return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300';
    case 'DRAFT':
    case 'PENDING':
    default:
      return 'border-[#D4DAE3] bg-[#F0F1F0] text-[#6E6E73] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#9CA3AF]';
  }
}

export const AdminEventsPage: React.FC = () => {
  const { user } = useAuth();
  const [events, setEvents] = useState<AdminEventModerationItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [organiserFilter, setOrganiserFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<AdminEventStatusFilter>('ALL');
  const [sortBy, setSortBy] = useState<AdminEventSortOption>('event-date-asc');
  const [isLoading, setIsLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Moderation modals
  const [inspectedEvent, setInspectedEvent] = useState<AdminEventModerationItem | null>(null);
  const [visibilityTarget, setVisibilityTarget] = useState<{
    event: AdminEventModerationItem;
    nextHidden: boolean;
  } | null>(null);
  const [visibilityReason, setVisibilityReason] = useState('');
  const [cancelTarget, setCancelTarget] = useState<AdminEventModerationItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelReasonError, setCancelReasonError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await adminService.getAllEvents(user);
      setEvents(list);
    } catch (err) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to load platform events.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const categories = useMemo(
    () => Array.from(new Set(events.map((e) => e.category))).sort((a, b) => a.localeCompare(b)),
    [events]
  );

  const organisers = useMemo(
    () =>
      Array.from(new Set(events.map((e) => e.organiserName))).sort((a, b) => a.localeCompare(b)),
    [events]
  );

  const summaryCounts = useMemo(
    () => ({
      upcoming: events.filter(
        (e) =>
          e.status === 'PUBLISHED' ||
          e.status === 'UPCOMING' ||
          e.status === 'ONGOING' ||
          e.status === 'FULL'
      ).length,
      completed: events.filter((e) => e.status === 'COMPLETED').length,
      cancelled: events.filter((e) => e.status === 'CANCELLED').length,
      hidden: events.filter((e) => Boolean(e.hiddenFromDiscover)).length,
    }),
    [events]
  );

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = events.filter((evt) => {
      if (categoryFilter !== 'ALL' && evt.category !== categoryFilter) return false;
      if (organiserFilter !== 'ALL' && evt.organiserName !== organiserFilter) return false;

      if (statusFilter === 'UPCOMING_ACTIVE') {
        if (
          evt.status !== 'PUBLISHED' &&
          evt.status !== 'UPCOMING' &&
          evt.status !== 'ONGOING' &&
          evt.status !== 'FULL'
        ) {
          return false;
        }
      } else if (statusFilter === 'COMPLETED' && evt.status !== 'COMPLETED') {
        return false;
      } else if (statusFilter === 'CANCELLED' && evt.status !== 'CANCELLED') {
        return false;
      } else if (statusFilter === 'DRAFT' && evt.status !== 'DRAFT' && evt.status !== 'PENDING') {
        return false;
      } else if (statusFilter === 'HIDDEN' && !evt.hiddenFromDiscover) {
        return false;
      }

      if (q) {
        const hay = `${evt.title} ${evt.organiserName} ${evt.venue} ${evt.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    const copy = [...filtered];
    switch (sortBy) {
      case 'event-date-desc':
        return copy.sort(
          (a, b) => new Date(b.startDateTime).getTime() - new Date(a.startDateTime).getTime()
        );
      case 'created-newest':
        return copy.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      case 'created-oldest':
        return copy.sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
      case 'event-date-asc':
      default:
        return copy.sort(
          (a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime()
        );
    }
  }, [events, searchQuery, categoryFilter, organiserFilter, statusFilter, sortBy]);

  const handleConfirmVisibility = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visibilityTarget || isSubmitting) return;
    setIsSubmitting(true);
    setBanner(null);

    try {
      const updated = await adminService.setEventDiscoverVisibility(
        visibilityTarget.event.id,
        visibilityTarget.nextHidden,
        visibilityReason,
        user
      );
      setVisibilityTarget(null);
      setVisibilityReason('');
      await loadEvents();
      setBanner({
        type: 'success',
        message: visibilityTarget.nextHidden
          ? `"${updated.title}" has been hidden from public Discover listings. All student registrations and favourites remain preserved.`
          : `Public Discover visibility restored for "${updated.title}".`,
      });
    } catch (err) {
      setVisibilityTarget(null);
      setBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to update public Discover visibility.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmCancelEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget || isSubmitting) return;

    const cleanReason = cancelReason.trim();
    if (cleanReason.length < 8) {
      setCancelReasonError(
        'Please provide a clear administrative reason (at least 8 characters) for cancelling this event.'
      );
      return;
    }

    setIsSubmitting(true);
    setBanner(null);

    try {
      const updated = await adminService.cancelEventAsAdmin(
        cancelTarget.id,
        cleanReason,
        user
      );
      setCancelTarget(null);
      setCancelReason('');
      setCancelReasonError(null);
      await loadEvents();
      setBanner({
        type: 'success',
        message: `"${updated.title}" has been marked as CANCELLED. New registrations are closed while all existing student registrations and favourites are preserved.`,
      });
    } catch (err) {
      setCancelReasonError(
        err instanceof Error ? err.message : 'Unable to cancel this event.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
          Campus Listing Moderation
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-3xl">
          Event Management & Moderation
        </h1>
        <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
          Inspect all platform events across Universiti Malaya clubs, moderate public Discover visibility, or cancel events with documented administrative reasons.
        </p>
      </div>

      {/* Quick Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={[
            'rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
            statusFilter === 'ALL'
              ? 'bg-[#15803D] text-white dark:bg-[#10B981] dark:text-[#051B11]'
              : 'surface-titanium text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]',
          ].join(' ')}
        >
          All ({events.length})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('UPCOMING_ACTIVE')}
          className={[
            'rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
            statusFilter === 'UPCOMING_ACTIVE'
              ? 'bg-[#15803D] text-white dark:bg-[#10B981] dark:text-[#051B11]'
              : 'surface-titanium text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]',
          ].join(' ')}
        >
          Upcoming / Active ({summaryCounts.upcoming})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('COMPLETED')}
          className={[
            'rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
            statusFilter === 'COMPLETED'
              ? 'bg-[#15803D] text-white dark:bg-[#10B981] dark:text-[#051B11]'
              : 'surface-titanium text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]',
          ].join(' ')}
        >
          Completed ({summaryCounts.completed})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('CANCELLED')}
          className={[
            'rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
            statusFilter === 'CANCELLED'
              ? 'bg-[#15803D] text-white dark:bg-[#10B981] dark:text-[#051B11]'
              : 'surface-titanium text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]',
          ].join(' ')}
        >
          Cancelled ({summaryCounts.cancelled})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('HIDDEN')}
          className={[
            'rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
            statusFilter === 'HIDDEN'
              ? 'bg-[#15803D] text-white dark:bg-[#10B981] dark:text-[#051B11]'
              : 'surface-titanium text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]',
          ].join(' ')}
        >
          Hidden from Discover ({summaryCounts.hidden})
        </button>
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

      {/* Search, Filters & Sort */}
      <div className="surface-matte rounded-[24px] p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E73] dark:text-[#9CA3AF]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by event title or organiser..."
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 py-2.5 pl-10 pr-4 text-xs text-[#1D1D1F] placeholder-[#6E6E73]/70 focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:placeholder-[#9CA3AF]/60 dark:focus:border-[#34D399]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 px-3 py-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:focus:border-[#34D399]"
            >
              <option value="ALL">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by organiser"
              value={organiserFilter}
              onChange={(e) => setOrganiserFilter(e.target.value)}
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 px-3 py-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:focus:border-[#34D399]"
            >
              <option value="ALL">All Organisers</option>
              {organisers.map((org) => (
                <option key={org} value={org}>
                  {org}
                </option>
              ))}
            </select>
          </div>

          <div className="relative md:col-span-2">
            <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6E73] dark:text-[#9CA3AF]" />
            <select
              aria-label="Sort events"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as AdminEventSortOption)}
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 py-2.5 pl-8 pr-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:focus:border-[#34D399]"
            >
              <option value="event-date-asc">Event Date: Soonest</option>
              <option value="event-date-desc">Event Date: Latest</option>
              <option value="created-newest">Created: Newest</option>
              <option value="created-oldest">Created: Oldest</option>
            </select>
          </div>
        </div>
      </div>

      {/* Events Table */}
      {isLoading ? (
        <div className="h-72 animate-pulse rounded-[28px] bg-[#E5E5EA] dark:bg-[#151921]" />
      ) : filteredEvents.length === 0 ? (
        <div className="surface-matte rounded-[28px] p-10 text-center">
          <div className="surface-titanium-well mx-auto flex h-11 w-11 items-center justify-center rounded-2xl text-[#15803D] dark:text-[#34D399]">
            <CalendarRange className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
            No matching platform events
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
            Adjust your search query, category, organiser, or status filters.
          </p>
        </div>
      ) : (
        <div className="surface-matte overflow-hidden rounded-[28px]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E5EA] bg-[#F2F4F7]/75 text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#9CA3AF]">
                  <th className="px-5 py-3.5">Event & Organiser</th>
                  <th className="px-4 py-3.5">Schedule & Venue</th>
                  <th className="px-4 py-3.5">Capacity</th>
                  <th className="px-4 py-3.5">Status & Visibility</th>
                  <th className="px-5 py-3.5 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5EA] dark:divide-[#272E3B]">
                {filteredEvents.map((evt) => {
                  const canToggleVisibility =
                    evt.status !== 'DRAFT' && evt.status !== 'PENDING';
                  const canCancel =
                    evt.status !== 'CANCELLED' && evt.status !== 'COMPLETED';

                  return (
                    <tr
                      key={evt.id}
                      className="transition hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={evt.imageUrl}
                            alt={evt.title}
                            className="h-11 w-11 shrink-0 rounded-xl border border-[#E5E5EA] object-cover dark:border-[#272E3B]"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {evt.title}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                              {evt.organiserName} • {evt.category}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <p className="flex items-center gap-1.5 text-[#1D1D1F] dark:text-[#F5F5F7]">
                          <Calendar className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#34D399]" />
                          <span className="whitespace-nowrap">
                            {formatEventDate(evt.startDateTime)}
                          </span>
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{evt.venue}</span>
                        </p>
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                          <Users className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                          <span>
                            {evt.registeredCount} / {evt.capacity}
                          </span>
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadge(evt.status)}`}
                          >
                            {evt.status}
                          </span>
                          {evt.hiddenFromDiscover && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                              <EyeOff className="h-2.5 w-2.5" />
                              <span>Hidden on Discover</span>
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectedEvent(evt)}
                            className="surface-titanium inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
                          >
                            <Eye className="h-3 w-3" />
                            <span>Inspect</span>
                          </button>

                          {canToggleVisibility && (
                            <button
                              type="button"
                              onClick={() => {
                                setVisibilityTarget({
                                  event: evt,
                                  nextHidden: !evt.hiddenFromDiscover,
                                });
                                setVisibilityReason('');
                              }}
                              className="surface-titanium inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#6E6E73] transition hover:border-amber-400 hover:text-amber-700 dark:text-[#9CA3AF] dark:hover:text-amber-300"
                            >
                              {evt.hiddenFromDiscover ? (
                                <>
                                  <Eye className="h-3 w-3" />
                                  <span>Restore</span>
                                </>
                              ) : (
                                <>
                                  <EyeOff className="h-3 w-3" />
                                  <span>Hide</span>
                                </>
                              )}
                            </button>
                          )}

                          {canCancel && (
                            <button
                              type="button"
                              onClick={() => {
                                setCancelTarget(evt);
                                setCancelReason('');
                                setCancelReasonError(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50/85 px-3 py-1.5 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
                            >
                              <XCircle className="h-3 w-3" />
                              <span>Cancel Event</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Event Details Modal */}
      {inspectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-event-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-xl rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-2xl dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029]">
            <div className="liquid-glass-popover max-h-[85vh] overflow-y-auto rounded-[27px] border-0 p-6 sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadge(inspectedEvent.status)}`}
                >
                  {inspectedEvent.status}
                </span>
                {inspectedEvent.hiddenFromDiscover && (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                    Hidden from Discover
                  </span>
                )}
              </div>

              <h2
                id="inspect-event-modal-title"
                className="mt-2.5 font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                {inspectedEvent.title}
              </h2>
              <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                Organised by <span className="font-semibold">{inspectedEvent.organiserName}</span> •{' '}
                {inspectedEvent.category}
              </p>

              <p className="mt-3 text-xs leading-relaxed text-[#1D1D1F] dark:text-[#F5F5F7]">
                {inspectedEvent.description}
              </p>

              <div className="mt-4 space-y-2 rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/85 p-4 text-xs dark:border-[#272E3B] dark:bg-[#151921]/85">
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E6E73] dark:text-[#9CA3AF]">Schedule</span>
                  <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {formatEventDate(inspectedEvent.startDateTime)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E6E73] dark:text-[#9CA3AF]">Venue</span>
                  <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {inspectedEvent.venue}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E6E73] dark:text-[#9CA3AF]">Registrations</span>
                  <span className="font-mono font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {inspectedEvent.registeredCount} / {inspectedEvent.capacity}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E6E73] dark:text-[#9CA3AF]">Created On</span>
                  <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {formatEventDate(inspectedEvent.createdAt)}
                  </span>
                </div>
              </div>

              {inspectedEvent.moderationNote && (
                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
                  <p className="font-semibold">Latest Moderation Note</p>
                  <p className="mt-1">{inspectedEvent.moderationNote}</p>
                  {inspectedEvent.moderatedBy && (
                    <p className="mt-1 text-[11px] opacity-80">
                      Recorded by {inspectedEvent.moderatedBy}
                    </p>
                  )}
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5">
                <Link
                  to={`/events/${inspectedEvent.id}`}
                  onClick={() => setInspectedEvent(null)}
                  className="surface-titanium inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
                >
                  <span>Open Event Page</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>

                <button
                  type="button"
                  onClick={() => setInspectedEvent(null)}
                  className="rounded-full bg-[#15803D] px-5 py-2 text-xs font-semibold text-white dark:bg-[#10B981] dark:text-[#051B11]"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hide / Restore Visibility Dialog */}
      {visibilityTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="visibility-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-2xl dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029]">
            <form
              onSubmit={handleConfirmVisibility}
              className="liquid-glass-popover rounded-[27px] border-0 p-6 sm:p-7"
            >
              <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400">
                {visibilityTarget.nextHidden ? (
                  <EyeOff className="h-5 w-5 shrink-0" />
                ) : (
                  <Eye className="h-5 w-5 shrink-0" />
                )}
                <h2
                  id="visibility-modal-title"
                  className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  {visibilityTarget.nextHidden
                    ? 'Hide Event from Public Discover?'
                    : 'Restore Event on Public Discover?'}
                </h2>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                {visibilityTarget.nextHidden ? (
                  <>
                    Hiding{' '}
                    <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {visibilityTarget.event.title}
                    </span>{' '}
                    removes it from public Discover feeds while keeping all existing student registrations and favourites intact.
                  </>
                ) : (
                  <>
                    Restore{' '}
                    <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {visibilityTarget.event.title}
                    </span>{' '}
                    to public Discover listings?
                  </>
                )}
              </p>

              <div className="mt-4">
                <label
                  htmlFor="visibility-reason-input"
                  className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Administrative Reason (Logged)
                </label>
                <textarea
                  id="visibility-reason-input"
                  rows={3}
                  value={visibilityReason}
                  onChange={(e) => setVisibilityReason(e.target.value)}
                  placeholder="Optional moderation note recorded in the Platform Activity Log..."
                  className="mt-1.5 w-full rounded-2xl border border-[#D4DAE3] bg-white/95 p-3 text-xs text-[#1D1D1F] placeholder-[#6E6E73]/70 focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:placeholder-[#9CA3AF]/60"
                />
              </div>

              <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setVisibilityTarget(null)}
                  className="surface-titanium rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-full bg-[#15803D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
                >
                  {isSubmitting
                    ? 'Saving...'
                    : visibilityTarget.nextHidden
                      ? 'Hide Event'
                      : 'Restore Visibility'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Event Dialog */}
      {cancelTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-cancel-event-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-2xl dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029]">
            <form
              onSubmit={handleConfirmCancelEvent}
              className="liquid-glass-popover rounded-[27px] border-0 p-6 sm:p-7"
            >
              <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                <ShieldAlert className="h-5 w-5 shrink-0" />
                <h2
                  id="admin-cancel-event-title"
                  className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Cancel Event as Administrator?
                </h2>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                Cancelling{' '}
                <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {cancelTarget.title}
                </span>{' '}
                sets its status to <span className="font-semibold">CANCELLED</span> and closes registration. Existing student registrations ({cancelTarget.registeredCount}) and favourites are never deleted.
              </p>

              <div className="mt-4">
                <label
                  htmlFor="admin-cancel-reason"
                  className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Administrative Cancellation Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="admin-cancel-reason"
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => {
                    setCancelReason(e.target.value);
                    if (cancelReasonError) setCancelReasonError(null);
                  }}
                  placeholder="e.g., Venue safety directive from Student Affairs Division (HEP)."
                  className="mt-1.5 w-full rounded-2xl border border-[#D4DAE3] bg-white/95 p-3 text-xs text-[#1D1D1F] placeholder-[#6E6E73]/70 focus:border-rose-500 focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:placeholder-[#9CA3AF]/60"
                />
                {cancelReasonError && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {cancelReasonError}
                  </p>
                )}
              </div>

              <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setCancelTarget(null)}
                  className="surface-titanium rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Keep Active
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-full bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
                >
                  {isSubmitting ? 'Cancelling...' : 'Confirm Cancellation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
