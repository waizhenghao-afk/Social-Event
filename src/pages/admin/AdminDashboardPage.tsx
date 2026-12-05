import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Info,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserCog,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminService } from '../../services/adminService';
import { AdminDashboardStats, TrendPoint } from '../../types/admin';

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

interface MiniBarChartProps {
  title: string;
  subtitle: string;
  points: TrendPoint[];
  accentClass?: string;
}

const MiniBarChart: React.FC<MiniBarChartProps> = ({
  title,
  subtitle,
  points,
  accentClass = 'bg-[#15803D] dark:bg-[#10B981]',
}) => {
  const maxVal = Math.max(1, ...points.map((p) => p.value));

  return (
    <div className="surface-matte rounded-[24px] p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
            {title}
          </h3>
          <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">{subtitle}</p>
        </div>
        <TrendingUp className="h-4 w-4 shrink-0 text-[#15803D] dark:text-[#34D399]" />
      </div>

      <div className="mt-5 flex h-32 items-end gap-2.5 pt-4">
        {points.map((pt) => {
          const heightPct = Math.max(12, Math.round((pt.value / maxVal) * 100));
          return (
            <div key={pt.label} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="font-mono text-[10px] font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                {pt.value}
              </span>
              <div className="flex h-20 w-full items-end rounded-xl bg-[#F0F1F0] p-1 dark:bg-[#151921]">
                <div
                  className={`w-full rounded-lg transition-all duration-300 ${accentClass}`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <span className="truncate text-[10px] font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                {pt.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);

    void adminService
      .getDashboardStats(user)
      .then((data) => {
        if (active) setStats(data);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load platform administration metrics.'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  return (
    <div className="space-y-7">
      {/* Header & Quick Actions */}
      <section className="surface-matte rounded-[28px] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#15803D]/25 bg-[#E3ECE6] px-3 py-1 text-[11px] font-semibold text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Universiti Malaya Governance Console</span>
            </div>

            <h1 className="mt-3 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-3xl">
              Platform Administration Overview
            </h1>
            <p className="mt-1.5 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
              Signed in as{' '}
              <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {user?.name ?? 'Administrator'}
              </span>
              . Monitor campus accounts, organiser verifications, and event governance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/admin/organiser-applications"
              className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              <span>Review Applications</span>
              {stats && stats.pendingOrganiserApplications > 0 && (
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold tabular-nums dark:bg-black/20">
                  {stats.pendingOrganiserApplications}
                </span>
              )}
            </Link>

            <Link
              to="/admin/users"
              className="surface-titanium inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
            >
              <UserCog className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
              <span>Manage Users</span>
            </Link>

            <Link
              to="/admin/events"
              className="surface-titanium inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
            >
              <CalendarRange className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
              <span>Manage Events</span>
            </Link>
          </div>
        </div>
      </section>

      {stats?.isMockDataDisclaimer && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#E5E5EA] bg-[#F2F4F7]/85 px-4 py-3 text-xs leading-relaxed text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#9CA3AF]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#34D399]" />
          <span>{stats.isMockDataDisclaimer}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 8 KPI Cards */}
      {isLoading || !stats ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-[24px] bg-[#E5E5EA] dark:bg-[#151921]"
            />
          ))}
        </div>
      ) : (
        <>
          <section
            aria-label="Platform Statistics"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <div className="surface-matte rounded-[24px] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                  Total Registered Users
                </span>
                <Users className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                {stats.totalUsers}
              </p>
              <p className="mt-1 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                Active & suspended UM accounts
              </p>
            </div>

            <div className="surface-matte rounded-[24px] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                  Total Students
                </span>
                <UserCheck className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                {stats.totalStudents}
              </p>
              <p className="mt-1 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                Standard student role accounts
              </p>
            </div>

            <div className="surface-matte rounded-[24px] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                  Approved Organisers
                </span>
                <CheckCircle2 className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                {stats.totalApprovedOrganisers}
              </p>
              <p className="mt-1 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                Verified clubs & societies
              </p>
            </div>

            <div className="surface-matte rounded-[24px] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                  Pending Applications
                </span>
                <ClipboardCheck className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                {stats.pendingOrganiserApplications}
              </p>
              <Link
                to="/admin/organiser-applications"
                className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D] hover:underline dark:text-[#34D399]"
              >
                <span>Open review queue</span>
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="surface-matte rounded-[24px] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                  Total Events
                </span>
                <CalendarRange className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                {stats.totalEvents}
              </p>
              <p className="mt-1 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                All platform records (incl. drafts)
              </p>
            </div>

            <div className="surface-matte rounded-[24px] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                  Published / Upcoming
                </span>
                <Calendar className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                {stats.publishedUpcomingEvents}
              </p>
              <p className="mt-1 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                Active campus event listings
              </p>
            </div>

            <div className="surface-matte rounded-[24px] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                  Cancelled Events
                </span>
                <XCircle className="h-4 w-4 text-rose-500" />
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                {stats.cancelledEvents}
              </p>
              <p className="mt-1 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                Preserved with registration history
              </p>
            </div>

            <div className="surface-matte rounded-[24px] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                  Total Registrations
                </span>
                <BarChart3 className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                {stats.totalRegistrations}
              </p>
              <p className="mt-1 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                Cumulative student event seats
              </p>
            </div>
          </section>

          {/* Trend Charts */}
          <section
            aria-label="Platform Analytics Trends"
            className="grid gap-4 md:grid-cols-3"
          >
            <MiniBarChart
              title="User Growth (Mock Series)"
              subtitle="Cumulative UM accounts onboarded"
              points={stats.userGrowthTrend}
            />
            <MiniBarChart
              title="Event Creation Trends (Mock Series)"
              subtitle="Monthly campus event submissions"
              points={stats.eventCreationTrend}
              accentClass="bg-[#1B4332] dark:bg-[#34D399]"
            />
            <MiniBarChart
              title="Registration Trends (Mock Series)"
              subtitle="Cumulative student pass reservations"
              points={stats.registrationTrend}
            />
          </section>

          {/* Category Distribution & Recent Platform Activity */}
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="surface-matte rounded-[28px] p-6 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
                  <h2 className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Event Category Distribution
                  </h2>
                </div>
              </div>
              <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                Breakdown across {stats.totalEvents} shared mock events.
              </p>

              <div className="mt-5 space-y-3.5">
                {stats.categoryDistribution.map((item) => (
                  <div key={item.category}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {item.category}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-[#6E6E73] dark:text-[#9CA3AF]">
                        {item.count} ({item.percentage}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E5E5EA] dark:bg-[#252C39]">
                      <div
                        className="h-full rounded-full bg-[#15803D] transition-all duration-300 dark:bg-[#10B981]"
                        style={{ width: `${Math.max(6, item.percentage)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="surface-matte rounded-[28px] p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
                  <h2 className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Recent Platform Activities
                  </h2>
                </div>
                <Link
                  to="/admin/activity"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:underline dark:text-[#34D399]"
                >
                  <span>Full Audit Log</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                Recorded administrative decisions and baseline demonstration log entries.
              </p>

              <div className="mt-5 space-y-3">
                {stats.recentActivities.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-3.5 dark:border-[#272E3B] dark:bg-[#151921]/75"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {item.targetLabel}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                          {item.description}
                        </p>
                      </div>
                      <span
                        className={[
                          'shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold',
                          item.isMockSeed
                            ? 'border-[#D4DAE3] bg-[#F0F1F0] text-[#6E6E73] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#9CA3AF]'
                            : 'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]',
                        ].join(' ')}
                      >
                        {item.isMockSeed ? 'Seed Log' : 'Recorded Action'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[10px] text-[#6E6E73] dark:text-[#9CA3AF]">
                      {formatTimestamp(item.timestamp)}
                      {item.adminName ? ` • By ${item.adminName}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
};
