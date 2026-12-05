import React from 'react';
import { CheckCircle2, Info, Sparkles, Users } from 'lucide-react';
import { EventAtAGlanceSummary } from '../../types/ai';

interface EventAtAGlanceCardProps {
  summary: EventAtAGlanceSummary | null;
}

export const EventAtAGlanceCard: React.FC<EventAtAGlanceCardProps> = ({ summary }) => {
  if (!summary || !summary.available) {
    return null;
  }

  return (
    <section
      aria-labelledby="event-at-a-glance-heading"
      className="rounded-[24px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-[0_14px_34px_rgba(15,23,42,0.055),0_2px_6px_rgba(15,23,42,0.03)] dark:from-[#363E4D] dark:via-[#252B36] dark:to-[#1B2029] dark:shadow-[0_18px_40px_rgba(0,0,0,0.48)]"
    >
      <div className="liquid-glass rounded-[23px] border-0 p-6 sm:p-7">
        {/* Section Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5EA]/90 pb-4 dark:border-[#272E3B]">
          <div className="flex items-center gap-2.5">
            <div className="surface-titanium-well flex h-9 w-9 items-center justify-center rounded-xl text-[#15803D] dark:text-[#34D399]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="event-at-a-glance-heading"
                className="font-display text-xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                Event at a Glance
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                Structured quick-read brief prepared from event details
              </p>
            </div>
          </div>

          <span className="rounded-full border border-[#15803D]/20 bg-[#E3ECE6]/85 px-3 py-1 text-[11px] font-semibold text-[#1B4332] dark:border-[#34D399]/25 dark:bg-[#10B981]/15 dark:text-[#34D399]">
            Quick Summary
          </span>
        </div>

        {/* Concise Event Summary */}
        <p className="mt-4 text-sm leading-relaxed text-[#1D1D1F]/90 dark:text-[#F5F5F7]/90 sm:text-[15px]">
          {summary.conciseSummary}
        </p>

        {/* Important Highlights */}
        {summary.highlights.length > 0 && (
          <div className="mt-5">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#15803D] dark:text-[#34D399]">
              Important Highlights
            </h3>
            <ul className="mt-2.5 space-y-2">
              {summary.highlights.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-[#1D1D1F]/85 dark:text-[#F5F5F7]/85"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#34D399]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Two-Column Grid: Who Should Attend + Key Information */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#E5E5EA] bg-white/75 p-4 dark:border-[#272E3B] dark:bg-[#141820]/75">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#15803D] dark:text-[#34D399]">
              <Users className="h-3.5 w-3.5" />
              <span>Who Should Attend</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#1D1D1F]/85 dark:text-[#F5F5F7]/85 sm:text-[13px]">
              {summary.whoShouldAttend}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E5EA] bg-white/75 p-4 dark:border-[#272E3B] dark:bg-[#141820]/75">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#15803D] dark:text-[#34D399]">
              <Info className="h-3.5 w-3.5" />
              <span>Key Information to Know</span>
            </div>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#1D1D1F]/85 dark:text-[#F5F5F7]/85 sm:text-[13px]">
              {summary.keyTakeaways.map((note, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#15803D] dark:bg-[#34D399]" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
