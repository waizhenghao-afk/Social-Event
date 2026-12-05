import React from 'react';
import { Compass, Sparkles } from 'lucide-react';
import { Event } from '../../types/event';
import { EventCard } from './EventCard';

interface RecommendedEventsProps {
  events: Event[];
  isAuthenticated: boolean;
  favouriteIds: string[];
  onToggleFavourite: (eventId: string) => void;
  onBeforeNavigate?: () => void;
}

export const RecommendedEvents: React.FC<RecommendedEventsProps> = ({
  events,
  isAuthenticated,
  favouriteIds,
  onToggleFavourite,
  onBeforeNavigate,
}) => {
  if (events.length === 0) return null;

  return (
    <section aria-labelledby="recommended-events-heading" className="py-10">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
            {isAuthenticated ? (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>Curated For Your Profile</span>
              </>
            ) : (
              <>
                <Compass className="h-3.5 w-3.5" />
                <span>Campus Highlights</span>
              </>
            )}
          </div>

          <h2
            id="recommended-events-heading"
            className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[28px]"
          >
            {isAuthenticated ? 'Recommended for You' : 'Featured Events'}
          </h2>

          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
            {isAuthenticated
              ? 'Events selected around your interests and campus activity.'
              : 'Highlighted events happening across Universiti Malaya.'}
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            isFavourite={favouriteIds.includes(event.id)}
            onToggleFavourite={onToggleFavourite}
            showRecommendedTag={isAuthenticated}
            onBeforeNavigate={onBeforeNavigate}
          />
        ))}
      </div>
    </section>
  );
};
