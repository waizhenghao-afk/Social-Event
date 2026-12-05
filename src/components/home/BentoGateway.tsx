import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bookmark, CalendarCheck2, Compass, LucideIcon } from 'lucide-react';

interface GatewayFeatureCard {
  eyebrow: string;
  title: string;
  description: string;
  actionLabel: string;
  to: string;
  icon: LucideIcon;
  accentBadge: string;
}

const gatewayCards: GatewayFeatureCard[] = [
  {
    eyebrow: 'EXPLORE',
    title: 'Discover Events',
    description:
      'Browse upcoming UM workshops, talks, and club activities with structured AI summaries.',
    actionLabel: 'Browse campus events',
    to: '/discover',
    icon: Compass,
    accentBadge: 'Live Directory',
  },
  {
    eyebrow: 'REGISTER',
    title: 'My Registrations',
    description:
      'Manage your confirmed seats, venue schedules, and upcoming Universiti Malaya attendance.',
    actionLabel: 'Open my schedule',
    to: '/registrations',
    icon: CalendarCheck2,
    accentBadge: 'Instant Pass',
  },
  {
    eyebrow: 'FAVOURITES',
    title: 'Saved & Curated',
    description:
      'Bookmark events you want to watch and receive tailored recommendations for your faculty.',
    actionLabel: 'View saved list',
    to: '/favourites',
    icon: Bookmark,
    accentBadge: 'Personalised',
  },
];

export const BentoGateway: React.FC = () => {
  return (
    <section
      id="bento-gateway"
      aria-labelledby="bento-heading"
      className="mx-auto max-w-[1176px] px-4 pt-16 sm:px-6 sm:pt-20"
    >
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-green">
            Campus Gateway
          </p>
          <h2
            id="bento-heading"
            className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] text-ink-primary sm:text-[30px]"
          >
            Everything you need on campus
          </h2>
        </div>
        <p className="max-w-sm text-xs leading-relaxed text-ink-secondary">
          Precision-crafted tools for discovering, tracking, and joining Universiti Malaya student
          life.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        {gatewayCards.map((item) => {
          const IconComponent = item.icon;

          return (
            <Link
              key={item.to}
              to={item.to}
              className="group block h-full rounded-[22px] focus:outline-none focus:ring-2 focus:ring-brand-green/35"
            >
              <article className="surface-titanium surface-titanium-interactive flex h-full flex-col justify-between rounded-[22px] p-7 transition-[transform,box-shadow,border-color] duration-250 ease-out group-hover:-translate-y-1 group-hover:border-brand-green/45 group-hover:shadow-titanium group-active:translate-y-0 dark:group-hover:shadow-titanium-dark motion-reduce:transform-none">
                <div>
                  {/* Top Row: Machined Silver Titanium Icon Housing + Restrained Glass Pill */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="surface-titanium-well flex h-11 w-11 items-center justify-center rounded-[14px] text-brand-green transition-transform duration-250 group-hover:scale-105">
                      <IconComponent className="h-5 w-5" strokeWidth={1.9} />
                    </div>

                    <span className="liquid-glass rounded-full px-3 py-1 text-[10px] font-medium tracking-wide text-ink-secondary">
                      {item.accentBadge}
                    </span>
                  </div>

                  {/* Editorial Eyebrow & Heading */}
                  <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-green">
                    {item.eyebrow}
                  </p>

                  <h3 className="mt-1.5 font-display text-[19px] font-semibold tracking-tight text-ink-primary">
                    {item.title}
                  </h3>

                  <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
                    {item.description}
                  </p>
                </div>

                {/* Bottom Action Row */}
                <div className="mt-8 flex items-center justify-between border-t border-titanium-border/70 pt-4">
                  <span className="text-xs font-medium text-ink-primary transition-colors duration-200 group-hover:text-brand-green">
                    {item.actionLabel}
                  </span>

                  <span className="surface-titanium-well flex h-7 w-7 items-center justify-center rounded-full text-ink-secondary transition-all duration-200 group-hover:border-brand-green/45 group-hover:text-brand-green">
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
              </article>
            </Link>
          );
        })}
      </div>
    </section>
  );
};