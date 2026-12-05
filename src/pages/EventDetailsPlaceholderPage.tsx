import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Calendar, Clock, MapPin, Users } from 'lucide-react';
import { eventService } from '../services/eventService';
import { Event } from '../types/event';

export const EventDetailsPlaceholderPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const [event, setEvent] = useState<Event | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!eventId) {
        setLoading(false);
        return;
      }
      const found = await eventService.getEventById(eventId);
      if (!active) return;
      setEvent(found);
      setLoading(false);
    };
    load();
    return () => {
      active = false;
    };
  }, [eventId]);

  return (
    <main className="min-h-screen bg-[#FAF9F6] px-4 py-12 text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7] sm:px-6">
      <div className="mx-auto max-w-3xl">
        <button
          type="button"
          onClick={() => navigate('/discover')}
          className="inline-flex items-center gap-2 rounded-full border border-[#E5E5EA] bg-white px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D] dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:hover:border-[#34D399]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Discover</span>
        </button>

        {loading ? (
          <div className="mt-8 h-64 animate-pulse rounded-3xl border border-[#E5E5EA] bg-white dark:border-[#272E3B] dark:bg-[#151921]" />
        ) : !event ? (
          <div className="mt-8 rounded-3xl border border-[#E5E5EA] bg-white p-10 text-center dark:border-[#272E3B] dark:bg-[#151921]">
            <h1 className="font-display text-2xl font-bold">Event not found</h1>
            <p className="mt-2 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
              The requested event ID ({eventId}) does not match any mock campus event.
            </p>
          </div>
        ) : (
          <div className="mt-8 overflow-hidden rounded-3xl border border-[#E5E5EA] bg-white p-6 shadow-sm dark:border-[#272E3B] dark:bg-[#151921] sm:p-8">
            <span className="inline-flex rounded-full bg-[#E3ECE6] px-3 py-1 text-xs font-semibold text-[#1B4332] dark:bg-[#10B981]/15 dark:text-[#34D399]">
              {event.category} · {event.status}
            </span>

            <h1 className="mt-4 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {event.title}
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
              {event.description}
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 border-t border-[#E5E5EA] pt-6 text-xs text-[#6E6E73] dark:border-[#272E3B] dark:text-[#9CA3AF] sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
                <span>
                  {new Date(event.startDateTime).toLocaleDateString('en-MY', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
                <span>
                  {new Date(event.startDateTime).toLocaleTimeString('en-MY', {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true,
                  })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
                <span>{event.venue}</span>
              </div>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
                <span>{event.organiserName}</span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
                <span>
                  {event.registeredCount} / {event.capacity} registered
                </span>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6] p-4 text-xs text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#0B0D10] dark:text-[#9CA3AF]">
              Stage 2 Route Preview (<code className="font-mono">/events/{event.id}</code>) — Full
              event details & registration flow will be implemented in Stage 3.
            </div>
          </div>
        )}
      </div>
    </main>
  );
};

export default EventDetailsPlaceholderPage;
