import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  EndorsementFileUpload,
  formatFileSize,
} from '../components/organiser/EndorsementFileUpload';
import { useAuth } from '../context/AuthContext';
import { organiserService } from '../services/organiserService';
import { OrganisationType, OrganiserApplication } from '../types/organiser';

const ORGANISATION_TYPES: OrganisationType[] = [
  'Student Club',
  'Faculty Society',
  'Residential College',
  'Official UM Body',
];

export const BecomeOrganiserPage: React.FC = () => {
  const { user, refreshUser } = useAuth();

  const [application, setApplication] = useState<OrganiserApplication | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isResubmitting, setIsResubmitting] = useState<boolean>(false);

  // Form state
  const [organisationName, setOrganisationName] = useState('');
  const [organisationType, setOrganisationType] =
    useState<OrganisationType>('Student Club');
  const [purpose, setPurpose] = useState('');
  const [position, setPosition] = useState('');
  const [supportingInfo, setSupportingInfo] = useState('');
  const [contactInfo, setContactInfo] = useState(user?.email ?? '');
  const [endorsementFile, setEndorsementFile] = useState<File | null>(null);
  const [previousDocumentName, setPreviousDocumentName] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submissionConfirmation, setSubmissionConfirmation] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const loadApplicationStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      const existing = await organiserService.getMyApplication();
      setApplication(existing);
    } catch {
      setApplication(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApplicationStatus();
  }, [loadApplicationStatus]);

  useEffect(() => {
    if (user?.email && !contactInfo) {
      setContactInfo(user.email);
    }
  }, [user?.email, contactInfo]);

  if (!user) return null;

  const effectiveStatus =
    user.role === 'ORGANISER' || user.role === 'ADMIN'
      ? 'APPROVED'
      : application?.status ?? user.organiserStatus ?? 'NONE';

  const showForm =
    effectiveStatus === 'NONE' || (effectiveStatus === 'REJECTED' && isResubmitting);

  const handleStartResubmit = () => {
    if (application) {
      setOrganisationName(application.organisationName);
      setOrganisationType(application.organisationType ?? 'Student Club');
      setPurpose(application.purpose ?? application.reason ?? '');
      setPosition(application.position ?? application.positionTitle ?? '');
      setSupportingInfo(application.supportingInfo ?? '');
      setContactInfo(application.contactInfo ?? user.email);
      setEndorsementFile(null);
      setPreviousDocumentName(
        (application.documentName ?? '') !== 'Not attached' ? (application.documentName ?? '') : ''
      );
    }
    setFieldErrors({});
    setSubmitError(null);
    setSubmissionConfirmation(null);
    setIsResubmitting(true);
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!organisationName.trim()) {
      errors.organisationName = 'Please enter your club, society, or residential college name.';
    }
    if (!purpose.trim() || purpose.trim().length < 15) {
      errors.purpose =
        'Please provide a concise description of your organisation and planned activities (at least 15 characters).';
    }
    if (!position.trim()) {
      errors.position = 'Please specify your role or committee position.';
    }
    if (!supportingInfo.trim() || supportingInfo.trim().length < 15) {
      errors.supportingInfo =
        'Please explain why your organisation is applying for HappenU organiser access.';
    }
    if (!contactInfo.trim()) {
      errors.contactInfo = 'Please provide a valid UM email or committee contact number.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmissionConfirmation(null);

    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const created = await organiserService.apply(
        {
          organisationName: organisationName.trim(),
          organisationType,
          purpose: purpose.trim(),
          position: position.trim(),
          supportingInfo: supportingInfo.trim(),
          contactInfo: contactInfo.trim(),
          documentName: endorsementFile
            ? endorsementFile.name
            : previousDocumentName || undefined,
          endorsementFile,
        },
        user
      );

      setApplication(created);
      setIsResubmitting(false);
      await refreshUser();
      setSubmissionConfirmation(
        endorsementFile
          ? `Your organiser application and endorsement file (${endorsementFile.name}) have been submitted for manual verification by a Universiti Malaya administrator.`
          : 'Your organiser application has been submitted and queued for manual verification by a Universiti Malaya administrator.'
      );
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your application right now. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-20 text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7]">
      {/* Header */}
      <section className="border-b border-[#D8DEE7] bg-gradient-to-b from-[#F2F4F7] via-[#F8F9FA] to-[#FAF9F6] pb-10 pt-10 dark:border-[#252C39] dark:bg-gradient-to-b dark:from-[#12161F] dark:via-[#0E1118] dark:to-[#0B0D10]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Link
            to="/profile"
            className="surface-titanium inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Profile</span>
          </Link>

          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#D4DAE3] bg-gradient-to-b from-white to-[#F2F4F7] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#15803D] shadow-2xs dark:border-[#2C3444] dark:bg-gradient-to-b dark:from-[#1D2330] dark:to-[#151A23] dark:text-[#34D399]">
            <Award className="h-3.5 w-3.5" />
            <span>Campus Organiser Verification</span>
          </div>

          <h1 className="mt-4 font-display text-3xl font-bold tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-4xl">
            Organiser Application
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF] sm:text-base">
            Apply on behalf of a recognised Universiti Malaya club, faculty society, or residential college to publish campus events while retaining all student account features.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <div className="mx-auto max-w-4xl space-y-6 px-4 pt-8 sm:px-6 lg:px-8">
        {submissionConfirmation && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-2xl border border-[#15803D]/30 bg-[#E3ECE6]/90 p-4 text-xs leading-relaxed text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#F5F5F7]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#34D399]" />
            <span>{submissionConfirmation}</span>
          </div>
        )}

        {isLoading ? (
          <div className="h-64 animate-pulse rounded-[28px] bg-[#E5E5EA] dark:bg-[#151921]" />
        ) : (
          <>
            {/* Status Card for PENDING, APPROVED, or REJECTED */}
            {effectiveStatus === 'PENDING' && (
              <section
                aria-labelledby="pending-status-heading"
                className="rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-[0_14px_34px_rgba(15,23,42,0.06)] dark:from-[#363E4D] dark:via-[#252B36] dark:to-[#1B2029]"
              >
                <div className="liquid-glass rounded-[27px] border-0 p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="surface-titanium-well flex h-11 w-11 items-center justify-center rounded-2xl text-amber-600 dark:text-amber-300">
                        <Clock className="h-5 w-5" />
                      </div>
                      <div>
                        <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                          Status: PENDING
                        </span>
                        <h2
                          id="pending-status-heading"
                          className="mt-1 font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                        >
                          Awaiting Manual Administrator Review
                        </h2>
                      </div>
                    </div>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                    Your application is currently being reviewed manually by a HappenU administrator to verify society credentials. Duplicate applications cannot be submitted while a request is pending.
                  </p>

                  {application && (
                    <div className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-[#E5E5EA] bg-white/80 p-5 text-xs sm:grid-cols-2 dark:border-[#272E3B] dark:bg-[#141820]/80">
                      <div>
                        <p className="font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                          Organisation Name
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {application.organisationName}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                          Applicant Role & Type
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {application.position ?? application.positionTitle ?? 'Committee'} ·{' '}
                          {application.organisationType}
                        </p>
                      </div>
                      <div className="sm:col-span-2">
                        <p className="font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                          Organisation Description
                        </p>
                        <p className="mt-1 leading-relaxed text-[#1D1D1F]/85 dark:text-[#F5F5F7]/85">
                          {application.purpose ?? application.reason}
                        </p>
                      </div>
                      {application.documentName && (
                        <div className="sm:col-span-2">
                          <p className="font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                            Supporting Endorsement Document
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4DAE3] bg-[#FAF9F6] px-3 py-1 font-mono text-[11px] text-[#1D1D1F] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#F5F5F7]">
                              <FileText className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                              <span>{application.documentName}</span>
                              {application.supportingDocumentSize ? (
                                <span className="text-[#6E6E73] dark:text-[#9CA3AF]">
                                  ({formatFileSize(application.supportingDocumentSize)})
                                </span>
                              ) : null}
                            </span>
                            {application.supportingDocumentUrl && (
                              <a
                                href={application.supportingDocumentUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D] hover:underline dark:text-[#34D399]"
                              >
                                <span>Open Preview</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}

            {effectiveStatus === 'APPROVED' && (
              <section
                aria-labelledby="approved-status-heading"
                className="rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-[0_14px_34px_rgba(15,23,42,0.06)] dark:from-[#363E4D] dark:via-[#252B36] dark:to-[#1B2029]"
              >
                <div className="liquid-glass rounded-[27px] border-0 p-6 sm:p-8">
                  <div className="flex items-center gap-3">
                    <div className="surface-titanium-well flex h-11 w-11 items-center justify-center rounded-2xl text-[#15803D] dark:text-[#34D399]">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="inline-flex items-center rounded-full border border-[#15803D]/25 bg-[#E3ECE6] px-3 py-0.5 text-[11px] font-semibold text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]">
                        Status: APPROVED
                      </span>
                      <h2
                        id="approved-status-heading"
                        className="mt-1 font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                      >
                        Organiser Privileges Active
                      </h2>
                    </div>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                    Your account is approved to create and manage Universiti Malaya events. You continue to retain full student access to Discover, My Registrations, and Favourites.
                  </p>

                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                      to="/organiser"
                      className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
                    >
                      <span>Open Organiser Portal</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      to="/discover"
                      className="surface-titanium inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                    >
                      <span>Return to Discover</span>
                    </Link>
                  </div>
                </div>
              </section>
            )}

            {effectiveStatus === 'REJECTED' && !isResubmitting && (
              <section
                aria-labelledby="rejected-status-heading"
                className="surface-matte rounded-[28px] p-6 sm:p-8"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
                    <XCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-3 py-0.5 text-[11px] font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                      Status: REJECTED
                    </span>
                    <h2
                      id="rejected-status-heading"
                      className="mt-1 font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                    >
                      Application Not Approved
                    </h2>
                  </div>
                </div>

                {application?.rejectionReason && (
                  <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/85 p-4 text-xs leading-relaxed text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
                    <p className="font-semibold">Administrator Feedback:</p>
                    <p className="mt-1">{application.rejectionReason}</p>
                  </div>
                )}

                <p className="mt-4 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                  You may update your organisation details or committee verification reference and submit a revised application for manual review.
                </p>

                <div className="mt-6">
                  <button
                    type="button"
                    onClick={handleStartResubmit}
                    className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Edit & Resubmit Application</span>
                  </button>
                </div>
              </section>
            )}

            {/* Application Form (Shown when status is NONE or user chooses to Resubmit after REJECTED) */}
            {showForm && (
              <section
                aria-labelledby="application-form-heading"
                className="surface-matte rounded-[28px] p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5EA] pb-5 dark:border-[#272E3B]">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
                      {isResubmitting ? 'Revised Submission' : 'New Application'}
                    </p>
                    <h2
                      id="application-form-heading"
                      className="mt-1 font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                    >
                      Organisation Verification Details
                    </h2>
                  </div>

                  <span className="rounded-full border border-[#E5E5EA] bg-[#FAF9F6] px-3 py-1 text-[11px] font-medium text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#1C222D] dark:text-[#9CA3AF]">
                    Manual Admin Review
                  </span>
                </div>

                <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
                  {submitError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  {/* Applicant Summary Read-Only Strip */}
                  <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6] p-4 text-xs sm:grid-cols-2 dark:border-[#272E3B] dark:bg-[#1C222D]/60">
                    <div>
                      <span className="text-[#6E6E73] dark:text-[#9CA3AF]">Applicant Name: </span>
                      <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {user.name}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6E6E73] dark:text-[#9CA3AF]">Faculty: </span>
                      <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {user.faculty}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="org-name"
                        className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                      >
                        Organisation or Club Name <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="org-name"
                        type="text"
                        value={organisationName}
                        onChange={(e) => setOrganisationName(e.target.value)}
                        placeholder="e.g., PEKOM UM / Kolej Kediaman Ke-8"
                        className="input-titanium mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
                      />
                      {fieldErrors.organisationName && (
                        <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                          {fieldErrors.organisationName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="org-type"
                        className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                      >
                        Organisation Category <span className="text-rose-600">*</span>
                      </label>
                      <select
                        id="org-type"
                        value={organisationType}
                        onChange={(e) =>
                          setOrganisationType(e.target.value as OrganisationType)
                        }
                        className="input-titanium mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
                      >
                        {ORGANISATION_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="applicant-position"
                        className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                      >
                        Your Role or Position <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="applicant-position"
                        type="text"
                        value={position}
                        onChange={(e) => setPosition(e.target.value)}
                        placeholder="e.g., President, Programme Director, Exco"
                        className="input-titanium mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
                      />
                      {fieldErrors.position && (
                        <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                          {fieldErrors.position}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="contact-info"
                        className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                      >
                        Contact Information <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="contact-info"
                        type="text"
                        value={contactInfo}
                        onChange={(e) => setContactInfo(e.target.value)}
                        placeholder="Official UM email or committee phone"
                        className="input-titanium mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
                      />
                      {fieldErrors.contactInfo && (
                        <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                          {fieldErrors.contactInfo}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="org-description"
                      className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                    >
                      Organisation Description <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      id="org-description"
                      rows={3}
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      placeholder="Describe your club or society's mission and the types of Universiti Malaya events you organise."
                      className="input-titanium mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
                    />
                    {fieldErrors.purpose && (
                      <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                        {fieldErrors.purpose}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reason-applying"
                      className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                    >
                      Reason for Applying <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      id="reason-applying"
                      rows={3}
                      value={supportingInfo}
                      onChange={(e) => setSupportingInfo(e.target.value)}
                      placeholder="Explain why your committee needs organiser access and include any HEP registration or advisor reference."
                      className="input-titanium mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
                    />
                    {fieldErrors.supportingInfo && (
                      <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                        {fieldErrors.supportingInfo}
                      </p>
                    )}
                  </div>

                  {/* Working File Upload for Endorsement Letter / Reference Note */}
                  <EndorsementFileUpload
                    selectedFile={endorsementFile}
                    existingDocumentName={previousDocumentName}
                    onFileChange={setEndorsementFile}
                    disabled={isSubmitting}
                  />

                  <div className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6] p-4 text-xs leading-relaxed text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#1C222D]/60 dark:text-[#9CA3AF]">
                    All organiser applications are reviewed manually by a HappenU administrator. You will continue to have full access to your student profile and event registrations during review.
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                    {isResubmitting && (
                      <button
                        type="button"
                        onClick={() => setIsResubmitting(false)}
                        className="surface-titanium rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="rounded-full bg-[#15803D] px-6 py-3 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
                    >
                      {isSubmitting
                        ? 'Submitting Application...'
                        : isResubmitting
                          ? 'Resubmit Application'
                          : 'Submit Organiser Application'}
                    </button>
                  </div>
                </form>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
};
