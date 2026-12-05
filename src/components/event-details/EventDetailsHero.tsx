import React, { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Clock,
  Heart,
  MapPin,
  Users,
} from 'lucide-react';
import { Event } from '../../types/event';

interface EventDetailsHeroProps {
  event: Event;
  isFavourite: boolean;
  onToggleFavourite: () => void;
  onBackToDiscover: () => void;
}

function formatHeroDateRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime())) return 'Date TBA';

  const dateLabel = start.toLocaleDateString('en-MY', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  if (!Number.isNaN(end.getTime()) && start.toDateString() !== end.toDateString()) {
    const endDateLabel = end.toLocaleDateString('en-MY', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return `${dateLabel} – ${endDateLabel}`;
  }

  return dateLabel;
}

function formatHeroTimeRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime())) return 'Time TBA';

  const startTime = start.toLocaleTimeString('en-MY', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  if (Number.isNaN(end.getTime())) return startTime;

  const endTime = end.toLocaleTimeString('en-MY', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  return `${startTime} – ${endTime}`;
}

export const EventDetailsHero: React.FC<EventDetailsHeroProps> = ({
  event,
  isFavourite,
  onToggleFavourite,
  onBackToDiscover,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const spotsLeft = Math.max(0, event.capacity - event.registeredCount);
  const isCancelled = event.status === 'CANCELLED';
  const isCompleted = event.status === 'COMPLETED';
  const isFull = !isCancelled && !isCompleted && (event.status === 'FULL' || spotsLeft === 0);
  const almostThreshold = Math.max(10, Math.ceil(event.capacity * 0.15));
  const isAlmostFull = !isCancelled && !isCompleted && !isFull && spotsLeft <= almostThreshold;

  return (
    <section className="relative overflow-hidden border-b border-[#D8DEE7] bg-gradient-to-b from-[#F2F4F7] via-[#F8F9FA] to-[#FAF9F6] pb-10 pt-8 dark:border-[#252C39] dark:bg-gradient-to-b dark:from-[#12161F] dark:via-[#0E1118] dark:to-[#0B0D10] sm:pb-12 sm:pt-10">
      {/* Subtle Top Specular Titanium Highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent opacity-80 dark:via-white/15"
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Action Bar: History-Safe Back to Discover + Favourite Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToDiscover}
            className="surface-titanium inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition-all duration-200 hover:-translate-x-0.5 hover:border-[#15803D]/45 hover:text-[#15803D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399] dark:focus-visible:ring-[#34D399]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Discover</span>
          </button>

          <button
            type="button"
            onClick={onToggleFavourite}
            aria-pressed={isFavourite}
            aria-label={isFavourite ? 'Remove event from favourites' : 'Save event to favourites'}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] dark:focus-visible:ring-[#34D399] ${
              isFavourite
                ? 'border-rose-200 bg-rose-50/90 text-rose-700 shadow-2xs dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300'
                : 'surface-titanium text-[#1D1D1F] hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]'
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                isFavourite ? 'scale-110 fill-current' : ''
              }`}
            />
            <span>{isFavourite ? 'Saved to Favourites' : 'Save Event'}</span>
          </button>
        </div>

        {/* Hero Content Grid: Editorial Overview + Framed Cover Photography */}
        <div className="mt-7 grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Editorial Column */}
          <div className="min-w-0 lg:col-span-6">
            {/* Category & Live Availability Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4DAE3] bg-gradient-to-b from-white to-[#F2F4F7] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#15803D] shadow-[0_1px_3px_rgba(15,23,42,0.04),inset_0_1px_0_rgba(255,255,255,0.9)] dark:border-[#2C3444] dark:bg-gradient-to-b dark:from-[#1D2330] dark:to-[#151A23] dark:text-[#34D399] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#15803D] dark:bg-[#34D399]" />
                <span>{event.category}</span>
              </span>

              {isCancelled ? (
                <span className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-bold tracking-wide text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                  CANCELLED
                </span>
              ) : isCompleted ? (
                <span className="rounded-full border border-[#D4DAE3] bg-[#F0F1F0] px-3 py-1 text-[11px] font-semibold text-[#6E6E73] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#9CA3AF]">
                  CONCLUDED
                </span>
              ) : isFull ? (
                <span className="rounded-full border border-[#D4DAE3] bg-neutral-100 px-3 py-1 text-[11px] font-bold tracking-wide text-[#1D1D1F] dark:border-white/15 dark:bg-white/10 dark:text-[#F5F5F7]">
                  FULL CAPACITY
                </span>
              ) : isAlmostFull ? (
                <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                  Almost Full · {spotsLeft} spots left
                </span>
              ) : (
                <span className="rounded-full border border-[#15803D]/20 bg-[#E3ECE6]/80 px-3 py-1 text-[11px] font-semibold text-[#1B4332] dark:border-[#34D399]/25 dark:bg-[#10B981]/15 dark:text-[#34D399]">
                  Open · {spotsLeft} spots left
                </span>
              )}
            </div>

            {/* Event Title */}
            <h1 className="mt-4 font-display text-3xl font-bold leading-[1.14] tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-4xl lg:text-[42px]">
              {event.title}
            </h1>

            {/* Short Introductory Description */}
            <p className="mt-3.5 text-base leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
              {event.shortDescription ?? event.description}
            </p>

            {/* Key Event Metadata Strip */}
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="liquid-glass flex items-start gap-3 rounded-2xl p-3.5">
                <div className="surface-titanium-well flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#15803D] dark:text-[#34D399]">
                  <Calendar className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                    Date & Time
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {formatHeroDateRange(event.startDateTime, event.endDateTime)}
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                    <Clock className="h-3 w-3 shrink-0" />
                    <span>{formatHeroTimeRange(event.startDateTime, event.endDateTime)}</span>
                  </p>
                </div>
              </div>

              <div className="liquid-glass flex items-start gap-3 rounded-2xl p-3.5">
                <div className="surface-titanium-well flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#15803D] dark:text-[#34D399]">
                  <MapPin className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                    Campus Venue
                  </p>
                  <p className="mt-0.5 truncate text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {event.venue}
                  </p>
                  <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                    Universiti Malaya
                  </p>
                </div>
              </div>

              <div className="liquid-glass flex items-start gap-3 rounded-2xl p-3.5">
                <div className="surface-titanium-well flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#15803D] dark:text-[#34D399]">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                    Organiser
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {event.organiserName}
                  </p>
                </div>
              </div>

              <div className="liquid-glass flex items-start gap-3 rounded-2xl p-3.5">
                <div className="surface-titanium-well flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#15803D] dark:text-[#34D399]">
                  <Users className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                    Availability
                  </p>
                  <p className="mt-0.5 text-xs font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {isCancelled
                      ? 'Unavailable'
                      : `${event.registeredCount} / ${event.capacity} registered`}
                  </p>
                  <p className="mt-0.5 text-xs text-[#15803D] dark:text-[#34D399]">
                    {isCancelled
                      ? 'Event cancelled'
                      : isFull
                        ? '0 spots remaining'
                        : `${spotsLeft} spots remaining`}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Framed Cover Photography */}
          <div className="min-w-0 lg:col-span-6">
            <div className="rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E3E7EE] to-[#C6CDD9] p-[1px] shadow-[0_20px_48px_rgba(15,23,42,0.08),0_4px_12px_rgba(15,23,42,0.04)] dark:from-[#384254] dark:via-[#262E3D] dark:to-[#1B212D] dark:shadow-[0_24px_54px_rgba(0,0,0,0.5)]">
              <div className="overflow-hidden rounded-[27px] bg-gradient-to-b from-white via-[#F7F8FA] to-[#EFF1F5] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] dark:from-[#1B212D] dark:via-[#151A23] dark:to-[#11151D] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]">
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#E3ECE6] dark:bg-[#1A2230]">
                  {!imgFailed ? (
                    <img
                      src={event.imageUrl}
                      alt={event.title}
                      onError={() => setImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#E3ECE6] via-[#F2F5F3] to-[#DCE4DF] p-6 text-center dark:from-[#18242B] dark:via-[#151921] dark:to-[#1E293B]">
                      <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#15803D] dark:text-[#34D399]">
                        Universiti Malaya · {event.venue}
                      </span>
                      <p className="mt-2 font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {event.title}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
