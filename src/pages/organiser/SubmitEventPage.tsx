import React from 'react';
import { PagePlaceholder } from '../PagePlaceholder';

export const SubmitEventPage: React.FC = () => (
  <PagePlaceholder
    stage="Stage 4"
    title="Submit Event"
    subtitle="Create and submit new Universiti Malaya campus events."
    javaEndpoint="POST /api/organiser/events"
  />
);
