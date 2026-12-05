import React from 'react';
import {
  Building2,
  Calendar,
  Clock,
  ListOrdered,
  Mail,
  MapPin,
  Tag,
} from 'lucide-react';
import { Event } from '../../types/event';

interface EventInformationSectionProps {
  event: Event;
}

function formatFullScheduleDate(startIso: string, endIso: string): {
  dateText: string;
  timeText: string;
} {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime())) {
    return { dateText: 'Date TBA', timeText: 'Time TBA' };
  }

  const startDate = start.toLocaleDateString('en-MY', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const startTime = start.toLocaleTimeString('en-MY', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  if (Number.isNaN(end.getTime())) {
    return { dateText: startDate, timeText: `${startTime} (MYT)` };
  }

  const endTime = end.toLocaleTimeString('en-MY', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  if (start.toDateString() !== end.toDateString()) {
    const endDate = end.toLocaleDateString('en-MY', {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return {
      dateText: `${startDate} to ${endDate}`,
      timeText: `${startTime} – ${endTime} (MYT)`,
    };
  }

  return {
    dateText: startDate,
    timeText: `${startTime} – ${endTime} (MYT)`,
  };
}

export const EventInformationSection: React.FC<EventInformationSectionProps> = ({
  event,
}) => {
  const { dateText, timeText } = formatFullScheduleDate(
    event.startDateTime,
    event.endDateTime
  );

  const paragraphs =
    event.fullDescription && event.fullDescription.length > 0
      ? event.fullDescription
      : [event.description];

  const hasAgenda = Boolean(event.agenda && event.agenda.length > 0);
  const hasTags = Boolean(event.tags && event.tags.length > 0);

  return (
    <div className="space-y-6">
      {/* 1. About This Event & Full Description */}
      <section
        aria-labelledby="about-event-heading"
        className="surface-matte rounded-[24px] p-6 sm:p-7"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
          Event Overview
        </p>
        <h2
          id="about-event-heading"
          className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]"
        >
          About This Event
        </h2>

        <div className="mt-4 space-y-4 text-sm leading-relaxed text-[#1D1D1F]/85 dark:text-[#F5F5F7]/85 sm:text-[15px]">
          {paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>

        {hasTags && (
          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[#E5E5EA] pt-4 dark:border-[#272E3B]">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
              <Tag className="h-3.5 w-3.5" />
              <span>Topics:</span>
            </span>
            {event.tags!.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-[#E5E5EA] bg-[#FAF9F6] px-3 py-1 text-xs font-medium text-[#1D1D1F]/80 dark:border-[#272E3B] dark:bg-[#1C222D] dark:text-[#F5F5F7]/85"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* 2. Date & Time + Venue & Location */}
      <section
        aria-labelledby="schedule-venue-heading"
        className="surface-matte rounded-[24px] p-6 sm:p-7"
      >
        <h2
          id="schedule-venue-heading"
          className="font-display text-xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]"
        >
          Date, Time & Venue
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 dark:border-[#272E3B] dark:bg-[#1C222D]/60">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#15803D] dark:text-[#34D399]">
              <Calendar className="h-4 w-4" />
              <span>Date & Time</span>
            </div>
            <p className="mt-2.5 text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {dateText}
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>{timeText}</span>
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 dark:border-[#272E3B] dark:bg-[#1C222D]/60">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#15803D] dark:text-[#34D399]">
              <MapPin className="h-4 w-4" />
              <span>Venue & Location</span>
            </div>
            <p className="mt-2.5 text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {event.venue}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
              {event.venueLocationDetail ?? `${event.venue}, Universiti Malaya, 50603 Kuala Lumpur`}
            </p>
          </div>
        </div>
      </section>

      {/* 3. Conditional Event Agenda / Schedule (Rendered ONLY when agenda items exist) */}
      {hasAgenda && (
        <section
          aria-labelledby="event-agenda-heading"
          className="surface-matte rounded-[24px] p-6 sm:p-7"
        >
          <div className="flex items-center gap-2.5">
            <div className="surface-titanium-well flex h-9 w-9 items-center justify-center rounded-xl text-[#15803D] dark:text-[#34D399]">
              <ListOrdered className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="event-agenda-heading"
                className="font-display text-xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                Event Agenda & Schedule
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                Planned programme milestones in Malaysia Time (MYT)
              </p>
            </div>
          </div>

          <ol className="mt-5 space-y-3">
            {event.agenda!.map((slot, idx) => (
              <li
                key={`${slot.time}-${idx}`}
                className="flex flex-col gap-1.5 rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 sm:flex-row sm:items-start sm:gap-4 dark:border-[#272E3B] dark:bg-[#1C222D]/60"
              >
                <span className="inline-flex w-fit shrink-0 rounded-lg border border-[#15803D]/20 bg-[#E3ECE6]/80 px-2.5 py-1 text-xs font-semibold tabular-nums text-[#1B4332] dark:border-[#34D399]/25 dark:bg-[#10B981]/15 dark:text-[#34D399]">
                  {slot.time}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {slot.title}
                  </p>
                  {slot.speakerOrNote && (
                    <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                      {slot.speakerOrNote}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* 4. Organiser Information */}
      <section
        aria-labelledby="organiser-info-heading"
        className="surface-matte rounded-[24px] p-6 sm:p-7"
      >
        <div className="flex items-start gap-3.5">
          <div className="surface-titanium-well flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[#15803D] dark:text-[#34D399]">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
              Hosted By
            </p>
            <h2
              id="organiser-info-heading"
              className="mt-1 font-display text-xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]"
            >
              {event.organiserName}
            </h2>

            {event.organiserDescription && (
              <p className="mt-2.5 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                {event.organiserDescription}
              </p>
            )}

            {event.organiserContactEmail && (
              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#E5E5EA] bg-[#FAF9F6] px-3.5 py-1.5 text-xs font-medium text-[#1D1D1F] dark:border-[#272E3B] dark:bg-[#1C222D] dark:text-[#F5F5F7]">
                <Mail className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                <span>{event.organiserContactEmail}</span>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
