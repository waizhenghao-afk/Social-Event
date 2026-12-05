import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Calendar, Clock, Heart, MapPin, Sparkles } from 'lucide-react';
import { Event } from '../../types/event';

interface EventCardProps {
  event: Event;
  isFavourite: boolean;
  onToggleFavourite: (eventId: string) => void;
  showRecommendedTag?: boolean;
  onBeforeNavigate?: () => void;
}

function formatEventDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Date TBA';
  return date.toLocaleDateString('en-MY', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatEventStartTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Time TBA';
  return date.toLocaleTimeString('en-MY', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export const EventCard: React.FC<EventCardProps> = ({
  event,
  isFavourite,
  onToggleFavourite,
  showRecommendedTag = false,
  onBeforeNavigate,
}) => {
  const navigate = useNavigate();
  const [imgFailed, setImgFailed] = useState(false);

  const spotsLeft = Math.max(0, event.capacity - event.registeredCount);
  const isCancelled = event.status === 'CANCELLED';
  const isFull = !isCancelled && (event.status === 'FULL' || spotsLeft === 0);
  const almostThreshold = Math.max(10, Math.ceil(event.capacity * 0.15));
  const isAlmostFull = !isCancelled && !isFull && spotsLeft <= almostThreshold;

  const handleCardClick = () => {
    onBeforeNavigate?.();
    navigate(`/events/${event.id}`);
  };

  const handleFavouriteClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onToggleFavourite(event.id);
  };

  return (
    <article
      onClick={handleCardClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleCardClick();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`View details for ${event.title}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-[#E5E5EA] bg-white shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition-all duration-200 hover:-translate-y-1 hover:border-[#C7CDD6] hover:shadow-[0_14px_30px_rgba(15,23,42,0.08)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] dark:border-[#272E3B] dark:bg-[#151921] dark:shadow-[0_2px_12px_rgba(0,0,0,0.28)] dark:hover:border-[#3A4354] dark:hover:shadow-[0_16px_34px_rgba(0,0,0,0.45)] dark:focus-visible:ring-[#34D399]"
    >
      {/* 16:9 Event Image Container */}
      <div className="relative aspect-video w-full overflow-hidden bg-[#E3ECE6] dark:bg-[#1D2430]">
        {!imgFailed ? (
          <img
            src={event.imageUrl}
            alt={event.title}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#E3ECE6] via-[#F2F5F3] to-[#DCE4DF] px-4 text-center dark:from-[#18242B] dark:via-[#151921] dark:to-[#1E293B]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#15803D] dark:text-[#34D399]">
              Universiti Malaya
            </span>
            <span className="mt-1 font-display text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {event.category}
            </span>
          </div>
        )}

        {/* Top-Left Category & Optional Match Pill */}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full border border-white/60 bg-white/85 px-2.5 py-1 text-[11px] font-semibold tracking-tight text-[#1D1D1F] backdrop-blur-md dark:border-white/10 dark:bg-[#0B0D10]/80 dark:text-[#F5F5F7]">
            {event.category}
          </span>

          {showRecommendedTag && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#15803D]/25 bg-[#E3ECE6]/90 px-2.5 py-1 text-[11px] font-semibold text-[#1B4332] backdrop-blur-md dark:border-[#34D399]/30 dark:bg-[#0B0D10]/80 dark:text-[#34D399]">
              <Sparkles className="h-3 w-3" />
              <span>For You</span>
            </span>
          )}
        </div>

        {/* Top-Right Favourite Button */}
        <button
          type="button"
          onClick={handleFavouriteClick}
          aria-label={isFavourite ? 'Remove from favourites' : 'Save to favourites'}
          aria-pressed={isFavourite}
          className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-all duration-200 ${
            isFavourite
              ? 'border-rose-200 bg-white text-rose-600 shadow-sm dark:border-rose-500/30 dark:bg-[#151921] dark:text-rose-400'
              : 'border-white/60 bg-white/80 text-[#1D1D1F] hover:bg-white dark:border-white/15 dark:bg-[#0B0D10]/75 dark:text-[#F5F5F7] dark:hover:bg-[#151921]'
          }`}
        >
          <Heart
            className={`h-4 w-4 transition-transform duration-200 ${
              isFavourite ? 'scale-110 fill-current' : ''
            }`}
          />
        </button>
      </div>

      {/* Matte Card Body */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          {/* Date & Start Time */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#15803D] dark:text-[#34D399]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0" />
              <span>{formatEventDate(event.startDateTime)}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[#6E6E73] dark:text-[#9CA3AF]">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>{formatEventStartTime(event.startDateTime)}</span>
            </span>
          </div>

          {/* Event Title */}
          <h3 className="mt-2.5 line-clamp-2 font-display text-[17px] font-semibold leading-snug tracking-[-0.015em] text-[#1D1D1F] transition-colors group-hover:text-[#15803D] dark:text-[#F5F5F7] dark:group-hover:text-[#34D399]">
            {event.title}
          </h3>

          {/* Venue & Organiser */}
          <div className="mt-3.5 space-y-1.5 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#6E6E73] dark:text-[#9CA3AF]" />
              <span className="truncate font-medium text-[#1D1D1F]/85 dark:text-[#F5F5F7]/85">
                {event.venue}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-[#6E6E73] dark:text-[#9CA3AF]" />
              <span className="truncate">{event.organiserName}</span>
            </div>
          </div>
        </div>

        {/* Bottom Registration Availability Footer */}
        <div className="mt-5 flex items-center justify-between border-t border-[#E5E5EA] pt-3.5 text-xs dark:border-[#272E3B]">
          {isCancelled ? (
            <>
              <span className="inline-flex items-center rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-bold tracking-wide text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                CANCELLED
              </span>
              <span className="text-[#6E6E73] dark:text-[#9CA3AF]">Unavailable</span>
            </>
          ) : isFull ? (
            <>
              <span className="inline-flex items-center rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-bold tracking-wide text-[#1D1D1F] dark:bg-white/10 dark:text-[#F5F5F7]">
                FULL
              </span>
              <span className="tabular-nums text-[#6E6E73] dark:text-[#9CA3AF]">
                {event.registeredCount} / {event.capacity} registered
              </span>
            </>
          ) : isAlmostFull ? (
            <>
              <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                Almost full · {spotsLeft} spots left
              </span>
              <span className="tabular-nums text-[#6E6E73] dark:text-[#9CA3AF]">
                {event.registeredCount}/{event.capacity}
              </span>
            </>
          ) : (
            <>
              <span className="font-medium text-[#15803D] dark:text-[#34D399]">
                {spotsLeft} spots left
              </span>
              <span className="tabular-nums text-[#6E6E73] dark:text-[#9CA3AF]">
                {event.registeredCount} / {event.capacity} registered
              </span>
            </>
          )}
        </div>
      </div>
    </article>
  );
};
