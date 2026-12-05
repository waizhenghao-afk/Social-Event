import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { eventService } from '../services/eventService';
import { registrationService } from '../services/registrationService';
import { EventAtAGlanceSummary } from '../types/ai';
import { Event } from '../types/event';
import { Registration } from '../types/registration';
import { EventAtAGlanceCard } from '../components/event-details/EventAtAGlanceCard';
import { EventDetailsHero } from '../components/event-details/EventDetailsHero';
import { EventInformationSection } from '../components/event-details/EventInformationSection';
import { EventRegistrationCard } from '../components/event-details/EventRegistrationCard';
import { RelatedEventsSection } from '../components/event-details/RelatedEventsSection';

export const EventDetailsPage: React.FC = () => {
  const params = useParams<{ eventId?: string; id?: string }>();
  const resolvedEventId = params.eventId ?? params.id ?? '';
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();

  const [event, setEvent] = useState<Event | null>(null);
  const [summary, setSummary] = useState<EventAtAGlanceSummary | null>(null);
  const [relatedEvents, setRelatedEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [favouriteIds, setFavouriteIds] = useState<string[]>(() =>
    isAuthenticated ? eventService.getFavouriteIds() : []
  );

  useEffect(() => {
    setFavouriteIds(isAuthenticated ? eventService.getFavouriteIds() : []);
  }, [isAuthenticated]);

  const [registration, setRegistration] = useState<Registration | null>(null);
  const [justRegistered, setJustRegistered] = useState<boolean>(false);
  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  const [registrationError, setRegistrationError] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [resolvedEventId]);

  useEffect(() => {
    let isMounted = true;

    const loadEventPageData = async () => {
      setIsLoading(true);
      setLoadError(null);
      setJustRegistered(false);
      setRegistrationError(null);

      try {
        if (!resolvedEventId) {
          if (!isMounted) return;
          setEvent(null);
          setIsLoading(false);
          return;
        }

        const [foundEvent, glanceData, related] = await Promise.all([
          eventService.getEventById(resolvedEventId),
          eventService.getEventAtAGlance(resolvedEventId),
          eventService.getRelatedEvents(resolvedEventId, 3),
        ]);

        if (!isMounted) return;

        if (!foundEvent) {
          setEvent(null);
          setSummary(null);
          setRelatedEvents([]);
          setIsLoading(false);
          return;
        }

        setEvent(foundEvent);
        setSummary(glanceData);
        setRelatedEvents(related);
      } catch (err) {
        if (!isMounted) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to load event details right now. Please try again.';
        setLoadError(message);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    void loadEventPageData();
    return () => {
      isMounted = false;
    };
  }, [resolvedEventId]);

  useEffect(() => {
    let isMounted = true;

    const checkExistingRegistration = async () => {
      if (!isAuthenticated || !user || !resolvedEventId) {
        setRegistration(null);
        return;
      }

      try {
        const existing = await registrationService.getUserRegistrationForEvent(
          resolvedEventId,
          user.id
        );
        if (!isMounted) return;
        setRegistration(existing);
      } catch {
        if (!isMounted) return;
        setRegistration(null);
      }
    };

    void checkExistingRegistration();
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, user, resolvedEventId]);

  const handleBackToDiscover = useCallback(() => {
    const historyIdx =
      typeof window !== 'undefined' &&
      typeof window.history.state?.idx === 'number'
        ? window.history.state.idx
        : 0;

    if (historyIdx > 0 && location.key !== 'default') {
      navigate(-1);
    } else {
      navigate('/discover');
    }
  }, [navigate, location.key]);

  const handleToggleFavourite = useCallback(
    (targetEventId: string) => {
      if (!isAuthenticated) {
        navigate('/login', {
          state: {
            from: '/events/' + resolvedEventId,
            reason:
              'Sign in with your Universiti Malaya student account to save events to your Favourites.',
          },
        });
        return;
      }
      const updated = eventService.toggleFavouriteId(targetEventId);
      setFavouriteIds(updated);
    },
    [isAuthenticated, navigate, resolvedEventId]
  );

  const handleRegisterForEvent = useCallback(async () => {
    if (!event || isRegistering) return;

    setIsRegistering(true);
    setRegistrationError(null);

    try {
      const createdRegistration = await registrationService.registerForEvent(
        event.id,
        user
      );
      setRegistration(createdRegistration);
      setJustRegistered(true);

      const refreshedEvent = await eventService.getEventById(event.id);
      if (refreshedEvent) {
        setEvent(refreshedEvent);
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Registration could not be completed. Please try again.';
      setRegistrationError(message);
    } finally {
      setIsRegistering(false);
    }
  }, [event, isRegistering, user]);

  if (isLoading) {
    return (
      <main
        aria-busy="true"
        aria-label="Loading event details"
        className="min-h-screen bg-[#FAF9F6] pb-20 pt-8 text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7]"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="h-9 w-36 animate-pulse rounded-full bg-[#E5E5EA] dark:bg-[#1C222D]" />
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-6">
              <div className="h-6 w-32 animate-pulse rounded-full bg-[#E5E5EA] dark:bg-[#1C222D]" />
              <div className="h-12 w-4/5 animate-pulse rounded-2xl bg-[#E5E5EA] dark:bg-[#1C222D]" />
              <div className="h-20 w-full animate-pulse rounded-2xl bg-[#E5E5EA] dark:bg-[#1C222D]" />
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="h-20 animate-pulse rounded-2xl bg-[#E5E5EA] dark:bg-[#1C222D]" />
                <div className="h-20 animate-pulse rounded-2xl bg-[#E5E5EA] dark:bg-[#1C222D]" />
              </div>
            </div>
            <div className="lg:col-span-6">
              <div className="aspect-[16/10] w-full animate-pulse rounded-[28px] bg-[#E5E5EA] dark:bg-[#1C222D]" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="min-h-[75vh] bg-[#FAF9F6] px-4 py-16 text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7] sm:px-6 lg:px-8">
        <div className="mx-auto max-w-xl">
          <div className="surface-matte rounded-[28px] p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold tracking-tight">
              Unable to Load Event
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
              {loadError}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleBackToDiscover}
                className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Return to Discover</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!event) {
    return (
      <main className="min-h-[75vh] bg-[#FAF9F6] px-4 py-16 text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7] sm:px-6 lg:px-8">
        <div className="mx-auto max-w-xl">
          <div className="rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-[0_16px_40px_rgba(15,23,42,0.06)] dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029]">
            <div className="liquid-glass rounded-[27px] border-0 p-8 text-center sm:p-10">
              <div className="surface-titanium-well mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-[#15803D] dark:text-[#34D399]">
                <Compass className="h-6 w-6" />
              </div>
              <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
                Event Not Found
              </p>
              <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-3xl">
                We couldn&apos;t find that campus event
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                The event link may have changed, or the event listing is no longer available on HappenU.
              </p>
              <div className="mt-7 flex justify-center">
                <button
                  type="button"
                  onClick={() => navigate('/discover')}
                  className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-6 py-3 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Return to Discover</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const isFavourite = favouriteIds.includes(event.id);

  return (
    <main className="min-h-screen bg-[#FAF9F6] pb-20 text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7]">
      <EventDetailsHero
        event={event}
        isFavourite={isFavourite}
        onToggleFavourite={() => handleToggleFavourite(event.id)}
        onBackToDiscover={handleBackToDiscover}
      />

      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="min-w-0 space-y-6 lg:col-span-8">
            <EventAtAGlanceCard summary={summary} />
            <EventInformationSection event={event} />
          </div>

          <div className="min-w-0 lg:sticky lg:top-24 lg:col-span-4">
            <EventRegistrationCard
              event={event}
              isAuthenticated={isAuthenticated}
              userName={user?.name}
              registration={registration}
              justRegistered={justRegistered}
              isSubmitting={isRegistering}
              errorMessage={registrationError}
              onRegister={handleRegisterForEvent}
            />
          </div>
        </div>

        <RelatedEventsSection
          events={relatedEvents}
          favouriteIds={favouriteIds}
          onToggleFavourite={handleToggleFavourite}
        />
      </div>
    </main>
  );
};
