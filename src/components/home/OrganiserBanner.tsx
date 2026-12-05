import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const OrganiserBanner: React.FC = () => {
  const { isOrganiser } = useAuth();

  return (
    <section
      aria-label="Organiser Invitation"
      className="mx-auto mt-10 max-w-[1176px] px-4 sm:px-6"
    >
      <div className="surface-titanium flex flex-col items-start justify-between gap-5 rounded-[22px] px-6 py-6 sm:flex-row sm:items-center sm:px-8 sm:py-7">
        <div className="flex items-start gap-4">
          <div className="surface-titanium-well mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#15803D] dark:text-[#34D399] sm:flex">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.9} />
          </div>

          <div>
            <p className="font-display text-[16px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
              Organising a UM club, residential college, or faculty event?
            </p>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
              Apply for verified organiser privileges to publish campus events, track student
              registrations, and reach Universiti Malaya attendees.
            </p>
          </div>
        </div>

        <Link
          to={isOrganiser ? '/organiser' : '/become-organiser'}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-[#15803D] px-5 text-xs font-semibold text-white shadow-sm transition duration-200 hover:bg-[#166534] active:scale-[0.99] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
        >
          <span>{isOrganiser ? 'Open Organiser Portal' : 'Apply as Organiser'}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
};
