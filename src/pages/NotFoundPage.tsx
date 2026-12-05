import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Home } from 'lucide-react';
import { Navbar } from '../components/common/Navbar';
import { Footer } from '../components/common/Footer';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#1D1D1F] dark:bg-[#0B0D10] dark:text-[#F5F5F7]">
      <Navbar revealOnScroll={false} />
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-16 sm:px-6">
        <div className="surface-matte w-full rounded-[28px] p-8 sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#15803D] dark:text-[#34D399]">
            404 · Page Not Found
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
            This HappenU page could not be found
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
            The link may be outdated, incomplete, or no longer available. Head back to Discover to browse current Universiti Malaya events or return to the homepage.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              to="/discover"
              className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#166534] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Browse Discover</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/"
              className="surface-titanium inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 dark:text-[#F5F5F7]"
            >
              <Home className="h-3.5 w-3.5" />
              <span>Return Home</span>
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};
