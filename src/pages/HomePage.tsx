import React, { useEffect, useState } from 'react';
import { eventService } from '../services/eventService';
import { Event } from '../types/event';
import { GlobeHero } from '../components/home/GlobeHero';
import { BentoGateway } from '../components/home/BentoGateway';
import { OrganiserBanner } from '../components/home/OrganiserBanner';

export const HomePage: React.FC = () => {
  const [events, setEvents] = useState<Event[]>([]);

  useEffect(() => {
    let active = true;
    eventService
      .getEvents()
      .then((data) => {
        if (active) setEvents(data);
      })
      .catch(() => {
        // GlobeHero gracefully renders fallback campus previews if backend is offline
      });
    return () => {
      active = false;
    };
  }, []);

  const handleExploreClick = () => {
    const gateway = document.getElementById('bento-gateway');
    gateway?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div>
      <GlobeHero events={events} onExploreClick={handleExploreClick} />
      <BentoGateway />
      <OrganiserBanner />
    </div>
  );
};