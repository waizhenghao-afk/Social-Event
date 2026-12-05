import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Users,
} from 'lucide-react';
import { FeaturedHeroEvent } from '../../types/event';
import { EventSearchBar } from './EventSearchBar';

interface DiscoverHeroProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedCategory: string;
  onSelectShortcutCategory: (category: string) => void;
  totalAvailableEvents: number;
  featuredEvents: FeaturedHeroEvent[];
  onBeforeNavigate?: () => void;
}

const ROTATION_INTERVAL_MS = 7000;

function formatHeroDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Date TBA';
  return date.toLocaleDateString('en-MY', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export const DiscoverHero: React.FC<DiscoverHeroProps> = ({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectShortcutCategory,
  totalAvailableEvents,
  featuredEvents,
  onBeforeNavigate,
}) => {
  const navigate = useNavigate();

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isTabHidden, setIsTabHidden] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.visibilityState === 'hidden';
  });
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Keep activeIndex in bounds if featuredEvents changes
  const safeIndex =
    featuredEvents.length > 0 ? activeIndex % featuredEvents.length : 0;
  const activeEvent = featuredEvents[safeIndex];

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleMotionChange = (e: MediaQueryListEvent) =>
      setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handleMotionChange);

    const handleVisibilityChange = () => {
      setIsTabHidden(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      mediaQuery.removeEventListener('change', handleMotionChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (
      featuredEvents.length <= 1 ||
      isPaused ||
      isTabHidden ||
      prefersReducedMotion
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % featuredEvents.length);
    }, ROTATION_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [featuredEvents.length, isPaused, isTabHidden, prefersReducedMotion]);

  const handlePrevSlide = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (featuredEvents.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + featuredEvents.length) % featuredEvents.length);
  };

  const handleNextSlide = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (featuredEvents.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % featuredEvents.length);
  };

  const handleOpenFeaturedEvent = () => {
    if (!activeEvent) return;
    onBeforeNavigate?.();
    navigate(`/events/${activeEvent.id}`);
  };

  return (
    <section className="relative overflow-hidden border-b border-[#D8DEE7] bg-gradient-to-b from-[#F2F4F7] via-[#F8F9FA] to-[#FAF9F6] pb-12 pt-10 dark:border-[#252C39] dark:bg-gradient-to-b dark:from-[#12161F] dark:via-[#0E1118] dark:to-[#0B0D10] sm:pb-14 sm:pt-12">
      {/* Subtle Top Specular Titanium Highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent opacity-80 dark:via-white/15"
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-10 xl:gap-12">
          {/* Left Editorial Column */}
          <div className="min-w-0 lg:col-span-6 xl:col-span-7">
            {/* Satin Titanium Eyebrow Pill */}
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4DAE3] bg-gradient-to-b from-white to-[#F2F4F7] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#15803D] shadow-[0_1px_3px_rgba(15,23,42,0.04),inset_0_1px_0_rgba(255,255,255,0.9)] dark:border-[#2C3444] dark:bg-gradient-to-b dark:from-[#1D2330] dark:to-[#151A23] dark:text-[#34D399] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#15803D] dark:bg-[#34D399]" />
              <span>DISCOVER UM</span>
              <span className="text-[#9CA3AF] dark:text-[#4B5563]">•</span>
              <span className="font-medium tracking-[0.06em] text-[#6E6E73] dark:text-[#9CA3AF]">
                {totalAvailableEvents} LIVE EVENTS
              </span>
            </div>

            {/* Editorial Headline — Light Mode Preserved + Matching Dark Mode Tonal Fade */}
            <h1 className="mt-5 font-display text-4xl font-bold leading-[1.12] tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-5xl lg:text-[52px]">
              <span className="block">Find Your Next</span>
              <span className="mt-1 block bg-gradient-to-r from-[#15803D] via-[#1B4332] to-[#15803D] bg-clip-text pb-1 text-transparent dark:from-[#6EE7B7] dark:via-[#059669] dark:to-[#6EE7B7]">
                Campus Experience.
              </span>
            </h1>

            <p className="mt-3.5 max-w-xl text-base leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
              Discover events, connect with communities and make the most of your university
              experience at Universiti Malaya.
            </p>

            <div className="mt-7 max-w-2xl">
              <EventSearchBar
                searchQuery={searchQuery}
                onSearchChange={onSearchChange}
                selectedCategory={selectedCategory}
                onSelectShortcutCategory={onSelectShortcutCategory}
              />
            </div>
          </div>

          {/* Right Dynamic Featured Showcase Framed in Satin Silver Titanium + Liquid Glass */}
          <div className="min-w-0 lg:col-span-6 xl:col-span-5">
            <div
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
              onFocus={() => setIsPaused(true)}
              onBlur={() => setIsPaused(false)}
              className="mx-auto w-full max-w-lg lg:max-w-none"
            >
              {/* Outer Satin Titanium Bezel */}
              <div className="rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E3E7EE] to-[#C6CDD9] p-[1px] shadow-[0_20px_48px_rgba(15,23,42,0.08),0_4px_12px_rgba(15,23,42,0.04)] dark:from-[#384254] dark:via-[#262E3D] dark:to-[#1B212D] dark:shadow-[0_24px_54px_rgba(0,0,0,0.5)]">
                <div className="overflow-hidden rounded-[27px] bg-gradient-to-b from-white via-[#F7F8FA] to-[#EFF1F5] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] dark:from-[#1B212D] dark:via-[#151A23] dark:to-[#11151D] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]">
                  {activeEvent ? (
                    <>
                      {/* Clickable Featured Event Surface */}
                      <div
                        onClick={handleOpenFeaturedEvent}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleOpenFeaturedEvent();
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        aria-label={`Open featured event: ${activeEvent.title}`}
                        className="group cursor-pointer focus:outline-none"
                      >
                        {/* Fixed 16:10 Crossfading Photography Frame (Zero Layout Jump) */}
                        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#E3ECE6] dark:bg-[#1A2230]">
                          {featuredEvents.map((slide, idx) => {
                            const isCurrent = idx === safeIndex;
                            const imgBroken = Boolean(failedImages[slide.id]);

                            return (
                              <div
                                key={slide.id}
                                aria-hidden={!isCurrent}
                                className={`absolute inset-0 transition-all duration-500 ease-out ${
                                  isCurrent
                                    ? 'z-10 scale-100 opacity-100'
                                    : 'pointer-events-none z-0 scale-[1.02] opacity-0'
                                }`}
                              >
                                {!imgBroken ? (
                                  <img
                                    src={slide.imageUrl}
                                    alt={slide.title}
                                    onError={() =>
                                      setFailedImages((prev) => ({
                                        ...prev,
                                        [slide.id]: true,
                                      }))
                                    }
                                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                  />
                                ) : (
                                  <div className="flex h-full w-full flex-col justify-end bg-gradient-to-br from-[#E3ECE6] via-[#F2F5F3] to-[#D4E0D9] p-5 dark:from-[#162722] dark:via-[#151921] dark:to-[#1E293B]">
                                    <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#15803D] dark:text-[#34D399]">
                                      Universiti Malaya · {slide.venue}
                                    </span>
                                    <p className="mt-1 font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                                      {slide.title}
                                    </p>
                                  </div>
                                )}
                              </div>
                            );
                          })}

                          {/* Subtle Vignette for Top Pills Legibility */}
                          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-20 bg-gradient-to-b from-black/35 to-transparent" />

                          {/* Top Floating Liquid Glass Status Pills (Contained Inside Image Frame) */}
                          <div className="absolute inset-x-3 top-3 z-20 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/55 bg-white/85 px-3 py-1 text-[11px] font-semibold text-[#1B4332] shadow-xs backdrop-blur-xl dark:border-white/15 dark:bg-[#0B0D10]/80 dark:text-[#34D399]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#15803D] dark:bg-[#34D399]" />
                              <span>Featured · {activeEvent.category}</span>
                            </span>

                            <span className="inline-flex items-center gap-1 rounded-full border border-white/55 bg-white/85 px-2.5 py-1 text-[11px] font-medium tabular-nums text-[#1D1D1F] shadow-xs backdrop-blur-xl dark:border-white/15 dark:bg-[#0B0D10]/80 dark:text-[#F5F5F7]">
                              <Users className="h-3 w-3 text-[#15803D] dark:text-[#34D399]" />
                              <span>
                                {activeEvent.registeredCount}/{activeEvent.capacity}
                              </span>
                            </span>
                          </div>
                        </div>

                        {/* Fixed-Height Synchronized Editorial Details Panel */}
                        <div className="mt-3 flex min-h-[118px] flex-col justify-between rounded-2xl border border-[#DCE1EA] bg-white/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-xl transition-colors group-hover:border-[#BFC7D4] dark:border-[#283040] dark:bg-[#141923]/90 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:group-hover:border-[#39445A]">
                          <div>
                            <div className="flex items-center justify-between gap-2 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                              <div className="flex min-w-0 items-center gap-3">
                                <span className="inline-flex shrink-0 items-center gap-1 font-medium text-[#15803D] dark:text-[#34D399]">
                                  <Calendar className="h-3.5 w-3.5" />
                                  <span>{formatHeroDate(activeEvent.startDateTime)}</span>
                                </span>
                                <span className="inline-flex min-w-0 items-center gap-1 truncate">
                                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                                  <span className="truncate">{activeEvent.venue}</span>
                                </span>
                              </div>

                              <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[#15803D] transition-transform duration-200 group-hover:translate-x-0.5 dark:text-[#34D399]">
                                <span>Details</span>
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </span>
                            </div>

                            <h2 className="mt-1.5 line-clamp-1 font-display text-base font-bold tracking-[-0.015em] text-[#1D1D1F] transition-colors group-hover:text-[#15803D] dark:text-[#F5F5F7] dark:group-hover:text-[#34D399]">
                              {activeEvent.title}
                            </h2>

                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                              {activeEvent.shortDescription}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Subtle Titanium Carousel Controls & Slide Indicators */}
                      {featuredEvents.length > 1 && (
                        <div className="mt-2.5 flex items-center justify-between px-1">
                          <div
                            className="flex items-center gap-1.5"
                            role="tablist"
                            aria-label="Featured campus events"
                          >
                            {featuredEvents.map((slide, idx) => {
                              const isCurrent = idx === safeIndex;
                              return (
                                <button
                                  key={slide.id}
                                  type="button"
                                  role="tab"
                                  aria-selected={isCurrent}
                                  aria-label={`Show featured event ${idx + 1}: ${slide.title}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveIndex(idx);
                                  }}
                                  className={`h-1.5 rounded-full transition-all duration-300 ${
                                    isCurrent
                                      ? 'w-5 bg-[#15803D] dark:bg-[#34D399]'
                                      : 'w-1.5 bg-[#C5CCD6] hover:bg-[#9CA3AF] dark:bg-[#374151] dark:hover:bg-[#6B7280]'
                                  }`}
                                />
                              );
                            })}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handlePrevSlide}
                              aria-label="Previous featured event"
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-[#D4DAE3] bg-gradient-to-b from-white to-[#F1F3F6] text-[#1D1D1F] shadow-2xs transition hover:border-[#B6C0CE] dark:border-[#2C3444] dark:bg-gradient-to-b dark:from-[#202736] dark:to-[#161B25] dark:text-[#F5F5F7] dark:hover:border-[#3F4A5F]"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={handleNextSlide}
                              aria-label="Next featured event"
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-[#D4DAE3] bg-gradient-to-b from-white to-[#F1F3F6] text-[#1D1D1F] shadow-2xs transition hover:border-[#B6C0CE] dark:border-[#2C3444] dark:bg-gradient-to-b dark:from-[#202736] dark:to-[#161B25] dark:text-[#F5F5F7] dark:hover:border-[#3F4A5F]"
                            >
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex aspect-[16/10] w-full flex-col justify-end rounded-2xl bg-gradient-to-br from-[#E3ECE6] via-[#FAF9F6] to-[#D6E3DC] p-6 dark:from-[#162722] dark:via-[#151921] dark:to-[#1C2536]">
                      <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#15803D] dark:text-[#34D399]">
                        Pantai Valley · Kuala Lumpur
                      </span>
                      <p className="mt-1 font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        Universiti Malaya Event Hub
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
