import React from 'react';
import { Search, Sparkles, X } from 'lucide-react';

interface ShortcutItem {
  label: string;
  categoryValue: string;
}

const CAMPUS_SHORTCUTS: ShortcutItem[] = [
  { label: 'Technology', categoryValue: 'Technology' },
  { label: 'Sports', categoryValue: 'Sports' },
  { label: 'Career', categoryValue: 'Career' },
  { label: 'Arts & Culture', categoryValue: 'Arts & Culture' },
  { label: 'Workshops', categoryValue: 'Workshop' },
];

interface EventSearchBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedCategory: string;
  onSelectShortcutCategory: (category: string) => void;
}

export const EventSearchBar: React.FC<EventSearchBarProps> = ({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectShortcutCategory,
}) => {
  return (
    <div className="w-full">
      {/* Unified Titanium × Liquid Glass Search Capsule */}
      <div className="search-bar-rim relative rounded-[22px] p-[1px]">
        <div className="search-bar-surface relative rounded-[21px] px-4 py-3.5">
          {/* Foreground Controls Isolated Above Specular Sheen Layer */}
          <div className="relative z-10 flex w-full items-center">
            {/* Machined Titanium Search Icon Well */}
            <div className="search-bar-icon-well flex h-8 w-8 shrink-0 items-center justify-center rounded-xl">
              <Search className="h-4 w-4" />
            </div>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search events, organisations, venues..."
              aria-label="Search events, organisations, venues"
              className="w-full bg-transparent px-3.5 text-sm font-normal text-[#1D1D1F] placeholder-[#6E6E73] focus:outline-none dark:text-[#F5F5F7] dark:placeholder-[#9CA3AF] sm:text-[15px]"
            />

            {searchQuery.trim().length > 0 && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search query"
                className="search-bar-clear-btn ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Category Shortcut Pills */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="inline-flex shrink-0 items-center gap-1.5 pr-1 text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
          <Sparkles className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
          <span>Popular:</span>
        </span>

        {CAMPUS_SHORTCUTS.map((shortcut) => {
          const isActive =
            selectedCategory.toLowerCase() === shortcut.categoryValue.toLowerCase();

          return (
            <button
              key={shortcut.label}
              type="button"
              onClick={() =>
                onSelectShortcutCategory(isActive ? 'All Categories' : shortcut.categoryValue)
              }
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all duration-200 ${
                isActive
                  ? 'border-[#15803D] bg-[#15803D] text-white shadow-[0_2px_8px_rgba(21,128,61,0.22)] dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#0B0D10] dark:shadow-[0_2px_10px_rgba(16,185,129,0.24)]'
                  : 'border-[#D5DBE4] bg-gradient-to-b from-white/95 to-[#F3F5F8]/95 text-[#1D1D1F] shadow-[0_1px_2px_rgba(15,23,42,0.03),inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-md hover:border-[#B8C1CE] hover:from-white hover:to-[#ECEFF4] dark:border-[#2C3444] dark:bg-gradient-to-b dark:from-[#1D2330]/90 dark:to-[#151A23]/90 dark:text-[#E5E7EB] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] dark:hover:border-[#3E485C] dark:hover:from-[#232A39] dark:hover:to-[#191F2B]'
              }`}
            >
              {shortcut.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
