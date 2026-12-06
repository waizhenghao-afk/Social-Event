import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Award,
  Bell,
  Building,
  CheckCircle2,
  Edit3,
  LogOut,
  Mail,
  Moon,
  Shield,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const UM_FACULTIES = [
  'Faculty of Computer Science & Information Technology (FSKTM)',
  'Faculty of Engineering',
  'Faculty of Science',
  'Faculty of Business and Economics',
  'Faculty of Arts and Social Sciences',
  'Faculty of Law',
  'Faculty of Medicine',
  'Faculty of Education',
  'Academy of Islamic Studies',
  'Academy of Malay Studies',
];

const CAMPUS_INTEREST_OPTIONS = [
  'Technology',
  'Arts & Culture',
  'Career',
  'Workshop',
  'Academic',
  'Sports',
  'Entrepreneurship',
  'Competition',
  'Community',
  'Social',
];

export const ProfileSettingsPage: React.FC = () => {
  const { user, updateProfile, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [faculty, setFaculty] = useState(user?.faculty ?? UM_FACULTIES[0]);
  const [interests, setInterests] = useState<string[]>(user?.interests ?? []);
  const [emailNotifications, setEmailNotifications] = useState<boolean>(
    user?.emailNotifications ?? true
  );
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setFaculty(user.faculty ?? '');
    setInterests(user.interests ?? []);
    setEmailNotifications(user.emailNotifications ?? true);
  }, [user]);

  if (!user) return null;

  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const roleBadgeLabel =
    user.role === 'ADMIN'
      ? 'Administrator'
      : user.role === 'ORGANISER'
        ? 'Approved Organiser'
        : 'Student';

  const organiserStatusCopy = (() => {
    switch (user.organiserStatus) {
      case 'APPROVED':
        return {
          label: 'Approved Organiser',
          description:
            'You retain full student features and can publish campus events in the Organiser Portal.',
          ctaLabel: 'View Organiser Status',
        };
      case 'PENDING':
        return {
          label: 'Pending Manual Review',
          description:
            'Your organiser application is currently awaiting verification by a HappenU administrator.',
          ctaLabel: 'View Application Status',
        };
      case 'REJECTED':
        return {
          label: 'Application Needs Revision',
          description:
            'Your previous organiser application was not approved. Review feedback and resubmit if eligible.',
          ctaLabel: 'Review & Resubmit',
        };
      case 'NONE':
      default:
        return {
          label: 'Not Applied',
          description:
            'Represent a UM club, faculty society, or residential college? Apply for organiser access.',
          ctaLabel: 'Apply as Organiser',
        };
    }
  })();

  const formattedMemberSince = (() => {
    const d = new Date(user.createdAt ?? Date.now());
    if (Number.isNaN(d.getTime())) return '2026';
    return d.toLocaleDateString('en-MY', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  })();

  const handleToggleInterest = (tag: string) => {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaveFeedback(null);

    if (!name.trim()) {
      setFormError('Full name cannot be empty.');
      return;
    }

    setIsSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        faculty,
        interests,
        emailNotifications,
      });
      setIsEditing(false);
      setSaveFeedback('Your profile and preferences have been saved.');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save profile updates.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-20 text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7]">
      {/* Profile Hero Header */}
      <section className="border-b border-[#D8DEE7] bg-gradient-to-b from-[#F2F4F7] via-[#F8F9FA] to-[#FAF9F6] pb-10 pt-10 dark:border-[#252C39] dark:bg-gradient-to-b dark:from-[#12161F] dark:via-[#0E1118] dark:to-[#0B0D10]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4 sm:gap-5">
              {/* Avatar Monogram */}
              <div className="rounded-full bg-gradient-to-b from-[#D2D8E2] to-[#BFC7D4] p-[2px] shadow-sm dark:from-[#3B4454] dark:to-[#1F2530]">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#15803D] font-display text-xl font-bold text-white dark:bg-[#10B981] dark:text-[#051B11] sm:h-20 sm:w-20 sm:text-2xl">
                  {initials || <UserIcon className="h-7 w-7" />}
                </div>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#15803D]/25 bg-[#E3ECE6] px-3 py-0.5 text-[11px] font-semibold text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]">
                    <Shield className="h-3 w-3" />
                    <span>{roleBadgeLabel}</span>
                  </span>

                  {user.matricNumber && (
                    <span className="rounded-full border border-[#D4DAE3] bg-white px-3 py-0.5 font-mono text-[11px] font-semibold text-[#1D1D1F] dark:border-[#2C3444] dark:bg-[#151921] dark:text-[#F5F5F7]">
                      ID: {user.matricNumber}
                    </span>
                  )}
                </div>

                <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-3xl">
                  {user.name}
                </h1>
                <p className="mt-0.5 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
                  {user.email}
                </p>
              </div>
            </div>

            {!isEditing && (
              <button
                type="button"
                onClick={() => {
                  setSaveFeedback(null);
                  setIsEditing(true);
                }}
                className="surface-titanium inline-flex w-fit items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
              >
                <Edit3 className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                <span>Edit Profile</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="mx-auto max-w-5xl space-y-6 px-4 pt-8 sm:px-6 lg:px-8">
        {saveFeedback && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-2xl border border-[#15803D]/30 bg-[#E3ECE6]/90 p-4 text-xs font-medium text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#F5F5F7]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D] dark:text-[#34D399]" />
            <span>{saveFeedback}</span>
          </div>
        )}

        {/* Section 1: Personal & Account Information */}
        <section
          aria-labelledby="personal-info-heading"
          className="surface-matte rounded-[26px] p-6 sm:p-7"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
                Account Identity
              </p>
              <h2
                id="personal-info-heading"
                className="mt-1 font-display text-xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                Personal Information
              </h2>
            </div>
          </div>

          {isEditing ? (
            <form onSubmit={handleSaveProfile} className="mt-5 space-y-5">
              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="profile-name"
                    className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    Full Name
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input-titanium mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-faculty"
                    className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    Faculty / Academy
                  </label>
                  <select
                    id="profile-faculty"
                    value={faculty}
                    onChange={(e) => setFaculty(e.target.value)}
                    className="input-titanium mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
                  >
                    {!UM_FACULTIES.includes(faculty) && (
                      <option value={faculty}>{faculty}</option>
                    )}
                    {UM_FACULTIES.map((fac) => (
                      <option key={fac} value={fac}>
                        {fac}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Campus Event Interests
                </p>
                <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                  Used to tailor recommended Universiti Malaya events on Discover.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {CAMPUS_INTEREST_OPTIONS.map((tag) => {
                    const active = interests.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleToggleInterest(tag)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                          active
                            ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#051B11]'
                            : 'border-[#E5E5EA] bg-[#FAF9F6] text-[#6E6E73] hover:border-[#C7CDD6] hover:text-[#1D1D1F] dark:border-[#272E3B] dark:bg-[#1C222D] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6] p-4 dark:border-[#272E3B] dark:bg-[#1C222D]/60">
                <div className="flex items-center gap-3">
                  <Bell className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
                  <div>
                    <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Event Reminder Notifications
                    </p>
                    <p className="text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                      Receive registration confirmations and schedule updates via UM email.
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={emailNotifications}
                  onChange={(e) => setEmailNotifications(e.target.checked)}
                  aria-label="Enable email notifications"
                  className="h-4 w-4 accent-[#15803D] dark:accent-[#10B981]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    setIsEditing(false);
                    setFormError(null);
                    setName(user.name);
                    setFaculty(user.faculty ?? '');
                    setInterests(user.interests ?? []);
                    setEmailNotifications(user.emailNotifications ?? true);
                  }}
                  className="surface-titanium rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-full bg-[#15803D] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
                >
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 dark:border-[#272E3B] dark:bg-[#1C222D]/60">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                  Full Name
                </p>
                <p className="mt-1 text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {user.name}
                </p>
              </div>

              <div className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 dark:border-[#272E3B] dark:bg-[#1C222D]/60">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                  University Email
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  <Mail className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                  <span>{user.email}</span>
                </p>
              </div>

              {user.matricNumber && (
                <div className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 dark:border-[#272E3B] dark:bg-[#1C222D]/60">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                    Student ID
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {user.matricNumber}
                  </p>
                </div>
              )}

              <div className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 dark:border-[#272E3B] dark:bg-[#1C222D]/60">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                  Faculty / Division
                </p>
                <p className="mt-1 inline-flex items-start gap-1.5 text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  <Building className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#34D399]" />
                  <span>{user.faculty}</span>
                </p>
              </div>

              <div className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 dark:border-[#272E3B] dark:bg-[#1C222D]/60">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                  Account Role & Status
                </p>
                <p className="mt-1 text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {roleBadgeLabel} · {user.active ? 'Active' : 'Inactive'}
                </p>
                <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                  Member since {formattedMemberSince}
                </p>
              </div>

              <div className="rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 dark:border-[#272E3B] dark:bg-[#1C222D]/60">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
                  Interests & Notifications
                </p>
                <p className="mt-1 text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {user.interests && user.interests.length > 0
                    ? user.interests.join(', ')
                    : 'No specific interests selected'}
                </p>
                <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                  Email reminders: {user.emailNotifications ? 'Enabled' : 'Disabled'}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Section 2: Organiser Status & Application Entry */}
        <section
          aria-labelledby="organiser-role-heading"
          className="rounded-[26px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-[0_14px_34px_rgba(15,23,42,0.055)] dark:from-[#363E4D] dark:via-[#252B36] dark:to-[#1B2029]"
        >
          <div className="liquid-glass flex flex-col justify-between gap-4 rounded-[25px] border-0 p-6 sm:flex-row sm:items-center sm:p-7">
            <div className="flex items-start gap-3.5">
              <div className="surface-titanium-well flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[#15803D] dark:text-[#34D399]">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="organiser-role-heading"
                    className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    Campus Organiser Access
                  </h2>
                  <span className="rounded-full border border-[#15803D]/25 bg-[#E3ECE6] px-2.5 py-0.5 text-[11px] font-semibold text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]">
                    {organiserStatusCopy.label}
                  </span>
                </div>
                <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF] sm:text-sm">
                  {organiserStatusCopy.description}
                </p>
              </div>
            </div>

            <Link
              to={user.role === 'ADMIN' ? '/admin/organiser-applications' : '/become-organiser'}
              className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full bg-[#15803D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
            >
              <span>{user.role === 'ADMIN' ? 'Review Organiser Applications' : organiserStatusCopy.ctaLabel}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        {/* Section 3: Account Preferences & Theme Settings */}
        <section
          aria-labelledby="account-settings-heading"
          className="surface-matte rounded-[26px] p-6 sm:p-7"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
            Workspace Settings
          </p>
          <h2
            id="account-settings-heading"
            className="mt-1 font-display text-xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]"
          >
            Appearance & Session
          </h2>

          <div className="mt-5 space-y-4">
            {/* Theme Preference */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 sm:flex-row sm:items-center dark:border-[#272E3B] dark:bg-[#1C222D]/60">
              <div>
                <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Appearance Theme
                </p>
                <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                  Switch between Satin Silver Light Mode and Graphite Titanium Dark Mode.
                </p>
              </div>

              <div className="inline-flex rounded-full border border-[#D4DAE3] bg-white p-1 dark:border-[#2C3444] dark:bg-[#151921]">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    theme === 'light'
                      ? 'bg-[#15803D] text-white'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    theme === 'dark'
                      ? 'bg-[#10B981] text-[#051B11]'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:text-[#F5F5F7]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>Dark</span>
                </button>
              </div>
            </div>

            {/* Sign Out */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/80 p-4 sm:flex-row sm:items-center dark:border-[#272E3B] dark:bg-[#1C222D]/60">
              <div>
                <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Sign Out of HappenU
                </p>
                <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                  End your current student session on this browser.
                </p>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex w-fit items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-5 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};


