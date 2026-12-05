# HappenU Backend Integration Specification (Frontend to Java REST API)

> **Scope & Status Notice:** This document reflects the **HappenU React/TypeScript frontend** (Stages 0–7B) and defines **proposed REST API contracts and backend integration questions** for the Java backend teammate. **Proposed endpoints, DTOs, token mechanisms, and storage rules do not exist until agreed upon and implemented on the Java backend.**

---

## 1. Frontend Architecture

### 1.1 Tech Stack
* **UI:** React + TypeScript
* **Build & Env:** Vite (`VITE_API_BASE_URL`, `VITE_USE_MOCK_API`)
* **Routing:** React Router (`BrowserRouter`, nested routes, `Navigate`, route guards)
* **Styling & Icons:** Tailwind CSS (Light/Dark theme via `ThemeContext`), `lucide-react`

### 1.2 Folder Structure & Responsibilities
* `src/App.tsx`: Top-level routes, layouts (`MainLayout`, `DashboardLayout`), role guards (`ProtectedStudentRoute`, `ProtectedOrganiserRoute`, `ProtectedAdminRoute`), and `NotFoundPage`.
* `src/pages/`: Public, student, organiser (`src/pages/organiser/`), and admin (`src/pages/admin/`) views.
* `src/components/`: Domain and shared UI components (`common`, `discover`, `event-details`, `home`, `organiser`, `registrations`, `ui`).
* `src/context/`: `AuthContext`, `ThemeContext`, `ToastContext`.
* `src/services/`: `apiClient.ts`, `authService.ts`, `eventService.ts`, `registrationService.ts`, `favouriteService.ts`, `organiserService.ts`, `adminService.ts`, `walletService.ts`, `googleCalendarService.ts`, `recommendationService.ts`, `aiService.ts`.
* `src/data/`: Mock datasets and mock store persistence (`mockData.ts`, `mockBackendStore.ts`, `mockAdminData.ts`, `mockEvents.ts`, `mockEventDetails.ts`, `featuredHeroEvents.ts`, `globeNodes.ts`).
* `src/types/`: Canonical TypeScript interfaces and status types re-exported via `src/types/index.ts`.

### 1.3 Service Layer & `apiClient.ts`
* Pages and components invoke service modules rather than reading mock stores directly.
* `apiClient.ts` configures `API_BASE_URL` (default `http://localhost:8080/api`), `USE_MOCK_API` (`import.meta.env.VITE_USE_MOCK_API !== 'false'`), bearer token storage (`happenu_auth_token`), JSON envelope parsing (`{ success, data, message, errorCode }`), and `ApiClientError`.

---

## 2. Domain Models & Relationships

* **User ↔ Registration ↔ Event:** Users register for events (`userId`, `eventId`, `status`, `registeredAt`, optional `checkedInAt`, `cancelledAt`, `meritEligible`).
* **User → OrganiserApplication:** Students submit organiser applications (`userId`, `organisationName`, `status`, `submittedAt`, optional `rejectionReason`, `reviewedAt`, `reviewedBy`). Approving grants `ORGANISER` role and `APPROVED` status; rejecting sets `REJECTED` with a reason while keeping non-admin users as `STUDENT`.
* **User (`ORGANISER`) → Event:** Organisers create, edit, and cancel events (`organiserId`, `organiserName`, `societyName`, `capacity`, `registeredCount`, `status`).
* **User ↔ Favourites:** Tracks bookmarked event IDs per user.
* **Registration → Attendance & Student Pass Wallet:** `walletService.calculateStudentParticipationProfile` counts only `status === 'ATTENDED'` toward tier progression (`Newcomer` through `HappenU Elite`), keeping upcoming confirmed registrations, unverified completed events, and cancelled records separate.
* **Admin / Organiser Actions → AdminActivityLogItem:** Records audit entries (`actionType`, `targetType`, `targetId`, `targetLabel`, `timestamp`, `adminName`, `description`, `isMockSeed`).

### Overlapping Models Note
* `OrganiserApplication` (`src/types/organiser.ts`) and `AdminOrganiserApplication` (`src/types/admin.ts`) share core application and review fields but differ in property names (`applicantFaculty` vs. `faculty`, `documentName` vs. `supportingDocumentName`, optional vs. required `reason`). Aligning canonical field names or DTO mappings with the Java backend is recommended.

---

## 3. Proposed REST API Contracts

> **Proposal Only:** All endpoints below are proposed contracts for agreement with the Java developer and are not yet implemented on a backend server.

### 3.1 Authentication & Profile
* `POST /api/auth/register` — Register UM student account (`{ name, email, password, matricNumber?, faculty?, interests? }` → `{ token, user }`).
* `POST /api/auth/login` — Authenticate and return `{ token, user }`.
* `POST /api/auth/logout` *(Proposed)* — Optional server-side session/token invalidation.
* `GET /api/auth/me` — Fetch authenticated `User`.
* `PUT /api/users/profile` — Update profile fields (`name`, `faculty`, `matricNumber`, `interests`, `emailNotifications`, `avatarUrl`).

