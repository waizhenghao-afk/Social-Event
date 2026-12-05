import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Clock,
  Info,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminService } from '../../services/adminService';
import { AdminActivityActionType, AdminActivityLogItem } from '../../types/admin';

type LogSourceFilter = 'ALL' | 'RECORDED' | 'MOCK_SEED';

function formatLogTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatActionLabel(type: AdminActivityActionType): string {
  return type
    .split('_')
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');
}

function getActionBadgeClass(type: AdminActivityActionType): string {
  if (type.includes('APPROVED') || type.includes('REACTIVATED') || type.includes('RESTORED')) {
    return 'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]';
  }
  if (type.includes('REJECTED') || type.includes('SUSPENDED') || type.includes('CANCELLED')) {
    return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300';
  }
  if (type.includes('HIDDEN') || type.includes('ROLE')) {
    return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300';
  }
  return 'border-[#D4DAE3] bg-[#F0F1F0] text-[#1D1D1F] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#F5F5F7]';
}

export const AdminActivityLogPage: React.FC = () => {
  const { user } = useAuth();
  const [logs, setLogs] = useState<AdminActivityLogItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<LogSourceFilter>('ALL');
  const [targetFilter, setTargetFilter] = useState<'ALL' | 'APPLICATION' | 'USER' | 'EVENT'>(
    'ALL'
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);

    void adminService
      .getActivityLogs(user)
      .then((items) => {
        if (active) setLogs(items);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load platform activity logs.'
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

  const recordedCount = useMemo(
    () => logs.filter((l) => !l.isMockSeed).length,
    [logs]
  );
  const seedCount = useMemo(
    () => logs.filter((l) => l.isMockSeed).length,
    [logs]
  );

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (sourceFilter === 'RECORDED' && log.isMockSeed) return false;
      if (sourceFilter === 'MOCK_SEED' && !log.isMockSeed) return false;
      if (targetFilter !== 'ALL' && log.targetType !== targetFilter) return false;

      if (q) {
        const hay = `${log.targetLabel} ${log.description} ${log.adminName ?? ''} ${log.actionType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, searchQuery, sourceFilter, targetFilter]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
          Governance & Audit Trail
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-3xl">
          Platform Activity Log
        </h1>
        <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
          Chronological audit trail of administrative approvals, account governance actions, and event moderation decisions.
        </p>
      </div>

      {/* Transparency Banner separating recorded actions vs seeded mock records */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#E5E5EA] bg-[#F2F4F7]/85 px-4 py-3 text-xs leading-relaxed text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#9CA3AF]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#34D399]" />
        <span>
          <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Recorded Session Actions ({recordedCount})
          </strong>{' '}
          reflect real actions executed in this console, while{' '}
          <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Seeded Mock Records ({seedCount})
          </strong>{' '}
          illustrate baseline historical platform activity prior to Java REST API integration.
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filters */}
      <div className="surface-matte rounded-[24px] p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E73] dark:text-[#9CA3AF]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by user, event, organisation, or admin..."
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 py-2.5 pl-10 pr-4 text-xs text-[#1D1D1F] placeholder-[#6E6E73]/70 focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:placeholder-[#9CA3AF]/60 dark:focus:border-[#34D399]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by record origin"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as LogSourceFilter)}
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 px-3 py-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:focus:border-[#34D399]"
            >
              <option value="ALL">All Records ({logs.length})</option>
              <option value="RECORDED">Recorded Session Actions ({recordedCount})</option>
              <option value="MOCK_SEED">Seeded Mock Logs ({seedCount})</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by target entity"
              value={targetFilter}
              onChange={(e) =>
                setTargetFilter(
                  e.target.value as 'ALL' | 'APPLICATION' | 'USER' | 'EVENT'
                )
              }
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 px-3 py-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:focus:border-[#34D399]"
            >
              <option value="ALL">All Entities</option>
              <option value="APPLICATION">Organiser Applications</option>
              <option value="USER">User Accounts</option>
              <option value="EVENT">Events</option>
            </select>
          </div>
        </div>
      </div>

      {/* Activity Feed */}
      {isLoading ? (
        <div className="h-72 animate-pulse rounded-[28px] bg-[#E5E5EA] dark:bg-[#151921]" />
      ) : filteredLogs.length === 0 ? (
        <div className="surface-matte rounded-[28px] p-10 text-center">
          <div className="surface-titanium-well mx-auto flex h-11 w-11 items-center justify-center rounded-2xl text-[#15803D] dark:text-[#34D399]">
            <Activity className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
            No activity records match your filter
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
            Try clearing your search query or switching between Recorded Session Actions and Seeded Mock Logs.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredLogs.map((log) => (
            <article
              key={log.id}
              className="surface-matte rounded-[24px] p-5 transition hover:border-[#C7CDD6] dark:hover:border-[#3A4354]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getActionBadgeClass(log.actionType)}`}
                    >
                      {formatActionLabel(log.actionType)}
                    </span>

                    <span
                      className={[
                        'inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold',
                        log.isMockSeed
                          ? 'border-[#D4DAE3] bg-[#F0F1F0] text-[#6E6E73] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#9CA3AF]'
                          : 'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]',
                      ].join(' ')}
                    >
                      {log.isMockSeed ? 'Seeded Mock Record' : 'Recorded Session Action'}
                    </span>
                  </div>

                  <h2 className="font-display text-sm font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {log.targetLabel}
                  </h2>

                  <p className="text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                    {log.description}
                  </p>
                </div>

                <div className="text-left text-[11px] text-[#6E6E73] dark:text-[#9CA3AF] sm:text-right">
                  <p className="inline-flex items-center gap-1 font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                    <Clock className="h-3 w-3 text-[#15803D] dark:text-[#34D399]" />
                    <span>{formatLogTimestamp(log.timestamp)}</span>
                  </p>
                  {log.adminName && (
                    <p className="mt-1 flex items-center gap-1 sm:justify-end">
                      <ShieldCheck className="h-3 w-3 text-[#15803D] dark:text-[#34D399]" />
                      <span>{log.adminName}</span>
                    </p>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
