import React from 'react';
import { Sparkles } from 'lucide-react';
import { GlobeCampusNode } from '../../data/globeNodes';
import { Event } from '../../types/event';

interface GlobeEventCardProps {
  node: GlobeCampusNode;
  event?: Event;
  revealProgress: number;
  emergeOffset?: { x: number; y: number };
  reducedMotion?: boolean;
  onSelect: (eventId: string) => void;
  onHoverChange: (hovered: boolean) => void;
  className?: string;
}

function formatShortSchedule(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Upcoming';
  const day = date.toLocaleDateString('en-MY', { weekday: 'short' });
  const time = date.toLocaleTimeString('en-MY', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${day}, ${time}`;
}

export const GlobeEventCard: React.FC<GlobeEventCardProps> = ({
  node,
  event,
  revealProgress,
  emergeOffset = { x: 0, y: 6 },
  reducedMotion = false,
  onSelect,
  onHoverChange,
  className = '',
}) => {
  const targetEventId = event?.id ?? node.eventId;
  const title = event ? event.title.split(':')[0].trim() : node.fallbackTitle;
  const spotsLeft = event ? Math.max(0, event.capacity - event.registeredCount) : null;

  const metaLine = event
    ? node.badgeType === 'AI PICK'
      ? `${formatShortSchedule(event.startDateTime)} • Match your interests`
      : `${formatShortSchedule(event.startDateTime)} • ${spotsLeft} spots left`
    : node.fallbackMeta;

  const clamped = reducedMotion
    ? revealProgress > 0.1
      ? 1
      : 0
    : Math.max(0, Math.min(1, revealProgress));

  const isInteractive = clamped > 0.35;
  const translateX = (1 - clamped) * emergeOffset.x;
  const translateY = (1 - clamped) * emergeOffset.y;
  const scale = 0.94 + clamped * 0.06;

  return (
    <button
      type="button"
      tabIndex={isInteractive ? 0 : -1}
      aria-hidden={!isInteractive}
      onClick={() => onSelect(targetEventId)}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
      onFocus={() => onHoverChange(true)}
      onBlur={() => onHoverChange(false)}
      style={{
        opacity: clamped,
        transform: `translate3d(${translateX.toFixed(1)}px, ${translateY.toFixed(
          1
        )}px, 0) scale(${scale.toFixed(3)})`,
      }}
      className={`liquid-glass group block w-full rounded-[18px] bg-white/90 p-3.5 text-left shadow-glass transition-[border-color,box-shadow,background-color] duration-200 hover:border-[#15803D]/55 focus:outline-none focus:ring-2 focus:ring-[#15803D]/35 dark:bg-[#151921]/90 dark:hover:border-[#34D399]/55 ${
        isInteractive ? 'pointer-events-auto' : 'pointer-events-none'
      } ${className}`}
    >
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
        {node.badgeType === 'AI PICK' ? (
          <span className="inline-flex items-center gap-1 text-[#15803D] dark:text-[#34D399]">
            <Sparkles className="h-3 w-3" />
            AI PICK
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[#15803D] dark:text-[#34D399]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#15803D] dark:bg-[#34D399]" />
            LIVE
          </span>
        )}
        <span className="truncate text-[#6E6E73] dark:text-[#9CA3AF]">• {node.venueCode}</span>
      </div>

      <p className="mt-1.5 truncate text-[13px] font-semibold tracking-tight text-[#1D1D1F] transition-colors duration-200 group-hover:text-[#15803D] dark:text-[#F5F5F7] dark:group-hover:text-[#34D399]">
        {title}
      </p>

      <p className="mt-0.5 truncate text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">{metaLine}</p>
    </button>
  );
};

