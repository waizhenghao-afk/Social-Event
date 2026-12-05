# HappenU — Proposed Java Backend Integration Contracts (Stages 0–4)

> **Status:** Proposed frontend-to-backend contracts prepared for Java integration.  
> All endpoints below are **not yet live**; the frontend currently operates via typed mock services (`VITE_USE_MOCK_API=true` by default) and switches automatically when `VITE_API_BASE_URL` is configured.

---

## 1. Authentication & Protected Student Routes

| Action | Proposed Method & Path | Request Payload | Expected Response |
| :--- | :--- | :--- | :--- |
| Student / Organiser Sign In | `POST /api/auth/login` | `{ "email": string, "password": string }` | `{ "token": string, "user": User }` |
| Student Registration | `POST /api/auth/register` | `{ "name": string, "email": string, "password": string, "faculty": string }` | `{ "token": string, "user": User }` |
| Current Authenticated User | `GET /api/auth/me` | Bearer JWT Header | `User` |
| Update Student Profile | `PUT /api/users/profile` | `{ "name": string, "faculty": string, "interests": string[], "emailNotifications": boolean }` | `User` |

---

## 2. Student Registrations & Integrated Event Calendar

The Integrated Event Calendar inside `/my-registrations` uses the exact same registration and event payloads returned by the registration endpoints—no separate calendar event table is required.

| Action | Proposed Method & Path | Request Payload | Expected Response |
| :--- | :--- | :--- | :--- |
| List Student Registrations | `GET /api/registrations/me` | Bearer JWT Header | `Registration[]` (each hydrated with latest `Event` date, time, venue, and `status`) |
| Register for Event | `POST /api/events/{eventId}/register` | `{}` | `Registration` |
| Cancel Registration | `POST /api/registrations/{registrationId}/cancel` | `{}` | Updated `Registration` (`status = "CANCELLED"`, `cancelledAt`) |

### Consistency Requirements for Java Backend
- When an organiser updates an event's `startDateTime`, `endDateTime`, `venue`, or sets `event.status = "CANCELLED"`, `GET /api/registrations/me` must return the updated `Event` object inside each `Registration`.
- Duplicate active (`CONFIRMED`) registrations for the same `(userId, eventId)` pair must return HTTP `409 Conflict`.

---

## 3. Google Calendar OAuth 2.0 & Synchronisation

### Security Architecture
- **Frontend responsibility:** Initiates OAuth consent via the Java backend, displays connection/sync status, lets students choose reminder lead times (`reminderMinutes`), triggers sync/retry, and offers `.ics` fallback downloads.
- **Java backend responsibility:** Stores Google OAuth `client_id`, `client_secret`, and encrypted user `refresh_token` securely server-side. **Never** return OAuth client secrets or refresh tokens to the browser.
- **Deduplication:** Store a mapping table `(user_id, registration_id, google_calendar_event_id)` in the Java database so repeated syncs call `events.patch` / `events.update` instead of creating duplicate calendar events, and mark cancelled registrations/events with `status = "cancelled"` or `[CANCELLED]` summary in Google Calendar.

| Action | Proposed Method & Path | Request Payload | Expected Response |
| :--- | :--- | :--- | :--- |
| Check Connection Status | `GET /api/integrations/google-calendar/status` | Bearer JWT Header | `GoogleCalendarIntegrationStatus` |
| Initiate Google OAuth Flow | `POST /api/integrations/google-calendar/oauth/init` | `{ "redirectUri"?: string }` | `{ "authorizationUrl": string }` or updated `GoogleCalendarIntegrationStatus` |
| Sync Registered Events | `POST /api/integrations/google-calendar/sync` | `{ "reminderMinutes": number, "registrationIds"?: string[] }` | `GoogleCalendarIntegrationStatus` (including per-event `syncedRecords` and `lastError` if partial/full failure occurs) |
| Disconnect Google Account | `POST /api/integrations/google-calendar/disconnect` | `{}` | `GoogleCalendarIntegrationStatus` (`connectionState = "DISCONNECTED"`) |

---

## 4. Student Pass Wallet — Participation & Attendance Profile

| Action | Proposed Method & Path | Request Payload | Expected Response |
| :--- | :--- | :--- | :--- |
| Retrieve Participation Profile | `GET /api/registrations/me/participation-profile` | Bearer JWT Header | `StudentParticipationProfile` |

### Tier Calculation Rules (Shared Between Frontend & Java Backend)
1. **Newcomer:** `0` attended events.
2. **Explorer:** `1–2` attended events.
3. **Engaged:** `3–5` attended events.
4. **Campus Enthusiast:** `6–9` attended events.
5. **HappenU Elite:** `10+` attended events.

Only registrations with verified check-in/attendance (`status = "ATTENDED"`) count toward tier advancement. Upcoming (`CONFIRMED`), past unverified, and `CANCELLED` registrations are tracked separately and excluded from attendance counts.

---

## 5. Favourites & Organiser Applications

| Action | Proposed Method & Path | Request Payload | Expected Response |
| :--- | :--- | :--- | :--- |
| List Favourites | `GET /api/favourites` | Bearer JWT Header | `Event[]` |
| Save / Remove Favourite | `POST` or `DELETE /api/favourites/{eventId}` | Bearer JWT Header | `{ "eventIds": string[] }` |
| Get My Organiser Application | `GET /api/organiser/application/me` | Bearer JWT Header | `OrganiserApplication \| null` |
| Submit Organiser Application | `POST /api/organiser/apply` | `ApplyOrganiserRequest` | `OrganiserApplication` (`status = "PENDING"`, reviewed manually by Admin) |
