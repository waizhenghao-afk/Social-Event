import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Calendar,
  Check,
  ChevronDown,
  Filter,
  Layers,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { EventDateFilter, EventSortOption } from '../../types/event';

export const CATEGORY_OPTIONS = [
  'All Categories',
  'Academic',
  'Technology',
  'Career',
  'Sports',
  'Arts & Culture',
  'Community',
  'Entrepreneurship',
  'Workshop',
  'Competition',
  'Social',
];

export const DATE_OPTIONS: Array<{ value: EventDateFilter; label: string }> = [
  { value: 'all', label: 'All dates' },
  { value: 'today', label: 'Today' },
  { value: 'this-week', label: 'This week' },
  { value: 'this-month', label: 'This month' },
  { value: 'upcoming', label: 'Upcoming' },
];

export const VENUE_OPTIONS = [
  'All Venues',
  'UM Arena',
  'Dewan Tunku Canselor',
  'FSKTM',
  'Kompleks Perdanasiswa',
  'UM Main Library',
  'Other UM venues',
];

export const SORT_OPTIONS: Array<{ value: EventSortOption; label: string }> = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'soonest', label: 'Soonest' },
  { value: 'recently-added', label: 'Recently added' },
  { value: 'most-popular', label: 'Most popular' },
];

type DropdownKey = 'category' | 'date' | 'venue' | 'sort' | null;

interface EventFiltersProps {
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  selectedDate: EventDateFilter;
  onDateChange: (date: EventDateFilter) => void;
  selectedVenue: string;
  onVenueChange: (venue: string) => void;
  selectedSort: EventSortOption;
  onSortChange: (sort: EventSortOption) => void;
  matchingCount: number;
  hasActiveFilters: boolean;
  onClearAll: () => void;
}

