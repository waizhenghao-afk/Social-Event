import React from 'react';

export type BadgeTone = 'emerald' | 'sky' | 'amber' | 'red' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  dot?: boolean;
}

const toneClasses: Record<BadgeTone, string> = {
  emerald:
    'bg-emerald-600/10 text-[#15803D] border-emerald-600/20 dark:bg-emerald-500/15 dark:text-[#34D399] dark:border-emerald-500/25',
  sky: 'bg-sky-500/10 text-sky-700 border-sky-500/20 dark:bg-sky-400/15 dark:text-sky-300 dark:border-sky-400/25',
  amber:
    'bg-amber-500/10 text-amber-700 border-amber-500/20 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/25',
  red: 'bg-red-600/10 text-red-700 border-red-600/20 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/25',
  neutral: 'bg-surface-secondary text-ink-secondary border-border-subtle',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  tone = 'neutral',
  dot = false,
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${toneClasses[tone]}`}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {label}
    </span>
  );
};
