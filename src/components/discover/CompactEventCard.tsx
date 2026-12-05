import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Calendar, MapPin, Users } from 'lucide-react';
import { Event } from '../../types/event';

interface CompactEventCardProps {
  event: Event;
  variant: 'popular' | 'recent';
  rank?: number;
  onBeforeNavigate?: () => void;
}

function formatCompactDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Date TBA';
  return date.toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatRelativeAdded(createdAt: string): string {
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) return 'Recently added';
  const now = new Date();
  const diffMs = now.getTime() - created.getTime();
  const diffDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  if (diffDays === 0) return 'Added today';
  if (diffDays === 1) return 'Added 1d ago';
  if (diffDays < 14) return `Added ${diffDays}d ago`;
  return `Added ${formatCompactDate(createdAt)}`;
}

export const CompactEventCard: React.FC<CompactEventCardProps> = ({
  event,
  variant,
  rank,
  onBeforeNavigate,
}) => {
  const navigate = useNavigate();
  const [imgFailed, setImgFailed] = useState(false);

  const handleOpen = () => {
    onBeforeNavigate?.();
    navigate(`/events/${event.id}`);
  };

  return (
    <article
      onClick={handleOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleOpen();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`Open ${event.title}`}
      className="group flex items-center gap-4 rounded-2xl border border-[#E5E5EA] bg-white p-3.5 shadow-[0_1px_6px_rgba(15,23,42,0.025)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C7CDD6] hover:shadow-[0_8px_20px_rgba(15,23,42,0.06)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] dark:border-[#272E3B] dark:bg-[#151921] dark:hover:border-[#3A4354] dark:focus-visible:ring-[#34D399]"
    >
      {/* Small Thumbnail */}
      <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-[#E3ECE6] dark:bg-[#1D2430] sm:h-16 sm:w-24">
        {!imgFailed ? (
          <img
            src={event.imageUrl}
            alt={event.title}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#E3ECE6] to-[#D4E0D8] text-[10px] font-bold uppercase tracking-wider text-[#1B4332] dark:from-[#1B2632] dark:to-[#151921] dark:text-[#34D399]">
            UM
          </div>
        )}

        {variant === 'popular' && typeof rank === 'number' && (
          <span className="absolute left-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-md bg-[#1D1D1F]/85 text-[10px] font-bold text-white backdrop-blur-sm dark:bg-[#0B0D10]/85 dark:text-[#34D399]">
            {rank}
          </span>
        )}
      </div>

      {/* Editorial Details */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {variant === 'recent' ? (
            <span className="rounded-md bg-[#E3ECE6] px-2 py-0.5 text-[10px] font-semibold text-[#1B4332] dark:bg-[#10B981]/15 dark:text-[#34D399]">
              {event.category}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D] dark:text-[#34D399]">
              <Users className="h-3 w-3" />
              <span>{event.registeredCount} registered</span>
            </span>
          )}

          <span className="truncate text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
            {variant === 'recent'
              ? formatRelativeAdded(event.createdAt)
              : `${event.popularityScore}% interest`}
          </span>
        </div>

        <h4 className="mt-1 truncate font-display text-sm font-semibold text-[#1D1D1F] transition-colors group-hover:text-[#15803D] dark:text-[#F5F5F7] dark:group-hover:text-[#34D399]">
          {event.title}
        </h4>

        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3 w-3 shrink-0" />
            <span>{formatCompactDate(event.startDateTime)}</span>
          </span>
          {variant === 'popular' && (
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">{event.venue}</span>
            </span>
          )}
        </div>
      </div>

      <ArrowUpRight className="h-4 w-4 shrink-0 text-[#6E6E73] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#15803D] dark:text-[#9CA3AF] dark:group-hover:text-[#34D399]" />
    </article>
  );
};
