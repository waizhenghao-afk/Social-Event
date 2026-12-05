import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { organiserService } from '../../services/organiserService';
import { CreateOrUpdateEventRequest } from '../../types/event';
import { EventForm } from '../../components/organiser/EventForm';

export const CreateEventPage: React.FC = () => {
  const { user } = useAuth();
  const [orgName, setOrgName] = useState<string | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void organiserService.getMyApplication().then((app) => {
      if (active && app?.organisationName) {
        setOrgName(app.organisationName);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (payload: CreateOrUpdateEventRequest) => {
    return organiserService.createEvent(payload, user);
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/organiser/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E6E73] transition hover:text-[#15803D] dark:text-[#9CA3AF] dark:hover:text-[#34D399]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Dashboard</span>
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-3xl">
          Create Campus Event
        </h1>
        <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#9CA3AF]">
          Publish a new Universiti Malaya event or save it as a draft for your organisation.
        </p>
      </div>

      <EventForm
        mode="create"
        defaultOrganiserName={orgName ?? user?.name}
        onSubmit={handleCreate}
      />
    </div>
  );
};
