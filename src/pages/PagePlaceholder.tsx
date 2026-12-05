import React from 'react';
import { Card } from '../components/ui/Card';
import { StatusBadge } from '../components/ui/StatusBadge';

interface PagePlaceholderProps {
  stage: string;
  title: string;
  subtitle: string;
  javaEndpoint: string;
}

export const PagePlaceholder: React.FC<PagePlaceholderProps> = ({
  stage,
  title,
  subtitle,
  javaEndpoint,
}) => {
  return (
    <div className="mx-auto max-w-[1176px] px-4 py-12 sm:px-6">
      <Card padding="lg">
        <StatusBadge label={`Stage 0 Route Ready • ${stage}`} tone="emerald" dot />
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink-primary">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-secondary">{subtitle}</p>
        <div className="mt-5 inline-flex items-center rounded-xl border border-border-subtle bg-surface-secondary px-3.5 py-2 font-mono text-xs text-ink-secondary">
          Java REST Contract: {javaEndpoint}
        </div>
      </Card>
    </div>
  );
};
