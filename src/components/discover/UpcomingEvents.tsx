import React from 'react';
import { Event } from '../../types/event';
import { EmptyEventState } from './EmptyEventState';
import { EventCard } from './EventCard';

interface UpcomingEventsProps {
  events: Event[];
  isLoading: boolean;
  favouriteIds: string[];
  onToggleFavourite: (eventId: string) => void;
  onClearFilters: () => void;
  filterToolbar: React.ReactNode;
  onBeforeNavigate?: () => void;
}

export const UpcomingEvents: React.FC<UpcomingEventsProps> = ({
  events,
  isLoading,
  favouriteIds,
  onToggleFavourite,
  onClearFilters,
  filterToolbar,
  onBeforeNavigate,
}) => {
  return (
    <section aria-labelledby="upcoming-events-heading" className="py-10">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2
            id="upcoming-events-heading"
            className="font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[28px]"
          >
            Upcoming Events
          </h2>
          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
            Explore what&apos;s happening around campus.
          </p>
        </div>
      </div>

      {/* Discovery Filter Toolbar */}
      <div className="mt-6">{filterToolbar}</div>

      {/* Results Grid / Skeleton / Empty State */}
      <div className="mt-7">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-2xl border border-[#E5E5EA] bg-white dark:border-[#272E3B] dark:bg-[#151921]"
              >
                <div className="aspect-video w-full animate-pulse bg-[#E3ECE6]/60 dark:bg-[#1E2532]" />
                <div className="space-y-3 p-5">
                  <div className="h-3.5 w-1/3 animate-pulse rounded bg-[#E5E5EA] dark:bg-[#272E3B]" />
                  <div className="h-5 w-4/5 animate-pulse rounded bg-[#E5E5EA] dark:bg-[#272E3B]" />
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-[#E5E5EA] dark:bg-[#272E3B]" />
                </div>
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <EmptyEventState onClearFilters={onClearFilters} />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                isFavourite={favouriteIds.includes(event.id)}
                onToggleFavourite={onToggleFavourite}
                onBeforeNavigate={onBeforeNavigate}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
