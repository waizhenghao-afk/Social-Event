import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Compass, Heart } from 'lucide-react';
import { EventCard } from '../components/discover/EventCard';
import { eventService } from '../services/eventService';
import { Event } from '../types/event';

export const FavouritesPage: React.FC = () => {
  const [allEvents, setAllEvents] = useState<Event[]>([]);
  const [favouriteIds, setFavouriteIds] = useState<string[]>(() =>
    eventService.getFavouriteIds()
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setIsLoading(true);
      const events = await eventService.getAllEvents();
      if (!isMounted) return;
      setAllEvents(events);
      setFavouriteIds(eventService.getFavouriteIds());
      setIsLoading(false);
    };
    void load();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleToggleFavourite = useCallback((eventId: string) => {
    const updated = eventService.toggleFavouriteId(eventId);
    setFavouriteIds(updated);
  }, []);

  const savedEvents = useMemo(() => {
    const idSet = new Set(favouriteIds);
    return allEvents.filter((evt) => idSet.has(evt.id));
  }, [allEvents, favouriteIds]);

  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-20 text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7]">
      {/* Satin Titanium Editorial Header */}
      <section className="border-b border-[#D8DEE7] bg-gradient-to-b from-[#F2F4F7] via-[#F8F9FA] to-[#FAF9F6] pb-10 pt-10 dark:border-[#252C39] dark:bg-gradient-to-b dark:from-[#12161F] dark:via-[#0E1118] dark:to-[#0B0D10]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#15803D] dark:text-[#34D399]">
                Saved Collection · {savedEvents.length}
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-bold tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-4xl">
                Favourites
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF] sm:text-base">
                Your bookmarked Universiti Malaya events, synchronised across Discover and Event Details.
              </p>
            </div>

            {savedEvents.length > 0 && (
              <Link
                to="/discover"
                className="surface-titanium inline-flex h-10 w-fit items-center gap-2 rounded-full px-4 text-xs font-semibold text-[#1D1D1F] transition duration-200 hover:border-[#15803D]/45 hover:text-[#15803D] active:scale-[0.99] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
              >
                <Compass className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                <span>Browse Events</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Saved Events Grid or Empty State */}
      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-2xl bg-[#E5E5EA] dark:bg-[#151921]"
              />
            ))}
          </div>
        ) : savedEvents.length === 0 ? (
          <div className="mx-auto max-w-lg">
            <div className="rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-[0_16px_40px_rgba(15,23,42,0.06)] dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029]">
              <div className="liquid-glass rounded-[27px] border-0 p-8 text-center sm:p-10">
                <div className="surface-titanium-well mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-rose-500 dark:text-rose-400">
                  <Heart className="h-5 w-5" />
                </div>
                <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  No saved events yet
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                  Tap the heart icon on any event card or Event Details page to bookmark sessions you want to revisit later.
                </p>
                <div className="mt-7 flex justify-center">
                  <Link
                    to="/discover"
                    className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-6 py-3 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
                  >
                    <span>Explore Campus Events</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {savedEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                isFavourite={favouriteIds.includes(event.id)}
                onToggleFavourite={handleToggleFavourite}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
