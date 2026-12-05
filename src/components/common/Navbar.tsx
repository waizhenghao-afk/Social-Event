import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Sun, Moon, ShieldCheck, LayoutDashboard, Menu, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useScrollPosition } from '../../hooks/useScrollPosition';

interface NavbarProps {
  revealOnScroll?: boolean;
}

const navItems = [
  { label: 'Discover', to: '/discover' },
  { label: 'My Registrations', to: '/my-registrations', aliases: ['/registrations'] },
  { label: 'Favourites', to: '/favourites' },
];

export const Navbar: React.FC<NavbarProps> = ({ revealOnScroll = false }) => {
  const { theme, toggleTheme } = useTheme();
  const { user, isAuthenticated, isOrganiser, isAdmin } = useAuth();
  const scrollY = useScrollPosition();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const canAccessOrganiserPortal =
    Boolean(isAuthenticated && user) &&
    isOrganiser &&
    user?.organiserStatus === 'APPROVED';

  const revealThreshold =
    typeof window !== 'undefined' ? Math.min(480, window.innerHeight * 0.55) : 420;

  const isVisible = !revealOnScroll || scrollY > revealThreshold;
  const isDenseGlass = revealOnScroll ? scrollY > revealThreshold + 140 : scrollY > 24;

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isVisible && mobileMenuOpen) {
      setMobileMenuOpen(false);
    }
  }, [isVisible, mobileMenuOpen]);

  const isNavItemActive = (to: string, aliases?: string[]) => {
    if (pathname === to || pathname.startsWith(to + '/')) return true;
    return aliases?.some((alias) => pathname === alias || pathname.startsWith(alias + '/')) ?? false;
  };

  const headerClass = [
    revealOnScroll ? 'fixed inset-x-0 top-4' : 'sticky top-4',
    'z-40 px-4 sm:px-6 transition-all duration-250 ease-out',
    isVisible ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-5 opacity-0',
  ].join(' ');

  const capsuleClass = [
    'mx-auto flex h-[58px] max-w-[1040px] items-center justify-between rounded-full px-3 sm:px-4 transition-[background,box-shadow,border-color] duration-250',
    isDenseGlass ? 'nav-capsule nav-capsule-scrolled' : 'nav-capsule',
  ].join(' ');

  return (
    <header className={headerClass}>
      <div className={capsuleClass}>
        <Link
          to="/"
          className="group flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 focus:outline-none focus:ring-2 focus:ring-[#15803D]/35 dark:focus:ring-[#34D399]/35"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#15803D] shadow-sm transition-transform duration-200 group-hover:scale-105 dark:bg-[#10B981]">
            <span className="h-2.5 w-2.5 rounded-full bg-white" />
          </span>
          <span className="font-display text-[16px] font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            HappenU
          </span>
        </Link>

        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-1 rounded-full bg-black/[0.03] p-1 dark:border dark:border-white/[0.06] dark:bg-black/30 dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] md:flex"
        >
          {navItems.map((item) => {
            const active = isNavItemActive(item.to, item.aliases);
            const linkClass = [
              'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-medium transition-all duration-200',
              active
                ? 'nav-pill-active text-[#15803D] dark:text-[#34D399]'
                : 'border border-transparent text-[#6E6E73] hover:bg-white/55 hover:text-[#1D1D1F] dark:text-[#A1A7B3] dark:hover:bg-white/[0.055] dark:hover:text-[#F5F5F7]',
            ].join(' ');

            return (
              <NavLink key={item.to} to={item.to} className={linkClass}>
                {active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#15803D] dark:bg-[#34D399]" />
                )}
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {canAccessOrganiserPortal && (
            <button
              type="button"
              onClick={() => navigate('/organiser/dashboard')}
              className="hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[#6E6E73] transition duration-200 hover:bg-black/[0.045] hover:text-[#1D1D1F] dark:text-[#A1A7B3] dark:hover:bg-white/[0.06] dark:hover:text-[#F5F5F7] lg:inline-flex"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              Organiser
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[#6E6E73] transition duration-200 hover:bg-black/[0.045] hover:text-[#1D1D1F] dark:text-[#A1A7B3] dark:hover:bg-white/[0.06] dark:hover:text-[#F5F5F7] lg:inline-flex"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={'Switch to ' + (theme === 'light' ? 'Dark' : 'Light') + ' Mode'}
            className="surface-titanium-well flex h-9 w-9 items-center justify-center rounded-full text-[#1D1D1F] transition duration-200 hover:border-[#15803D]/50 active:scale-95 dark:text-[#F5F5F7] dark:hover:border-[#34D399]/40"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          {isAuthenticated && user ? (
            <Link
              to="/profile"
              className="surface-titanium flex h-9 items-center gap-2 rounded-full pl-2 pr-3.5 text-xs font-medium text-[#1D1D1F] transition duration-200 hover:border-[#15803D]/50 dark:text-[#F5F5F7] dark:hover:border-[#34D399]/40"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#15803D] text-[10px] font-semibold text-white dark:bg-[#10B981] dark:text-[#051B11]">
                {user.name
                  .split(' ')
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join('')}
              </span>
              <span className="hidden sm:inline">{user.name.split(' ')[0]}</span>
            </Link>
          ) : (
            <Link
              to="/login"
              className="inline-flex h-9 items-center justify-center rounded-full bg-[#15803D] px-5 text-xs font-semibold text-white shadow-sm transition duration-200 hover:bg-[#166534] active:scale-[0.98] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
            >
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="surface-titanium-well flex h-9 w-9 items-center justify-center rounded-full text-[#1D1D1F] transition duration-200 dark:text-[#F5F5F7] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="liquid-glass-popover mx-auto mt-2.5 max-w-[1040px] rounded-[24px] p-2.5 md:hidden">
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active = isNavItemActive(item.to, item.aliases);
              const mobileLinkClass = [
                'flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-medium transition duration-200',
                active
                  ? 'nav-pill-active text-[#15803D] dark:text-[#34D399]'
                  : 'text-[#6E6E73] hover:bg-black/[0.045] hover:text-[#1D1D1F] dark:text-[#A1A7B3] dark:hover:bg-white/[0.06] dark:hover:text-[#F5F5F7]',
              ].join(' ');

              return (
                <NavLink key={item.to} to={item.to} className={mobileLinkClass}>
                  {active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#15803D] dark:bg-[#34D399]" />
                  )}
                  <span>{item.label}</span>
                </NavLink>
              );
            })}

            {canAccessOrganiserPortal && (
              <NavLink
                to="/organiser/dashboard"
                className={({ isActive }) =>
                  [
                    'rounded-2xl px-4 py-2.5 text-sm font-medium transition duration-200',
                    isActive
                      ? 'nav-pill-active text-[#15803D] dark:text-[#34D399]'
                      : 'text-[#6E6E73] hover:bg-black/[0.045] hover:text-[#1D1D1F] dark:text-[#A1A7B3] dark:hover:bg-white/[0.06] dark:hover:text-[#F5F5F7]',
                  ].join(' ')
                }
              >
                Organiser Dashboard
              </NavLink>
            )}
            {isAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  [
                    'rounded-2xl px-4 py-2.5 text-sm font-medium transition duration-200',
                    isActive
                      ? 'nav-pill-active text-[#15803D] dark:text-[#34D399]'
                      : 'text-[#6E6E73] hover:bg-black/[0.045] hover:text-[#1D1D1F] dark:text-[#A1A7B3] dark:hover:bg-white/[0.06] dark:hover:text-[#F5F5F7]',
                  ].join(' ')
                }
              >
                Admin Console
              </NavLink>
            )}
          </nav>
        </div>
      )}
    </header>
  );
};
