import React from 'react';
import { Loader2 } from 'lucide-react';

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading HappenU...' }) => {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <Loader2 className="h-6 w-6 animate-spin text-brand-green" />
      <p className="mt-3 text-sm text-ink-secondary">{label}</p>
    </div>
  );
};
