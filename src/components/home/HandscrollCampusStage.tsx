import React, { useEffect, useRef, useState } from 'react';
import { Globe, Minimize2 } from 'lucide-react';
import { Event } from '../../types/event';
import { HandscrollUmCampusMap } from './HandscrollUmCampusMap';

export type HeroScrollPhase = 'globe' | 'unfolding' | 'scroll' | 'collapsing';

interface HandscrollCampusStageProps {
  phase: HeroScrollPhase;
  events: Event[];
  reducedMotion: boolean;
  onCollapseToGlobe: () => void;
  onSelectEvent: (eventId: string) => void;
}

const ROLLER_WIDTH_PX = 20;

export const HandscrollCampusStage: React.FC<HandscrollCampusStageProps> = ({
  phase,
  events,
  reducedMotion,
  onCollapseToGlobe,
  onSelectEvent,
}) => {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const [hasOpenedOnce, setHasOpenedOnce] = useState<boolean>(phase !== 'globe');
  const [halfTravelPx, setHalfTravelPx] = useState<number>(480);

  const isExpanded = phase === 'scroll';
  const isVisible = phase !== 'globe';
  const isAnimating = phase === 'unfolding' || phase === 'collapsing';

  useEffect(() => {
    if (isVisible && !hasOpenedOnce) {
      setHasOpenedOnce(true);
    }
  }, [isVisible, hasOpenedOnce]);

  // Measure outer stage width once when visible and on window resize so handles animate via pure translate3d
  useEffect(() => {
    if (!isVisible) return;
    const el = stageContainerRef.current;
    if (!el) return;

    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) {
        const nextTravel = Math.max(120, Math.round(w / 2 - ROLLER_WIDTH_PX));
        setHalfTravelPx((prev) => (prev === nextTravel ? prev : nextTravel));
      }
    };

    measure();
    window.addEventListener('resize', measure, { passive: true });
    return () => window.removeEventListener('resize', measure);
  }, [isVisible]);

  // Allow Escape key to smoothly roll the handscroll closed and return to the 3D globe
  useEffect(() => {
    if (!isVisible) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCollapseToGlobe();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isVisible, onCollapseToGlobe]);

  if (!hasOpenedOnce && !isVisible) {
    return null;
  }

  const gpuTransitionStyle: React.CSSProperties = reducedMotion
    ? {
        transitionProperty: 'opacity',
        transitionDuration: '160ms',
        transitionTimingFunction: 'ease-out',
      }
    : {
        transitionProperty: 'transform, opacity',
        transitionDuration: '760ms',
        transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: isAnimating ? 'transform, opacity' : 'auto',
      };

  return (
    <div
      aria-hidden={!isVisible}
      aria-label="Universiti Malaya Handscroll Campus Map"
      className={`mx-auto w-full max-w-[1140px] px-2 sm:px-6 ${
        isVisible
          ? 'relative opacity-100 pointer-events-auto'
          : 'pointer-events-none invisible absolute inset-x-0 top-1/2 -z-10 -translate-y-1/2 opacity-0'
      }`}
    >
      {/* Outer Handscroll Container with GPU-Composited Horizontal Unrolling */}
      <div
        ref={stageContainerRef}
        style={{ contain: 'layout paint' }}
        className="relative mx-auto flex w-full items-stretch justify-center"
      >
        {/* Left Satin Silver / Graphite Titanium Scroll Handle (GPU translate3d only) */}
        <div
          aria-hidden="true"
          style={{
            ...gpuTransitionStyle,
            transform:
              reducedMotion || isExpanded
                ? 'translate3d(0px, 0, 0)'
                : `translate3d(${halfTravelPx}px, 0, 0)`,
          }}
          className="pointer-events-none absolute -bottom-3 -top-3 left-0 z-30 flex w-[20px] flex-col items-center justify-between"
        >
          <div className="handscroll-finial h-3 w-4 rounded-t-[4px]" />
          <div className="handscroll-collar h-1 w-3.5" />
          <div className="handscroll-roller w-full flex-1 rounded-full" />
          <div className="handscroll-collar h-1 w-3.5" />
          <div className="handscroll-finial h-3 w-4 rounded-b-[4px]" />
        </div>

        {/* Scroll Mounting & Xuan-Parchment Surface */}
        <div
          style={{
            ...gpuTransitionStyle,
            transform:
              reducedMotion || isExpanded
                ? 'scale3d(1, 1, 1)'
                : 'scale3d(0.965, 0.988, 1)',
            opacity: isExpanded ? 1 : 0.88,
          }}
          className="handscroll-silk-mount relative w-full overflow-hidden rounded-[18px] px-5 py-3.5 sm:px-7 sm:py-4"
        >
          {/* Subtle Top & Bottom Silk Mounting Hairlines */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-2 h-[1px] bg-gradient-to-r from-transparent via-[#9AA4B4]/45 to-transparent dark:via-[#4B5563]/45"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 bottom-2 h-[1px] bg-gradient-to-r from-transparent via-[#9AA4B4]/45 to-transparent dark:via-[#4B5563]/45"
          />

          {/* Inner Xuan-Parchment Frame */}
          <div className="handscroll-parchment relative overflow-hidden rounded-[14px] p-2.5 sm:p-3">
            {/* Scroll Top Bar: Geographical Context + Return to 3D Globe Control */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#CFD5DF] bg-white/90 text-[#15803D] dark:border-[#323947] dark:bg-[#1E232D] dark:text-[#34D399]">
                  <Globe className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="font-display text-xs font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[13px]">
                    Universiti Malaya Campus Map · Pantai Valley
                  </p>
                  <p className="text-[10px] text-[#6E6E73] dark:text-[#9CA3AF]">
                    Select a green campus marker to inspect live events · Drag to pan
                  </p>
                </div>
              </div>

              <button
                type="button"
                tabIndex={isVisible ? 0 : -1}
                onClick={onCollapseToGlobe}
                className="surface-titanium inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-[#1D1D1F] transition hover:border-[#15803D]/50 hover:text-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/35 dark:text-[#F5F5F7] dark:hover:border-[#34D399]/50 dark:hover:text-[#34D399]"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Return to 3D Globe</span>
              </button>
            </div>

            {/* Real Interactive Universiti Malaya Campus Map (Preserves state across toggles) */}
            <HandscrollUmCampusMap
              events={events}
              isScrollReady={isExpanded}
              isAnimating={isAnimating}
              reducedMotion={reducedMotion}
              onSelectEvent={onSelectEvent}
            />

            {/* GPU-Composited Left & Right Unrolling Silk-Parchment Shutters */}
            {!reducedMotion && (
              <>
                <div
                  aria-hidden="true"
                  style={{
                    ...gpuTransitionStyle,
                    transform: isExpanded
                      ? 'translate3d(-102%, 0, 0)'
                      : 'translate3d(0%, 0, 0)',
                  }}
                  className="handscroll-shutter-left pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2"
                />
                <div
                  aria-hidden="true"
                  style={{
                    ...gpuTransitionStyle,
                    transform: isExpanded
                      ? 'translate3d(102%, 0, 0)'
                      : 'translate3d(0%, 0, 0)',
                  }}
                  className="handscroll-shutter-right pointer-events-none absolute inset-y-0 right-0 z-20 w-1/2"
                />
              </>
            )}
          </div>
        </div>

        {/* Right Satin Silver / Graphite Titanium Scroll Handle (GPU translate3d only) */}
        <div
          aria-hidden="true"
          style={{
            ...gpuTransitionStyle,
            transform:
              reducedMotion || isExpanded
                ? 'translate3d(0px, 0, 0)'
                : `translate3d(-${halfTravelPx}px, 0, 0)`,
          }}
          className="pointer-events-none absolute -bottom-3 -top-3 right-0 z-30 flex w-[20px] flex-col items-center justify-between"
        >
          <div className="handscroll-finial h-3 w-4 rounded-t-[4px]" />
          <div className="handscroll-collar h-1 w-3.5" />
          <div className="handscroll-roller w-full flex-1 rounded-full" />
          <div className="handscroll-collar h-1 w-3.5" />
          <div className="handscroll-finial h-3 w-4 rounded-b-[4px]" />
        </div>
      </div>
    </div>
  );
};
