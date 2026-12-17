import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Mail,
  Search,
  ShieldCheck,
  Loader2,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminService } from '../../services/adminService';
import { aiService, AIResultResponse } from '../../services/aiService';
import { API_BASE_URL, getAuthToken } from '../../services/apiClient';
import {
  AdminOrganiserApplication,
  OrganiserApplicationDecisionStatus,
} from '../../types/admin';

type ApplicationFilterStatus = 'ALL' | OrganiserApplicationDecisionStatus;
type ApplicationSortOrder = 'newest' | 'oldest';

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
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

function getStatusBadge(status: OrganiserApplicationDecisionStatus): string {
  switch (status) {
    case 'APPROVED':
      return 'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]';
    case 'REJECTED':
      return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300';
    case 'PENDING':
    default:
      return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300';
  }
}

export const OrganiserReviewPage: React.FC = () => {
  const { user } = useAuth();
  const [applications, setApplications] = useState<AdminOrganiserApplication[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ApplicationFilterStatus>('ALL');
  const [sortOrder, setSortOrder] = useState<ApplicationSortOrder>('newest');
  const [isLoading, setIsLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Dialog states
  const [approveTarget, setApproveTarget] = useState<AdminOrganiserApplication | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminOrganiserApplication | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionInputError, setRejectionInputError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [aiAssessment, setAiAssessment] = useState<AIResultResponse | null>(null);
  const [isAssessingAi, setIsAssessingAi] = useState(false);
  const [aiAssessError, setAiAssessError] = useState<string | null>(null);

  useEffect(() => {
    setAiAssessment(null);
    setAiAssessError(null);
  }, [selectedAppId]);

  const handleRunAiAssessment = async (applicationId: string) => {
    setIsAssessingAi(true);
    setAiAssessError(null);
    try {
      const res = await aiService.assessOrganiserApplication(applicationId);
      setAiAssessment(res);
    } catch (err) {
      setAiAssessError(
        err instanceof Error ? err.message : 'Unable to run ILMU AI assessment right now.'
      );
    } finally {
      setIsAssessingAi(false);
    }
  };

  const loadApplications = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await adminService.getOrganiserApplications(user);
      setApplications(list);
      setSelectedAppId((prev) => {
        if (prev && list.some((a) => a.id === prev)) return prev;
        const firstPending = list.find((a) => a.status === 'PENDING');
        return firstPending?.id ?? list[0]?.id ?? null;
      });
    } catch (err) {
      setBanner({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to load organiser verification applications.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = applications.filter((app) => {
      if (statusFilter !== 'ALL' && app.status !== statusFilter) return false;
      if (q) {
        const hay = `${app.applicantName} ${app.matricNumber ?? ''} ${app.organisationName} ${app.applicantEmail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      const diff = new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
      return sortOrder === 'newest' ? diff : -diff;
    });
  }, [applications, searchQuery, statusFilter, sortOrder]);

  const selectedApplication = useMemo(
    () =>
      filteredApplications.find((a) => a.id === selectedAppId) ??
      applications.find((a) => a.id === selectedAppId) ??
      filteredApplications[0] ??
      null,
    [filteredApplications, applications, selectedAppId]
  );

  const counts = useMemo(
    () => ({
      pending: applications.filter((a) => a.status === 'PENDING').length,
      approved: applications.filter((a) => a.status === 'APPROVED').length,
      rejected: applications.filter((a) => a.status === 'REJECTED').length,
    }),
    [applications]
  );

  const handleConfirmApprove = async () => {
    if (!approveTarget || isProcessing) return;
    setIsProcessing(true);
    setBanner(null);

    try {
      const updated = await adminService.approveOrganiserApplication(approveTarget.id, user);
      setApproveTarget(null);
      await loadApplications();
      setSelectedAppId(updated.id);
      setBanner({
        type: 'success',
        message: `Approved ${updated.organisationName} (${updated.applicantName}). Organiser portal privileges have been granted while retaining all student features.`,
      });
    } catch (err) {
      setApproveTarget(null);
      setBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to approve this organiser application.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleOpenRejectDialog = (app: AdminOrganiserApplication) => {
    setRejectTarget(app);
    setRejectionReason('');
    setRejectionInputError(null);
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || isProcessing) return;

    const cleanReason = rejectionReason.trim();
    if (cleanReason.length < 10) {
      setRejectionInputError(
        'Please provide a clear rejection reason (at least 10 characters) so the applicant knows what to revise.'
      );
      return;
    }

    setIsProcessing(true);
    setBanner(null);

    try {
      const updated = await adminService.rejectOrganiserApplication(
        rejectTarget.id,
        cleanReason,
        user
      );
      setRejectTarget(null);
      setRejectionReason('');
      await loadApplications();
      setSelectedAppId(updated.id);
      setBanner({
        type: 'success',
        message: `Rejected application from ${updated.applicantName}. Your feedback is now visible on their Organiser Application status page so they can resubmit with updated credentials.`,
      });
    } catch (err) {
      setRejectionInputError(
        err instanceof Error ? err.message : 'Unable to reject this application.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
          Manual Verification Queue
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-3xl">
          Organiser Applications
        </h1>
        <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
          Manually verify Universiti Malaya society, club, and residential college organiser requests before granting event publishing permissions.
        </p>
      </div>

      {/* Status Summary Pills */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={[
            'rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
            statusFilter === 'ALL'
              ? 'bg-[#15803D] text-white dark:bg-[#10B981] dark:text-[#051B11]'
              : 'surface-titanium text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]',
          ].join(' ')}
        >
          All ({applications.length})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('PENDING')}
          className={[
            'rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
            statusFilter === 'PENDING'
              ? 'bg-[#15803D] text-white dark:bg-[#10B981] dark:text-[#051B11]'
              : 'surface-titanium text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]',
          ].join(' ')}
        >
          Pending ({counts.pending})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('APPROVED')}
          className={[
            'rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
            statusFilter === 'APPROVED'
              ? 'bg-[#15803D] text-white dark:bg-[#10B981] dark:text-[#051B11]'
              : 'surface-titanium text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]',
          ].join(' ')}
        >
          Approved ({counts.approved})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('REJECTED')}
          className={[
            'rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
            statusFilter === 'REJECTED'
              ? 'bg-[#15803D] text-white dark:bg-[#10B981] dark:text-[#051B11]'
              : 'surface-titanium text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]',
          ].join(' ')}
        >
          Rejected ({counts.rejected})
        </button>
      </div>

      {banner && (
        <div
          role={banner.type === 'error' ? 'alert' : 'status'}
          className={[
            'flex items-start gap-3 rounded-2xl border p-4 text-xs leading-relaxed',
            banner.type === 'success'
              ? 'border-[#15803D]/30 bg-[#E3ECE6]/90 text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#F5F5F7]'
              : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
          ].join(' ')}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#34D399]" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{banner.message}</span>
        </div>
      )}

      {/* Search & Sort Bar */}
      <div className="surface-matte rounded-[24px] p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-8">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E73] dark:text-[#9CA3AF]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by applicant name, student matric ID, or organisation..."
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 py-2.5 pl-10 pr-4 text-xs text-[#1D1D1F] placeholder-[#6E6E73]/70 focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:placeholder-[#9CA3AF]/60 dark:focus:border-[#34D399]"
            />
          </div>

          <div className="relative md:col-span-4">
            <ArrowUpDown className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6E73] dark:text-[#9CA3AF]" />
            <select
              aria-label="Sort applications by submission date"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as ApplicationSortOrder)}
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 py-2.5 pl-9 pr-3.5 text-xs font-medium text-[#1D1D1F] focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:focus:border-[#34D399]"
            >
              <option value="newest">Submitted: Newest First</option>
              <option value="oldest">Submitted: Oldest First</option>
            </select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-[28px] bg-[#E5E5EA] dark:bg-[#151921] lg:col-span-5" />
          <div className="h-80 animate-pulse rounded-[28px] bg-[#E5E5EA] dark:bg-[#151921] lg:col-span-7" />
        </div>
      ) : filteredApplications.length === 0 ? (
        <div className="surface-matte rounded-[28px] p-10 text-center">
          <h2 className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
            No matching organiser applications
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
            Adjust your search query or status filter to inspect other applications.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Application List */}
          <div className="space-y-3 lg:col-span-5">
            {filteredApplications.map((app) => {
              const isSelected = selectedApplication?.id === app.id;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setSelectedAppId(app.id)}
                  className={[
                    'w-full rounded-[24px] border p-4 text-left transition',
                    isSelected
                      ? 'surface-matte border-[#15803D] ring-2 ring-[#15803D]/15 dark:border-[#34D399] dark:ring-[#34D399]/15'
                      : 'surface-matte border-[#E5E5EA] hover:border-[#C7CDD6] dark:border-[#272E3B] dark:hover:border-[#3A4354]',
                  ].join(' ')}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {app.organisationName}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                        {app.applicantName}
                        {app.matricNumber ? ` • ${app.matricNumber}` : ''}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${getStatusBadge(app.status)}`}
                    >
                      {app.status}
                    </span>
                  </div>

                  <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                    <Clock className="h-3 w-3 text-[#15803D] dark:text-[#34D399]" />
                    <span>Submitted {formatDateTime(app.submittedAt)}</span>
                  </p>
                </button>
              );
            })}
          </div>

          {/* Application Detail View */}
          {selectedApplication && (
            <section
              aria-label="Organiser Application Details"
              className="surface-matte rounded-[28px] p-6 sm:p-7 lg:col-span-7"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E5EA] pb-5 dark:border-[#272E3B]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-3 py-0.5 text-[11px] font-semibold ${getStatusBadge(selectedApplication.status)}`}
                    >
                      {selectedApplication.status}
                    </span>
                    {selectedApplication.organisationType && (
                      <span className="rounded-full border border-[#E5E5EA] bg-[#FAF9F6] px-2.5 py-0.5 text-[11px] text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#1C222D] dark:text-[#9CA3AF]">
                        {selectedApplication.organisationType}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-2.5 font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {selectedApplication.organisationName}
                  </h2>
                  <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                    Application ID: <span className="font-mono">{selectedApplication.id}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {selectedApplication.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => setApproveTarget(selectedApplication)}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#15803D] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve</span>
                      </button>

                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => handleOpenRejectDialog(selectedApplication)}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-rose-200 bg-rose-50/85 px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={isAssessingAi}
                    onClick={() => void handleRunAiAssessment(selectedApplication.id)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-indigo-200 bg-indigo-50/90 px-4 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-60 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
                  >
                    {isAssessingAi ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    <span>{isAssessingAi ? 'Checking...' : 'Run ILMU AI Check'}</span>
                  </button>
                </div>
              </div>

              {aiAssessError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{aiAssessError}</span>
                </div>
              )}

              {aiAssessment && (
                <div className="mt-4 rounded-2xl border border-indigo-200/80 bg-indigo-50/70 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900 dark:text-indigo-200">
                      <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>
                        {aiAssessment.aiGenerated
                          ? 'ILMU AI Completeness Assessment'
                          : 'HappenU Verification Checklist (Offline Fallback)'}
                      </span>
                    </span>
                    <span className="text-[11px] font-medium text-indigo-700/80 dark:text-indigo-300/80">
                      Advisory only — human decision required
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-indigo-950 dark:text-indigo-100">
                    {aiAssessment.content}
                  </p>
                </div>
              )}

              {/* Applicant Metadata */}
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-3.5 dark:border-[#272E3B] dark:bg-[#151921]/75">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6E6E73] dark:text-[#9CA3AF]">
                    <UserCheck className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                    <span>Applicant & Student ID</span>
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {selectedApplication.applicantName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                    {selectedApplication.matricNumber
                      ? `Matric ID: ${selectedApplication.matricNumber}`
                      : 'Matric ID not provided'}
                    {selectedApplication.faculty ? ` • ${selectedApplication.faculty}` : ''}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-3.5 dark:border-[#272E3B] dark:bg-[#151921]/75">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6E6E73] dark:text-[#9CA3AF]">
                    <Mail className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                    <span>Contact & Submission Date</span>
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {selectedApplication.applicantEmail}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                    <Calendar className="h-3 w-3" />
                    <span>{formatDateTime(selectedApplication.submittedAt)}</span>
                  </p>
                </div>
              </div>

              {/* Reason & Supporting Documents */}
              <div className="mt-5 space-y-4">
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    <Building2 className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                    <span>Reason for Becoming an Organiser</span>
                  </h3>
                  <p className="mt-2 rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 text-xs leading-relaxed text-[#1D1D1F] dark:border-[#272E3B] dark:bg-[#151921]/75 dark:text-[#F5F5F7]">
                    {selectedApplication.reason}
                  </p>
                </div>

                {(selectedApplication.supportingInfo ||
                  selectedApplication.supportingDocumentName) && (
                  <div>
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      <FileText className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                      <span>Supporting Endorsement & Documents</span>
                    </h3>
                    <div className="mt-2 rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 text-xs leading-relaxed text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#151921]/75 dark:text-[#9CA3AF]">
                      {selectedApplication.supportingInfo && (
                        <p>{selectedApplication.supportingInfo}</p>
                      )}
                      {(selectedApplication.supportingDocumentName ||
                        selectedApplication.supportingDocumentUrl) && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {selectedApplication.supportingDocumentName && (
                            <p className="inline-flex items-center gap-1.5 rounded-full border border-[#D4DAE3] bg-white px-3 py-1 font-mono text-[11px] text-[#1D1D1F] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#F5F5F7]">
                              <FileText className="h-3 w-3 text-[#15803D] dark:text-[#34D399]" />
                              <span>{selectedApplication.supportingDocumentName}</span>
                            </p>
                          )}
                          {selectedApplication.supportingDocumentUrl && (() => {
                            const rawUrl = selectedApplication.supportingDocumentUrl;
                            const token = getAuthToken();
                            let href = rawUrl;
                            if (rawUrl.startsWith('/api/')) {
                              const baseOrigin = API_BASE_URL.endsWith('/api')
                                ? API_BASE_URL.slice(0, -4)
                                : '';
                              href = `${baseOrigin}${rawUrl}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
                            }
                            return (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#15803D] px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
                              >
                                <FileText className="h-3 w-3" />
                                <span>View / Download Document</span>
                              </a>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Decision History */}
                {selectedApplication.status !== 'PENDING' && (
                  <div
                    className={[
                      'rounded-2xl border p-4 text-xs leading-relaxed',
                      selectedApplication.status === 'APPROVED'
                        ? 'border-[#15803D]/30 bg-[#E3ECE6]/70 text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/10 dark:text-[#F5F5F7]'
                        : 'border-rose-200 bg-rose-50/90 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200',
                    ].join(' ')}
                  >
                    <p className="flex items-center gap-1.5 font-semibold">
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      <span>
                        Decision Recorded: {selectedApplication.status}
                        {selectedApplication.reviewedBy
                          ? ` by ${selectedApplication.reviewedBy}`
                          : ''}
                      </span>
                    </p>
                    {selectedApplication.reviewedAt && (
                      <p className="mt-1 text-[11px] opacity-85">
                        Reviewed on {formatDateTime(selectedApplication.reviewedAt)}
                      </p>
                    )}
                    {selectedApplication.rejectionReason && (
                      <p className="mt-2 font-medium">
                        Rejection Feedback Shared with Student:{' '}
                        <span className="font-normal">{selectedApplication.rejectionReason}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Approve Confirmation Dialog */}
      {approveTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-app-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-2xl dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029]">
            <div className="liquid-glass-popover rounded-[27px] border-0 p-6 sm:p-7">
              <div className="flex items-center gap-2.5 text-[#15803D] dark:text-[#34D399]">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <h2
                  id="approve-app-modal-title"
                  className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Approve Organiser Application?
                </h2>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                Confirm manual verification for{' '}
                <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {approveTarget.organisationName}
                </span>{' '}
                submitted by{' '}
                <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {approveTarget.applicantName}
                </span>
                . They will gain Organiser Portal access while keeping all Student event discovery and registration features.
              </p>

              <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => setApproveTarget(null)}
                  className="surface-titanium rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#9CA3AF] dark:text-[#F5F5F7]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleConfirmApprove}
                  className="rounded-full bg-[#15803D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
                >
                  {isProcessing ? 'Approving...' : 'Confirm Approval'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Dialog with Required Reason */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-app-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-2xl dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029]">
            <form
              onSubmit={handleConfirmReject}
              className="liquid-glass-popover rounded-[27px] border-0 p-6 sm:p-7"
            >
              <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                <XCircle className="h-5 w-5 shrink-0" />
                <h2
                  id="reject-app-modal-title"
                  className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Reject Organiser Application
                </h2>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                Provide a clear rejection reason for{' '}
                <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {rejectTarget.applicantName}
                </span>
                . This feedback will be displayed on their application status page so they can revise and resubmit.
              </p>

              <div className="mt-4">
                <label
                  htmlFor="reject-reason-textarea"
                  className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Rejection Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="reject-reason-textarea"
                  rows={4}
                  value={rejectionReason}
                  onChange={(e) => {
                    setRejectionReason(e.target.value);
                    if (rejectionInputError) setRejectionInputError(null);
                  }}
                  placeholder="e.g., Please attach an official HEP society registration letter or faculty advisor endorsement before resubmitting."
                  className="mt-1.5 w-full rounded-2xl border border-[#D4DAE3] bg-white/95 p-3.5 text-xs text-[#1D1D1F] placeholder-[#6E6E73]/70 focus:border-rose-500 focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:placeholder-[#9CA3AF]/60"
                />
                {rejectionInputError && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {rejectionInputError}
                  </p>
                )}
              </div>

              <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => setRejectTarget(null)}
                  className="surface-titanium rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#9CA3AF] dark:text-[#F5F5F7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="rounded-full bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
                >
                  {isProcessing ? 'Submitting Decision...' : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
