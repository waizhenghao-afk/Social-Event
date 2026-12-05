import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Info,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { StudentParticipationProfile } from '../../types/calendar';

interface StudentPassWalletProps {
  studentName: string;
  matricNumber?: string;
  faculty?: string;
  profile: StudentParticipationProfile;
}

export const StudentPassWallet: React.FC<StudentPassWalletProps> = ({
  studentName,
  matricNumber,
  faculty,
  profile,
}) => {
  const [showTierRules, setShowTierRules] = useState(false);

  return (
    <section
      aria-labelledby="student-pass-wallet-heading"
      className="rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-[0_18px_42px_rgba(15,23,42,0.065)] dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029] dark:shadow-[0_22px_50px_rgba(0,0,0,0.55)]"
    >
      <div className="liquid-glass rounded-[27px] border-0 p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4DAE3] bg-white/85 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:border-[#2C3444] dark:bg-[#151921]/85 dark:text-[#34D399]">
              <Award className="h-3.5 w-3.5" />
              <span>Student Pass Wallet</span>
            </div>

            <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
              <h2
                id="student-pass-wallet-heading"
                className="font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-3xl"
              >
                {profile.currentTier}
              </h2>
              <span className="rounded-full border border-[#15803D]/25 bg-[#E3ECE6] px-2.5 py-0.5 text-[11px] font-semibold text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]">
                Level {profile.tierIndex} of {profile.totalTiers}
              </span>
            </div>

            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
              {profile.description}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E5EA] bg-white/80 px-4 py-3 text-left sm:text-right dark:border-[#272E3B] dark:bg-[#141820]/80">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
              Pass Holder
            </p>
            <p className="mt-0.5 text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {studentName}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
              {matricNumber ? matricNumber + ' · ' : ''}
              {faculty ? faculty.split('(')[0].trim() : 'Universiti Malaya'}
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#15803D]/25 bg-[#E3ECE6]/65 p-4 dark:border-[#34D399]/45 dark:bg-[#112620]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#1B4332] dark:text-[#6EE7B7]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Attended</span>
            </div>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1D1D1F] dark:text-white">
              {profile.attendedCount}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#1B4332]/85 dark:text-[#A7F3D0]">
              Verified check-ins
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E5EA] bg-white/80 p-4 dark:border-[#272E3B] dark:bg-[#141820]/80">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
              <Ticket className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#34D399]" />
              <span>Upcoming</span>
            </div>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
              {profile.upcomingRegisteredCount}
            </p>
            <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
              Registered passes
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E5EA] bg-white/80 p-4 dark:border-[#272E3B] dark:bg-[#141820]/80">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#6E6E73] dark:text-[#9CA3AF]" />
              <span>Past Unverified</span>
            </div>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
              {profile.completedUnverifiedCount}
            </p>
            <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
              Awaiting check-in
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E5EA] bg-white/80 p-4 dark:border-[#272E3B] dark:bg-[#141820]/80">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#34D399]" />
              <span>Total Active</span>
            </div>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
              {profile.attendedCount +
                profile.upcomingRegisteredCount +
                profile.completedUnverifiedCount}
            </p>
            <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
              {profile.cancelledCount} cancelled excluded
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-[#E5E5EA] bg-white/80 p-4 dark:border-[#272E3B] dark:bg-[#141820]/80">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {profile.nextTier ? (
                <>
                  Attend{' '}
                  <span className="text-[#15803D] dark:text-[#34D399]">
                    {profile.eventsNeededForNextTier} more{' '}
                    {profile.eventsNeededForNextTier === 1 ? 'event' : 'events'}
                  </span>{' '}
                  to reach <span className="font-bold">{profile.nextTier}</span>
                </>
              ) : (
                <span className="text-[#15803D] dark:text-[#34D399]">
                  Highest participation tier achieved — HappenU Elite
                </span>
              )}
            </p>

            <button
              type="button"
              onClick={() => setShowTierRules((prev) => !prev)}
              aria-expanded={showTierRules}
              className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-[#6E6E73] transition hover:text-[#15803D] dark:text-[#9CA3AF] dark:hover:text-[#34D399]"
            >
              <Info className="h-3.5 w-3.5" />
              <span>{showTierRules ? 'Hide tier rules' : 'How tiers are calculated'}</span>
            </button>
          </div>

          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E5E5EA] dark:bg-[#272E3B]">
            <div
              style={{ width: profile.progressPercentage + '%' }}
              className="h-full rounded-full bg-[#15803D] transition-all duration-300 dark:bg-[#10B981]"
            />
          </div>

          {showTierRules && (
            <div className="mt-4 border-t border-[#E5E5EA] pt-4 text-xs dark:border-[#272E3B]">
              <p className="leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                Only events with <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">confirmed attendance</strong> count toward your participation tier. Upcoming registrations, completed events without check-in verification, and cancelled registrations are never counted as attended.
              </p>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-5">
                {profile.tierRules.map((rule) => {
                  const isCurrent = rule.tier === profile.currentTier;
                  const thresholdText =
                    rule.maxAttended === null
                      ? rule.minAttended + '+ attended'
                      : rule.minAttended === rule.maxAttended
                        ? rule.minAttended + ' attended'
                        : rule.minAttended + '–' + rule.maxAttended + ' attended';

                  const cardClasses = [
                    'rounded-xl border p-2.5',
                    isCurrent
                      ? 'border-[#15803D]/40 bg-[#E3ECE6]/75 dark:border-[#34D399]/40 dark:bg-[#10B981]/15'
                      : 'border-[#E5E5EA] bg-[#FAF9F6] dark:border-[#272E3B] dark:bg-[#1C222D]/60',
                  ].join(' ');

                  return (
                    <div key={rule.tier} className={cardClasses}>
                      <p className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {rule.tier}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-[#15803D] dark:text-[#34D399]">
                        {thresholdText}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

