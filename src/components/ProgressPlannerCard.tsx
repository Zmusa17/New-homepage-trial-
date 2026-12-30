import React, { useEffect, useRef, useState } from 'react';
import {
  calculateMonthProgress,
  calculateYearProgress,
  getMonthCompletionFractions,
} from '../utils/time';

interface ProgressPlannerCardProps {
  now: Date;
}

const MONTH_SHORT_LABELS = [
  'J',
  'F',
  'M',
  'A',
  'M',
  'J',
  'J',
  'A',
  'S',
  'O',
  'N',
  'D',
];

export function ProgressPlannerCard({ now }: ProgressPlannerCardProps) {
  // 'year' is default; swiping right reveals 'month'
  const [view, setView] = useState<'year' | 'month'>('year');
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const cardRef = useRef<HTMLElement | null>(null);
  const viewRef = useRef<'year' | 'month'>(view);
  viewRef.current = view;

  const gestureRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastDx: number;
    axis: 'x' | 'y' | null;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastDx: 0,
    axis: null,
  });

  const yearProgress = calculateYearProgress(now);
  const monthProgress = calculateMonthProgress(now);
  const monthFractions = getMonthCompletionFractions(now);
  const currentMonthIndex = now.getMonth();

  // Native touch listeners with { passive: false } on touchmove so Chrome Android
  // never cancels horizontal swipes across the card
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button')) return;

      gestureRef.current = {
        active: true,
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        lastDx: 0,
        axis: null,
      };
      setIsDragging(true);
    };

    const onTouchMove = (e: TouchEvent) => {
      const g = gestureRef.current;
      if (!g.active || e.touches.length !== 1) return;

      const dx = e.touches[0].clientX - g.startX;
      const dy = e.touches[0].clientY - g.startY;

      if (!g.axis && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
        g.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      }

      if (g.axis === 'x') {
        e.preventDefault();
        g.lastDx = dx;
        const clamped = Math.max(-120, Math.min(120, dx));
        setDragOffset(clamped);
      }
    };

    const finishGesture = () => {
      const g = gestureRef.current;
      if (!g.active) return;

      if (g.axis === 'x') {
        const currentView = viewRef.current;
        if (currentView === 'year' && (g.lastDx > 28 || g.lastDx < -42)) {
          setView('month');
        } else if (
          currentView === 'month' &&
          (g.lastDx < -28 || g.lastDx > 42)
        ) {
          setView('year');
        }
      }

      g.active = false;
      g.axis = null;
      g.lastDx = 0;
      setDragOffset(0);
      setIsDragging(false);
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', finishGesture);
    el.addEventListener('touchcancel', finishGesture);

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', finishGesture);
      el.removeEventListener('touchcancel', finishGesture);
    };
  }, []);

  // Desktop mouse-drag fallback
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button')) return;

    gestureRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lastDx: 0,
      axis: 'x',
    };
    setIsDragging(true);

    const onMouseMove = (moveEvent: MouseEvent) => {
      const g = gestureRef.current;
      if (!g.active) return;
      const dx = moveEvent.clientX - g.startX;
      g.lastDx = dx;
      setDragOffset(Math.max(-120, Math.min(120, dx)));
    };

    const onMouseUp = () => {
      const g = gestureRef.current;
      if (g.active) {
        const currentView = viewRef.current;
        if (currentView === 'year' && (g.lastDx > 28 || g.lastDx < -42)) {
          setView('month');
        } else if (
          currentView === 'month' &&
          (g.lastDx < -28 || g.lastDx > 42)
        ) {
          setView('year');
        }
      }
      g.active = false;
      g.axis = null;
      g.lastDx = 0;
      setDragOffset(0);
      setIsDragging(false);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  // Layout order inside 200% track: [Month (left, 0%)] [Year (right, -50%)]
  // Starting on Year (-50%), sliding RIGHT moves track toward 0% -> Month!
  const baseTranslatePercent = view === 'year' ? -50 : 0;

  return (
    <section
      ref={cardRef}
      onMouseDown={handleMouseDown}
      aria-label="Year and month completion planner"
      className="hazy-card-surface rounded-[28px] p-5 sm:p-6 overflow-hidden flex flex-col justify-between select-none touch-pan-y cursor-grab active:cursor-grabbing"
    >
      {/* Header row with segmented toggle */}
      <div className="flex items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-[#f0ecf7]">
            {view === 'year' ? yearProgress.title : monthProgress.title}
          </h2>
          <p className="text-xs text-[#a8a1b8] mt-0.5">
            {view === 'year' ? 'Year completion' : 'Month completion'}
          </p>
        </div>

        <div
          className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.05] border border-white/[0.08]"
          role="tablist"
          aria-label="Planner range"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === 'year'}
            onClick={() => setView('year')}
            className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              view === 'year'
                ? 'bg-[#c9b8e8]/24 text-[#f0ecf7]'
                : 'text-[#a8a1b8] hover:text-[#f0ecf7]'
            }`}
          >
            Year
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'month'}
            onClick={() => setView('month')}
            className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              view === 'month'
                ? 'bg-[#e8c3b9]/24 text-[#f0ecf7]'
                : 'text-[#a8a1b8] hover:text-[#f0ecf7]'
            }`}
          >
            Month
          </button>
        </div>
      </div>

      {/* Swipeable horizontal viewport */}
      <div className="overflow-hidden">
        <div
          className={`flex w-[200%] ${
            isDragging
              ? ''
              : 'transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]'
          }`}
          style={{
            transform: `translate3d(calc(${baseTranslatePercent}% + ${dragOffset}px), 0, 0)`,
          }}
        >
          {/* Left Panel: Current Month (revealed by sliding right from Year) */}
          <div className="w-1/2 pr-1">
            <div className="flex items-baseline justify-between gap-3 mb-2">
              <div className="font-mono-tabular text-4xl sm:text-[2.75rem] font-medium tracking-tight text-[#f0ecf7]">
                {monthProgress.percent.toFixed(1)}
                <span className="text-xl text-[#e8c3b9] ml-0.5">%</span>
              </div>
              <div className="text-right text-xs text-[#a8a1b8] font-mono-tabular">
                Day {monthProgress.elapsedUnits}/{monthProgress.totalUnits}
              </div>
            </div>

            <p className="text-sm text-[#b9b2ca] mb-5">
              This month has been completed{' '}
              <span className="text-[#f0ecf7] font-medium font-mono-tabular">
                {monthProgress.percent.toFixed(2)}%
              </span>
            </p>

            {/* Progress Bar */}
            <div
              className="h-2.5 w-full rounded-full bg-white/[0.08] overflow-hidden mb-5"
              role="progressbar"
              aria-valuenow={Math.round(monthProgress.percent)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Current month completion"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#e8c3b9] via-[#d9bcd8] to-[#c9b8e8] transition-all duration-500"
                style={{ width: `${monthProgress.percent}%` }}
              />
            </div>

            {/* Day dots grid for the current month */}
            <div
              className="grid grid-cols-11 gap-1.5 mb-4"
              aria-hidden="true"
            >
              {Array.from({ length: monthProgress.totalUnits }, (_, i) => {
                const dayNumber = i + 1;
                const isPast = dayNumber < monthProgress.elapsedUnits;
                const isToday = dayNumber === monthProgress.elapsedUnits;
                return (
                  <span
                    key={dayNumber}
                    className={`h-1.5 rounded-full transition-colors ${
                      isToday
                        ? 'bg-[#e8c3b9]'
                        : isPast
                          ? 'bg-[#e8c3b9]/45'
                          : 'bg-white/[0.1]'
                    }`}
                  />
                );
              })}
            </div>

            <div className="text-xs text-[#9c94ae]">
              {monthProgress.remainingUnits}{' '}
              {monthProgress.remainingUnits === 1 ? 'day' : 'days'} left in{' '}
              {now.toLocaleDateString(undefined, { month: 'long' })}
            </div>
          </div>

          {/* Right Panel: Current Year (Default view) */}
          <div className="w-1/2 pl-1">
            <div className="flex items-baseline justify-between gap-3 mb-2">
              <div className="font-mono-tabular text-4xl sm:text-[2.75rem] font-medium tracking-tight text-[#f0ecf7]">
                {yearProgress.percent.toFixed(1)}
                <span className="text-xl text-[#c9b8e8] ml-0.5">%</span>
              </div>
              <div className="text-right text-xs text-[#a8a1b8] font-mono-tabular">
                Day {yearProgress.elapsedUnits}/{yearProgress.totalUnits}
              </div>
            </div>

            <p className="text-sm text-[#b9b2ca] mb-5">
              This year has been completed{' '}
              <span className="text-[#f0ecf7] font-medium font-mono-tabular">
                {yearProgress.percent.toFixed(2)}%
              </span>
            </p>

            {/* Progress Bar */}
            <div
              className="h-2.5 w-full rounded-full bg-white/[0.08] overflow-hidden mb-5"
              role="progressbar"
              aria-valuenow={Math.round(yearProgress.percent)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Current year completion"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#c9b8e8] via-[#b4cde4] to-[#b5d6c5] transition-all duration-500"
                style={{ width: `${yearProgress.percent}%` }}
              />
            </div>

            {/* 12 Month mini bars */}
            <div
              className="grid grid-cols-12 gap-1.5 mb-4"
              aria-hidden="true"
            >
              {monthFractions.map((fraction, idx) => (
                <div key={idx} className="flex flex-col items-center gap-1">
                  <div className="w-full h-1.5 rounded-full bg-white/[0.09] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        idx === currentMonthIndex
                          ? 'bg-[#b5d6c5]'
                          : 'bg-[#c9b8e8]/55'
                      }`}
                      style={{ width: `${Math.round(fraction * 100)}%` }}
                    />
                  </div>
                  <span
                    className={`text-[10px] font-mono-tabular ${
                      idx === currentMonthIndex
                        ? 'text-[#f0ecf7]'
                        : 'text-[#8e86a1]'
                    }`}
                  >
                    {MONTH_SHORT_LABELS[idx]}
                  </span>
                </div>
              ))}
            </div>

            <div className="text-xs text-[#9c94ae]">
              {yearProgress.remainingUnits}{' '}
              {yearProgress.remainingUnits === 1 ? 'day' : 'days'} remaining
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
