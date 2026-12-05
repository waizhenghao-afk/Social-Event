import React from 'react';
import { RotateCcw, SearchX } from 'lucide-react';

interface EmptyEventStateProps {
  onClearFilters: () => void;
}

export const EmptyEventState: React.FC<EmptyEventStateProps> = ({ onClearFilters }) => {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-[#E5E5EA] bg-white px-6 py-16 text-center shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-[#272E3B] dark:bg-[#151921]">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6] text-[#15803D] dark:border-[#272E3B] dark:bg-[#0B0D10] dark:text-[#34D399]">
        <SearchX className="h-6 w-6" />
      </div>

      <h3 className="mt-5 font-display text-xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
        No events found
      </h3>

      <p className="mt-2 max-w-md text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
        Try adjusting your search or clearing some filters.
      </p>

      <button
        type="button"
        onClick={onClearFilters}
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#15803D] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition duration-200 hover:bg-[#1B4332] dark:bg-[#10B981] dark:text-[#0B0D10] dark:hover:bg-[#34D399]"
      >
        <RotateCcw className="h-4 w-4" />
        <span>Clear all filters</span>
      </button>
    </div>
  );
};
