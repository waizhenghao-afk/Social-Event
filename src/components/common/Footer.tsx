import React from 'react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer className="mt-20 border-t border-titanium-border/80 bg-canvas">
      <div className="mx-auto flex max-w-[1176px] flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-ink-secondary sm:flex-row sm:px-6">
        <div className="flex items-center gap-2.5">
          <img
            src="/branding/happenu-logo-light.svg"
            alt="HappenU"
            className="h-5 w-auto select-none dark:hidden"
          />
          <img
            src="/branding/happenu-logo-dark.svg"
            alt="HappenU"
            className="hidden h-5 w-auto select-none dark:block"
          />
          <span>— Universiti Malaya Campus Event Discovery</span>
        </div>

        <div className="flex items-center gap-3">
          <Link to="/discover" className="transition duration-200 hover:text-ink-primary">
            Discover
          </Link>
          <span className="opacity-40">•</span>
          <Link
            to="/become-organiser"
            className="transition duration-200 hover:text-ink-primary"
          >
            Organiser Guidelines
          </Link>
          <span className="opacity-40">•</span>
          <a
            href="https://www.um.edu.my"
            target="_blank"
            rel="noreferrer"
            className="transition duration-200 hover:text-ink-primary"
          >
            UM Portal
          </a>
        </div>
      </div>
    </footer>
  );
};