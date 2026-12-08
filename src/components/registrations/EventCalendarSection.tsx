import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Link2,
  Link2Off,
  MapPin,
  RefreshCw,
  Tag,
  X,
} from 'lucide-react';
import {
  CalendarViewMode,
  GoogleCalendarIntegrationStatus,
} from '../../types/calendar';
import { Registration } from '../../types/registration';
import {
  downloadAllRegistrationsIcs,
  downloadSingleRegistrationIcs,
  googleCalendarService,
} from '../../services/googleCalendarService';

interface EventCalendarSectionProps {
  userId: string;
  userEmail: string;
  registrations: Registration[];
}

interface CalendarEntry {
  registration: Registration;
  eventId: string;
  title: string;
  startDate: Date;
  dateKey: string;
  timeLabel: string;
  venue: string;
  category: string;
  statusLabel: string;
  isCancelled: boolean;
  isPast: boolean;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + d;
}

function getMondayOfWeek(anchor: Date): Date {
  const copy = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function buildMonthGridDays(monthAnchor: Date): { date: Date; inCurrentMonth: boolean }[] {
  const firstOfMonth = new Date(monthAnchor.getFullYear(), monthAnchor.getMonth(), 1);
  const startMonday = getMondayOfWeek(firstOfMonth);
  const cells: { date: Date; inCurrentMonth: boolean }[] = [];

  for (let i = 0; i < 42; i += 1) {
    const cellDate = new Date(
      startMonday.getFullYear(),
      startMonday.getMonth(),
      startMonday.getDate() + i
    );
    cells.push({
      date: cellDate,
      inCurrentMonth: cellDate.getMonth() === monthAnchor.getMonth(),
    });
  }

  return cells;
}

export const EventCalendarSection: React.FC<EventCalendarSectionProps> = ({
  userId,
  userEmail,
  registrations,
}) => {
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [selectedEntry, setSelectedEntry] = useState<CalendarEntry | null>(null);

  const [gcalStatus, setGcalStatus] = useState<GoogleCalendarIntegrationStatus>({
    connectionState: 'DISCONNECTED',
    backendConfigured: false,
    reminderMinutes: 60,
    syncedRecords: {},
    lastError: null,
  });
  const [isGcalBusy, setIsGcalBusy] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadGcal = async () => {
      const status = await googleCalendarService.getStatus(userId);
      if (active) setGcalStatus(status);
    };
    void loadGcal();
    return () => {
      active = false;
    };
  }, [userId]);

  const calendarEntries = useMemo<CalendarEntry[]>(() => {
    const seenRegistrationIds = new Set<string>();
    const nowMs = Date.now();
    const list: CalendarEntry[] = [];

    for (const reg of registrations) {
      if (seenRegistrationIds.has(reg.id)) continue;
      seenRegistrationIds.add(reg.id);

      const evt = reg.event;
      if (!evt?.startDateTime) continue;

      const startDate = new Date(evt.startDateTime);
      if (Number.isNaN(startDate.getTime())) continue;

      const isCancelled = reg.status === 'CANCELLED' || evt.status === 'CANCELLED';
      const endMs = new Date(evt.endDateTime || evt.startDateTime).getTime();
      const isPast =
        !isCancelled &&
        (reg.status === 'ATTENDED' ||
          evt.status === 'COMPLETED' ||
          (!Number.isNaN(endMs) && endMs < nowMs));

      const statusLabel = isCancelled
        ? reg.status === 'CANCELLED'
          ? 'Registration Cancelled'
          : 'Event Cancelled'
        : reg.status === 'ATTENDED'
          ? 'Attended'
          : isPast
            ? 'Completed'
            : 'Confirmed';

      list.push({
        registration: reg,
        eventId: reg.eventId,
        title: evt.title,
        startDate,
        dateKey: toLocalDateKey(startDate),
        timeLabel: startDate.toLocaleTimeString('en-MY', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        }),
        venue: evt.venue,
        category: evt.category,
        statusLabel,
        isCancelled,
        isPast,
      });
    }

    return list.sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  }, [registrations]);

  useEffect(() => {
    if (!selectedEntry) return;
    const updated = calendarEntries.find(
      (entry) => entry.registration.id === selectedEntry.registration.id
    );
    setSelectedEntry(updated ?? null);
  }, [calendarEntries, selectedEntry]);

  const entriesByDateKey = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>();
    for (const entry of calendarEntries) {
      const bucket = map.get(entry.dateKey) ?? [];
      bucket.push(entry);
      map.set(entry.dateKey, bucket);
    }
    return map;
  }, [calendarEntries]);

  const upcomingEntries = useMemo(
    () => calendarEntries.filter((e) => !e.isCancelled && !e.isPast),
    [calendarEntries]
  );

  const pastEntries = useMemo(
    () =>
      calendarEntries
        .filter((e) => !e.isCancelled && e.isPast)
        .sort((a, b) => b.startDate.getTime() - a.startDate.getTime()),
    [calendarEntries]
  );

  const todayKey = toLocalDateKey(new Date());
  const monthCells = useMemo(() => buildMonthGridDays(cursorDate), [cursorDate]);

  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(cursorDate);
    return Array.from({ length: 7 }, (_, idx) => {
      return new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    });
  }, [cursorDate]);

  const handleNavigatePrev = () => {
    if (viewMode === 'week') {
      setCursorDate(
        (prev) => new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() - 7)
      );
    } else {
      setCursorDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    }
  };

  const handleNavigateNext = () => {
    if (viewMode === 'week') {
      setCursorDate(
        (prev) => new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 7)
      );
    } else {
      setCursorDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    }
  };

  const handleJumpToday = () => {
    setCursorDate(new Date());
  };

  const handleConnectGoogleCalendar = async () => {
    setIsGcalBusy(true);
    setSyncNotice(null);
    try {
      const connected = await googleCalendarService.connectAccount(userId, userEmail);
      setGcalStatus(connected);
      if (connected.authorizationUrl) {
        window.location.href = connected.authorizationUrl;
        return;
      }
      if (connected.connectionState === 'CONNECTED_MOCK' || connected.connectionState === 'CONNECTED') {
        const synced = await googleCalendarService.syncRegistrations(
          userId,
          registrations,
          { reminderMinutes: connected.reminderMinutes }
        );
        setGcalStatus(synced);
        if (!synced.lastError) {
          setSyncNotice(
            'Preview sync completed for ' +
              registrations.length +
              ' registration(s) with ' +
              synced.reminderMinutes +
              '-minute reminders. Live Google OAuth sync activates once the Java backend endpoint is connected.'
          );
        }
      }
    } finally {
      setIsGcalBusy(false);
    }
  };

  const handleSyncAllGoogleCalendar = async () => {
    setIsGcalBusy(true);
    setSyncNotice(null);
    try {
      const synced = await googleCalendarService.syncRegistrations(userId, registrations, {
        reminderMinutes: gcalStatus.reminderMinutes,
      });
      setGcalStatus(synced);
      if (!synced.lastError) {
        const nowStr = new Date().toLocaleTimeString('en-MY', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        });
        setSyncNotice(
          'Synchronised ' +
            registrations.length +
            ' registration record(s) (including cancellation and schedule updates) at ' +
            nowStr +
            '.'
        );
      }
    } finally {
      setIsGcalBusy(false);
    }
  };

  const handleSyncSingleRegistration = async (reg: Registration) => {
    setIsGcalBusy(true);
    setSyncNotice(null);
    try {
      const synced = await googleCalendarService.syncRegistrations(userId, registrations, {
        reminderMinutes: gcalStatus.reminderMinutes,
        targetRegistrationIds: [reg.id],
      });
      setGcalStatus(synced);
      if (!synced.lastError) {
        setSyncNotice(
          'Updated "' + (reg.event?.title ?? reg.eventId) + '" in your calendar sync queue.'
        );
      }
    } finally {
      setIsGcalBusy(false);
    }
  };

  const handleReminderChange = async (minutes: number) => {
    setGcalStatus((prev) => ({ ...prev, reminderMinutes: minutes }));
    if (gcalStatus.connectionState === 'CONNECTED_MOCK' || gcalStatus.connectionState === 'CONNECTED') {
      const updated = await googleCalendarService.syncRegistrations(userId, registrations, {
        reminderMinutes: minutes,
      });
      setGcalStatus(updated);
    }
  };

  const handleDisconnectGoogleCalendar = async () => {
    setIsGcalBusy(true);
    setSyncNotice(null);
    try {
      const disconnected = await googleCalendarService.disconnectAccount(userId);
      setGcalStatus(disconnected);
    } finally {
      setIsGcalBusy(false);
    }
  };

  const handleExportAllIcs = () => {
    const exportedCount = downloadAllRegistrationsIcs(
      registrations,
      gcalStatus.reminderMinutes
    );
    if (exportedCount > 0) {
      setSyncNotice(
        'Downloaded happenu-um-registrations.ics with ' +
          exportedCount +
          ' event(s) for Apple Calendar, Google Calendar, or Outlook.'
      );
    }
  };

  const periodHeading = useMemo(() => {
    if (viewMode === 'week') {
      const start = weekDays[0];
      const end = weekDays[6];
      const startText = start.toLocaleDateString('en-MY', {
        day: 'numeric',
        month: 'short',
      });
      const endText = end.toLocaleDateString('en-MY', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      return startText + ' – ' + endText;
    }
    return cursorDate.toLocaleDateString('en-MY', {
      month: 'long',
      year: 'numeric',
    });
  }, [viewMode, cursorDate, weekDays]);

  const isConnected =
    gcalStatus.connectionState === 'CONNECTED_MOCK' ||
    gcalStatus.connectionState === 'CONNECTED';

  const statusPillClass = [
    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
    gcalStatus.lastError
      ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
      : isConnected
        ? 'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]'
        : 'border-[#D4DAE3] bg-white text-[#6E6E73] dark:border-[#2C3444] dark:bg-[#151921] dark:text-[#9CA3AF]',
  ].join(' ');

  const statusDotClass = [
    'h-1.5 w-1.5 rounded-full',
    gcalStatus.lastError
      ? 'bg-rose-500'
      : isConnected
        ? 'bg-[#15803D] dark:bg-[#34D399]'
        : 'bg-[#6E6E73]',
  ].join(' ');

  const viewTabs: { id: CalendarViewMode; label: string }[] = [
    { id: 'month', label: 'Month' },
    { id: 'week', label: 'Week' },
    { id: 'upcoming', label: 'Upcoming (' + upcomingEntries.length + ')' },
    { id: 'past', label: 'Past (' + pastEntries.length + ')' },
  ];

  return (
    <section
      aria-labelledby="registered-calendar-heading"
      className="surface-matte rounded-[28px] p-5 sm:p-7"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E5EA] pb-5 dark:border-[#272E3B] lg:flex-row lg:items-center">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
            <CalendarIcon className="h-3.5 w-3.5" />
            <span>Integrated Event Schedule</span>
          </div>
          <h2
            id="registered-calendar-heading"
            className="mt-1 font-display text-xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-2xl"
          >
            My Event Calendar
          </h2>
          <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
            Live view of your registered Universiti Malaya events, including schedule changes and cancellations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportAllIcs}
            disabled={registrations.length === 0}
            className="surface-titanium inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] disabled:opacity-50 dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
          >
            <Download className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
            <span>Export .ics</span>
          </button>

          {!isConnected ? (
            <button
              type="button"
              onClick={handleConnectGoogleCalendar}
              disabled={isGcalBusy}
              className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>{isGcalBusy ? 'Connecting...' : 'Connect Google Calendar'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleSyncAllGoogleCalendar}
                disabled={isGcalBusy}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#15803D] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
              >
                <RefreshCw
                  className={isGcalBusy ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'}
                />
                <span>{isGcalBusy ? 'Syncing...' : 'Sync All Events'}</span>
              </button>

              <button
                type="button"
                onClick={handleDisconnectGoogleCalendar}
                disabled={isGcalBusy}
                className="surface-titanium inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-[#6E6E73] transition hover:border-rose-300 hover:text-rose-600 dark:text-[#9CA3AF] dark:hover:border-rose-500/40 dark:hover:text-rose-300"
              >
                <Link2Off className="h-3.5 w-3.5" />
                <span>Disconnect</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/85 p-3.5 text-xs dark:border-[#272E3B] dark:bg-[#1C222D]/60">
        <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <span className={statusPillClass}>
              <span className={statusDotClass} />
              <span>
                {gcalStatus.lastError
                  ? 'Sync Attention Needed'
                  : isConnected
                    ? 'Google Calendar Preview Connected (Mock Mode)'
                    : 'Google Calendar Not Connected'}
              </span>
            </span>

            <span className="text-[#6E6E73] dark:text-[#9CA3AF]">
              {isConnected
                ? 'Target: ' +
                  (gcalStatus.connectedEmail ?? userEmail) +
                  ' · Live OAuth sync activates when Java backend connects.'
                : 'Connect to configure event reminders or export an .ics file anytime.'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="gcal-reminder-select"
              className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#9CA3AF]"
            >
              Reminder:
            </label>
            <select
              id="gcal-reminder-select"
              value={gcalStatus.reminderMinutes}
              onChange={(e) => void handleReminderChange(Number(e.target.value))}
              className="input-titanium rounded-lg px-2.5 py-1 text-xs font-medium"
            >
              <option value={15}>15 mins before</option>
              <option value={30}>30 mins before</option>
              <option value={60}>1 hour before</option>
              <option value={1440}>1 day before</option>
            </select>
          </div>
        </div>

        {gcalStatus.lastError && (
          <div
            role="alert"
            className="mt-3 flex flex-col justify-between gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800 sm:flex-row sm:items-center dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <div>
                <p className="font-semibold">
                  {gcalStatus.lastError.category} Issue
                </p>
                <p className="mt-0.5">{gcalStatus.lastError.message}</p>
                {gcalStatus.lastError.failedEventTitles &&
                  gcalStatus.lastError.failedEventTitles.length > 0 && (
                    <p className="mt-0.5 text-[11px] opacity-85">
                      Affected event(s):{' '}
                      {gcalStatus.lastError.failedEventTitles.join(', ')}
                    </p>
                  )}
              </div>
            </div>

            <button
              type="button"
              onClick={
                isConnected
                  ? handleSyncAllGoogleCalendar
                  : handleConnectGoogleCalendar
              }
              className="w-fit shrink-0 rounded-full bg-rose-600 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700"
            >
              Retry Sync
            </button>
          </div>
        )}

        {syncNotice && !gcalStatus.lastError && (
          <div
            role="status"
            className="mt-3 flex items-center gap-2 rounded-xl border border-[#15803D]/25 bg-[#E3ECE6]/80 px-3 py-2 text-[#1B4332] dark:border-[#34D399]/25 dark:bg-[#10B981]/15 dark:text-[#F5F5F7]"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#34D399]" />
            <span>{syncNotice}</span>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div
          role="tablist"
          aria-label="Calendar display mode"
          className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-[#D4DAE3] bg-[#FAF9F6] p-1 dark:border-[#272E3B] dark:bg-[#0B0D10]/70"
        >
          {viewTabs.map((tab) => {
            const active = viewMode === tab.id;
            const tabClass = [
              'rounded-xl px-3.5 py-1.5 text-xs font-semibold transition',
              active
                ? 'bg-[#15803D] text-white shadow-2xs dark:bg-[#10B981] dark:text-[#051B11]'
                : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]',
            ].join(' ');
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setViewMode(tab.id)}
                className={tabClass}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {(viewMode === 'month' || viewMode === 'week') && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleJumpToday}
              className="surface-titanium rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45"
            >
              Today
            </button>

            <div className="inline-flex items-center gap-1 rounded-full border border-[#D4DAE3] bg-white px-2 py-1 dark:border-[#2C3444] dark:bg-[#151921]">
              <button
                type="button"
                onClick={handleNavigatePrev}
                aria-label={viewMode === 'week' ? 'Previous week' : 'Previous month'}
                className="rounded-full p-1 text-[#6E6E73] hover:bg-black/[0.04] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:bg-white/[0.06] dark:hover:text-[#F5F5F7]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[140px] text-center text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {periodHeading}
              </span>
              <button
                type="button"
                onClick={handleNavigateNext}
                aria-label={viewMode === 'week' ? 'Next week' : 'Next month'}
                className="rounded-full p-1 text-[#6E6E73] hover:bg-black/[0.04] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:bg-white/[0.06] dark:hover:text-[#F5F5F7]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {selectedEntry && (
        <div
          role="region"
          aria-label="Selected calendar event details"
          className="mt-5 rounded-2xl bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-md dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029]"
        >
          <div className="liquid-glass-popover rounded-[15px] border-0 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={[
                      'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                      selectedEntry.isCancelled
                        ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                        : selectedEntry.isPast
                          ? 'border-[#D4DAE3] bg-[#F0F1F0] text-[#6E6E73] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#9CA3AF]'
                          : 'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]',
                    ].join(' ')}
                  >
                    {selectedEntry.statusLabel}
                  </span>

                  <span className="inline-flex items-center gap-1 rounded-full border border-[#E5E5EA] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#9CA3AF]">
                    <Tag className="h-3 w-3 text-[#15803D] dark:text-[#34D399]" />
                    <span>{selectedEntry.category}</span>
                  </span>
                </div>

                <h3 className="mt-2 font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {selectedEntry.title}
                </h3>

                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#1D1D1F]/85 dark:text-[#F5F5F7]/85">
                    <CalendarIcon className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                    <span>
                      {selectedEntry.startDate.toLocaleDateString('en-MY', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                    <span>{selectedEntry.timeLabel}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                    <span>{selectedEntry.venue}</span>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                aria-label="Close event preview"
                className="rounded-full p-1.5 text-[#6E6E73] hover:bg-black/[0.05] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:bg-white/[0.08] dark:hover:text-[#F5F5F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[#E5E5EA] pt-3.5 dark:border-[#272E3B]">
              <Link
                to={'/events/' + selectedEntry.eventId}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#15803D] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
              >
                <span>Open Event Details</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>

              <button
                type="button"
                onClick={() =>
                  downloadSingleRegistrationIcs(
                    selectedEntry.registration,
                    gcalStatus.reminderMinutes
                  )
                }
                className="surface-titanium inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                <Download className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                <span>Download .ics</span>
              </button>

              {isConnected && (
                <button
                  type="button"
                  disabled={isGcalBusy}
                  onClick={() =>
                    void handleSyncSingleRegistration(selectedEntry.registration)
                  }
                  className="surface-titanium inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                  <span>Sync This Event</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="mt-5">
        {viewMode === 'month' && (
          <div className="overflow-x-auto">
            <div className="min-w-[640px] overflow-hidden rounded-2xl border border-[#E5E5EA] bg-white dark:border-[#272E3B] dark:bg-[#11151C]">
              <div className="grid grid-cols-7 border-b border-[#E5E5EA] bg-[#F5F6F8] dark:border-[#272E3B] dark:bg-[#161B24]">
                {WEEKDAY_LABELS.map((day) => (
                  <div
                    key={day}
                    className="px-2.5 py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]"
                  >
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 divide-x divide-y divide-[#E5E5EA] dark:divide-[#272E3B]">
                {monthCells.map(({ date, inCurrentMonth }) => {
                  const key = toLocalDateKey(date);
                  const dayEntries = entriesByDateKey.get(key) ?? [];
                  const isToday = key === todayKey;

                  const cellClass = [
                    'min-h-[104px] p-2 transition-colors',
                    inCurrentMonth
                      ? 'bg-white dark:bg-[#11151C]'
                      : 'bg-[#FAF9F6]/75 opacity-60 dark:bg-[#0C0F14]',
                  ].join(' ');

                  const dateBadgeClass = [
                    'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                    isToday
                      ? 'bg-[#15803D] text-white dark:bg-[#10B981] dark:text-[#051B11]'
                      : 'text-[#1D1D1F] dark:text-[#F5F5F7]',
                  ].join(' ');

                  return (
                    <div key={key} className={cellClass}>
                      <div className="flex items-center justify-between">
                        <span className={dateBadgeClass}>{date.getDate()}</span>
                      </div>

                      <div className="mt-1.5 space-y-1">
                        {dayEntries.map((entry) => {
                          const isSelected =
                            selectedEntry?.registration.id === entry.registration.id;
                          const pillClass = [
                            'w-full rounded-lg border px-2 py-1 text-left text-[11px] leading-tight transition',
                            entry.isCancelled
                              ? 'border-rose-200 bg-rose-50/85 text-rose-700 line-through dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                              : isSelected
                                ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#051B11]'
                                : 'border-[#15803D]/25 bg-[#E3ECE6]/85 text-[#1B4332] hover:border-[#15803D] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#F5F5F7] dark:hover:border-[#34D399]',
                          ].join(' ');

                          return (
                            <button
                              key={entry.registration.id}
                              type="button"
                              onClick={() => setSelectedEntry(entry)}
                              className={pillClass}
                            >
                              <span className="block truncate font-semibold">
                                {entry.timeLabel} · {entry.title}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {viewMode === 'week' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
            {weekDays.map((dayDate) => {
              const key = toLocalDateKey(dayDate);
              const dayEntries = entriesByDateKey.get(key) ?? [];
              const isToday = key === todayKey;

              const colClass = [
                'flex min-h-[170px] flex-col rounded-2xl border p-3',
                isToday
                  ? 'border-[#15803D]/45 bg-[#E3ECE6]/35 dark:border-[#34D399]/40 dark:bg-[#10B981]/10'
                  : 'border-[#E5E5EA] bg-white dark:border-[#272E3B] dark:bg-[#11151C]',
              ].join(' ');

              const dayNumClass = [
                'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold tabular-nums',
                isToday
                  ? 'bg-[#15803D] text-white dark:bg-[#10B981] dark:text-[#051B11]'
                  : 'text-[#1D1D1F] dark:text-[#F5F5F7]',
              ].join(' ');

              return (
                <div key={key} className={colClass}>
                  <div className="flex items-center justify-between border-b border-[#E5E5EA] pb-2 dark:border-[#272E3B]">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                      {dayDate.toLocaleDateString('en-MY', { weekday: 'short' })}
                    </span>
                    <span className={dayNumClass}>{dayDate.getDate()}</span>
                  </div>

                  <div className="mt-2.5 flex-1 space-y-2">
                    {dayEntries.length === 0 ? (
                      <p className="pt-4 text-center text-[11px] text-[#6E6E73]/70 dark:text-[#9CA3AF]/60">
                        No events
                      </p>
                    ) : (
                      dayEntries.map((entry) => {
                        const cardClass = [
                          'w-full rounded-xl border p-2.5 text-left transition',
                          entry.isCancelled
                            ? 'border-rose-200 bg-rose-50/85 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                            : 'border-[#15803D]/25 bg-[#E3ECE6]/75 text-[#1D1D1F] hover:border-[#15803D] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#F5F5F7] dark:hover:border-[#34D399]',
                        ].join(' ');

                        return (
                          <button
                            key={entry.registration.id}
                            type="button"
                            onClick={() => setSelectedEntry(entry)}
                            className={cardClass}
                          >
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#15803D] dark:text-[#34D399]">
                              {entry.timeLabel}
                            </p>
                            <p
                              className={
                                entry.isCancelled
                                  ? 'mt-0.5 line-clamp-2 text-xs font-semibold line-through'
                                  : 'mt-0.5 line-clamp-2 text-xs font-semibold'
                              }
                            >
                              {entry.title}
                            </p>
                            <p className="mt-1 truncate text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                              {entry.venue}
                            </p>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {(viewMode === 'upcoming' || viewMode === 'past') && (
          <div className="space-y-2.5">
            {(viewMode === 'upcoming' ? upcomingEntries : pastEntries).length === 0 ? (
              <div className="rounded-2xl border border-[#E5E5EA] bg-white p-8 text-center text-xs text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#11151C] dark:text-[#9CA3AF]">
                {viewMode === 'upcoming'
                  ? 'No upcoming registered events scheduled on your calendar.'
                  : 'No past registered events recorded on your calendar yet.'}
              </div>
            ) : (
              (viewMode === 'upcoming' ? upcomingEntries : pastEntries).map((entry) => (
                <div
                  key={entry.registration.id}
                  onClick={() => setSelectedEntry(entry)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedEntry(entry);
                    }
                  }}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E5E5EA] bg-white p-4 transition hover:border-[#15803D]/45 sm:flex-row sm:items-center dark:border-[#272E3B] dark:bg-[#11151C] dark:hover:border-[#34D399]/45"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-[#15803D]/25 bg-[#E3ECE6] px-2.5 py-0.5 text-[11px] font-semibold text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]">
                        {entry.statusLabel}
                      </span>
                      <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                        {entry.category}
                      </span>
                    </div>
                    <p className="mt-1.5 font-display text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {entry.title}
                    </p>
                    <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                      {entry.startDate.toLocaleDateString('en-MY', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}{' '}
                      · {entry.timeLabel} · {entry.venue}
                    </p>
                  </div>

                  <Link
                    to={'/events/' + entry.eventId}
                    onClick={(e) => e.stopPropagation()}
                    className="surface-titanium inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
                  >
                    <span>Event Details</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
};
