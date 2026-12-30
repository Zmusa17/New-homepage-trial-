import { CountdownToTwenty, PeriodProgress } from '../types';

const TWENTIETH_BIRTHDAY_YEAR = 2028;
const TWENTIETH_BIRTHDAY_MONTH_INDEX = 4; // May (0-indexed)
const TWENTIETH_BIRTHDAY_DAY = 17;

export function pad2(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

function addMonthsClamped(base: Date, monthsToAdd: number): Date {
  const totalMonthIndex = base.getMonth() + monthsToAdd;
  const targetYear = base.getFullYear() + Math.floor(totalMonthIndex / 12);
  const targetMonth = ((totalMonthIndex % 12) + 12) % 12;
  const maxDayInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(base.getDate(), maxDayInTargetMonth);

  return new Date(
    targetYear,
    targetMonth,
    clampedDay,
    base.getHours(),
    base.getMinutes(),
    base.getSeconds(),
    base.getMilliseconds()
  );
}

/**
 * Calculates remaining time until turning 20 on May 17, 2028 (months & days only, no years).
 */
export function calculateCountdownToTwenty(now: Date): CountdownToTwenty {
  const target = new Date(
    TWENTIETH_BIRTHDAY_YEAR,
    TWENTIETH_BIRTHDAY_MONTH_INDEX,
    TWENTIETH_BIRTHDAY_DAY,
    0,
    0,
    0,
    0
  );

  const msDiff = target.getTime() - now.getTime();
  if (msDiff <= 0) {
    return {
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalDays: 0,
      reached: true,
    };
  }

  // Find maximum whole calendar months from `now` without exceeding `target`
  let months =
    (target.getFullYear() - now.getFullYear()) * 12 +
    (target.getMonth() - now.getMonth());

  let cursor = addMonthsClamped(now, months);
  while (cursor.getTime() > target.getTime() && months > 0) {
    months -= 1;
    cursor = addMonthsClamped(now, months);
  }

  // Remaining time after whole calendar months
  const remainderMs = Math.max(0, target.getTime() - cursor.getTime());
  const remainderSeconds = Math.floor(remainderMs / 1000);
  const days = Math.floor(remainderSeconds / 86400);
  const hours = Math.floor((remainderSeconds % 86400) / 3600);
  const minutes = Math.floor((remainderSeconds % 3600) / 60);
  const seconds = remainderSeconds % 60;

  const totalDays = Math.floor(msDiff / (1000 * 60 * 60 * 24));

  return {
    months,
    days,
    hours,
    minutes,
    seconds,
    totalDays,
    reached: false,
  };
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function calculateYearProgress(now: Date): PeriodProgress {
  const year = now.getFullYear();
  const startOfYear = new Date(year, 0, 1, 0, 0, 0, 0);
  const startOfNextYear = new Date(year + 1, 0, 1, 0, 0, 0, 0);

  const totalMs = startOfNextYear.getTime() - startOfYear.getTime();
  const elapsedMs = Math.max(0, now.getTime() - startOfYear.getTime());
  const percent = Math.min(100, (elapsedMs / totalMs) * 100);

  const totalDays = isLeapYear(year) ? 366 : 365;
  const elapsedDays = Math.min(
    totalDays,
    Math.floor(elapsedMs / (1000 * 60 * 60 * 24)) + 1
  );
  const remainingDays = Math.max(0, totalDays - elapsedDays);

  return {
    title: String(year),
    subtitle: 'Year progress',
    percent,
    elapsedUnits: elapsedDays,
    totalUnits: totalDays,
    remainingUnits: remainingDays,
    unitLabel: 'days',
  };
}

export function calculateMonthProgress(now: Date): PeriodProgress {
  const year = now.getFullYear();
  const month = now.getMonth();
  const startOfMonth = new Date(year, month, 1, 0, 0, 0, 0);
  const startOfNextMonth = new Date(year, month + 1, 1, 0, 0, 0, 0);

  const totalMs = startOfNextMonth.getTime() - startOfMonth.getTime();
  const elapsedMs = Math.max(0, now.getTime() - startOfMonth.getTime());
  const percent = Math.min(100, (elapsedMs / totalMs) * 100);

  const totalDays = new Date(year, month + 1, 0).getDate();
  const elapsedDays = now.getDate();
  const remainingDays = Math.max(0, totalDays - elapsedDays);

  const monthName = now.toLocaleDateString(undefined, { month: 'long' });

  return {
    title: `${monthName} ${year}`,
    subtitle: 'Month progress',
    percent,
    elapsedUnits: elapsedDays,
    totalUnits: totalDays,
    remainingUnits: remainingDays,
    unitLabel: 'days',
  };
}

export function getMonthCompletionFractions(now: Date): number[] {
  const year = now.getFullYear();
  const currentMonth = now.getMonth();
  return Array.from({ length: 12 }, (_, idx) => {
    if (idx < currentMonth) return 1;
    if (idx > currentMonth) return 0;
    const start = new Date(year, idx, 1).getTime();
    const end = new Date(year, idx + 1, 1).getTime();
    return Math.min(1, Math.max(0, (now.getTime() - start) / (end - start)));
  });
}
