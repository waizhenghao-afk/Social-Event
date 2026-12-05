import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useNavigationType } from 'react-router-dom';
import { Clock, Flame } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CompactEventCard } from '../components/discover/CompactEventCard';
import { DiscoverHero } from '../components/discover/DiscoverHero';
import { EventFilters } from '../components/discover/EventFilters';
import { RecommendedEvents } from '../components/discover/RecommendedEvents';
import { UpcomingEvents } from '../components/discover/UpcomingEvents';
import { eventService } from '../services/eventService';
import {
  Event,
  EventDateFilter,
  EventSortOption,
  FeaturedHeroEvent,
} from '../types/event';

export const DiscoverPage: React.FC = () => {
  const navigationType = useNavigationType();
  const isPopNavigation = navigationType === 'POP';
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const initialSnapshotRef = useRef(
    isPopNavigation ? eventService.loadDiscoverBrowseState() : null
  );

  const [searchQuery, setSearchQuery] = useState<string>(
    () => initialSnapshotRef.current?.searchQuery ?? ''
  );
  const [selectedCategory, setSelectedCategory] = useState<string>(
    () => initialSnapshotRef.current?.selectedCategory ?? 'All Categories'
  );
  const [selectedDate, setSelectedDate] = useState<EventDateFilter>(
    () => initialSnapshotRef.current?.selectedDate ?? 'all'
  );
  const [selectedVenue, setSelectedVenue] = useState<string>(
    () => initialSnapshotRef.current?.selectedVenue ?? 'All Venues'
  );
  const [selectedSort, setSelectedSort] = useState<EventSortOption>(
    () => initialSnapshotRef.current?.selectedSort ?? 'recommended'
  );

  const [filteredEvents, setFilteredEvents] = useState<Event[]>(() =>
    eventService.filterEventsSync({
      searchQuery: initialSnapshotRef.current?.searchQuery ?? '',
      category: initialSnapshotRef.current?.selectedCategory ?? 'All Categories',
      dateFilter: initialSnapshotRef.current?.selectedDate ?? 'all',
      venue: initialSnapshotRef.current?.selectedVenue ?? 'All Venues',
      sortBy: initialSnapshotRef.current?.selectedSort ?? 'recommended',
    })
  );

  const [allEventsCount, setAllEventsCount] = useState<number>(0);
  const [heroFeaturedEvents, setHeroFeaturedEvents] = useState<FeaturedHeroEvent[]>([]);
  const [recommendedEvents, setRecommendedEvents] = useState<Event[]>([]);
  const [popularEvents, setPopularEvents] = useState<Event[]>([]);
  const [recentlyAddedEvents, setRecentlyAddedEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const [favouriteIds, setFavouriteIds] = useState<string[]>(() =>
    isAuthenticated ? eventService.getFavouriteIds() : []
  );

  useEffect(() => {
    setFavouriteIds(isAuthenticated ? eventService.getFavouriteIds() : []);
  }, [isAuthenticated]);

  const latestFiltersRef = useRef({
    searchQuery,
    selectedCategory,
    selectedDate,
    selectedVenue,
    selectedSort,
  });

  useEffect(() => {
    latestFiltersRef.current = {
      searchQuery,
      selectedCategory,
      selectedDate,
      selectedVenue,
      selectedSort,
    };
  }, [searchQuery, selectedCategory, selectedDate, selectedVenue, selectedSort]);

  const persistCurrentBrowseSnapshot = useCallback((overrideScrollY?: number) => {
    const current = latestFiltersRef.current;
    eventService.saveDiscoverBrowseState({
      scrollY: typeof overrideScrollY === 'number' ? overrideScrollY : window.scrollY,
      searchQuery: current.searchQuery,
      selectedCategory: current.selectedCategory,
      selectedDate: current.selectedDate,
      selectedVenue: current.selectedVenue,
      selectedSort: current.selectedSort,
    });
  }, []);

  const hasRestoredScrollRef = useRef(false);
  useLayoutEffect(() => {
    if (hasRestoredScrollRef.current) return;
    hasRestoredScrollRef.current = true;

    if (isPopNavigation && initialSnapshotRef.current) {
      window.scrollTo({
        top: initialSnapshotRef.current.scrollY,
        left: 0,
        behavior: 'instant' as ScrollBehavior,
      });
    } else {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: 'instant' as ScrollBehavior,
      });
      persistCurrentBrowseSnapshot(0);
    }
  }, [isPopNavigation, persistCurrentBrowseSnapshot]);

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        persistCurrentBrowseSnapshot(window.scrollY);
        ticking = false;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [persistCurrentBrowseSnapshot]);

  useEffect(() => {
    persistCurrentBrowseSnapshot(window.scrollY);
  }, [
    searchQuery,
    selectedCategory,
    selectedDate,
    selectedVenue,
    selectedSort,
    persistCurrentBrowseSnapshot,
  ]);

  useEffect(() => {
    let isMounted = true;

    const loadInitialSections = async () => {
      const [all, featuredHero, recommended, popular, recent] = await Promise.all([
        eventService.getAllEvents(),
        eventService.getHeroFeaturedEvents(5),
        eventService.getRecommendedEvents(isAuthenticated, 3),
        eventService.getPopularEvents(4),
        eventService.getRecentlyAddedEvents(4),
      ]);

      if (!isMounted) return;
      setAllEventsCount(all.length);
      setHeroFeaturedEvents(featuredHero);
      setRecommendedEvents(recommended);
      setPopularEvents(popular);
      setRecentlyAddedEvents(recent);
    };

    loadInitialSections();
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    let isMounted = true;

    const runQuery = async () => {
      const results = await eventService.searchAndFilterEvents({
        searchQuery,
        category: selectedCategory,
        dateFilter: selectedDate,
        venue: selectedVenue,
        sortBy: selectedSort,
      });

      if (!isMounted) return;
      setFilteredEvents(results);
      setIsLoading(false);
    };

    runQuery();
    return () => {
      isMounted = false;
    };
  }, [searchQuery, selectedCategory, selectedDate, selectedVenue, selectedSort]);

  const hasActiveFilters = useMemo(() => {
    return (
      searchQuery.trim().length > 0 ||
      selectedCategory !== 'All Categories' ||
      selectedDate !== 'all' ||
      selectedVenue !== 'All Venues'
    );
  }, [searchQuery, selectedCategory, selectedDate, selectedVenue]);

  const handleClearAllFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategory('All Categories');
    setSelectedDate('all');
    setSelectedVenue('All Venues');
    setSelectedSort('recommended');
  }, []);

  const handleToggleFavourite = useCallback(
    (eventId: string) => {
      if (!isAuthenticated) {
        persistCurrentBrowseSnapshot(window.scrollY);
        navigate('/login', {
          state: {
            from: '/discover',
            reason:
              'Sign in with your Universiti Malaya student account to save events to your Favourites.',
          },
        });
        return;
      }
      const updated = eventService.toggleFavouriteId(eventId);
      setFavouriteIds(updated);
    },
    [isAuthenticated, navigate, persistCurrentBrowseSnapshot]
  );

  const handleBeforeNavigateToEvent = useCallback(() => {
    persistCurrentBrowseSnapshot(window.scrollY);
  }, [persistCurrentBrowseSnapshot]);

  return (
    <main className="min-h-screen bg-[#FAF9F6] pb-20 text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7]">
      <DiscoverHero
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCategory={selectedCategory}
        onSelectShortcutCategory={setSelectedCategory}
        totalAvailableEvents={allEventsCount}
        featuredEvents={heroFeaturedEvents}
        onBeforeNavigate={handleBeforeNavigateToEvent}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {!hasActiveFilters && (
          <div className="border-b border-[#E5E5EA] dark:border-[#272E3B]">
            <RecommendedEvents
              events={recommendedEvents}
              isAuthenticated={isAuthenticated}
              favouriteIds={favouriteIds}
              onToggleFavourite={handleToggleFavourite}
              onBeforeNavigate={handleBeforeNavigateToEvent}
            />
          </div>
        )}

        <div className="border-b border-[#E5E5EA] dark:border-[#272E3B]">
          <UpcomingEvents
            events={filteredEvents}
            isLoading={isLoading}
            favouriteIds={favouriteIds}
            onToggleFavourite={handleToggleFavourite}
            onClearFilters={handleClearAllFilters}
            onBeforeNavigate={handleBeforeNavigateToEvent}
            filterToolbar={
              <EventFilters
                selectedCategory={selectedCategory}
                onCategoryChange={setSelectedCategory}
                selectedDate={selectedDate}
                onDateChange={setSelectedDate}
                selectedVenue={selectedVenue}
                onVenueChange={setSelectedVenue}
                selectedSort={selectedSort}
                onSortChange={setSelectedSort}
                matchingCount={filteredEvents.length}
                hasActiveFilters={hasActiveFilters}
                onClearAll={handleClearAllFilters}
              />
            }
          />
        </div>

        <section
          aria-label="Popular and Recently Added Events"
          className="pt-12"
        >
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-12">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
                <Flame className="h-3.5 w-3.5" />
                <span>Trending Across Campus</span>
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                Popular Events
              </h2>
              <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
                High-demand sessions drawing students across Universiti Malaya.
              </p>

              <div className="mt-5 space-y-3">
                {popularEvents.map((event, idx) => (
                  <CompactEventCard
                    key={event.id}
                    event={event}
                    variant="popular"
                    rank={idx + 1}
                    onBeforeNavigate={handleBeforeNavigateToEvent}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
                <Clock className="h-3.5 w-3.5" />
                <span>Freshly Published</span>
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                Recently Added
              </h2>
              <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
                Newly announced workshops, seminars, and society activities.
              </p>

              <div className="mt-5 space-y-3">
                {recentlyAddedEvents.map((event) => (
                  <CompactEventCard
                    key={event.id}
                    event={event}
                    variant="recent"
                    onBeforeNavigate={handleBeforeNavigateToEvent}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};
