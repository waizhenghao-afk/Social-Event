import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpDown,
  Ban,
  CheckCircle2,
  Eye,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminService } from '../../services/adminService';
import { AccountStatus, AdminManagedUser, ManagedUserRole } from '../../types/admin';

type RoleFilter = 'ALL' | ManagedUserRole;
type AccountStatusFilter = 'ALL' | AccountStatus;
type UserSortOption = 'name-asc' | 'newest' | 'oldest' | 'role';

function formatDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getRoleBadge(role: ManagedUserRole): string {
  switch (role) {
    case 'ADMIN':
      return 'border-[#15803D]/30 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/35 dark:bg-[#10B981]/20 dark:text-[#34D399]';
    case 'ORGANISER':
      return 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300';
    case 'STUDENT':
    default:
      return 'border-[#D4DAE3] bg-[#F0F1F0] text-[#1D1D1F] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#F5F5F7]';
  }
}

export const UserManagementPage: React.FC = () => {
  const { user: currentAdmin } = useAuth();
  const [users, setUsers] = useState<AdminManagedUser[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<AccountStatusFilter>('ALL');
  const [sortBy, setSortBy] = useState<UserSortOption>('name-asc');
  const [isLoading, setIsLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Detail & Confirmation Modals
  const [inspectedUser, setInspectedUser] = useState<AdminManagedUser | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<AdminManagedUser | null>(null);
  const [suspensionReason, setSuspensionReason] = useState('');
  const [reactivateTarget, setReactivateTarget] = useState<AdminManagedUser | null>(null);
  const [roleChangeTarget, setRoleChangeTarget] = useState<{
    target: AdminManagedUser;
    nextRole: ManagedUserRole;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await adminService.getUsers(currentAdmin);
      setUsers(list);
    } catch (err) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to load registered users.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [currentAdmin]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (statusFilter !== 'ALL' && u.accountStatus !== statusFilter) return false;
      if (q) {
        const hay = `${u.name} ${u.email} ${u.matricNumber ?? ''} ${u.faculty ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const copy = [...filtered];
    if (sortBy === 'newest') {
      return copy.sort(
        (a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime()
      );
    }
    if (sortBy === 'oldest') {
      return copy.sort(
        (a, b) => new Date(a.registeredAt).getTime() - new Date(b.registeredAt).getTime()
      );
    }
    if (sortBy === 'role') {
      return copy.sort((a, b) => a.role.localeCompare(b.role));
    }
    return copy.sort((a, b) => a.name.localeCompare(b.name));
  }, [users, searchQuery, roleFilter, statusFilter, sortBy]);

  const handleConfirmSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget || isSubmitting) return;
    setIsSubmitting(true);
    setBanner(null);

    try {
      const updated = await adminService.suspendUser(
        suspendTarget.id,
        suspensionReason,
        currentAdmin
      );
      setSuspendTarget(null);
      setSuspensionReason('');
      await loadUsers();
      setBanner({
        type: 'success',
        message: `Account for ${updated.name} has been suspended. Historical records are preserved and the account can be reactivated at any time.`,
      });
    } catch (err) {
      setSuspendTarget(null);
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to suspend user account.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmReactivate = async () => {
    if (!reactivateTarget || isSubmitting) return;
    setIsSubmitting(true);
    setBanner(null);

    try {
      const updated = await adminService.reactivateUser(reactivateTarget.id, currentAdmin);
      setReactivateTarget(null);
      await loadUsers();
      setBanner({
        type: 'success',
        message: `Account for ${updated.name} has been reactivated.`,
      });
    } catch (err) {
      setReactivateTarget(null);
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to reactivate user account.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmRoleChange = async () => {
    if (!roleChangeTarget || isSubmitting) return;
    setIsSubmitting(true);
    setBanner(null);

    try {
      const updated = await adminService.updateUserRole(
        roleChangeTarget.target.id,
        roleChangeTarget.nextRole,
        currentAdmin
      );
      setRoleChangeTarget(null);
      await loadUsers();
      setBanner({
        type: 'success',
        message: `Updated ${updated.name}'s account role to ${updated.role}.`,
      });
    } catch (err) {
      setRoleChangeTarget(null);
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to update user role.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
            Account Governance
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-3xl">
            User Management
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
            Inspect Universiti Malaya student, organiser, and administrator accounts, manage suspensions, and review role permissions.
          </p>
        </div>

        <Link
          to="/admin/organiser-applications"
          className="surface-titanium inline-flex w-fit items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
          <span>Organiser Approvals</span>
        </Link>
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

      {/* Search, Filters & Sort */}
      <div className="surface-matte rounded-[24px] p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E73] dark:text-[#9CA3AF]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, UM email, or student ID..."
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 py-2.5 pl-10 pr-4 text-xs text-[#1D1D1F] placeholder-[#6E6E73]/70 focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:placeholder-[#9CA3AF]/60 dark:focus:border-[#34D399]"
            />
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 px-3 py-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:focus:border-[#34D399]"
            >
              <option value="ALL">All Roles</option>
              <option value="STUDENT">Student</option>
              <option value="ORGANISER">Organiser</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by account status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as AccountStatusFilter)}
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 px-3 py-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:focus:border-[#34D399]"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </div>

          <div className="relative md:col-span-3">
            <ArrowUpDown className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6E73] dark:text-[#9CA3AF]" />
            <select
              aria-label="Sort users"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as UserSortOption)}
              className="w-full rounded-2xl border border-[#D4DAE3] bg-white/90 py-2.5 pl-9 pr-3 text-xs font-medium text-[#1D1D1F] focus:border-[#15803D] focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:focus:border-[#34D399]"
            >
              <option value="name-asc">Sort: Name (A–Z)</option>
              <option value="newest">Sort: Registration (Newest)</option>
              <option value="oldest">Sort: Registration (Oldest)</option>
              <option value="role">Sort: Account Role</option>
            </select>
          </div>
        </div>
      </div>

      {/* Users Table */}
      {isLoading ? (
        <div className="h-72 animate-pulse rounded-[28px] bg-[#E5E5EA] dark:bg-[#151921]" />
      ) : filteredUsers.length === 0 ? (
        <div className="surface-matte rounded-[28px] p-10 text-center">
          <div className="surface-titanium-well mx-auto flex h-11 w-11 items-center justify-center rounded-2xl text-[#15803D] dark:text-[#34D399]">
            <Users className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
            No matching user accounts
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
            Adjust your search query, role filter, or account status filter.
          </p>
        </div>
      ) : (
        <div className="surface-matte overflow-hidden rounded-[28px]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E5EA] bg-[#F2F4F7]/75 text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#9CA3AF]">
                  <th className="px-5 py-3.5">User & Email</th>
                  <th className="px-4 py-3.5">Student ID</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Organiser Status</th>
                  <th className="px-4 py-3.5">Registered</th>
                  <th className="px-4 py-3.5">Account Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5EA] dark:divide-[#272E3B]">
                {filteredUsers.map((u) => {
                  const isSelf = currentAdmin?.id === u.id;
                  const isAdminAccount = u.role === 'ADMIN';
                  const canRevokeOrganiser = u.role === 'ORGANISER' && !isSelf;

                  return (
                    <tr
                      key={u.id}
                      className="transition hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                            {u.name}
                          </p>
                          {isSelf && (
                            <span className="rounded-full border border-[#15803D]/25 bg-[#E3ECE6] px-2 py-0.5 text-[10px] font-semibold text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]">
                              You
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                          {u.email}
                        </p>
                      </td>

                      <td className="px-4 py-4 font-mono text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                        {u.matricNumber ?? '—'}
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getRoleBadge(u.role)}`}
                        >
                          {u.role}
                        </span>
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                        {u.organiserStatus === 'NONE' ? 'Not applied' : u.organiserStatus}
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap text-[#6E6E73] dark:text-[#9CA3AF]">
                        {formatDate(u.registeredAt)}
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={[
                            'inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                            u.accountStatus === 'ACTIVE'
                              ? 'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]'
                              : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
                          ].join(' ')}
                        >
                          {u.accountStatus}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectedUser(u)}
                            className="surface-titanium inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
                          >
                            <Eye className="h-3 w-3" />
                            <span>Profile</span>
                          </button>

                          {canRevokeOrganiser && (
                            <button
                              type="button"
                              onClick={() =>
                                setRoleChangeTarget({ target: u, nextRole: 'STUDENT' })
                              }
                              className="surface-titanium inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#6E6E73] transition hover:border-amber-400 hover:text-amber-700 dark:text-[#9CA3AF] dark:hover:text-amber-300"
                            >
                              <UserCog className="h-3 w-3" />
                              <span>Set Student</span>
                            </button>
                          )}

                          {!isSelf && !isAdminAccount && (
                            <>
                              {u.accountStatus === 'ACTIVE' ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSuspendTarget(u);
                                    setSuspensionReason('');
                                  }}
                                  className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50/85 px-3 py-1.5 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
                                >
                                  <Ban className="h-3 w-3" />
                                  <span>Suspend</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setReactivateTarget(u)}
                                  className="inline-flex items-center gap-1 rounded-full border border-[#15803D]/30 bg-[#E3ECE6] px-3 py-1.5 text-[11px] font-semibold text-[#1B4332] transition hover:bg-[#d3e4d8] dark:border-[#34D399]/35 dark:bg-[#10B981]/15 dark:text-[#34D399]"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  <span>Reactivate</span>
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* User Profile Detail Modal */}
      {inspectedUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-user-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-2xl dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029]">
            <div className="liquid-glass-popover rounded-[27px] border-0 p-6 sm:p-7">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getRoleBadge(inspectedUser.role)}`}
                  >
                    {inspectedUser.role}
                  </span>
                  <h2
                    id="inspect-user-modal-title"
                    className="mt-2 font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    {inspectedUser.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
                    {inspectedUser.email}
                  </p>
                </div>

                <span
                  className={[
                    'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                    inspectedUser.accountStatus === 'ACTIVE'
                      ? 'border-[#15803D]/25 bg-[#E3ECE6] text-[#1B4332] dark:border-[#34D399]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]'
                      : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
                  ].join(' ')}
                >
                  {inspectedUser.accountStatus}
                </span>
              </div>

              <div className="mt-5 space-y-2.5 rounded-2xl border border-[#E5E5EA] bg-[#FAF9F6]/85 p-4 text-xs dark:border-[#272E3B] dark:bg-[#151921]/85">
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E6E73] dark:text-[#9CA3AF]">Student Matric ID</span>
                  <span className="font-mono font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {inspectedUser.matricNumber ?? 'Not applicable'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E6E73] dark:text-[#9CA3AF]">Faculty / Unit</span>
                  <span className="text-right font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {inspectedUser.faculty ?? 'Universiti Malaya'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E6E73] dark:text-[#9CA3AF]">Organiser Status</span>
                  <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {inspectedUser.organiserStatus}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6E6E73] dark:text-[#9CA3AF]">Registered On</span>
                  <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {formatDate(inspectedUser.registeredAt)}
                  </span>
                </div>
              </div>

              {inspectedUser.accountStatus === 'SUSPENDED' && (
                <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
                  <p className="font-semibold">Account Suspended</p>
                  <p className="mt-1">
                    {inspectedUser.suspensionReason ?? 'Suspended by platform administrator.'}
                  </p>
                </div>
              )}

              <p className="mt-4 text-[11px] leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                Governance rules: Organiser privileges are granted via{' '}
                <Link
                  to="/admin/organiser-applications"
                  onClick={() => setInspectedUser(null)}
                  className="font-semibold text-[#15803D] hover:underline dark:text-[#34D399]"
                >
                  Organiser Applications
                </Link>
                . Promotion to Administrator is restricted and self-role modification is disabled.
              </p>

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => setInspectedUser(null)}
                  className="rounded-full bg-[#15803D] px-5 py-2 text-xs font-semibold text-white dark:bg-[#10B981] dark:text-[#051B11]"
                >
                  Close Profile
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Suspend Account Confirmation Dialog */}
      {suspendTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="suspend-user-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-2xl dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029]">
            <form
              onSubmit={handleConfirmSuspend}
              className="liquid-glass-popover rounded-[27px] border-0 p-6 sm:p-7"
            >
              <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                <Ban className="h-5 w-5 shrink-0" />
                <h2
                  id="suspend-user-modal-title"
                  className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Suspend User Account?
                </h2>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                Suspending{' '}
                <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {suspendTarget.name}
                </span>{' '}
                restricts account activity without permanently deleting historical registration or audit records.
              </p>

              <div className="mt-4">
                <label
                  htmlFor="suspension-reason-input"
                  className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Suspension Note (Recorded in Audit Log)
                </label>
                <textarea
                  id="suspension-reason-input"
                  rows={3}
                  value={suspensionReason}
                  onChange={(e) => setSuspensionReason(e.target.value)}
                  placeholder="Optional policy note for internal administrative records..."
                  className="mt-1.5 w-full rounded-2xl border border-[#D4DAE3] bg-white/95 p-3 text-xs text-[#1D1D1F] placeholder-[#6E6E73]/70 focus:border-rose-500 focus:outline-none dark:border-[#272E3B] dark:bg-[#151921] dark:text-[#F5F5F7] dark:placeholder-[#9CA3AF]/60"
                />
              </div>

              <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setSuspendTarget(null)}
                  className="surface-titanium rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-full bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
                >
                  {isSubmitting ? 'Suspending...' : 'Confirm Suspension'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reactivate Account Confirmation Dialog */}
      {reactivateTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reactivate-user-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-2xl dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029]">
            <div className="liquid-glass-popover rounded-[27px] border-0 p-6 sm:p-7">
              <div className="flex items-center gap-2.5 text-[#15803D] dark:text-[#34D399]">
                <RotateCcw className="h-5 w-5 shrink-0" />
                <h2
                  id="reactivate-user-modal-title"
                  className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Reactivate User Account?
                </h2>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                Restore active platform access for{' '}
                <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {reactivateTarget.name}
                </span>
                ?
              </p>

              <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setReactivateTarget(null)}
                  className="surface-titanium rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirmReactivate}
                  className="rounded-full bg-[#15803D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
                >
                  {isSubmitting ? 'Reactivating...' : 'Confirm Reactivation'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Role Change Confirmation Dialog */}
      {roleChangeTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="role-change-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[28px] bg-gradient-to-b from-[#D2D8E2] via-[#E4E8EF] to-[#C8CFD9] p-[1px] shadow-2xl dark:from-[#384152] dark:via-[#262C38] dark:to-[#1B2029]">
            <div className="liquid-glass-popover rounded-[27px] border-0 p-6 sm:p-7">
              <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400">
                <UserCog className="h-5 w-5 shrink-0" />
                <h2
                  id="role-change-modal-title"
                  className="font-display text-lg font-bold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Revoke Organiser Role?
                </h2>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
                Change{' '}
                <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {roleChangeTarget.target.name}
                </span>{' '}
                from <span className="font-semibold">ORGANISER</span> back to{' '}
                <span className="font-semibold">STUDENT</span>? They will lose access to the Organiser Portal until a new organiser application is approved.
              </p>

              <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setRoleChangeTarget(null)}
                  className="surface-titanium rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirmRoleChange}
                  className="rounded-full bg-[#15803D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
                >
                  {isSubmitting ? 'Updating Role...' : 'Confirm Role Update'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
