import { calculateCountdownToTwenty, pad2 } from '../utils/time';

interface LifeTimerCardProps {
  now: Date;
}

export function LifeTimerCard({ now }: LifeTimerCardProps) {
  const countdown = calculateCountdownToTwenty(now);

  return (
    <section
      aria-label="Countdown until turning 20 on May 17, 2028"
      className="hazy-card-surface rounded-[28px] p-5 sm:p-6 flex flex-col justify-between"
    >
      <div className="flex items-baseline justify-between gap-3 mb-6">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-[#f0ecf7]">
            Until 20
          </h2>
          <p className="text-xs text-[#b9b2ca] mt-0.5">
            May 17, 2028
          </p>
        </div>
        <span className="text-xs text-[#9c94ae] font-mono-tabular">
          MM · DD
        </span>
      </div>

      {/* Primary MM DD countdown readout (no years) */}
      <div className="grid grid-cols-2 gap-3.5 mb-6">
        <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] px-4 py-5 text-center">
          <div className="font-mono-tabular text-4xl sm:text-[2.75rem] font-medium text-[#cbe6d8] tracking-tight">
            {pad2(countdown.months)}
          </div>
          <div className="text-xs text-[#b9b2ca] mt-1.5">
            {countdown.months === 1 ? 'Month' : 'Months'}
          </div>
        </div>

        <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] px-4 py-5 text-center">
          <div className="font-mono-tabular text-4xl sm:text-[2.75rem] font-medium text-[#f2d6ce] tracking-tight">
            {pad2(countdown.days)}
          </div>
          <div className="text-xs text-[#b9b2ca] mt-1.5">
            {countdown.days === 1 ? 'Day' : 'Days'}
          </div>
        </div>
      </div>

      {/* Live ticking countdown & total days remaining */}
      <div className="pt-4 border-t border-white/[0.09] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="font-mono-tabular text-[#d2e4f5] tracking-wider">
          {pad2(countdown.hours)}:{pad2(countdown.minutes)}:
          {pad2(countdown.seconds)}
        </div>
        <div className="text-[#9c94ae] font-mono-tabular">
          {countdown.reached
            ? 'Welcome to 20'
            : `${countdown.totalDays.toLocaleString()} ${
                countdown.totalDays === 1 ? 'day' : 'days'
              } remaining`}
        </div>
      </div>
    </section>
  );
}
