import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { Event } from '../../types/event';
import { EventCard } from '../discover/EventCard';

interface RelatedEventsSectionProps {
  events: Event[];
  favouriteIds: string[];
  onToggleFavourite: (eventId: string) => void;
}

export const RelatedEventsSection: React.FC<RelatedEventsSectionProps> = ({
  events,
  favouriteIds,
  onToggleFavourite,
}) => {
  if (events.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="related-events-heading"
      className="mt-14 border-t border-[#E5E5EA] pt-12 dark:border-[#272E3B]"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
            Continue Exploring
          </p>
          <h2
            id="related-events-heading"
            className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]"
          >
            Related Campus Events
          </h2>
          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
            More upcoming Universiti Malaya activities in similar categories and interests.
          </p>
        </div>

        <Link
          to="/discover"
          className="surface-titanium inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
        >
          <span>Browse All Events</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((relatedEvent) => (
          <EventCard
            key={relatedEvent.id}
            event={relatedEvent}
            isFavourite={favouriteIds.includes(relatedEvent.id)}
            onToggleFavourite={onToggleFavourite}
          />
        ))}
      </div>
    </section>
  );
};
