import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { organiserService } from '../../services/organiserService';
import { CreateOrUpdateEventRequest, Event } from '../../types/event';
import { EventForm } from '../../components/organiser/EventForm';

export const EditEventPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const { user } = useAuth();
  const [event, setEvent] = useState<Event | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!eventId) {
      setLoadError('Missing event identifier.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);

    void organiserService
      .getOrganiserEventById(eventId, user)
      .then((found) => {
        if (active) setEvent(found);
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load this event for editing.'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [eventId, user]);

  const handleUpdate = async (payload: CreateOrUpdateEventRequest) => {
    if (!eventId) throw new Error('Missing event identifier.');
    const updated = await organiserService.updateEvent(eventId, payload, user);
    setEvent(updated);
    return updated;
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/organiser/events"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E6E73] transition hover:text-[#15803D] dark:text-[#9CA3AF] dark:hover:text-[#34D399]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Manage Events</span>
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-3xl">
          Edit Event
        </h1>
        <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
          Update event details while preserving existing student registrations and saved favourites.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-[28px] bg-[#E5E5EA] dark:bg-[#151921]" />
          <div className="h-44 animate-pulse rounded-[28px] bg-[#E5E5EA] dark:bg-[#151921]" />
        </div>
      ) : loadError || !event ? (
        <div role="alert" className="surface-matte rounded-[28px] p-8 text-center sm:p-10">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
            <AlertCircle className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Unable to Open Event Editor
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
            {loadError ?? 'The event could not be found.'}
          </p>
          <div className="mt-6">
            <Link
              to="/organiser/events"
              className="inline-flex items-center justify-center rounded-full bg-[#15803D] px-5 py-2.5 text-xs font-semibold text-white dark:bg-[#10B981] dark:text-[#051B11]"
            >
              Return to Manage Events
            </Link>
          </div>
        </div>
      ) : (
        <EventForm mode="edit" initialEvent={event} onSubmit={handleUpdate} />
      )}
    </div>
  );
};