### 3.2 Events
* `GET /api/events` *(Proposed)* — List/filter/paginate public events (`searchQuery`, `category`, `dateFilter`, `venue`, `sortBy`, `page`, `size`).
* `GET /api/events/{eventId}` *(Proposed)* — Fetch event details and related events.
* `POST /api/organiser/events` — Create event (`CreateOrUpdateEventRequest` → `Event`).
* `PUT /api/organiser/events/{eventId}` — Update event (`CreateOrUpdateEventRequest` → `Event`).
* `POST /api/organiser/events/{eventId}/cancel` — Cancel event while preserving registrations (`Event`).
* `POST /api/organiser/events/poster` *(Proposed)* — `multipart/form-data` poster upload returning `{ imageUrl, fileName }`.

### 3.3 Registrations & Favourites
* `POST /api/events/{eventId}/registrations` *(Proposed)* — Create `CONFIRMED` registration and increment `registeredCount`.
* `POST /api/registrations/{registrationId}/cancel` *(Proposed)* — Set registration `status` to `CANCELLED` and release capacity.
* `GET /api/registrations/me` *(Proposed)* — Retrieve current user's registrations.
* `GET /api/organiser/events/{eventId}/registrations` — Retrieve participants for an organiser-owned event.
* `POST /api/favourites/{eventId}` *(Proposed)* / `DELETE /api/favourites/{eventId}` *(Proposed)* / `GET /api/favourites` *(Proposed)* — Manage and retrieve bookmarked events.

### 3.4 Organiser Applications & Admin Console
* `POST /api/organiser/apply` — Submit student organiser application.
* `GET /api/organiser/application/me` — Fetch current user's latest application.
* `GET /api/admin/organiser-applications` — List applications for admin review.
* `POST /api/admin/organiser-applications/{applicationId}/approve` — Approve application and update user role/status.
* `POST /api/admin/organiser-applications/{applicationId}/reject` — Reject application with required `rejectionReason`.
* `GET /api/admin/dashboard` — Fetch admin KPIs, trends, category breakdown, and recent activities.
* `GET /api/admin/users`, `POST /api/admin/users/{userId}/suspend`, `POST /api/admin/users/{userId}/reactivate`, `PATCH /api/admin/users/{userId}/role` — Manage user accounts and roles.
* `GET /api/admin/events`, `PATCH /api/admin/events/{eventId}/visibility`, `POST /api/admin/events/{eventId}/cancel` — Moderate event visibility and cancellations.
* `GET /api/admin/activity` — Retrieve audit log entries.

### 3.5 Student Pass Wallet & Calendar
* `GET /api/registrations/me/participation-profile` — Retrieve `StudentParticipationProfile` tier progress.
* `GET /api/calendar/events` *(Proposed)* — Retrieve user calendar events.
* `GET /api/integrations/google-calendar/status`, `POST .../oauth/init`, `POST .../disconnect`, `POST .../sync` — Google Calendar status, connection, and registration sync.

---

## 4. Permissions, Workflows, Statuses & File/Calendar Notes

* **Roles:** `GUEST`, `STUDENT` (`organiserStatus`: `NONE` / `PENDING` / `REJECTED`), Approved `ORGANISER` (`role === 'ORGANISER' && organiserStatus === 'APPROVED'`, retains student routes), and `ADMIN` (admin routes). Backend authorization must always enforce permissions server-side.
* **Statuses:** `EventStatus` (`DRAFT`, `PENDING`, `PUBLISHED`, `UPCOMING`, `ONGOING`, `FULL`, `COMPLETED`, `CANCELLED`) and `RegistrationStatus` (`CONFIRMED`, `CANCELLED`, `ATTENDED`, `WAITLISTED`) mix persisted lifecycle states with capacity/time/attendance semantics; align exact persisted vs. computed status rules with the Java backend.
* **File Uploads & Google Calendar:** Event posters/documents currently use URLs/metadata/local previews in mock mode rather than real binary upload, and Google Calendar sync currently uses local mock state and `.ics` export rather than live Google OAuth. OAuth secrets and tokens must stay on the Java backend.

---

## 5. Teammate Decisions & Recommended Rollout Order

* **Confirm with Java Developer:** Base URL/CORS, JWT vs. session mechanism, ID format, ISO-8601 timezone format, event publishing rules (`PUBLISHED` vs. `PENDING`/`DRAFT`), capacity/waitlist concurrency, check-in/merit rules, poster storage, Google Calendar OAuth ownership, pagination/query params, and organiser application DTO fields.
* **Rollout Sequence:** (1) Auth & profile → (2) Public events & details → (3) Organiser event CRUD/cancel/upload → (4) Registrations & favourites → (5) Organiser applications & admin approval → (6) Participants & attendance → (7) Student Pass Wallet & merit → (8) Calendar & Google Calendar sync → (9) Admin analytics & activity logs.
