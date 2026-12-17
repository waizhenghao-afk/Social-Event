import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  FileImage,
  ImagePlus,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  aiService,
  EventSafetyScanResponse,
  AIResultResponse,
  ParsedAnnouncementResponse,
} from '../../services/aiService';
import { CreateOrUpdateEventRequest, Event, EventStatus } from '../../types/event';

interface EventFormProps {
  mode: 'create' | 'edit';
  initialEvent?: Event;
  defaultOrganiserName?: string;
  onSubmit: (payload: CreateOrUpdateEventRequest) => Promise<Event>;
}

const EVENT_CATEGORIES = [
  'Technology',
  'Workshop',
  'Career',
  'Academic',
  'Arts & Culture',
  'Sports',
  'Entrepreneurship',
  'Competition',
  'Social',
  'Community',
];

const UM_QUICK_VENUES = [
  'FSKTM',
  'Dewan Tunku Canselor',
  'Kompleks Perdanasiswa',
  'UM Arena',
  'UM Main Library',
  'Faculty of Engineering',
];

const CURATED_CAMPUS_BANNERS = [
  {
    label: 'Tech & Hackathon',
    url: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Academic & Seminar',
    url: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Hands-on Workshop',
    url: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Cultural & Showcase',
    url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80',
  },
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function splitIsoToDateAndTime(iso?: string): { date: string; time: string } {
  if (!iso) return { date: '', time: '' };
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return { date: '', time: '' };
  return {
    date: `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())}`,
    time: `${pad2(parsed.getHours())}:${pad2(parsed.getMinutes())}`,
  };
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const { date, time } = splitIsoToDateAndTime(iso);
  return date && time ? `${date}T${time}` : '';
}

function buildMalaysiaIso(dateStr: string, timeStr: string): string {
  return `${dateStr}T${timeStr}:00+08:00`;
}

function formatDatetimeLocalToMalaysiaIso(localVal: string): string | undefined {
  if (!localVal.trim()) return undefined;
  return localVal.length === 16 ? `${localVal}:00+08:00` : `${localVal}+08:00`;
}

interface ValidationErrors {
  title?: string;
  shortDescription?: string;
  description?: string;
  category?: string;
  eventDate?: string;
  startTime?: string;
  endTime?: string;
  registrationDeadline?: string;
  venue?: string;
  capacity?: string;
  imageUrl?: string;
}

export const EventForm: React.FC<EventFormProps> = ({
  mode,
  initialEvent,
  defaultOrganiserName,
  onSubmit,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const initialStart = splitIsoToDateAndTime(initialEvent?.startDateTime);
  const initialEnd = splitIsoToDateAndTime(initialEvent?.endDateTime);

  const [title, setTitle] = useState(initialEvent?.title ?? '');
  const [shortDescription, setShortDescription] = useState(initialEvent?.shortDescription ?? '');
  const [description, setDescription] = useState(initialEvent?.description ?? '');
  const [category, setCategory] = useState(initialEvent?.category ?? 'Technology');
  const [status, setStatus] = useState<EventStatus>(
    initialEvent?.status && initialEvent.status !== 'CANCELLED' ? initialEvent.status : 'PUBLISHED'
  );

  const [eventDate, setEventDate] = useState(initialStart.date);
  const [startTime, setStartTime] = useState(initialStart.time || '14:00');
  const [endTime, setEndTime] = useState(initialEnd.time || '17:00');
  const [registrationDeadline, setRegistrationDeadline] = useState(
    toDatetimeLocalValue(initialEvent?.registrationDeadline)
  );
  const [cancellationDeadline, setCancellationDeadline] = useState(
    toDatetimeLocalValue(initialEvent?.cancellationDeadline)
  );

  const [venue, setVenue] = useState(initialEvent?.venue ?? '');
  const [venueLocationDetail, setVenueLocationDetail] = useState(
    initialEvent?.venueLocationDetail ?? ''
  );

  const [capacity, setCapacity] = useState<string>(
    initialEvent ? String(initialEvent.capacity) : '80'
  );
  const [registrationEnabled, setRegistrationEnabled] = useState<boolean>(
    initialEvent?.registrationEnabled ?? true
  );
  const [meritProvided, setMeritProvided] = useState<boolean>(
    initialEvent?.meritProvided ?? true
  );
  const [cancellationPolicy, setCancellationPolicy] = useState(
    initialEvent?.cancellationPolicy ?? 'Free cancellation up to 24 hours before event check-in.'
  );

  const [imageUrl, setImageUrl] = useState(
    initialEvent?.imageUrl ?? CURATED_CAMPUS_BANNERS[0].url
  );
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isPoster, setIsPoster] = useState<boolean>(initialEvent?.isPoster ?? false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savedEvent, setSavedEvent] = useState<Event | null>(null);

  const [rawAnnouncement, setRawAnnouncement] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseResult, setParseResult] = useState<ParsedAnnouncementResponse | null>(null);
  const [isClassifying, setIsClassifying] = useState(false);
  const [classifyResult, setClassifyResult] = useState<AIResultResponse | null>(null);
  const [classifyError, setClassifyError] = useState<string | null>(null);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [extractedFields, setExtractedFields] = useState<Set<string>>(new Set());

  const [safetyScan, setSafetyScan] = useState<EventSafetyScanResponse | null>(null);
  const [safetyError, setSafetyError] = useState<string | null>(null);
  const [isScanningSafety, setIsScanningSafety] = useState(false);

  useEffect(() => {
    if (!initialEvent) return;
    const s = splitIsoToDateAndTime(initialEvent.startDateTime);
    const e = splitIsoToDateAndTime(initialEvent.endDateTime);
    setTitle(initialEvent.title);
    setShortDescription(initialEvent.shortDescription ?? '');
    setDescription(initialEvent.description);
    setCategory(initialEvent.category);
    setStatus(initialEvent.status);
    setEventDate(s.date);
    setStartTime(s.time);
    setEndTime(e.time);
    setRegistrationDeadline(toDatetimeLocalValue(initialEvent.registrationDeadline));
    setCancellationDeadline(toDatetimeLocalValue(initialEvent.cancellationDeadline));
    setVenue(initialEvent.venue);
    setVenueLocationDetail(initialEvent.venueLocationDetail ?? '');
    setCapacity(String(initialEvent.capacity));
    setRegistrationEnabled(initialEvent.registrationEnabled ?? true);
    setMeritProvided(initialEvent.meritProvided ?? false);
    setCancellationPolicy(initialEvent.cancellationPolicy ?? '');
    setImageUrl(initialEvent.imageUrl);
    setIsPoster(initialEvent.isPoster ?? false);
  }, [initialEvent]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setMediaNotice('Please choose a valid PNG, JPG, or WebP image file.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMediaNotice('Image file exceeds 5 MB. Please select a smaller poster or banner.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        setUploadedFileName(file.name);
        setMediaNotice(
          'Local browser preview loaded. Permanent file upload will connect once the Java storage API is integrated.'
        );
        setErrors((prev) => ({ ...prev, imageUrl: undefined }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setImageUrl('');
    setUploadedFileName(null);
    setMediaNotice(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const validate = (): boolean => {
    const next: ValidationErrors = {};

    if (!title.trim() || title.trim().length < 5) {
      next.title = 'Enter a descriptive event title (at least 5 characters).';
    }
    if (!shortDescription.trim() || shortDescription.trim().length < 12) {
      next.shortDescription = 'Provide a concise summary (at least 12 characters) for event cards.';
    }
    if (!description.trim() || description.trim().length < 25) {
      next.description = 'Provide full event details (at least 25 characters).';
    }
    if (!category.trim()) next.category = 'Select an event category.';
    if (!eventDate) next.eventDate = 'Select the event date.';
    if (!startTime) next.startTime = 'Select the start time.';
    if (!endTime) next.endTime = 'Select the end time.';

    if (eventDate && startTime && endTime) {
      const startIso = buildMalaysiaIso(eventDate, startTime);
      const endIso = buildMalaysiaIso(eventDate, endTime);
      const startMs = new Date(startIso).getTime();
      const endMs = new Date(endIso).getTime();

      if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
        next.eventDate = 'Enter a valid date and time.';
      } else {
        if (mode === 'create' && startMs < Date.now() - 5 * 60 * 1000) {
          next.eventDate = 'Event start date and time cannot be in the past.';
        }
        if (endMs <= startMs) {
          next.endTime = 'End time must be later than start time.';
        }
        if (registrationDeadline) {
          const regDeadlineMs = new Date(
            formatDatetimeLocalToMalaysiaIso(registrationDeadline) ?? ''
          ).getTime();
          if (!Number.isNaN(regDeadlineMs) && regDeadlineMs > startMs) {
            next.registrationDeadline =
              'Registration deadline must be on or before the event start time.';
          }
        }
      }
    }

    if (!venue.trim()) {
      next.venue = 'Specify the Universiti Malaya venue name.';
    }

    const parsedCapacity = Number(capacity);
    if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1) {
      next.capacity = 'Maximum capacity must be a positive whole number (at least 1).';
    } else if (
      mode === 'edit' &&
      initialEvent &&
      parsedCapacity < initialEvent.registeredCount
    ) {
      next.capacity = `Capacity cannot be lower than the ${initialEvent.registeredCount} students already registered.`;
    }

    if (!imageUrl.trim()) {
      next.imageUrl = 'Upload a poster/banner or choose a campus cover image.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const mapCategoryToOption = (raw?: string): string => {
    if (!raw) return category;
    const match = EVENT_CATEGORIES.find(
      (cat) => cat.toLowerCase() === raw.trim().toLowerCase()
    );
    return match ?? 'Community';
  };

  const handleParseAnnouncement = async () => {
    const trimmed = rawAnnouncement.trim();
    if (trimmed.length < 15) {
      setParseError('Paste a full WhatsApp or Telegram event announcement (at least 15 characters).');
      return;
    }

    setParseError(null);
    setParseResult(null);
    setIsParsing(true);

    try {
      const response = await aiService.parseAnnouncement(trimmed);
      const p = response.parsedEvent;
      const updated = new Set<string>();

      const applyIfAllowed = (
        fieldKey: string,
        currentValue: string,
        nextValue: string | undefined,
        setter: (val: string) => void
      ) => {
        const cleanNext = nextValue?.trim() ?? '';
        if (!cleanNext) return;
        if (overwriteExisting || !currentValue.trim()) {
          setter(cleanNext);
          updated.add(fieldKey);
        }
      };

      applyIfAllowed('title', title, p.title, setTitle);

      if (p.category && (overwriteExisting || !title.trim())) {
        setCategory(mapCategoryToOption(p.category));
        updated.add('category');
      }

      const shortFromDesc = p.description
        ? p.description.replace(/\s+/g, ' ').trim().slice(0, 175)
        : '';
      applyIfAllowed('shortDescription', shortDescription, shortFromDesc, setShortDescription);
      applyIfAllowed('description', description, p.description, setDescription);

      applyIfAllowed('eventDate', eventDate, p.eventDate, setEventDate);
      applyIfAllowed('startTime', startTime, p.startTime, setStartTime);
      applyIfAllowed('endTime', endTime, p.endTime, setEndTime);

      if (p.registrationDeadline?.trim()) {
        const deadlineLocal = `${p.registrationDeadline.trim()}T23:59`;
        applyIfAllowed(
          'registrationDeadline',
          registrationDeadline,
          deadlineLocal,
          setRegistrationDeadline
        );
      }

      applyIfAllowed('venue', venue, p.venue, setVenue);

      if (p.registrationInfo?.trim() || p.targetAudience?.trim()) {
        const extraDetail = [p.targetAudience, p.registrationInfo].filter(Boolean).join(' · ');
        applyIfAllowed('venueLocationDetail', venueLocationDetail, extraDetail, setVenueLocationDetail);
      }

      if (
        Number.isFinite(p.capacity) &&
        p.capacity > 0 &&
        (overwriteExisting || capacity === '80' || !capacity.trim())
      ) {
        setCapacity(String(p.capacity));
        updated.add('capacity');
      }

      setExtractedFields(updated);
      setParseResult(response);
      setErrors({});
    } catch (err) {
      setParseError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the ILMU AI parser right now. Please try again or fill in the form manually.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleClassifyCategory = async () => {
    const t = title.trim();
    const d = (description.trim() || shortDescription.trim());
    if (!t && !d) {
      setClassifyError('Enter an Event Title or Description first so ILMU AI can classify it.');
      return;
    }
    setClassifyError(null);
    setClassifyResult(null);
    setIsClassifying(true);
    try {
      const res = await aiService.classifyEvent(t, d);
      const match = res.content.match(/Category\s*:\s*([^\n\r]+)/i);
      if (match && match[1]) {
        setCategory(mapCategoryToOption(match[1].trim()));
      }
      setClassifyResult(res);
    } catch (err) {
      setClassifyError(
        err instanceof Error ? err.message : 'Unable to classify category right now.'
      );
    } finally {
      setIsClassifying(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSavedEvent(null);
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const payload: CreateOrUpdateEventRequest = {
        title: title.trim(),
        shortDescription: shortDescription.trim(),
        description: description.trim(),
        category,
        status,
        startDateTime: buildMalaysiaIso(eventDate, startTime),
        endDateTime: buildMalaysiaIso(eventDate, endTime),
        registrationDeadline: formatDatetimeLocalToMalaysiaIso(registrationDeadline),
        cancellationDeadline: formatDatetimeLocalToMalaysiaIso(cancellationDeadline),
        venue: venue.trim(),
        venueLocationDetail: venueLocationDetail.trim() || undefined,
        capacity: Number(capacity),
        registrationEnabled,
        meritProvided,
        cancellationPolicy: cancellationPolicy.trim() || undefined,
        imageUrl: imageUrl.trim(),
        isPoster,
        organiserName: initialEvent?.organiserName ?? defaultOrganiserName,
        tags: [category, venue.trim()],
      };

      const result = await onSubmit(payload);
      setSavedEvent(result);
      window.scrollTo({ top: 0, behavior: 'smooth' });

      setSafetyScan(null);
      setSafetyError(null);
      setIsScanningSafety(true);
      aiService
        .scanEventSafety(result.id)
        .then((scan) => setSafetyScan(scan))
        .catch((scanErr) =>
          setSafetyError(
            scanErr instanceof Error
              ? scanErr.message
              : 'Scam Shield assessment is temporarily unavailable.'
          )
        )
        .finally(() => setIsScanningSafety(false));
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save event changes right now.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-2xl border border-[#D4DAE3] bg-white/90 px-4 py-2.5 text-sm text-[#1D1D1F] placeholder-[#6E6E73]/70 transition focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20 dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:placeholder-[#9CA3AF]/60 dark:focus:border-[#34D399] dark:focus:ring-[#34D399]/20';
  const labelClass = 'block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]';
  const isDiscoverable =
    savedEvent && savedEvent.status !== 'DRAFT' && savedEvent.status !== 'PENDING';

  return (
    <div className="space-y-6">
      {savedEvent && (
        <div
          role="status"
          className="surface-matte rounded-[28px] border-[#15803D]/35 p-6 dark:border-[#34D399]/35 sm:p-7"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E3ECE6] text-[#15803D] dark:bg-[#10B981]/15 dark:text-[#34D399]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#15803D] dark:text-[#34D399]">
                  {mode === 'create' ? 'Event Saved' : 'Changes Saved'}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {savedEvent.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                  {isDiscoverable
                    ? 'Your event is live in Manage Events and visible to Universiti Malaya students on Discover and Event Details.'
                    : `Saved with status ${savedEvent.status}. It appears in Manage Events and stays hidden from public Discover listings until published.`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/organiser/events"
                className="inline-flex items-center justify-center rounded-full bg-[#15803D] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
              >
                Manage Events
              </Link>
              <Link
                to={`/events/${savedEvent.id}`}
                className="surface-titanium inline-flex items-center justify-center rounded-full px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 dark:text-[#F5F5F7]"
              >
                Preview Event Page
              </Link>
              {isDiscoverable && (
                <Link
                  to="/discover"
                  className="surface-titanium inline-flex items-center justify-center rounded-full px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 dark:text-[#F5F5F7]"
                >
                  Open Discover
                </Link>
              )}
            </div>
          </div>
          {(isScanningSafety || safetyScan || safetyError) && (
            <div className="mt-4 border-t border-[#E5E5EA] pt-4 dark:border-[#272E3B]">
              {isScanningSafety && (
                <div className="flex items-center gap-2 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#15803D] dark:text-[#34D399]" />
                  <span>Running Scam Shield safety check...</span>
                </div>
              )}

              {safetyError && (
                <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>Scam Shield assessment unavailable: {safetyError}</span>
                </div>
              )}

              {safetyScan && (
                <div
                  className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-xs ${
                    safetyScan.riskLevel === 'HIGH_RISK'
                      ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                      : safetyScan.riskLevel === 'CAUTION'
                      ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'border-[#15803D]/25 bg-[#E3ECE6]/60 text-[#15803D] dark:border-[#34D399]/30 dark:bg-[#10B981]/10 dark:text-[#34D399]'
                  }`}
                >
                  {safetyScan.riskLevel === 'SAFE' ? (
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div>
                    <p className="font-semibold">
                      Scam Shield Assessment: {safetyScan.riskLevel.replace('_', ' ')}
                      {safetyScan.fallbackUsed ? ' (Offline Check)' : ' (AI-Assisted)'}
                    </p>
                    <p className="mt-0.5">{safetyScan.explanation}</p>
                    <p className="mt-1 text-[11px] opacity-80">
                      {safetyScan.notice} This automated check is not official HEP endorsement.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      <form onSubmit={handleFormSubmit} noValidate className="space-y-6">
        {/* 0. ILMU AI Event Announcement Parser */}
        {mode === 'create' && (
          <section className="surface-matte rounded-[28px] border-[#15803D]/25 p-6 dark:border-[#34D399]/25 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5">
                  <Sparkles className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
                  <h2 className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    AI Event Announcement Parser
                  </h2>
                </div>
                <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                  Have an event announcement? Let ILMU AI turn it into a structured event in seconds.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                <input
                  type="checkbox"
                  checked={overwriteExisting}
                  onChange={(e) => setOverwriteExisting(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#15803D]"
                />
                <span>Overwrite already-filled fields</span>
              </label>
            </div>

            <textarea
              id="evt-raw-announcement"
              rows={5}
              value={rawAnnouncement}
              onChange={(e) => setRawAnnouncement(e.target.value)}
              placeholder="Example: Guys! Jom join PEKOM AI Bootcamp kat FSKTM DK1 this 18 Dec, 2pm-5pm! Free entry & merit provided. Max 80 pax je, daftar before 16 Dec tau! All UM students welcome."
              className={`${inputClass} mt-4`}
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleParseAnnouncement}
                disabled={isParsing || !rawAnnouncement.trim()}
                className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
              >
                {isParsing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Parsing with ILMU AI...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Parse with ILMU AI
                  </>
                )}
              </button>

              {extractedFields.size > 0 && (
                <span className="text-[11px] font-medium text-[#15803D] dark:text-[#34D399]">
                  {extractedFields.size} field(s) populated — review and edit below before creating.
                </span>
              )}
            </div>

            {parseError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{parseError}</span>
              </div>
            )}

            {parseResult && (
              <div
                role="status"
                className={`mt-3 flex items-start gap-2 rounded-2xl border px-4 py-3 text-xs ${
                  parseResult.fallbackUsed
                    ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
                    : 'border-[#15803D]/25 bg-[#E3ECE6]/60 text-[#15803D] dark:border-[#34D399]/30 dark:bg-[#10B981]/10 dark:text-[#34D399]'
                }`}
              >
                {parseResult.fallbackUsed ? (
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div>
                  <p className="font-semibold">
                    {parseResult.aiGenerated
                      ? 'Extracted with ILMU AI'
                      : 'Extracted with HappenU Offline Parser (Fallback)'}
                  </p>
                  <p className="mt-0.5 opacity-90">{parseResult.notice}</p>
                </div>
              </div>
            )}
          </section>
        )}

        {/* 1. Basic Information */}
        <section className="surface-matte rounded-[28px] p-6 sm:p-7">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
            <h2 className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
              1. Basic Information
            </h2>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="evt-title" className={labelClass}>
                Event Title <span className="text-rose-500">*</span>
              </label>
              <input
                id="evt-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., UM Cloud & AI Developer Workshop 2026"
                className={`${inputClass} mt-1.5`}
              />
              {errors.title && (
                <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">{errors.title}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="evt-category" className={labelClass}>
                  Event Category <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  disabled={isClassifying}
                  onClick={() => void handleClassifyCategory()}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#15803D]/35 bg-[#E3ECE6]/85 px-3 py-0.5 text-[11px] font-semibold text-[#1B4332] transition hover:border-[#15803D] hover:bg-[#D5E6DB] disabled:opacity-60 dark:border-[#34D399]/35 dark:bg-[#10B981]/15 dark:text-[#34D399] dark:hover:bg-[#10B981]/25"
                >
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span>{isClassifying ? 'Classifying...' : 'Auto-Classify with AI'}</span>
                </button>
              </div>
              <select
                id="evt-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={`${inputClass} mt-1.5`}
              >
                {EVENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {classifyError && (
                <p className="mt-1.5 text-[11px] text-rose-600 dark:text-rose-400">{classifyError}</p>
              )}
              {classifyResult && (
                <p className="mt-1.5 whitespace-pre-line rounded-xl border border-[#15803D]/25 bg-[#E3ECE6]/55 px-3 py-2 text-[11px] leading-relaxed text-[#1B4332] dark:border-[#34D399]/25 dark:bg-[#10B981]/10 dark:text-[#A7F3D0]">
                  {classifyResult.content}
                </p>
              )}
              {errors.category && (
                <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">{errors.category}</p>
              )}
            </div>

            <div>
              <label htmlFor="evt-status" className={labelClass}>
                Publication Status
              </label>
              <select
                id="evt-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as EventStatus)}
                className={`${inputClass} mt-1.5`}
              >
                <option value="PUBLISHED">PUBLISHED — Visible on Discover</option>
                <option value="DRAFT">DRAFT — Saved privately for editing</option>
                <option value="PENDING">PENDING — Awaiting internal review</option>
                {mode === 'edit' && (
                  <>
                    <option value="UPCOMING">UPCOMING — Active scheduled event</option>
                    <option value="FULL">FULL — Capacity reached</option>
                    <option value="COMPLETED">COMPLETED — Event concluded</option>
                    <option value="CANCELLED">CANCELLED — Event cancelled</option>
                  </>
                )}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="evt-short-desc" className={labelClass}>
                Short Description <span className="text-rose-500">*</span>
              </label>
              <input
                id="evt-short-desc"
                type="text"
                maxLength={180}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="One-sentence highlight displayed on event cards."
                className={`${inputClass} mt-1.5`}
              />
              <div className="mt-1 flex items-center justify-between text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                <span>{errors.shortDescription ?? 'Displayed on Discover cards and summaries.'}</span>
                <span className="tabular-nums">{shortDescription.length}/180</span>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="evt-full-desc" className={labelClass}>
                Full Description <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="evt-full-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the agenda, speakers, prerequisites, and what Universiti Malaya participants will learn."
                className={`${inputClass} mt-1.5`}
              />
              {errors.description && (
                <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                  {errors.description}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* 2. Schedule */}
        <section className="surface-matte rounded-[28px] p-6 sm:p-7">
          <div className="flex items-center gap-2.5">
            <Calendar className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
            <h2 className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
              2. Schedule & Deadlines
            </h2>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-3">
            <div>
              <label htmlFor="evt-date" className={labelClass}>
                Event Date <span className="text-rose-500">*</span>
              </label>
              <input
                id="evt-date"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className={`${inputClass} mt-1.5`}
              />
              {errors.eventDate && (
                <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                  {errors.eventDate}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="evt-start-time" className={labelClass}>
                Start Time <span className="text-rose-500">*</span>
              </label>
              <input
                id="evt-start-time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className={`${inputClass} mt-1.5`}
              />
              {errors.startTime && (
                <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                  {errors.startTime}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="evt-end-time" className={labelClass}>
                End Time <span className="text-rose-500">*</span>
              </label>
              <input
                id="evt-end-time"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={`${inputClass} mt-1.5`}
              />
              {errors.endTime && (
                <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">{errors.endTime}</p>
              )}
            </div>

            <div className="sm:col-span-3 grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="evt-reg-deadline" className={labelClass}>
                  Optional Registration Deadline
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <Clock className="h-4 w-4 shrink-0 text-[#6E6E73] dark:text-[#9CA3AF]" />
                  <input
                    id="evt-reg-deadline"
                    type="datetime-local"
                    value={registrationDeadline}
                    onChange={(e) => setRegistrationDeadline(e.target.value)}
                    className={inputClass}
                  />
                </div>
                {errors.registrationDeadline && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {errors.registrationDeadline}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="evt-cancel-deadline" className={labelClass}>
                  Optional Free-Cancellation Cutoff
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <Clock className="h-4 w-4 shrink-0 text-[#6E6E73] dark:text-[#9CA3AF]" />
                  <input
                    id="evt-cancel-deadline"
                    type="datetime-local"
                    value={cancellationDeadline}
                    onChange={(e) => setCancellationDeadline(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Location */}
        <section className="surface-matte rounded-[28px] p-6 sm:p-7">
          <div className="flex items-center gap-2.5">
            <MapPin className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
            <h2 className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
              3. Campus Location
            </h2>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {UM_QUICK_VENUES.map((presetVenue) => (
              <button
                key={presetVenue}
                type="button"
                onClick={() => setVenue(presetVenue)}
                className={[
                  'rounded-full px-3 py-1.5 text-xs font-medium transition',
                  venue === presetVenue
                    ? 'bg-[#15803D] text-white dark:bg-[#10B981] dark:text-[#051B11]'
                    : 'surface-titanium text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]',
                ].join(' ')}
              >
                {presetVenue}
              </button>
            ))}
          </div>

          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="evt-venue" className={labelClass}>
                Venue Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="evt-venue"
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g., FSKTM"
                className={`${inputClass} mt-1.5`}
              />
              {errors.venue && (
                <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">{errors.venue}</p>
              )}
            </div>

            <div>
              <label htmlFor="evt-venue-detail" className={labelClass}>
                Venue Details / Room Description
              </label>
              <input
                id="evt-venue-detail"
                type="text"
                value={venueLocationDetail}
                onChange={(e) => setVenueLocationDetail(e.target.value)}
                placeholder="e.g., Dewan Kuliah 1, Block A, Level 1"
                className={`${inputClass} mt-1.5`}
              />
            </div>
          </div>
        </section>

        {/* 4. Registration & Policy */}
        <section className="surface-matte rounded-[28px] p-6 sm:p-7">
          <div className="flex items-center gap-2.5">
            <Users className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
            <h2 className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
              4. Registration, Merit & Policy
            </h2>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="evt-capacity" className={labelClass}>
                Maximum Capacity <span className="text-rose-500">*</span>
              </label>
              <input
                id="evt-capacity"
                type="number"
                min={mode === 'edit' && initialEvent ? Math.max(1, initialEvent.registeredCount) : 1}
                step={1}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className={`${inputClass} mt-1.5 tabular-nums`}
              />
              {mode === 'edit' && initialEvent && (
                <p className="mt-1 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                  Currently {initialEvent.registeredCount} registered participants.
                </p>
              )}
              {errors.capacity && (
                <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">{errors.capacity}</p>
              )}
            </div>

            <div>
              <label htmlFor="evt-cancel-policy" className={labelClass}>
                Cancellation Policy (Optional)
              </label>
              <input
                id="evt-cancel-policy"
                type="text"
                value={cancellationPolicy}
                onChange={(e) => setCancellationPolicy(e.target.value)}
                placeholder="e.g., Free cancellation up to 24 hours before the event."
                className={`${inputClass} mt-1.5`}
              />
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 transition hover:border-[#15803D]/40 dark:border-[#272E3B] dark:bg-[#151921]/70">
              <input
                type="checkbox"
                checked={registrationEnabled}
                onChange={(e) => setRegistrationEnabled(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#15803D]"
              />
              <div>
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                  Enable Student Registration
                </span>
                <p className="mt-1 text-[11px] leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                  Allow verified Universiti Malaya students to reserve seats via HappenU.
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 transition hover:border-[#15803D]/40 dark:border-[#272E3B] dark:bg-[#151921]/70">
              <input
                type="checkbox"
                checked={meritProvided}
                onChange={(e) => setMeritProvided(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#15803D]"
              />
              <div>
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  <Award className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                  Provides UM Merit Points (meritProvided)
                </span>
                <p className="mt-1 text-[11px] leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                  Merit points are recorded only after a participant&apos;s attendance/check-in is verified.
                </p>
              </div>
            </label>
          </div>
        </section>

        {/* 5. Media */}
        <section className="surface-matte rounded-[28px] p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <FileImage className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
              <h2 className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                5. Event Poster & Cover Media
              </h2>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
              <input
                type="checkbox"
                checked={isPoster}
                onChange={(e) => setIsPoster(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[#15803D]"
              />
              <span>Portrait / Promotional Poster Format</span>
            </label>
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-[#E5E5EA] bg-[#F2F4F7]/80 px-4 py-3 text-[11px] leading-relaxed text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#9CA3AF]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#34D399]" />
            <span>
              Uploaded files use a local frontend preview abstraction during prototype development. Permanent file storage will connect to the Java backend endpoint when deployed.
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="mt-5 grid gap-5 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
                >
                  {imageUrl ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Replace Image</span>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>Upload Poster / Banner</span>
                    </>
                  )}
                </button>

                {imageUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50/80 px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove Image</span>
                  </button>
                )}
              </div>

              {uploadedFileName && (
                <p className="text-xs font-medium text-[#15803D] dark:text-[#34D399]">
                  Selected file: {uploadedFileName}
                </p>
              )}

              {mediaNotice && (
                <p className="text-[11px] leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                  {mediaNotice}
                </p>
              )}

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                  Or choose a curated campus banner
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {CURATED_CAMPUS_BANNERS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setImageUrl(preset.url);
                        setUploadedFileName(null);
                        setMediaNotice(null);
                        setErrors((prev) => ({ ...prev, imageUrl: undefined }));
                      }}
                      className={[
                        'rounded-full px-3 py-1.5 text-xs font-medium transition',
                        imageUrl === preset.url
                          ? 'bg-[#15803D] text-white dark:bg-[#10B981] dark:text-[#051B11]'
                          : 'surface-titanium text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]',
                      ].join(' ')}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {errors.imageUrl && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{errors.imageUrl}</p>
              )}
            </div>

            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-[#D4DAE3] bg-[#F2F4F7] dark:border-[#272E3B] dark:bg-[#151921]">
                {imageUrl ? (
                  <div className={isPoster ? 'mx-auto aspect-[3/4] max-w-[220px]' : 'aspect-video w-full'}>
                    <img
                      src={imageUrl}
                      alt="Event media preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                    <ImagePlus className="h-6 w-6 opacity-60" />
                    <span>No image selected. Upload a poster or choose a preset banner.</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <Link
            to="/organiser/events"
            className="surface-titanium inline-flex items-center justify-center rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#9CA3AF] dark:text-[#F5F5F7]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center rounded-full bg-[#15803D] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
          >
            {isSubmitting
              ? mode === 'create'
                ? 'Creating Event...'
                : 'Saving Changes...'
              : mode === 'create'
                ? 'Create Event'
                : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};