export const EventFilters: React.FC<EventFiltersProps> = ({
  selectedCategory,
  onCategoryChange,
  selectedDate,
  onDateChange,
  selectedVenue,
  onVenueChange,
  selectedSort,
  onSortChange,
  matchingCount,
  hasActiveFilters,
  onClearAll,
}) => {
  const [openDropdown, setOpenDropdown] = useState<DropdownKey>(null);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const activeDateLabel =
    DATE_OPTIONS.find((opt) => opt.value === selectedDate)?.label ?? 'All dates';
  const activeSortLabel =
    SORT_OPTIONS.find((opt) => opt.value === selectedSort)?.label ?? 'Recommended';

  const isCategoryActive = selectedCategory !== 'All Categories';
  const isDateActive = selectedDate !== 'all';
  const isVenueActive = selectedVenue !== 'All Venues';

  const activeFilterCount =
    Number(isCategoryActive) + Number(isDateActive) + Number(isVenueActive);

  return (
    <div ref={containerRef} className="w-full">
      {/* Toolbar Header / Mobile Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobilePanelOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E5E5EA] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D1D1F] shadow-2xs transition hover:border-[#C7CDD6] dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] md:hidden"
          >
            <Filter className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#15803D] text-[10px] font-bold text-white dark:bg-[#10B981] dark:text-[#0B0D10]">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Desktop & Tablet Liquid Glass Filter Controls */}
          <div className="hidden flex-wrap items-center gap-2.5 md:flex">
            {/* 1. Category Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'category' ? null : 'category'))
                }
                aria-expanded={openDropdown === 'category'}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium backdrop-blur-xl transition-all duration-200 ${
                  isCategoryActive
                    ? 'border-[#15803D]/45 bg-[#E3ECE6]/80 text-[#1B4332] dark:border-[#34D399]/45 dark:bg-[#10B981]/15 dark:text-[#34D399]'
                    : 'border-[#E5E5EA] bg-white/85 text-[#1D1D1F] hover:border-[#C7CDD6] dark:border-[#272E3B] dark:bg-[#151921]/85 dark:text-[#F5F5F7] dark:hover:border-[#3A4354]'
                }`}
              >
                <Layers className="h-3.5 w-3.5 opacity-75" />
                <span>{isCategoryActive ? selectedCategory : 'Category'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    openDropdown === 'category' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openDropdown === 'category' && (
                <div className="absolute left-0 z-30 mt-2 w-56 rounded-2xl border border-white/70 bg-white/90 p-1.5 shadow-[0_14px_36px_rgba(15,23,42,0.12)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#151921]/95 dark:shadow-[0_18px_40px_rgba(0,0,0,0.5)]">
                  {CATEGORY_OPTIONS.map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          onCategoryChange(cat);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                          active
                            ? 'bg-[#E3ECE6] text-[#1B4332] dark:bg-[#10B981]/20 dark:text-[#34D399]'
                            : 'text-[#1D1D1F] hover:bg-[#FAF9F6] dark:text-[#F5F5F7] dark:hover:bg-white/5'
                        }`}
                      >
                        <span>{cat}</span>
                        {active && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Date Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown((prev) => (prev === 'date' ? null : 'date'))}
                aria-expanded={openDropdown === 'date'}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium backdrop-blur-xl transition-all duration-200 ${
                  isDateActive
                    ? 'border-[#15803D]/45 bg-[#E3ECE6]/80 text-[#1B4332] dark:border-[#34D399]/45 dark:bg-[#10B981]/15 dark:text-[#34D399]'
                    : 'border-[#E5E5EA] bg-white/85 text-[#1D1D1F] hover:border-[#C7CDD6] dark:border-[#272E3B] dark:bg-[#151921]/85 dark:text-[#F5F5F7] dark:hover:border-[#3A4354]'
                }`}
              >
                <Calendar className="h-3.5 w-3.5 opacity-75" />
                <span>{isDateActive ? activeDateLabel : 'Date'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    openDropdown === 'date' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openDropdown === 'date' && (
                <div className="absolute left-0 z-30 mt-2 w-48 rounded-2xl border border-white/70 bg-white/90 p-1.5 shadow-[0_14px_36px_rgba(15,23,42,0.12)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#151921]/95 dark:shadow-[0_18px_40px_rgba(0,0,0,0.5)]">
                  {DATE_OPTIONS.map((opt) => {
                    const active = selectedDate === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          onDateChange(opt.value);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                          active
                            ? 'bg-[#E3ECE6] text-[#1B4332] dark:bg-[#10B981]/20 dark:text-[#34D399]'
                            : 'text-[#1D1D1F] hover:bg-[#FAF9F6] dark:text-[#F5F5F7] dark:hover:bg-white/5'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. Venue Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown((prev) => (prev === 'venue' ? null : 'venue'))}
                aria-expanded={openDropdown === 'venue'}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium backdrop-blur-xl transition-all duration-200 ${
                  isVenueActive
                    ? 'border-[#15803D]/45 bg-[#E3ECE6]/80 text-[#1B4332] dark:border-[#34D399]/45 dark:bg-[#10B981]/15 dark:text-[#34D399]'
                    : 'border-[#E5E5EA] bg-white/85 text-[#1D1D1F] hover:border-[#C7CDD6] dark:border-[#272E3B] dark:bg-[#151921]/85 dark:text-[#F5F5F7] dark:hover:border-[#3A4354]'
                }`}
              >
                <MapPin className="h-3.5 w-3.5 opacity-75" />
                <span>{isVenueActive ? selectedVenue : 'Venue'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    openDropdown === 'venue' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openDropdown === 'venue' && (
                <div className="absolute left-0 z-30 mt-2 w-56 rounded-2xl border border-white/70 bg-white/90 p-1.5 shadow-[0_14px_36px_rgba(15,23,42,0.12)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#151921]/95 dark:shadow-[0_18px_40px_rgba(0,0,0,0.5)]">
                  {VENUE_OPTIONS.map((v) => {
                    const active = selectedVenue === v;
                    return (
                      <button
                        key={v}
                        type="button"
                        onClick={() => {
                          onVenueChange(v);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                          active
                            ? 'bg-[#E3ECE6] text-[#1B4332] dark:bg-[#10B981]/20 dark:text-[#34D399]'
                            : 'text-[#1D1D1F] hover:bg-[#FAF9F6] dark:text-[#F5F5F7] dark:hover:bg-white/5'
                        }`}
                      >
                        <span>{v}</span>
                        {active && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#6E6E73] transition hover:text-[#15803D] dark:text-[#9CA3AF] dark:hover:text-[#34D399]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear all</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Side: Matching Count + Sort Dropdown */}
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium tabular-nums text-[#6E6E73] dark:text-[#9CA3AF]">
            {matchingCount} {matchingCount === 1 ? 'event' : 'events'}
          </span>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenDropdown((prev) => (prev === 'sort' ? null : 'sort'))}
              aria-expanded={openDropdown === 'sort'}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E5E5EA] bg-white/85 px-3.5 py-2 text-xs font-medium text-[#1D1D1F] backdrop-blur-xl transition hover:border-[#C7CDD6] dark:border-[#272E3B] dark:bg-[#151921]/85 dark:text-[#F5F5F7] dark:hover:border-[#3A4354]"
            >
              <ArrowUpDown className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
              <span>Sort: {activeSortLabel}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  openDropdown === 'sort' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDropdown === 'sort' && (
              <div className="absolute right-0 z-30 mt-2 w-48 rounded-2xl border border-white/70 bg-white/90 p-1.5 shadow-[0_14px_36px_rgba(15,23,42,0.12)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#151921]/95 dark:shadow-[0_18px_40px_rgba(0,0,0,0.5)]">
                {SORT_OPTIONS.map((opt) => {
                  const active = selectedSort === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        onSortChange(opt.value);
                        setOpenDropdown(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                        active
                          ? 'bg-[#E3ECE6] text-[#1B4332] dark:bg-[#10B981]/20 dark:text-[#34D399]'
                          : 'text-[#1D1D1F] hover:bg-[#FAF9F6] dark:text-[#F5F5F7] dark:hover:bg-white/5'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="h-3.5 w-3.5" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Collapsible Liquid Glass Filter Panel */}
      {mobilePanelOpen && (
        <div className="mt-3 grid grid-cols-1 gap-3 rounded-2xl border border-[#E5E5EA] bg-white/90 p-4 shadow-md backdrop-blur-xl dark:border-[#272E3B] dark:bg-[#151921]/95 md:hidden">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
              Category
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => onCategoryChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E5E5EA] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#1D1D1F] dark:border-[#272E3B] dark:bg-[#0B0D10] dark:text-[#F5F5F7]"
            >
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
              Date
            </label>
            <select
              value={selectedDate}
              onChange={(e) => onDateChange(e.target.value as EventDateFilter)}
              className="mt-1 w-full rounded-xl border border-[#E5E5EA] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#1D1D1F] dark:border-[#272E3B] dark:bg-[#0B0D10] dark:text-[#F5F5F7]"
            >
              {DATE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
              Venue
            </label>
            <select
              value={selectedVenue}
              onChange={(e) => onVenueChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E5E5EA] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#1D1D1F] dark:border-[#272E3B] dark:bg-[#0B0D10] dark:text-[#F5F5F7]"
            >
              {VENUE_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                onClearAll();
                setMobilePanelOpen(false);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E5EA] bg-[#FAF9F6] py-2 text-xs font-semibold text-[#15803D] dark:border-[#272E3B] dark:bg-[#0B0D10] dark:text-[#34D399]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear all filters</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
