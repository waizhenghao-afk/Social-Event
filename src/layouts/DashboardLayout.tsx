import React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  CalendarRange,
  FileCheck2,
  Home,
  LayoutDashboard,
  PlusCircle,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { Navbar } from '../components/common/Navbar';
import { Footer } from '../components/common/Footer';

export interface DashboardNavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ORGANISER_NAV_ITEMS: DashboardNavItem[] = [
  { label: 'Overview', to: '/organiser/dashboard', icon: LayoutDashboard },
  { label: 'Create Event', to: '/organiser/events/new', icon: PlusCircle },
  { label: 'Manage Events', to: '/organiser/events', icon: CalendarRange },
  { label: 'Registrations', to: '/organiser/registrations', icon: UserCheck },
];

const ADMIN_NAV_ITEMS: DashboardNavItem[] = [
  { label: 'Overview', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Organiser Applications', to: '/admin/organiser-applications', icon: FileCheck2 },
  { label: 'Users', to: '/admin/users', icon: Users },
  { label: 'Events', to: '/admin/events', icon: CalendarRange },
  { label: 'Activity Log', to: '/admin/activity', icon: Activity },
];

interface DashboardLayoutProps {
  portalType: 'organiser' | 'admin';
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ portalType }) => {
  const navItems = portalType === 'organiser' ? ORGANISER_NAV_ITEMS : ADMIN_NAV_ITEMS;
  const portalTitle =
    portalType === 'organiser' ? 'Organiser Portal' : 'Administration Console';

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7]">
      <Navbar revealOnScroll={false} />

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
        {/* Sidebar Navigation */}
        <aside
          aria-label={`${portalTitle} Navigation`}
          className="w-full shrink-0 lg:w-64"
        >
          <div className="surface-matte rounded-[28px] p-4 lg:sticky lg:top-24">
            <div className="mb-3 flex items-center gap-2.5 border-b border-[#E5E5EA] px-3 pb-3 dark:border-[#272E3B]">
              <ShieldCheck className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
              <span className="font-display text-sm font-bold tracking-tight">
                {portalTitle}
              </span>
            </div>

            <nav className="flex flex-row gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end
                    className={({ isActive }) =>
                      [
                        'flex shrink-0 items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold transition-all duration-200',
                        isActive
                          ? 'bg-[#15803D] text-white shadow-sm dark:bg-[#10B981] dark:text-[#051B11]'
                          : 'text-[#6E6E73] hover:bg-black/[0.04] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:bg-white/[0.06] dark:hover:text-[#F5F5F7]',
                      ].join(' ')
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="mt-3 border-t border-[#E5E5EA] pt-3 dark:border-[#272E3B]">
              <Link
                to="/"
                className="flex items-center gap-2.5 rounded-2xl px-3.5 py-2 text-xs font-semibold text-[#6E6E73] transition hover:bg-black/[0.04] hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:bg-white/[0.06] dark:hover:text-[#F5F5F7]"
              >
                <Home className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#34D399]" />
                <span>Back to HappenU Home</span>
              </Link>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>

      <Footer />
    </div>
  );
};
